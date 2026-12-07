'use strict';
// Operational hardening: health probe, bounded Echo maps, rate-limit isolation,
// hostile input handling and a clean shutdown. Runs the real server in-process
// on an ephemeral port; no gameplay rule is exercised here.
const assert = require('assert');
const http = require('http');
const { io } = require('socket.io-client');
const L = require('../shared/ludo');

process.env.PORT = '0';
process.env.LUDO_FAST = '1';
const api = require('../server');
const PKG = require('../package.json');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const req = (s, ev, d) => new Promise((res) => s.emit(ev, d, res));
let port = 0;

function get(path) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path }, (res) => {
      let body = '';
      res.on('data', (c) => { body += c; });
      res.on('end', () => resolve({ status: res.statusCode, body }));
    }).on('error', reject);
  });
}

function roomSnapshot(r) {
  return JSON.stringify({
    phase: r.phase, turn: r.turn, dice: r.dice,
    players: L.COLORS.map((color) => {
      const p = r.players[color];
      return p && { color: p.color, tokens: p.tokens.slice(), ready: p.ready, skin: p.skin };
    })
  });
}

async function main() {
  await new Promise((resolve, reject) => {
    if (api.server.listening) return resolve();
    api.server.once('listening', resolve);
    api.server.once('error', reject);
  });
  port = api.server.address().port;
  assert(port > 0, 'server listens on an ephemeral port');

  // --- health endpoint: counts only, no secrets and no identity ---------------
  const health = await get('/health');
  assert.strictEqual(health.status, 200, 'health endpoint answers');
  const probe = JSON.parse(health.body);
  assert.strictEqual(probe.ok, true, 'health reports ok');
  assert(Number.isInteger(probe.uptime) && probe.uptime >= 0, 'uptime is a number');
  assert(Number.isInteger(probe.rooms) && Number.isInteger(probe.replays), 'counts are integers');
  assert.strictEqual(probe.version, PKG.version, 'health reports the running version');
  assert(!/"(?:seed|pid|name|clientId|code|ip|host)"\s*:/.test(health.body), 'health leaks no identity or seed');
  const legacy = await get('/healthz');
  assert.strictEqual(legacy.status, 200, 'legacy healthz stays compatible');

  // --- bounded maps: old entries and hard caps are pruned ---------------------
  const old = Date.now() - 30 * 24 * 60 * 60 * 1000;
  api.replays.set('OLD-REPLAY', { actions: [{ t: old }] });
  api.leagues.set('week-old', [{ t: old }]);
  api.echoStats.set('daily-2000-01-01', { starts: 1, completes: 0 });
  api.echoSeen.set('old-client', new Set(['daily-2000-01-01']));
  assert(api.pruneEcho() >= 4, 'expired Echo entries are removed');
  assert(!api.replays.has('OLD-REPLAY'), 'old replay is gone');
  assert(!api.leagues.has('week-old'), 'old league row is gone');
  assert(!api.echoStats.has('daily-2000-01-01'), 'old daily stats are gone');
  assert(!api.echoSeen.has('old-client'), 'old client marker is gone');

  const now = Date.now();
  for (let i = 0; i < 110; i++) api.replays.set('FRESH-' + i, { actions: [{ t: now }] });
  for (let i = 0; i < 210; i++) api.echoSeen.set('fresh-' + i, new Set(['daily-' + new Date().toISOString().slice(0, 10)]));
  api.pruneEcho();
  assert(api.replays.size <= 100, 'replay map has a hard cap');
  assert(api.echoSeen.size <= 200, 'client marker map has a hard cap');
  api.replays.clear(); api.echoSeen.clear();

  // --- hostile input and rate-limit isolation ---------------------------------
  const s = io('http://127.0.0.1:' + port, { transports: ['websocket'], forceNew: true });
  await new Promise((r) => (s.connected ? r() : s.once('connect', r)));
  try {
    assert.strictEqual((await req(s, 'room:create', { name: 'X', avatar: -1, color: 'red' })).error, 'BAD_INPUT');
    assert.strictEqual((await req(s, 'room:create', { name: 'X', avatar: 0, color: 'purple' })).error, 'BAD_INPUT');
    assert.strictEqual((await req(s, 'room:create', { name: 'X', avatar: 0, skin: { pawn: 'dragon' } })).error, 'BAD_INPUT');

    const made = await req(s, 'room:create', {
      name: '<b>\u0000' + 'x'.repeat(80), avatar: 0, color: 'red', clientId: 'bad\u0000id'
    });
    assert(made.ok, 'sanitised profile is accepted');
    await sleep(50);
    const room = api.rooms.get(made.code);
    const name = room.players.red.name;
    assert(name.length <= 14 && !/[\u0000-\u001f<>]/.test(name), 'name is cleaned and capped');
    assert.strictEqual(room.players.red.clientId, null, 'malformed client id is dropped');
    assert(!(await req(s, 'room:peek', { code: 'AB\u0000CD' })).ok, 'malformed room code is rejected safely');

    let gifts = 0;
    s.on('game:gift', () => { gifts++; });
    const before = roomSnapshot(room);
    const first = await req(s, 'game:gift', { gift: 'chest' });
    assert(first.ok, 'first cosmetic gift is relayed');
    for (let i = 1; i < 30; i++) assert((await req(s, 'game:gift', { gift: 'chest' })).ok);
    const blocked = await req(s, 'game:gift', { gift: 'chest' });
    assert.strictEqual(blocked.error, 'RATE', 'gift limit is enforced');
    await sleep(80);
    assert.strictEqual(gifts, 30, 'rejected gift emits no broadcast');
    assert.strictEqual(roomSnapshot(room), before, 'rate-limited gift does not mutate room state');
  } finally {
    s.close();
  }

  // --- graceful shutdown clears timers and exits ------------------------------
  const realExit = process.exit;
  let exitCalls = 0;
  process.exit = () => { exitCalls++; };
  try {
    api.shutdown('SIGTERM');
    await sleep(200);
  } finally {
    process.exit = realExit;
  }
  assert(exitCalls >= 1, 'shutdown callback exits the process');
  console.log('ops.test.js: health, retention, rate limits and shutdown passed');
}

main().catch((err) => {
  console.error(err);
  const finish = () => { process.exitCode = 1; };
  api.io.close(finish);
  setTimeout(finish, 1000);
});
