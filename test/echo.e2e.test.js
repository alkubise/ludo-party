'use strict';
// Real-server integration for Ludo Echo: deterministic dice, server-owned ghost,
// house-rule voting, sealed replay and the verified daily board.
const { spawn } = require('child_process');
const assert = require('assert');
const net = require('net');
const { io } = require('socket.io-client');
const E = require('../shared/echo');

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const req = (s, ev, d) => new Promise((res) => s.emit(ev, d, res));

class Client {
  constructor(url) {
    this.state = null;
    this.s = io(url, { transports: ['websocket'], forceNew: true });
    this.s.on('room:state', (st) => { this.state = st; if (this.onState) this.onState(st); });
  }
  ready() { return new Promise((r) => (this.s.connected ? r() : this.s.once('connect', r))); }
}

async function main() {
  const PORT = await freePort();
  const URL = 'http://127.0.0.1:' + PORT;
  const srv = spawn('node', ['server.js'], {
    env: Object.assign({}, process.env, { PORT: String(PORT), LUDO_FAST: '1' }),
    stdio: 'inherit'
  });
  await sleep(800);
  const clients = [];
  try {
    const host = new Client(URL); await host.ready(); clients.push(host);

    const created = await req(host.s, 'room:create', {
      name: 'ليث', avatar: 1, color: 'red', mode: 'echo', echoKey: 'daily', clientId: 'c-echo-12345'
    });
    assert(created.ok, 'echo room is created');
    host.me = created;
    await sleep(60);
    assert.strictEqual(host.state.echo.mode, 'echo', 'room is an echo room');
    assert.strictEqual(host.state.echo.key, 'daily', 'daily challenge is selected');
    assert(host.state.echo.seedHash && !('seed' in host.state.echo), 'the seed stays hidden until the game ends');

    assert((await req(host.s, 'echo:addGhost', {})).ok, 'host can add a server-owned ghost');
    await sleep(60);
    const ghostColor = host.state.echo.ghostColors[0];
    assert(ghostColor, 'a ghost seat is visible in state');
    assert(host.state.players.find((p) => p && p.color === ghostColor).ghost, 'the seat is marked as a ghost');

    assert.strictEqual((await req(host.s, 'echo:ruleVote', { rule: 'nuke' })).error, 'BAD_INPUT');
    assert((await req(host.s, 'echo:ruleVote', { rule: 'capture-base' })).ok, 'house rule vote is accepted');
    assert.strictEqual((await req(host.s, 'echo:ruleVote', { rule: 'safe-turn' })).error, 'BAD_STATE', 'one vote per player');
    await sleep(60);
    assert(host.state.echo.rules.includes('capture-base'), 'the voted rule is active for the next game');
    assert.strictEqual(host.state.echo.votes.red, 'capture-base', 'the vote is broadcast');

    let busy = false, pending = false, movedRoll = -1;
    let finishGame;
    const finished = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('echo game did not finish')), 90000);
      finishGame = (st) => { clearTimeout(timer); resolve(st); };
      const act = async () => {
        if (busy) { pending = true; return; }
        busy = true;
        try {
          do {
            pending = false;
            const st = host.state;
            if (!st) continue;
            if (st.phase === 'ended') { finishGame(st); return; }
            if (st.phase !== 'playing' || st.turn !== host.me.color) continue;

            let result;
            if (st.dice === null) {
              result = await req(host.s, 'game:roll', {});
            } else if (st.legal.length && st.rollId !== movedRoll) {
              movedRoll = st.rollId;
              result = await req(host.s, 'game:move', { token: st.legal[0] });
            }
            if (result && !result.ok) {
              // State broadcasts can race with action acknowledgements. Ask
              // the server for a fresh authoritative snapshot before retrying.
              if (result.error !== 'BAD_STATE' && result.error !== 'NOT_YOUR_TURN') {
                throw new Error('Echo action rejected: ' + result.error);
              }
              const sync = await req(host.s, 'room:rejoin', { code: host.me.code, pid: host.me.pid });
              assert(sync.ok, 'host session can resynchronise after a stale state');
            }
            if (host.state && host.state.phase === 'ended') { finishGame(host.state); return; }
            if (pending || host.state !== st) pending = true;
          } while (pending);
        } catch (err) {
          clearTimeout(timer);
          reject(err);
        } finally {
          busy = false;
          if (pending) act();
        }
      };
      host.onState = act;
    });

    assert((await req(host.s, 'game:start', {})).ok, 'the echo game starts');
    await sleep(60);
    const seedHash = host.state.echo.seedHash;
    assert.strictEqual(seedHash, E.seedHash(E.dayKey(), { room: created.code, key: 'daily', stamp: E.dayKey(), stream: 'daily' }), 'hash was committed before the first roll');
    if (host.state && host.state.phase === 'playing') await host.onState(); // first turn may already be ours
    const started = await req(host.s, 'echo:metrics', {});
    assert(started.ok && started.metrics.daily.starts >= 1, 'daily starts are counted');
    await finished;
    await sleep(80);

    const rec = await req(host.s, 'echo:replay', {});
    assert(rec.ok && rec.replay, 'the sealed replay is available after the game');
    assert.strictEqual(rec.verified, true, 'the replay verifies against the committed seed');
    assert.strictEqual(E.valid(rec.replay), true, 'the replay checksum is valid');
    assert.strictEqual(E.verifySeed(rec.replay), true, 'every recorded die matches the daily seed');
    assert(rec.replay.rules.includes('capture-base'), 'house rules are stored inside the replay');
    assert.strictEqual(rec.replay.ruleVersion, E.VERSION, 'the replay pins the rule version');
    assert(rec.replay.players.some((p) => p.kind === 'ghost'), 'the ghost is recorded as a ghost');
    const dice = rec.replay.actions.filter((a) => ['roll', 'triple', 'nomove'].includes(a.type)).map(E.dieOf);
    assert.deepStrictEqual(dice, E.diceFromSeed(E.dayKey(), dice.length, 'daily'), 'daily dice are identical for every player');

    const forged = JSON.parse(JSON.stringify(rec.replay));
    const firstDie = dice[0];
    forged.actions.find((a) => ['roll', 'triple', 'nomove'].includes(a.type)).dice = firstDie === 6 ? 1 : 6;
    E.seal(forged);
    assert.strictEqual(E.verifySeed(forged), false, 'a forged die cannot verify');

    const board = await req(host.s, 'echo:leaderboard', { key: 'daily' });
    assert(board.ok && board.list.length >= 1, 'the daily board has the finished run');
    assert.strictEqual(board.list[0].checksum, rec.replay.checksum, 'the board entry points at the sealed replay');
    assert(Number.isFinite(board.list[0].steps) && Number.isFinite(board.list[0].duration),
      'the board ranks verified steps and time');
    const done = await req(host.s, 'echo:metrics', {});
    assert(done.ok && done.metrics.daily.completes >= 1, 'daily completions are counted');

    assert((await req(host.s, 'game:again', {})).ok, 'a new Echo round starts');
    await sleep(60);
    assert.deepStrictEqual(host.state.echo.rules, [], 'house rules are re-voted between rounds');
    assert.deepStrictEqual(host.state.echo.votes, {}, 'votes are cleared between rounds');

    // Classic mode keeps its own untouched state shape and has no ghost seat.
    const classic = new Client(URL); await classic.ready(); clients.push(classic);
    const plain = await req(classic.s, 'room:create', { name: 'Plain', avatar: 0, color: 'green' });
    assert(plain.ok);
    await sleep(60);
    assert.strictEqual(classic.state.echo.mode, 'classic', 'classic rooms remain untouched');
    assert.strictEqual(classic.state.echo.ghostColors.length, 0, 'no ghost is added to a classic room');

    // Weekly mode commits to one Monday-based UTC seed and reads its own board.
    const weekly = new Client(URL); await weekly.ready(); clients.push(weekly);
    const wr = await req(weekly.s, 'room:create', {
      name: 'Weekly', avatar: 0, color: 'blue', mode: 'echo', echoKey: 'weekly'
    });
    assert(wr.ok, 'weekly echo room is created');
    await sleep(60);
    assert.strictEqual(weekly.state.echo.key, 'weekly', 'weekly challenge is selected');
    assert.strictEqual(weekly.state.echo.week, E.weekKey(), 'the week key is shared by every client');
    assert.strictEqual(weekly.state.echo.seedHash,
      E.seedHash(E.weekKey(), { room: wr.code, key: 'weekly', stamp: E.weekKey(), stream: 'weekly' }),
      'the weekly seed hash is committed before kickoff');
    const weeklyBoard = await req(weekly.s, 'echo:leaderboard', { key: 'weekly' });
    assert(weeklyBoard.ok && Array.isArray(weeklyBoard.list), 'the weekly board is readable');

    console.log('echo.e2e.test.js: deterministic replay, ghost, rules and league passed');
  } finally {
    clients.forEach((c) => c.s.close());
    srv.kill();
  }
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
