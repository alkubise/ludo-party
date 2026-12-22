'use strict';
const { spawn } = require('child_process');
const assert = require('assert');
const net = require('net');
const { io } = require('socket.io-client');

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
    this.s.on('battle:state', (st) => { this.state = st; if (this.onState) this.onState(st); });
  }
  ready() { return new Promise((r) => (this.s.connected ? r() : this.s.once('connect', r))); }
}

async function makeRoom(url, n) {
  const clients = [];
  for (let i = 0; i < n; i++) { const c = new Client(url); await c.ready(); clients.push(c); }
  const host = clients[0];
  const created = await req(host.s, 'battle:create-room', { name: 'H', avatar: 1, color: 'red' });
  assert(created.ok);
  host.me = created;
  const colors = ['green', 'yellow', 'blue'];
  for (let i = 1; i < n; i++) {
    const jr = await req(clients[i].s, 'battle:join-room', { code: created.code, name: 'P' + i, avatar: i + 1, color: colors[i - 1] });
    assert(jr.ok, 'join ' + i);
    clients[i].me = jr;
  }
  await sleep(60);
  for (const c of clients) await req(c.s, 'battle:ready', { ready: true });
  await sleep(60);
  const st = await req(host.s, 'battle:start', {});
  assert(st.ok, 'start');
  await sleep(80);
  return { clients, code: created.code };
}

async function main() {
  const PORT = await freePort();
  const URL = 'http://127.0.0.1:' + PORT;
  const srv = spawn('node', ['server.js'], { env: Object.assign({}, process.env, { PORT: String(PORT), LUDO_FAST: '1' }), stdio: 'inherit' });
  await sleep(800);
  const allClients = [];
  try {
    // --- 2-player room
    const r2 = await makeRoom(URL, 2);
    allClients.push(...r2.clients);
    assert(r2.clients[0].state.game.players.length === 2);
    console.log('ok  2-player room');

    // --- 3-player room
    const r3 = await makeRoom(URL, 3);
    allClients.push(...r3.clients);
    assert(r3.clients[0].state.game.players.length === 3);
    console.log('ok  3-player room');

    let message=null,leaked=false;
    r2.clients[1].s.once('battle:message',m=>{message=m;});
    r3.clients[0].s.once('battle:message',()=>{leaked=true;});
    const sender=r2.clients[0].s;
    assert((await req(sender,'battle:chat',{text:'<hi>سلام',name:'spoof'})).ok);
    await sleep(60);
    assert(message&&message.name==='H'&&message.text==='hiسلام'&&!leaked);
    for(let i=0;i<4;i++)assert((await req(sender,'battle:chat',{text:'👍'})).ok);
    assert.strictEqual((await req(sender,'battle:chat',{text:'again'})).error,'RATE');
    console.log('ok  battle chat room isolation, sanitization and throttling');

    // --- reject 5th (full lobby, not started)
    const fullClients = [];
    for (let i = 0; i < 4; i++) { const c = new Client(URL); await c.ready(); fullClients.push(c); allClients.push(c); }
    const fc = await req(fullClients[0].s, 'battle:create-room', { name: 'F', avatar: 1, color: 'red' });
    assert(fc.ok);
    for (let i = 1; i < 4; i++) {
      const jr = await req(fullClients[i].s, 'battle:join-room', { code: fc.code, name: 'F' + i, avatar: i + 1, color: ['green','yellow','blue'][i-1] });
      assert(jr.ok);
    }
    await sleep(60);
    const extra = new Client(URL); await extra.ready(); allClients.push(extra);
    const rej = await req(extra.s, 'battle:join-room', { code: fc.code, name: 'X', avatar: 0 });
    assert.strictEqual(rej.error, 'ROOM_FULL');
    console.log('ok  5th rejected');

    // --- 4-player room (started)
    const r4 = await makeRoom(URL, 4);
    allClients.push(...r4.clients);
    assert(r4.clients[0].state.game.players.length === 4);
    console.log('ok  4-player room');

    // --- non-member rejected
    const oot = await req(extra.s, 'battle:roll-dice', {});
    assert.strictEqual(oot.error, 'NOT_IN_ROOM');
    console.log('ok  non-member rejected');

    // --- out of turn rejected (use r4)
    const game = r4.clients[0].state.game;
    const byColor = {};
    r4.clients.forEach((cl) => { byColor[cl.me.color] = cl; });
    const curIdx = game.turnIndex;
    const curColor = game.players[curIdx];
    const otherColor = game.players[(curIdx + 1) % game.players.length];
    const oot2 = await req(byColor[otherColor].s, 'battle:roll-dice', {});
    assert.strictEqual(oot2.error, 'NOT_YOUR_TURN');
    console.log('ok  out-of-turn rejected');

    // --- idempotency duplicate roll
    const curClient = byColor[curColor];
    const rr1 = await req(curClient.s, 'battle:roll-dice', { opId: 'dup-roll' });
    assert(rr1.ok);
    const v1 = curClient.state.game.version;
    const rr2 = await req(curClient.s, 'battle:roll-dice', { opId: 'dup-roll' });
    assert(curClient.state.game.version === v1, 'duplicate no state change');
    console.log('ok  idempotency duplicate roll');

    // --- sync movement to all
    const stNow = curClient.state.game;
    if (stNow.dice != null && stNow.legal && stNow.legal.length) {
      const mv = await req(curClient.s, 'battle:move-piece', { piece: stNow.legal[0], opId: 'mv-1' });
      assert(mv.ok);
      await sleep(80);
      const versions = r4.clients.map((cl) => cl.state.game.version);
      assert(versions.every((v) => v === versions[0]), 'all synced');
      console.log('ok  move synced');
    }

    // --- disconnect/reconnect snapshot
    const victim = curClient;
    const victimColor = victim.me.color;
    const watcher = r4.clients.find((cl) => cl !== victim);
    victim.s.disconnect();
    await sleep(100);
    assert.strictEqual(watcher.state.players.find((p) => p && p.color === victimColor).connected, false);
    victim.s.connect();
    await victim.ready();
    const rj = await req(victim.s, 'battle:rejoin', { code: r4.code, pid: victim.me.pid });
    assert(rj.ok && rj.color === victimColor);
    await sleep(100);
    assert.strictEqual(watcher.state.players.find((p) => p && p.color === victimColor).connected, true);
    console.log('ok  disconnect/reconnect');

    // --- concurrent rooms isolation
    const before = r2.clients[0].state.game.version;
    const cur2 = r3.clients[0].state.game.players[r3.clients[0].state.game.turnIndex];
    const cli2 = r3.clients.find((cl) => cl.me.color === cur2);
    await req(cli2.s, 'battle:roll-dice', {});
    await sleep(60);
    assert.strictEqual(r2.clients[0].state.game.version, before, 'room2 unaffected');
    console.log('ok  concurrent rooms isolated');

    // --- bot match
    const botc = new Client(URL); await botc.ready(); allClients.push(botc);
    const botr = await req(botc.s, 'battle:create-bot-match', { name: 'Human', avatar: 1, color: 'red', botCount: 1, difficulty: 'easy' });
    assert(botr.ok, 'bot match created');
    await sleep(2000);
    assert(botc.state.started, 'bot match started');
    assert(botc.state.game.players.length === 2, '2 players (human+bot)');
    assert(botc.state.game.players.includes('green'), 'bot seat present');
    // bot player is marked bot on server (not visible to client, but game runs)
    console.log('ok  bot match created');

    const local = new Client(URL); await local.ready(); allClients.push(local);
    const seats = [{name:'Alpha',avatar:1},{name:'Beta',avatar:2}];
    assert((await req(local.s,'battle:local',{mode:'local',seats})).ok);
    const readLocal = async () => (await req(local.s,'battle:request-state',{})).state;
    const initial = await readLocal();
    assert(initial.local);
    for(let i=0;i<1500;i++){
      const g=(await readLocal()).game;
      if(g.winner)break;
      const roll=g.turnPhase==='roll';
      const data={opId:'local-'+i};
      if(!roll)data.piece=require('../shared/battle').legalPieces(g,g.players[g.turnIndex])[0];
      const result=await req(local.s,roll?'battle:roll-dice':'battle:move-piece',data);
      assert(result.ok,result.error);
    }
    assert((await readLocal()).game.winner);
    assert((await req(local.s,'battle:restart',{})).ok);
    const fresh=await readLocal();
    assert(!fresh.game.winner);
    assert(initial.game.matchId && initial.game.matchId !== fresh.game.matchId);
    assert.deepStrictEqual(fresh.players,initial.players);
    console.log('ok  pass-and-play through victory and rematch');

    // --- game over sync (force win by setting pieces? instead test winner detection via endTurn not enough; skip full game)
    // healthz
    const h = await (await fetch(URL + '/healthz')).json();
    assert(h.ok);
    console.log('ok  healthz');

    console.log('\\nBATTLE E2E CHECKS PASSED');
  } finally {
    allClients.forEach((c) => { try { c.s.close(); } catch (e) {} });
    srv.kill();
  }
}

main().then(() => process.exit(0), (err) => { console.error('BATTLE E2E FAILED:', err); process.exit(1); });