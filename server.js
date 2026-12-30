'use strict';
/*
 * Ludo Party – authoritative game server.
 * The server owns all game state: clients only send intents (roll / move / ...)
 * and the server validates membership, turn, dice and move legality.
 */
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const zlib = require('zlib');
const authUrl = process.env.SUPABASE_URL || '';
const publishable = process.env.SUPABASE_PUBLISHABLE_KEY || '';
const accountConfig = /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(authUrl) && /^sb_publishable_[\w-]+$/.test(publishable)
  ? {url:authUrl,key:publishable} : null;
const express = require('express');
const { Server } = require('socket.io');
const M = require('./memory-rooms');
const L = require('./shared/ludo');
const B = require('./shared/battle');
const C = require('./shared/catalog');
const E = require('./shared/echo');
const STORE = require('./store');
const cloud = require('./cloud-wallet').cloudWallet(accountConfig,process.env.SUPABASE_SECRET_KEY);
const guestDb=require('./guest-db').fromEnvironment();
const shop = require('./shop').createShop(undefined,Date.now,cloud,guestDb);
const FLAGS = require('./shared/flags');
const MAIL = require('./agentmail');

const PORT = process.env.PORT || 3000;
const FAST = process.env.LUDO_FAST === '1'; // shortens delays (used by tests only)
const UNIT = FAST ? 20 : 1000;              // one "timer second" in ms
const T = {
  pass: FAST ? 15 : 1500,        // pause before an unplayable turn is skipped
  autoRoll: FAST ? 40 : 7000,    // grace before auto-playing for a disconnected player
  autoMove: FAST ? 20 : 1300,
  botRoll: FAST ? 25 : 1200,     // bots / auto-pilot "thinking" time
  botMove: FAST ? 20 : 1300,
  lobbyDrop: FAST ? 400 : 25000  // seat kept this long after a lobby disconnect
};
const TIMERS = [0, 5, 10, 15, 30, 45];
const DEFAULT_TIMER = FAST ? 0 : 30;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const EMOJIS = C.EMOJIS;
const QUICK_CHAT = C.QUICK_CHAT;
const CHAT_MAX = 200, CHAT_KEEP = 60;
const AVATARS = C.AVATAR_COUNT;
const VERSION = require('./package.json').version;

// Explicit retention for every in-memory Echo collection. Nothing here is
// authoritative progress; old runs are re-verifiable from their sealed replay,
// so pruning them is safe and keeps a long-lived process bounded.
const RETENTION = {
  replay: FAST ? 10 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000,
  league: FAST ? 60 * 60 * 1000 : 60 * 24 * 60 * 60 * 1000,
  history: 90 * 24 * 60 * 60 * 1000
};
const LIMITS = { replays: FAST ? 100 : 1000, clients: FAST ? 200 : 10000, leagueKeys: 40 };

const rooms = new Map();
const battleRooms = new Map();
// Ludo Echo: sealed replays and weekly/daily leaderboards live in memory like
// rooms. A restart clears them, which is fine — nothing here is authoritative
// progress, and every entry can be re-verified from its sealed replay.
const replays = new Map();   // code -> sealed replay
const leagues = new Map();   // week key -> sorted top runs
// Echo success indicators: daily completion and next-day return. Random local
// client ids only; no names, no disk, and nothing here can change a game.
const echoStats = new Map(); // day key -> { starts, completes, players:Set }
const echoSeen = new Map();  // client id -> Set of day keys

// Stage 9: optional persistence (LUDO_PERSIST=1). Best-effort, never authoritative.
(function loadPersisted() {
  const data = STORE.load();
  if (!data) return;
  if (Array.isArray(data.leagues)) data.leagues.forEach(function (kv) { leagues.set(kv[0], kv[1]); });
  if (Array.isArray(data.echoStats)) data.echoStats.forEach(function (kv) { echoStats.set(kv[0], kv[1]); });
})();
const app = express();
app.disable('x-powered-by');
// Behind a reverse proxy (Render/Railway/Nginx) the real client IP arrives in
// X-Forwarded-For. Opt in explicitly so a bare, internet-facing server cannot be
// tricked by a forged header. `1` trusts the single hop immediately in front.
const TRUST_PROXY = process.env.TRUST_PROXY;
if (TRUST_PROXY) app.set('trust proxy', /^\d+$/.test(TRUST_PROXY) ? Number(TRUST_PROXY) : TRUST_PROXY);
// HTML and the service worker must never be cached for an hour: the shell changes with every UI build.
const CROWNIX_DEV_CACHE = process.env.CROWNIX_DEV === '1' && process.env.NODE_ENV !== 'production';

/* CX_CACHE_POLICY_1111 */
const cxFreshCode = /\.(?:m?js|css|html|webmanifest)$/i;
const noCacheShell = (res, file) => {
  if (CROWNIX_DEV_CACHE) {
    res.setHeader('Cache-Control', 'no-store');
  } else if (cxFreshCode.test(file)) {
    res.setHeader('Cache-Control', 'no-cache');
  }
};

// gzip text assets with the built-in zlib (no extra dependency, much lighter first load).
const fs = require('fs');
const GZIP_TYPES = /\.(js|css|html|json|svg|webmanifest|txt)$/i;
const MIME = {
  '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8'
};
const gzCache = new Map(); // path -> { mtime, body }
const PUBLIC_DIR = path.join(__dirname, 'public');
const SHARED_DIR = path.join(__dirname, 'shared');

// Resolve a URL to a real file *inside* the static root, or null when it would
// escape it. express.static already refuses traversal, but this gzip layer runs
// first and reads the file itself, so it needs its own boundary.
function resolveAsset(url) {
  let rel;
  try { rel = decodeURIComponent(url); } catch (e) { return null; }
  if (rel.indexOf('\0') !== -1) return null;
  const shared = rel === '/shared' || rel.indexOf('/shared/') === 0;
  const root = shared ? SHARED_DIR : PUBLIC_DIR;
  const sub = shared ? rel.slice('/shared'.length) : rel;
  const file = path.resolve(root, '.' + (sub.charAt(0) === '/' ? sub : '/' + sub));
  if (file !== root && file.indexOf(root + path.sep) !== 0) return null;
  return file;
}

// Baseline security headers. CSP allows the inline style attributes the SVG board
// uses, the Google Fonts stylesheet, and same-origin Socket.IO websockets.
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  // Pin WebSocket connections to this origin instead of allowing any ws(s) host.
  // The Host header is validated before being reflected into the policy.
  const host = String(req.headers.host || '');
  const safeHost = /^[A-Za-z0-9.\-:[\]]+$/.test(host) ? host : '';
  const wsScheme = req.secure || req.headers['x-forwarded-proto'] === 'https' ? 'wss' : 'ws';
  const wsOrigin = safeHost ? ` ${wsScheme}://${safeHost}` : '';
  res.setHeader('Content-Security-Policy', [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob:",
    "connect-src 'self' blob:" + wsOrigin + (accountConfig ? ' ' + authUrl : ''),
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'"
  ].join('; '));
  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// AgentMail delivery. The Svix signature is checked in agentmail.js against the
// raw body, so this route must never run a JSON parser first. A verified reply
// only gets the lobby status back: no socket event and no game state is touched.
app.post('/webhooks/agentmail', express.raw({ type: 'application/json' }), (req, res) => {
  MAIL.handleWebhook(req.body, req.headers, roomBrief)
    .then((out) => {
      log(out.status === 204 ? 'info' : 'warn', 'mail.webhook', {
        status: out.status, skipped: out.skipped || null, replied: !!out.replied, error: out.error || null
      });
      if (out.status === 204) return res.status(204).end();
      res.status(out.status).json({ ok: false, error: out.error });
    })
    .catch((err) => {
      log('error', 'mail.webhook', { status: 500, error: String((err && err.message) || err).slice(0, 120) });
      res.status(500).json({ ok: false, error: 'webhook_failed' });
    });
});

app.use((req, res, next) => {
  if (req.method !== 'GET' || req.headers.range || !/\bgzip\b/i.test(req.headers['accept-encoding'] || '')) return next();
  const url = (req.path || '').split('?')[0];
  if (!GZIP_TYPES.test(url)) return next();
  const file = resolveAsset(url);
  if (!file) return next(); // unsafe path: let express.static answer with a 404
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return next();
    const hit = gzCache.get(file);
    if (hit && hit.mtime === st.mtimeMs) return sendGzip(res, url, hit.body);
    fs.readFile(file, (e2, buf) => {
      if (e2) return next();
      const body = zlib.gzipSync(buf, { level: 6 });
      gzCache.set(file, { mtime: st.mtimeMs, body });
      sendGzip(res, url, body);
    });
  });
});
function sendGzip(res, url, body) {
  res.setHeader('Content-Encoding', 'gzip');
  res.setHeader('Vary', 'Accept-Encoding');
  res.setHeader('Content-Type', MIME[(url.match(/\.[a-z]+$/i) || [''])[0].toLowerCase()] || 'application/octet-stream');
  res.setHeader('Cache-Control', CROWNIX_DEV_CACHE ? 'no-store' : (cxFreshCode.test(url) ? 'no-cache' : 'public, max-age=3600'));
  res.setHeader('Content-Length', body.length);
  res.end(body);
}

app.get('/manifest.webmanifest', (req, res) => {
  res.type('application/manifest+json');
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(__dirname, 'public', 'manifest.webmanifest'));
});

if (CROWNIX_DEV_CACHE) {
  require('./tools/dev-engine')(app);
}
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h', setHeaders: noCacheShell }));
app.use('/shared', express.static(path.join(__dirname, 'shared'), { maxAge: '1h', setHeaders: noCacheShell }));

// Operational snapshot. It deliberately exposes counts only: no seed, no room
// code, no names, no client ids and no player ids can reach a monitoring probe.
function health() {
  return {
    ok: true, uptime: Math.round(process.uptime()),
    rooms: rooms.size, replays: replays.size, leagues: leagues.size,
    version: VERSION, flags: FLAGS.flags
  };
}
app.get('/health', (req, res) => { res.setHeader('Cache-Control', 'no-store'); res.json(health()); });
app.post('/wallet/verify',express.json({limit:'1kb'}),async(req,res)=>{
  res.set('Cache-Control','no-store');
  if(rateLimited({request:req},'recover',12))return res.sendStatus(429);
  const key=shop.account(req.body?.wallet);
  if(!guestDb||!key)return res.sendStatus(400);
  try{res.json({found:!!await guestDb.lookup(key)})}
  catch{res.sendStatus(503)}
});
app.get('/account-config', (req,res)=>res.set('Cache-Control','no-store').json({...accountConfig,cloud:!!cloud,persistent:!!guestDb}));
app.get('/healthz', (req, res) => res.json({ ok: true, rooms: rooms.size }));

const server = http.createServer(app);
// Only pages served by this server may open the game socket. A native client
// (tests, tools) sends no Origin header and is still allowed.
function sameOriginRequest(req, callback) {
  const origin = req.headers && req.headers.origin;
  if (!origin) return callback(null, true);
  try {
    const host = String((req.headers && req.headers.host) || '');
    callback(null, !!host && new URL(origin).host === host);
  } catch (e) { callback(null, false); }
}
const io = new Server(server, { pingInterval: 10000, pingTimeout: 8000, allowRequest: sameOriginRequest });

/* ---------- helpers ---------- */
const ack = (cb) => (typeof cb === 'function' ? cb : () => {});
const clean = (s, max) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, max);
const normCode = (c) => clean(c, 8).toUpperCase();
const seated = (r) => L.COLORS.filter((c) => r.players[c]);
const active = (r) => seated(r).filter((c) => !r.players[c].left);
const humans = (r) => active(r).filter((c) => !r.players[c].bot);
const automated = (p) => !!p && (p.bot || p.auto || !p.connected);

// Public summary for the mail agent: phase and counts only - never a name, a
// client id or anything a mailbox could replay into the game.
function roomBrief(code) {
  const r = rooms.get(code);
  if (!r) return null;
  const list = seated(r);
  return { phase: r.phase, players: list.length, ready: list.filter((c) => r.players[c].ready).length };
}

// Chat text: collapse whitespace, drop control chars and invisible bidi/zero-width characters (RTL spoofing), cap the length.
const cleanChat = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ')
  .replace(/[\u0000-\u001f\u007f<>\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').trim().slice(0, CHAT_MAX);
const newStats = () => ({ rolls: 0, sixes: 0, moves: 0, captures: 0, captured: 0 });
const votesOf = (r, voters) => voters.map((k) => r.votes[k]).filter((v) => E.ruleOf(v));

/* One JSON object per line. Callers pass an allowlist of safe fields only:
   never a seed, room code, name, client id, socket id or IP address. */
function log(level, event, fields) {
  const row = Object.assign({ ts: new Date().toISOString(), level, event, v: VERSION }, fields || {});
  const line = JSON.stringify(row) + '\n';
  if (level === 'warn' || level === 'error') process.stderr.write(line);
  else process.stdout.write(line);
}

/* ---------- abuse guards ---------- */
// Lightweight per-IP fixed-window limiter for the room endpoints. Chat has its own
// per-player throttle further down. Entries are pruned so the map cannot grow forever.
const RL_WINDOW = 60000;
const rlHits = new Map(); // "ip|action" -> { t, n }
function rateLimited(socket, action, max) {
  // socket.request.ip honours `trust proxy`; fall back to the raw TCP address.
  const ip = (socket && socket.request && socket.request.ip) ||
    (socket && socket.handshake && socket.handshake.address) || 'unknown';
  const key = ip + '|' + action;
  const now = Date.now();
  let b = rlHits.get(key);
  if (!b || now - b.t > RL_WINDOW) { b = { t: now, n: 0 }; rlHits.set(key, b); }
  b.n++;
  // One warning per IP/action/window: enough to spot abuse without flooding logs.
  if (b.n > max) {
    if (!b.warned) { b.warned = true; log('warn', 'rate.reject', { action }); }
    return true;
  }
  return false;
}
const rlPrune = setInterval(() => {
  const now = Date.now();
  rlHits.forEach((b, k) => { if (now - b.t > RL_WINDOW * 5) rlHits.delete(k); });
}, RL_WINDOW);
if (rlPrune.unref) rlPrune.unref();

function genCode() {
  let code;
  do {
    code = '';
    for (let i = 0; i < 5; i++) code += ALPHABET[crypto.randomInt(ALPHABET.length)];
  } while (rooms.has(code));
  return code;
}

function clientIdOf(d) {
  return d && typeof d.clientId === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(d.clientId) ? d.clientId : null;
}
function readProfile(d) {
  d = d || {};
  const avatar = d.avatar == null ? 0 : d.avatar;
  if (!Number.isInteger(avatar) || avatar < 0 || avatar >= AVATARS) return null;
  if (d.color != null && !L.COLORS.includes(d.color)) return null;
  const skin = C.cleanSkin(d.skin);
  if (!skin) return null;
  return { name: clean(d.name, 14), avatar, color: d.color || null, skin, clientId: clientIdOf(d) };
}

// Pass & play: every seat belongs to the same device. Seats carry a name and
// avatar only — colours follow the fixed board order, and every roll, move and
// capture is still decided here on the server.
function readLocalSeats(d) {
  if (!d || d.mode !== 'local') return null;
  const raw = Array.isArray(d.seats) ? d.seats : [];
  if (raw.length < 2 || raw.length > 4) return null;
  const seats = [];
  for (let i = 0; i < raw.length; i++) {
    const s = raw[i] || {};
    const avatar = s.avatar == null ? i : s.avatar;
    if (!Number.isInteger(avatar) || avatar < 0 || avatar >= AVATARS) return null;
    seats.push({ name: clean(s.name, 14) || 'Player ' + (i + 1), avatar });
  }
  return seats;
}

function echoDay() { return echoStats.get(E.dayKey()) || echoStats.set(E.dayKey(), { starts: 0, completes: 0, players: new Set() }).get(E.dayKey()); }
function markEchoStart(r) {
  if (r.mode !== 'echo' || r.echoKey !== 'daily') return;
  const s = echoDay();
  s.starts++;
  L.COLORS.forEach((c) => {
    const id = r.players[c] && r.players[c].clientId;
    if (!id) return;
    s.players.add(id);
    if (!echoSeen.has(id)) echoSeen.set(id, new Set());
    echoSeen.get(id).add(E.dayKey());
  });
}
function echoMetrics() {
  let active = 0, returned = 0;
  echoSeen.forEach((days) => {
    days.forEach((day) => {
      if (!days.has(E.prevDayKey(day))) return;
      active++; returned++;
    });
  });
  let totalActive = 0;
  echoSeen.forEach((days) => { totalActive += days.size; });
  const s = echoStats.get(E.dayKey()) || { starts: 0, completes: 0 };
  const pct = (a, b) => b ? Math.round((a / b) * 100) : 0;
  return {
    daily: { starts: s.starts, completes: s.completes, completion: pct(s.completes, s.starts) },
    returning: { players: totalActive, returned: returned, rate: pct(returned, totalActive) }
  };
}

// Keep the Echo side maps bounded. Keys use `daily-YYYY-MM-DD` / `week-YYYY-MM-DD`;
// an unparsable key is treated as old rather than kept forever.
function dayTime(key) {
  const iso = String(key || '').slice(String(key || '').indexOf('-') + 1);
  const t = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? Date.parse(iso + 'T00:00:00Z') : 0;
  return Number.isFinite(t) ? t : 0;
}
function lastSeen(days) {
  let t = 0;
  days.forEach((day) => { const d = dayTime(day); if (d > t) t = d; });
  return t;
}
function replayTime(rec) {
  return rec && rec.actions && rec.actions.length && rec.actions[rec.actions.length - 1]
    ? Number(rec.actions[rec.actions.length - 1].t) || 0 : 0;
}
function pruneEcho() {
  const now = Date.now();
  let removed = 0;
  replays.forEach((rec, code) => {
    const t = replayTime(rec);
    if (!t || now - t > RETENTION.replay) { replays.delete(code); removed++; }
  });
  if (replays.size > LIMITS.replays) {
    const oldest = Array.from(replays.entries())
      .sort((a, b) => replayTime(a[1]) - replayTime(b[1]))
      .slice(0, replays.size - LIMITS.replays);
    oldest.forEach(([code]) => { replays.delete(code); removed++; });
  }
  leagues.forEach((rows, key) => {
    const kept = rows.filter((row) => now - (Number(row && row.t) || 0) <= RETENTION.league);
    if (kept.length) leagues.set(key, kept);
    else { leagues.delete(key); removed++; }
  });
  while (leagues.size > LIMITS.leagueKeys) { leagues.delete(leagues.keys().next().value); removed++; }
  echoStats.forEach((s, key) => {
    if (now - dayTime(key) > RETENTION.history) { echoStats.delete(key); removed++; }
  });
  echoSeen.forEach((days, id) => {
    days.forEach((day) => { if (now - dayTime(day) > RETENTION.history) days.delete(day); });
    if (!days.size) { echoSeen.delete(id); removed++; }
  });
  if (echoSeen.size > LIMITS.clients) {
    const oldest = Array.from(echoSeen.entries())
      .sort((a, b) => lastSeen(a[1]) - lastSeen(b[1]))
      .slice(0, echoSeen.size - LIMITS.clients);
    oldest.forEach(([id]) => { echoSeen.delete(id); removed++; });
  }
  if (removed) log('info', 'echo.prune', { removed });
  return removed;
}
const echoPrune = setInterval(pruneEcho, FAST ? 30000 : 60 * 60 * 1000);
echoPrune.unref();

// Echo modes are cosmetic opt-ins. The daily/weekly seed is derived on the
// server so every client races the exact same dice, regardless of local clock.
const ECHO_KEYS = ['daily', 'ghost', 'weekly'];
function readEchoMode(d) {
  d = d || {};
  const mode = d.mode === 'echo' ? 'echo' : 'classic';
  if (mode === 'classic') return { mode: 'classic', key: 'classic' };
  const key = ECHO_KEYS.includes(d.echoKey) ? d.echoKey : 'ghost';
  const stamp = key === 'weekly' ? E.weekKey() : key === 'daily' ? E.dayKey() : 'ghost';
  const seed = key === 'ghost' ? 'ghost-' + crypto.randomBytes(6).toString('hex') : stamp;
  return {
    mode: 'echo', key, seed, stamp,
    seedHash: E.seedHash(seed, { room: null, key, stamp, stream: key === 'weekly' ? 'weekly' : key === 'daily' ? 'daily' : 'ghost' }),
    stream: key === 'weekly' ? 'weekly' : key === 'daily' ? 'daily' : 'ghost'
  };
}

const portraits=new WeakMap();
function attachCard(p,socket){
  const card=socket.data.card;
  if(!card)return;
  p.name=card.name;
  p.card=card;
  portraits.set(p,socket.data.photo);
}
function cardChanged(socket){
  for(const [ctx,send] of [[ctxOf(socket),broadcast],[battleCtx(socket),broadcastBattle]]){
    if(!ctx||ctx.r.local||ctx.p.card?.id!==socket.data.card.id)continue;
    if(JSON.stringify(ctx.p.card)===JSON.stringify(socket.data.card))continue;
    attachCard(ctx.p,socket);
    send(ctx.r);
  }
}
function visibleSkin(p){
  const data=io.sockets.sockets.get(p.sid||p.socketId)?.data;
  const skin={...p.skin};
  delete skin.dragonRider;delete skin.dragonSword;delete skin.dragonShield;delete skin.dragonEntrance;delete skin.dragonVictory;
  if(!p.bot&&!p.isBot){
    if(data?.livery&&data.livery!=='standard')skin.livery=data.livery;
    if(data?.dragonRider)skin.dragonRider=true;
    if(data?.dragonSword)skin.dragonSword=true;
    if(data?.dragonEntrance)skin.dragonEntrance=true;
    if(data?.dragonVictory)skin.dragonVictory=true;
    if(data?.dragonShield)skin.dragonShield=true;
  }
  return skin;
}
function publicState(r) {
  return {
    publicMatch:!!r.publicMatch,scene:r.scene||null,memoryMs:r.memoryMs,code: r.code, local: !!r.local, phase: r.phase, host: r.host, turn: r.turn, dice: r.dice,
    presentationId:r.presentationId,opening:Date.now()-r.presentationStart<3500,
    rollId: r.rollId, legal: r.legal, winner: r.winner, action: r.action,
    settings: r.settings, turnMs: r.settings.timer * UNIT, deadline: r.deadline, now: Date.now(),
    echo: {
      mode: r.mode, key: r.echoKey, title: r.title, seedHash: r.seedHash, rules: r.rules.slice(),
      votes: Object.assign({}, r.votes), ghostColors: L.COLORS.filter((c) => r.players[c] && r.players[c].ghost),
      replay: !!replays.get(r.code), week: r.echoKey === 'weekly' ? E.weekKey() : E.dayKey()
    },
    players: L.COLORS.map((c) => {
      const p = r.players[c];
      if (!p) return null;
      return {
        color: c, name: p.name, avatar: p.avatar, card:p.card, skin: visibleSkin(p), bot: !!p.bot, ghost: !!p.ghost, auto: !!p.auto,
        connected: p.bot ? true : p.connected, left: !!p.left,
        ready: c === r.host || p.ready, tokens: p.tokens,
        done: p.tokens.filter((x) => x === L.FINISH).length, stats: p.stats
      };
    })
  };
}

function broadcast(r) { r.last = Date.now(); M.prepare(r);io.to(r.code).emit('room:state', publicState(r)); M.notify(io,r); }
function sync(r) { schedule(r); broadcast(r); } // (re)arm timers first so the deadline is part of the state
function notice(r, key, p) { io.to(r.code).emit('room:notice', { key, name: p ? p.name : '', color: p ? p.color : null, bot: !!(p && p.bot) }); }
function setAction(r, a) {
  r.actionId++;
  r.action = Object.assign({ id: r.actionId }, a);
  // Every game — classic included — gets a sealed replay. Echo games additionally
  // commit to a seed before the first roll and reveal it only once the game ends.
  if (r.replay && (r.phase !== 'ended' || a.type === 'win')) {
    const rec = Object.assign({}, a, { t: Date.now() });
    if (rec.type === 'move' || rec.type === 'capture' || rec.type === 'finish' || rec.type === 'win') {
      rec.c = a.color;
      rec.i = a.token;
      rec.captures = (a.captured || []).map((x) => ({ c: x.color, i: x.token, from: x.from }));
    }
    r.replay.actions.push(rec);
    if (r.replay.actions.length > 1200) r.replay.actions.shift(); // bounded memory
  }
}

function clearTimer(r) {
  if (r.timer) clearTimeout(r.timer);
  r.timer = null;
  r.timerKind = null;
  r.deadline = null;

  if(r.local){
    r.cxTimerCallback=null;
    r.cxTimerDue=null;
  }
}
function setTimer(r, kind, ms, fn) {
  if (r.timer) clearTimeout(r.timer);
  r.timerKind = kind;

  if(r.local){
    r.cxTimerCallback=fn;
    r.cxTimerDue=Date.now()+ms;
  }

  r.timer = setTimeout(() => {
    r.timer = null;
    r.timerKind = null;
    r.deadline = null;

    if(r.local){
      r.cxTimerCallback=null;
      r.cxTimerDue=null;
    }

    fn();
  }, ms);
}

/* CX_MATCH_RETENTION_111452 */
const CX_LOCAL_RETENTION_MS = FAST
  ? 3000
  : 30 * 60 * 1000;

/* CX_SMART_SUSPENSION_1114855 */

function cxLocalSuspended(r){
  return !!(r.local && r.cxDisconnectedAt);
}

function cxSuspendLocal(r){
  if(!r.local || r.cxPause)return;

  const now=Date.now();

  r.cxPause={
    at:now,
    timerRemaining:r.timer && r.cxTimerDue!=null
      ?Math.max(0,r.cxTimerDue-now):null,
    deadline:r.deadline
      ?Math.max(0,r.deadline-now):null,
    memoryEnd:r.memory?.clockEnd
      ?Math.max(0,r.memory.clockEnd-now):null,
    scene:r.scene
      ?Math.max(0,r.scene.until-now):null
  };

  if(r.game){
    clearTimeout(r.memoryClock);
    r.memoryClock=null;
  }

  clearTimeout(r.sceneTimer);

  if(!r.game && r.timer){
    clearTimeout(r.timer);
    r.timer=null;

    // Preserve timer kind and callback for recovery.
  }
}

function cxResumeLocal(r){
  if(!r.local || !r.cxPause)return;

  const saved=r.cxPause;
  const now=Date.now();

  delete r.cxPause;

  if(saved.deadline!==null){
    r.deadline=now+saved.deadline;
  }

  if(r.memory && saved.memoryEnd!==null){
    r.memory.clockEnd=now+saved.memoryEnd;
  }

  if(r.scene && saved.scene!==null){
    const id=r.scene.id;

    r.scene.until=now+saved.scene;

    r.sceneTimer=setTimeout(()=>{
      if(r.game)finishBattleScene(r,id);
      else finishClassicScene(r,id);
    },saved.scene);
  }

  if(!r.game && r.cxTimerCallback){
    const callback=r.cxTimerCallback;
    const kind=r.timerKind;

    if(kind && saved.timerRemaining!=null){
      setTimer(r,kind,saved.timerRemaining,callback);
    }
  }
}

function destroyRoom(r) {
  clearTimer(r);clearTimeout(r.sceneTimer);
  seated(r).forEach((c) => clearTimeout(r.players[c].dropTimer));
  rooms.delete(r.code);
  // Keep a short tail of replays so a just-finished room can still be inspected,
  // but never let the map grow without bound on a long-running server.
  if (replays.size > 200) replays.delete(replays.keys().next().value);
}

function newRoom() {
  return {
    code: genCode(), players: {}, host: null, phase: 'lobby', turn: null, dice: null, legal: [],
    rollId: 0, actionId: 0, action: null, sixes: 0, winner: null, last: Date.now(),
    timer: null, timerKind: null, timerKey: null, deadline: null,
    settings: { timer: DEFAULT_TIMER, bonusCapture: true, bonusHome: true, chat: true, botLevel: 'normal' },
    chatLog: [], chatSeq: 0,
    mode: 'classic', echoKey: 'classic', seed: null, seedHash: null, stream: null, local: false,
    rules: [], votes: {}, replay: null, firstRoll: {}, title: null
  };
}

function mkPlayer(color, name, avatar, sid, bot, skin, ghost, clientId) {
  return {
    pid: crypto.randomBytes(12).toString('hex'), sid, color, name: name || 'Player', avatar, skin: skin || C.cleanSkin(null),
    ready: !!bot, connected: true, bot: !!bot, ghost: !!ghost, auto: false, strikes: 0, clientId: clientId || null,
    tokens: [-1, -1, -1, -1], left: false, dropTimer: null, lastEmoji: 0, starUsed: false, safeTurnUsed: false, stats: newStats()
  };
}

function addPlayer(r, socket, prof, color) {
  const p = mkPlayer(color, prof.name, prof.avatar, socket.id, false, prof.skin, false, prof.clientId);
  if(!r.local)attachCard(p,socket);
  r.players[color] = p;
  socket.data.code = r.code;
  socket.data.color = color;
  socket.join(r.code);
  return p;
}

function ctxOf(socket) {
  const r = rooms.get(socket.data.code);
  const p = r && r.players[socket.data.color];
  if (!p || p.sid !== socket.id) return null;
  return { r, p };
}

/* ---------- game flow ---------- */
function nextColor(r, from) {
  const i = L.COLORS.indexOf(from);
  for (let k = 1; k <= 4; k++) {
    const c = L.COLORS[(i + k) % 4];
    if (r.players[c] && !r.players[c].left) return c;
  }
  return from;
}

function advance(r) {
  r.turn = nextColor(r, r.turn);
  r.dice = null; r.legal = []; r.sixes = 0;
}

// Echo games share one deterministic dice stream. Classic games keep the
// original crypto.randomInt path untouched.
function dieStream(r) {
  if (!r.dieRng) r.dieRng = E.rng(r.seed, r.stream || 'dice');
  return r.dieRng.die();
}
function rollDie(r) { return r.mode === 'echo' ? dieStream(r) : 1 + crypto.randomInt(6); }

function startGame(r) {
  clearTimer(r);clearTimeout(r.sceneTimer);r.scene=null;
  seated(r).forEach((c) => {
    const p = r.players[c];
    p.tokens = [-1, -1, -1, -1]; p.auto = false; p.strikes = 0; p.starUsed = false; p.safeTurnUsed = false; p.stats = newStats();
  });
  const order = active(r);
  r.phase = 'playing';
  r.presentationId=crypto.randomUUID();r.presentationStart=Date.now();
  M.begin(r);
  r.turn = r.memory?order[0]:order[r.mode === 'echo' ? E.rng(r.seed, 'order').int(order.length) : crypto.randomInt(order.length)];
  r.dice = null; r.legal = []; r.sixes = 0; r.winner = null; r.rollId = 0; r.timerKey = null;
  r.dieRng = null; r.firstRoll = {};
  if (r.mode === 'echo') {
    const meta = { room: r.code, key: r.echoKey, stamp: r.stamp, stream: r.stream };
    r.seedHash = E.seedHash(r.seed, meta); // committed before the first roll
    r.replay = E.base(meta);
    r.replay.mode = 'echo';
    r.replay.seedHash = r.seedHash;
    r.replay.rules = r.rules.slice();
    r.replay.players = order.map((c) => ({ c, name: r.players[c].name, kind: r.players[c].ghost ? 'ghost' : r.players[c].bot ? 'bot' : 'human' }));
  } else {
    r.replay = E.base({ room: r.code, key: 'classic' });
    r.replay.players = order.map((c) => ({ c, name: r.players[c].name, kind: r.players[c].bot ? 'bot' : 'human' }));
  }
  setAction(r, { type: 'start', color: r.turn });
  markEchoStart(r);
  if (r.mode === 'echo') log('info', 'echo.start', { key: r.echoKey, players: order.length, rules: r.rules.slice() });
  sync(r);
}

function passTurn(r) {
  if (r.phase !== 'playing') return;
  advance(r);
  setAction(r, { type: 'turn', color: r.turn });
  sync(r);
}

function applyClassicMemory(r,p,result){
  if(result.outcome==='success')return doRoll(r,p,result.value);
  clearTimer(r);r.rollId++;passTurn(r);
}
function doRoll(r, p, value) {
  clearTimer(r);
  const n = r.memory?value:rollDie(r);
  r.firstRoll[p.color] = (r.firstRoll[p.color] || 0) + 1;
  r.rollId++;
  r.dice = n;
  r.sixes = !r.memory && n === 6 ? r.sixes + 1 : 0;
  p.stats.rolls++;
  if (n === 6) p.stats.sixes++;
  // Consecutive sixes always forfeit the turn after three. Echo house rules
  // never shorten the classic turn, they only change the post-move bonus.
  if (n === 6 && r.sixes >= 3) { // consecutive sixes forfeit the turn
    r.legal = []; r.sixes = 0;
    setAction(r, { type: 'triple', color: p.color, dice: n });
    setTimer(r, 'pass', T.pass + 300, () => passTurn(r));
    broadcast(r);
    return;
  }
  r.legal = L.legalMoves(p.tokens, n);
  if (!r.legal.length) {
    setAction(r, { type: 'nomove', color: p.color, dice: n });
    setTimer(r, 'pass', T.pass, () => passTurn(r));
    broadcast(r);
    return;
  }
  setAction(r, { type: 'roll', color: p.color, dice: n });
  sync(r);
}

function doMove(r, p, ti) {
  clearTimer(r);
  const roll = r.dice;
  let effRoll = roll;

  // Echo house rules resolve on the server through the same helpers the
  // replay verifier uses. Nothing here can be triggered by a cosmetic event.
  const plan = E.movePlan({
    mode: r.mode, rules: r.rules, from: p.tokens[ti], roll: roll, starUsed: p.starUsed
  });
  p.starUsed = plan.starUsed;
  effRoll = plan.effRoll;
  const res = L.moveToken(r.players, p.color, ti, effRoll);
  let captured = res.captured.map((c) => ({ color: c.color, token: c.token, from: c.from }));
  if (r.mode === 'echo' && r.rules.includes('capture-base')) {
    // Roadmap rule: a prisoner goes back to its base, not to the home lane or
    // a fresh start cell. Explicit even though the shared move already does it.
    captured.forEach((c) => {
      const target = r.players[c.color];
      if (target) target.tokens[c.token] = -1;
    });
  }
  r.dice = null; r.legal = [];
  const victims = captured.map((c) => ({ color: c.color, token: c.token }));
  p.stats.moves++;
  p.stats.captures += victims.length;
  r.memory?.recordMove(p.color,res.from,res.to,victims.length);
  captured.forEach((c) => { r.players[c.color].stats.captured++; });
  if (p.tokens.every((x) => x === L.FINISH)) {
    r.phase = 'ended'; r.winner = p.color;
    setAction(r, { type: 'win', color: p.color, token: ti, from: res.from, to: res.to, captured, dice: roll });
    sealGame(r, p);
    if(!r.local)shop.reward(io,r.action,Object.values(r.players),r.winner,r.memory);
    sync(r);
    return;
  }
  const bonus = E.bonusPlan({
    mode: r.mode, rules: r.rules, color: p.color, roll: roll, to: res.to,
    sixes: p.stats.sixes, safeTurnUsed: p.safeTurnUsed
  });
  p.safeTurnUsed = bonus.safeTurnUsed;
  const extra = !bonus.firstSixBlocked &&
    ((!r.memory && roll === 6) || (victims.length > 0 && r.settings.bonusCapture) ||
      (res.finished && r.settings.bonusHome) || bonus.safeBonus);
  const type = victims.length ? 'capture' : res.finished ? 'finish' : 'move';
  setAction(r, { type, color: p.color, token: ti, from: res.from, to: res.to, captured, dice: roll, bonus: extra });
  if (!extra) advance(r);
  if(r.memory&&victims.length){
    // The next turn has no deadline until the capture playback is finished.
    const id=r.memory.matchId+':'+r.action.id;
    r.scene={id,until:Date.now()+16000};
    r.sceneTimer=setTimeout(()=>finishClassicScene(r,id),16000);
  }
  sync(r);
}

/* Reveal the seed only after the last move, seal the recording, and publish the
   run to the weekly/daily board. A forged replay can never enter the league. */
function sealGame(r, p) {
  if (!r.replay) return;
  if (r.mode === 'echo') r.replay.seed = r.seed;
  r.replay.winner = p ? p.color : r.winner;
  E.seal(r.replay);
  // A replay that fails its own checks is discarded: it can never reach a
  // leaderboard or a story card, even though the live game already finished.
  if (!E.valid(r.replay) || !E.verifySeed(r.replay)) {
    if (r.mode === 'echo') log('warn', 'echo.verify_fail', { key: r.echoKey, rules: r.rules.slice() });
    return;
  }
  replays.set(r.code, r.replay);
  const title = E.roomTitle(r.replay);
  if (r.mode === 'echo' && title) r.title = title;
  if (r.mode === 'echo') log('info', 'echo.end', { key: r.echoKey, verified: true, rules: r.rules.slice(), title: title || null });
  const key = r.echoKey === 'weekly' ? E.weekKey() : r.echoKey === 'daily' ? E.dayKey() : 'ghost';
  if (r.mode === 'echo' && r.echoKey === 'daily') echoDay().completes++;
  if (key === 'ghost') return; // ghost races are practice, not ranked
  const row = {
    code: r.code, color: p.color, name: p.name,
    score: E.leagueScore(r.replay, p.color),
    steps: E.score(r.replay, p.color),
    duration: E.highlight(r.replay, p.color).duration,
    checksum: r.replay.checksum, rules: r.rules.slice(), title: r.title, t: Date.now()
  };
  const board = leagues.get(key) || [];
  board.push(row);
  board.sort((x, y) => y.score - x.score || x.duration - y.duration);
  leagues.set(key, board.slice(0, 20));
  if (leagues.size > 40) leagues.delete(leagues.keys().next().value);
}

// Number of opponent tokens that could hit a (non-safe) track cell on their next roll.
function danger(r, color, pos) {
  if (pos < 0 || pos > L.LAST_TRACK) return 0;
  const idx = L.trackIndex(color, pos);
  if (L.SAFE.has(idx)) return 0;
  let n = 0;
  L.COLORS.forEach((c) => {
    const q = r.players[c];
    if (c === color || !q || q.left) return;
    q.tokens.forEach((tp) => {
      if (tp < 0 || tp > L.LAST_TRACK) return;
      const d = (idx - L.trackIndex(c, tp) + L.TRACK_LEN) % L.TRACK_LEN;
      if (d >= 1 && d <= 6) n++;
    });
  });
  return n;
}

// Bot difficulty (Stage 11). Host-selectable per room; auto-pilot and timed-out
// turns keep using the room level so a table never mixes two brains.
const BOT_LEVELS = ['easy', 'normal', 'hard'];

// Heuristic used by bots, auto-pilot and timed-out turns.
function bestMove(r, p) {
  const level = BOT_LEVELS.indexOf(r.settings.botLevel) >= 0 ? r.settings.botLevel : 'normal';
  // Easy seats play a legal move at random: they still take captures and finish
  // when the dice hand it to them, but they never plan ahead.
  if (level === 'easy') return r.legal[crypto.randomInt(r.legal.length)];
  let best = r.legal[0], bestScore = -Infinity;
  r.legal.forEach((ti) => {
    const from = p.tokens[ti], to = from === -1 ? 0 : from + r.dice;
    let s = to;
    if (L.captureTargets(r.players, p.color, to).length) s += 100;
    if (to === L.FINISH) s += 90;
    if (from === -1) s += 50;
    if (to <= L.LAST_TRACK && L.SAFE.has(L.trackIndex(p.color, to))) s += 15;
    if (to > L.LAST_TRACK) s += 25;
    s += 6 * (danger(r, p.color, from) - danger(r, p.color, to));
    if (level === 'hard') {
      // Hard seats also pay for exposure on the landing tile and leave the base sooner.
      s -= 10 * danger(r, p.color, to);
      if (from === -1) s += 25;
    }
    if (s > bestScore) { bestScore = s; best = ti; }
  });
  return best;
}

function autoStep(r) {
  const q = r.players[r.turn];
  if (r.phase !== 'playing' || !q) return;
  if(r.memory&&r.dice===null)return applyClassicMemory(r,q,M.auto(r,q.color));
  if (r.dice === null) doRoll(r, q);
  else if (r.legal.length) doMove(r, q, bestMove(r, q));
}

function finishClassicScene(r,id){
  if(r.scene?.id!==id)return;
  clearTimeout(r.sceneTimer);r.scene=null;
  if(rooms.get(r.code)!==r||r.phase!=='playing')return;
  r.memory.clockTurn=null;r.timerKey=null;
  sync(r);
}

// Keeps the game moving: plays for bots / disconnected / idle players and runs the turn timer.
function schedule(r) {
  if(cxLocalSuspended(r))return;
  if (r.phase !== 'playing' || r.timerKind === 'pass' || r.scene) return;
  if (r.local && !r.memory) return;
  M.prepare(r);
  const p = r.players[r.turn];
  if (!p) return;
  if (!(r.dice === null || r.legal.length > 0)) return;
  const key = r.turn + '|' + r.rollId + '|' + (r.dice === null ? 0 : 1) + '|' + (automated(p) ? 'a' : 'h') + '|' + r.settings.timer;
  if (r.timerKey === key && r.timer) return;
  clearTimer(r);
  r.timerKey = key;
  if (automated(p)) {
    const quick = p.bot || p.auto;
    const delay = r.dice === null ? (quick ? T.botRoll : T.autoRoll) : (quick ? T.botMove : T.autoMove);
    setTimer(r, 'auto', delay, () => {
      const q = r.players[r.turn];
      if (r.phase === 'playing' && q && automated(q)) autoStep(r);
    });
  } else if (r.settings.timer > 0) {
    let ms = r.settings.timer * UNIT;
    if(r.memory){
      // Share the deadline across card choice, movement and reconnection.
      const m=r.memory, now=Date.now();
      if(m.clockTurn!==m.turnId){
        m.clockTurn=m.turnId;
        const initial=m.view(r.turn);
        // CX_P08R2_READY_GATE
        const loading=initial.cycleId===1 &&
          initial.phase==='INITIALIZE';
        m.clockEnd=now+(loading?30000:
          r.settings.timer*1000+initial.remaining);
      }
      ms=Math.max(0,m.clockEnd-now);
    }
    setTimer(r, 'turn', ms, () => {
      const q = r.players[r.turn];
      if (r.phase !== 'playing' || !q || automated(q)) return;
      if(r.local)return autoStep(r);
      q.strikes++;
      q.auto = false; // CX_P07_CLASSIC_R2
      autoStep(r);
    });
    r.deadline = Date.now() + ms;
  }
}

/* ---------- membership ---------- */
function pickHost(r) {
  const list = humans(r);
  r.host = list.find((c) => r.players[c].connected) || list[0] || null;
}

function removeSeat(r, p, key) {
  clearTimeout(p.dropTimer);
  if (r.phase === 'playing') {
    p.left = true; p.connected = false; p.sid = null;
    p.tokens = [-1, -1, -1, -1];
  } else {
    delete r.players[p.color];
  }
  if (!humans(r).length) { destroyRoom(r); return; }
  if (!r.players[r.host] || r.players[r.host].left || r.host === p.color) pickHost(r);
  notice(r, key || 'left', p);
  if (r.phase === 'playing') {
    const list = active(r);
    if (list.length === 1) {
      clearTimer(r);
      r.phase = 'ended'; r.winner = list[0]; r.dice = null; r.legal = [];
      setAction(r, { type: 'win', color: list[0], forfeit: true });
    } else if (r.turn === p.color) {
      clearTimer(r);
      advance(r);
      setAction(r, { type: 'turn', color: r.turn });
    }
  }
  sync(r);
}

function leaveCurrent(socket) {
  cancelMatch(socket);
  const c = ctxOf(socket);
  socket.data.code = null; socket.data.color = null;
  if (!c) return;
  socket.leave(c.r.code);
  // Leaving a shared device ends the whole hotseat match: no seat is left behind.
  if (c.r.local) { destroyRoom(c.r); return; }
  removeSeat(c.r, c.p, 'left');
}

function hostCtx(socket, cb, phase) {
  const c = ctxOf(socket);
  if (!c) { cb({ ok: false, error: 'NOT_IN_ROOM' }); return null; }
  if (phase && c.r.phase !== phase) { cb({ ok: false, error: 'BAD_STATE' }); return null; }
  if (c.r.host !== c.p.color) { cb({ ok: false, error: 'NOT_HOST' }); return null; }
  return c;
}

// Messages a given player may see: public ones, plus private ones they sent or received.
function chatHistoryFor(r, p) {
  return r.chatLog.filter((e) => !e.toPid || e.fromPid === p.pid || e.toPid === p.pid).map((e) => e.m);
}

/* ---------- sockets ---------- */
/* ---------- Battle Arena rooms (Slice B) ---------- */
function genBattleCode() { let c; do { c = ''; for (let i = 0; i < 5; i++) c += ALPHABET[Math.floor(Math.random() * ALPHABET.length)]; } while (battleRooms.has(c)); return c; }
function genBattlePid() { return crypto.randomBytes(8).toString('hex'); }
function battleCtx(socket) {
  const code = socket.data.battleCode;
  const r = code ? battleRooms.get(code) : null;
  if (!r) return null;
  const color = socket.data.battleColor;
  const p = r.players[color];
  if (!p || p.pid !== socket.data.battlePid || p.socketId !== socket.id) return null;
  return { r: r, p: p, color: color };
}
function leaveBattleCurrent(socket) {
  cancelMatch(socket);
  const code = socket.data.battleCode;
  if (!code) return;
  const r = battleRooms.get(code);
  if (r) {
    const color = socket.data.battleColor;
    const p = r.players[color];
    if (p && p.socketId === socket.id) {
      p.connected = false; p.socketId = null;
      if (!r.started) { delete r.players[color]; r.colors = r.colors.filter((c) => c !== color); if (r.host === color) r.host = r.colors[0] || null; }
    }
  }
  socket.data.battleCode = null; socket.data.battleColor = null; socket.data.battlePid = null;
  try { socket.leave('battle:' + code); } catch (e) { /* ignore */ }
}
function battlePublicState(r) {
  const players = r.colors.map(function (c) {
    const p = r.players[c];
    return p ? { color: c, name: p.name, avatar: p.avatar, card:p.card, skin: visibleSkin(p), bot: !!p.isBot, difficulty:p.difficulty, ready: p.ready, connected: p.connected } : null;
  });
  return {presentationId:r.presentationId,opening:Date.now()-r.presentationStart<3500, publicMatch:!!r.publicMatch,scene:r.scene?{...r.scene,remaining:Math.max(0,r.scene.until-Date.now())}:null,memoryMs:r.memoryMs,code: r.code, mode: 'battle', local:!!r.local,timer:r.timer||0,deadline:r.deadline||0,players: players, started: r.started, host: r.host, game: r.game ? B.clone(r.game) : null, version: r.version };
}
function hasBots(r) { return !!(r && r.colors && r.colors.some(function (c) { return r.players[c] && r.players[c].isBot; })); }
// If the host leaves, a connected human takes the room so a rematch stays possible.
function battlePickHost(r) {
  if(r.local)return;
  if (r.host && r.players[r.host] && !r.players[r.host].isBot && r.players[r.host].connected) return;
  const next = (r.colors || []).find(function (c) {
    const q = r.players[c];
    return q && q.connected && !q.isBot;
  });
  if (next) r.host = next;
}
function scheduleBotIfNeeded(r) {
  if (!r || r.local || !r.started || !r.game || r.botRunning || r.scene) return;
  if (r.game.winner) return;
  const color = B.currentColor(r.game);
  const p = r.players[color];
  // Bots play at once. A disconnected or idle human is played for, so the
  // table never freezes waiting for a seat that is not there.
  const auto = r.autoColor === color;
  if (!p || (!p.isBot && p.connected && !auto)) return;
  r.botRunning = true;
  setTimeout(function () { runBotStep(r, color); }, 700);
}
function runBotStep(r, color) {
  try {
    if(r.scene){r.botRunning=false;return;}
    if (!r.started || !r.game || B.currentColor(r.game) !== color) { r.botRunning = false; scheduleBotIfNeeded(r); return; }
    const g = r.game;
    // The seat came back online, so the auto-pilot stops at once.
    const seat = r.players[color];
    if (seat && !seat.isBot && seat.connected && r.autoColor !== color) { r.botRunning = false; return; }
    const diff = (r.players[color] && r.players[color].difficulty) || 'normal';
    if (g.turnPhase === 'roll') {
      // Power-ups are played at the start of the turn, before the roll.
      if (!g.turnActionUsed) {
        const pw = B.botChoosePowerup(g, color, diff);
        if (pw) {
          const used=B.usePowerup(g, color, pw.kind, pw, 'bot-pw-' + g.version);
          if(used.ok){
            broadcastBattle(r);
            if(r.scene)r.botRunning=false;else setTimeout(function () { runBotStep(r, color); }, 450);
            return;
          }
        }
      }
      if(r.memory){
        const result=M.auto(r,color);
        r.botRunning=false;
        applyBattleMemory(r,color,result);
        return;
      }
      const roll = crypto.randomInt(1, 7);
      const res = B.rollDice(g, color, roll, 'bot-roll-' + g.version);
      if (res.ok) broadcastBattle(r);
      setTimeout(function () { runBotStep(r, color); }, 500);
      return;
    }
    if (g.turnPhase === 'move') {
      const piece = B.botChooseMove(g, color, diff);
      if (piece == null) {
        B.endTurn(g, color, 'bot-end-' + g.version);
        broadcastBattle(r);
        r.botRunning = false;
        scheduleBotIfNeeded(r);
        return;
      }
      const mv = B.movePiece(g, color, piece, 'bot-move-' + g.version);
      if (mv.ok) broadcastBattle(r);
      if(r.scene)r.botRunning=false;else setTimeout(function () { runBotStep(r, color); }, 500);
      return;
    }
    if (g.turnPhase === 'collect') {
      try { B.skipCollect(g, color, 'bot-skip-' + g.version); } catch (e) {}
      broadcastBattle(r);
      setTimeout(function () { runBotStep(r, color); }, 400);
      return;
    }
    r.botRunning = false;
    scheduleBotIfNeeded(r);
  } catch (e) {
    console.error('bot step error', e);
    r.botRunning = false;
  }
}
function applyBattleMemory(r,color,result){
  const g=r.game;
  if(result.outcome==='success')B.rollDice(g,color,result.value);
  else {
    B.endTurn(g,color);
    g.event={type:'memory-pass',color};
  }
  broadcastBattle(r);
}
// Resolve expired card and move phases without waiting for the idle sweep.
function armMemoryClock(r){
  if(cxLocalSuspended(r))return;
  clearTimeout(r.memoryClock);
  if(!r.memory||r.scene||!r.deadline||r.game.winner)return;
  const color=B.currentColor(r.game);
  if(r.players[color]?.isBot)return;
  r.memoryClock=setTimeout(()=>{
    if(battleRooms.get(r.code)!==r||r.game.winner||r.botRunning)return;
    if(Date.now()<r.deadline)return armMemoryClock(r);
    if(r.game.turnPhase==='roll')return applyBattleMemory(r,color,M.auto(r,color));
    const piece=r.game.turnPhase==="move"?B.botChooseMove(r.game,color,"normal"):null;
    if(piece==null||!B.movePiece(r.game,color,piece).ok)B.endTurn(r.game,color);
    broadcastBattle(r);
  },Math.max(0,r.deadline-Date.now()));
}
// The authoritative scene lock has a bounded fallback for absent clients.
function finishBattleScene(r,id){
  if(r.scene?.id!==id)return;
  clearTimeout(r.sceneTimer);r.scene=null;
  if(battleRooms.get(r.code)!==r||!r.game||r.game.winner)return;
  r.clockPhase=null;
  broadcastBattle(r);
  io.to('battle:'+r.code).emit('battle:clock',{code:r.code,id,deadline:r.deadline});
}
function reserveScene(r){
  const g=r.game,id=g.matchId+':'+g.version;
  if(id===r.sceneVersion)return;
  r.sceneVersion=id;
  const e=g.event;
  const duration=e?.type==='move'?((e.captured.length||e.held?.length)?6500:3000):
    e?.type==='power'?(e.kind==='spear'||e.kind==='bow'?2300:1600):0;
  if(!duration)return;
  r.scene={id,until:Date.now()+duration};
  r.sceneTimer=setTimeout(()=>finishBattleScene(r,id),duration);
}
function broadcastBattle(r) {
  if(cxLocalSuspended(r))return;
  M.prepare(r);
  if(r.game&&!r.game.matchId)r.game.matchId=crypto.randomUUID();
  if(r.game&&r.presentationId!==r.game.matchId){r.presentationId=r.game.matchId;r.presentationStart=Date.now()}
  if(!r.local&&r.game?.winner)shop.reward(io,r.game,Object.values(r.players),r.game.winner,r.memory);
  battlePickHost(r);
  r.version = (r.version || 0) + 1;
  r.lastActive = Date.now();
  if(r.timer&&r.game&&!r.game.winner){
    const phase=r.memory?r.memory.matchId+'-'+r.memory.turnId:r.game.round+'-'+B.currentColor(r.game);
    if(r.memory)reserveScene(r);
    if(r.scene){r.deadline=0;r.clockPhase=null;}
    else if(r.clockPhase!==phase){
      r.clockPhase=phase;
      r.deadline=Date.now()+r.timer*1000+(r.memory?M.view(r,B.currentColor(r.game)).remaining:0);
    }
  }else {r.deadline=0;clearTimeout(r.sceneTimer);r.scene=null}
  armMemoryClock(r);
  // Auto-play ends as soon as the turn passes to another colour.
  if (r.autoColor && r.game && B.currentColor(r.game) !== r.autoColor) r.autoColor = null;
  io.to('battle:' + r.code).emit('battle:state', battlePublicState(r));M.notify(io,r);
  scheduleBotIfNeeded(r);
}

// Public matchmaking has independent queues per mode and seat count. The
// server alone decides when to fill a Classic table; Battle never adds bots.
const MATCH_WAIT = FAST ? 600 : 20000;
const matchQueues = new Map();
for(const mode of ['classic','battle'])for(const count of [2,4])
  matchQueues.set(mode+':'+count,{mode,count,entries:[],timer:null});
const matchEntries = new Map();
function matchStatus(q){
  const remaining=q.mode==='classic'&&q.entries.length?
    Math.max(0,q.entries[0].joined+MATCH_WAIT-Date.now()):null;
  return {mode:q.mode,count:q.count,found:q.entries.length,remaining};
}
function cancelMatch(socket){
  const e=matchEntries.get(socket.id);
  if(!e)return;
  matchEntries.delete(socket.id);
  e.queue.entries=e.queue.entries.filter(x=>x!==e);
  drainMatches(e.queue);
}
function startPublicMatch(q,entries){
  // Entries are removed before moving sockets, so room-leave hooks cannot
  // inadvertently cancel another match.
  const sessions=[];
  if(q.mode==='classic'){
    const r=newRoom();
    M.configure(r,{memoryMs:2000});
    r.publicMatch=true;
    rooms.set(r.code,r);
    for(const e of entries){
      leaveCurrent(e.socket);leaveBattleCurrent(e.socket);
      const color=e.prof.color&&!r.players[e.prof.color]?e.prof.color:L.COLORS.find(c=>!r.players[c]);
      const p=addPlayer(r,e.socket,e.prof,color);
      p.ready=true;r.host??=color;
      sessions.push({socket:e.socket,pid:p.pid,color});
    }
    while(seated(r).length<q.count){
      const color=L.COLORS.find(c=>!r.players[c]);
      r.players[color]=mkPlayer(color,'Royal Bot',C.BOT_AVATAR,null,true,C.cleanSkin(null));
    }
    for(const a of sessions)a.socket.emit('match:found',{ok:true,mode:q.mode,code:r.code,pid:a.pid,color:a.color,humans:entries.length,bots:q.count-entries.length});
    startGame(r);
  }else{
    const r={code:genBattleCode(),players:{},colors:[],host:null,started:true,game:null,version:0,publicMatch:true};
    for(const e of entries){
      leaveCurrent(e.socket);leaveBattleCurrent(e.socket);
      const color=e.prof.color&&!r.players[e.prof.color]?e.prof.color:L.COLORS.find(c=>!r.players[c]);
      const pid=genBattlePid(),p={name:e.prof.name,avatar:e.prof.avatar,skin:e.prof.skin,color,pid,socketId:e.socket.id,connected:true,ready:true,isBot:false,kit:e.kit};
      attachCard(p,e.socket);r.players[color]=p;r.colors.push(color);r.host??=color;
      Object.assign(e.socket.data,{battleCode:r.code,battleColor:color,battlePid:pid});
      e.socket.join('battle:'+r.code);sessions.push({socket:e.socket,pid,color});
    }
    r.game=B.newGame(r.colors);M.configure(r,{memoryMs:2000});M.begin(r,true);
    battleRooms.set(r.code,r);
    for(const a of sessions)a.socket.emit('match:found',{ok:true,mode:q.mode,code:r.code,pid:a.pid,color:a.color,humans:entries.length,bots:0});
    broadcastBattle(r);
  }
}
function drainMatches(q){
  clearTimeout(q.timer);q.timer=null;
  q.entries=q.entries.filter(e=>{
    if(e.socket.connected)return true;
    matchEntries.delete(e.socket.id);return false;
  });
  while(q.entries.length&&(q.entries.length>=q.count||
      q.mode==='classic'&&Date.now()-q.entries[0].joined>=MATCH_WAIT)){
    const group=q.entries.splice(0,q.count);
    for(const e of group)matchEntries.delete(e.socket.id);
    startPublicMatch(q,group);
  }
  const state=matchStatus(q);
  for(const e of q.entries)e.socket.emit('match:status',state);
  if(q.mode==='classic'&&q.entries.length){
    q.timer=setTimeout(()=>drainMatches(q),state.remaining);
    q.timer.unref?.();
  }
}

io.on('connection', (socket) => {
  socket.data = { code: null, color: null };
  socket.on('match:find',(d,callback)=>{
    const cb=ack(callback);
    if(rateLimited(socket,'matchFind',120))return cb({ok:false,error:'RATE'});
    const q=matchQueues.get(d?.mode+':'+d?.count),prof=readProfile(d);
    if(!q||!prof||typeof d.count!=='number')return cb({ok:false,error:'BAD_INPUT'});
    const c=ctxOf(socket),b=battleCtx(socket);
    if(c?.r.phase==='playing'||b?.r.started&&!b.r.game?.winner)return cb({ok:false,error:'MATCH_ACTIVE'});
    const prior=matchEntries.get(socket.id);
    if(prior?.queue===q)return cb({ok:true,...matchStatus(q)});
    if(prior)cancelMatch(socket);
    // One queued seat per authenticated card (or per socket for guests).
    const identity=socket.data.card?.id;
    if(identity&&Array.from(matchEntries.values()).some(e=>e.socket.data.card?.id===identity))return cb({ok:false,error:'ALREADY_QUEUED'});
    if(matchEntries.size>=2000)return cb({ok:false,error:'QUEUE_FULL'});
    const entry={socket,prof,kit:B.loadout(d.kit),queue:q,joined:Date.now()};
    matchEntries.set(socket.id,entry);q.entries.push(entry);
    cb({ok:true,...matchStatus(q)});
    drainMatches(q);
  });
  socket.on('match:cancel',(d,callback)=>{
    cancelMatch(socket);ack(callback)({ok:true});
  });
  shop.bind(socket,rateLimited,cardChanged);
  function roomPeer(d){
    const ctx=d?.battle?battleCtx(socket):ctxOf(socket);
    if(!ctx||ctx.r.local||!L.COLORS.includes(d?.color))return;
    const p=ctx.r.players[d.color];
    if(p?.card&&!p.left)return p;
  }
  socket.on('profile:photo',(d,cb)=>{
    cb=ack(cb);
    if(rateLimited(socket,'portrait',60))return cb({ok:false,error:'RATE'});
    const p=roomPeer(d);
    if(!p||!p.card.photoId||p.card.photoId!==d.photoId)return cb({ok:false});
    cb({ok:true,photo:portraits.get(p)});
  });
  socket.on('profile:contact',async(d,cb)=>{
    cb=ack(cb);
    if(rateLimited(socket,'contacts',20))return cb({ok:false,error:'RATE'});
    const peer=roomPeer(d),key=socket.data.shopKey;
    if(!key||typeof d?.id!=='string'||!/^RM-[A-F0-9]{20}$/.test(d.id)||
      (!d.remove&&(!peer||peer.card.id!==d.id||peer.card.id===socket.data.card?.id)))return cb({ok:false,error:'BAD_INPUT'});
    const result=await shop.run(key,'contact',{id:d.id,name:peer?.name,remove:!!d.remove});
    if(result.ok)io.to('wallet:'+key).emit('shop:wallet',result);
    cb({ok:result.ok});
  });
  let practice;
  socket.on('memory:practice',(d,callback)=>{
    const cb=ack(callback);
    if(rateLimited(socket,'memoryPractice',300))return cb({ok:false,error:'RATE'});
    if(d?.op==='start'){
      practice=new (require('./royal-memory').RoyalMemory)(['solo'],{duration:d.duration});
      practice.begin('solo');
    }
    if(!practice)return cb({ok:false,error:'NO_MATCH'});
    const legal=()=>true;
    const result=['start','sync'].includes(d?.op)?{ok:true}:practice.request('solo',d?.op,d,legal);
    if(result.outcome&&practice.players.get('solo').consumedCards.length<6)practice.begin('solo');
    cb({...result,state:practice.view('solo')});
  });

  socket.on('memory:action',(d,callback)=>{
    const cb=ack(callback);
    if(rateLimited(socket,'memory',600))return cb({ok:false,error:'RATE'});
    const ctx=d?.battle?battleCtx(socket):ctxOf(socket),r=ctx?.r;
    if(!r?.memory||r.game?.winner||(!r.game&&r.phase!=='playing'))return cb({ok:false,error:'NO_MATCH'});
    const turn=r.game?B.currentColor(r.game):r.turn;
    const color=r.local?turn:ctx.p.color;
    if(!r.memory.players.has(color))return cb({ok:false,error:'NO_SEAT'});
    const snapshot=()=>M.view(r,color);
    if(d.op==='sync')return cb({ok:true,state:snapshot()});
    if(r.scene)return cb({ok:false,error:'COMBAT_ACTIVE',state:snapshot()});
    if(color===turn && r.deadline && Date.now()>=r.deadline)return cb({ok:false,error:'TIMEOUT'});
    const result=r.memory.request(color,d.op,d,n=>M.legal(r,color,n).length);
    if(!result.ok)return cb({...result,state:snapshot()});
    if(!result.outcome){
      if(d.op==='reveal'&&color===turn){
        if(r.game&&r.timer){r.deadline=Date.now()+r.memory.duration+r.timer*1000;armMemoryClock(r)}
        if(!r.game){r.memory.clockTurn=null;clearTimer(r);schedule(r)}
      }
      return cb({...result,state:snapshot()});
    }
    cb(result);
    if(r.game){
      r.autoColor=null;
      applyBattleMemory(r,color,result);
    }else{
      const actor=r.players[color];actor.auto=false;actor.strikes=0;
      applyClassicMemory(r,actor,result);
    }
  });



  socket.on('room:create', (d, cb) => {
    cb = ack(cb);
    if (rateLimited(socket, 'create', 20)) return cb({ ok: false, error: 'RATE' });
    const local = !!(d && d.mode === 'local');
    const seats = local ? readLocalSeats(d) : null;
    if (local && !seats) return cb({ ok: false, error: 'BAD_INPUT' });
    const prof = local ? null : readProfile(d);
    if (!local && !prof) return cb({ ok: false, error: 'BAD_INPUT' });
    leaveCurrent(socket);
    const r = newRoom();
    M.configure(r,d);
    if (seats) {
      // Hotseat skips the lobby.
      r.local = true;
      if (!r.memoryMs) r.settings.timer = 0;
      rooms.set(r.code, r);
      const host = addPlayer(r, socket,
        { name: seats[0].name, avatar: seats[0].avatar, skin: C.cleanSkin(null), clientId: null }, L.COLORS[0]);
      host.local = true; host.ready = true;
      r.host = host.color;
      for (let i = 1; i < seats.length; i++) {
        const color = L.COLORS[i];
        const q = mkPlayer(color, seats[i].name, seats[i].avatar, socket.id, false, C.cleanSkin(null));
        q.local = true; q.ready = true;
        r.players[color] = q;
      }
      cb({ ok: true, code: r.code, pid: host.pid, color: host.color, local: true });
      startGame(r);
      return;
    }
    const em = readEchoMode(d);
    if(em.mode==='echo'&&process.env.ROYAL_MEMORY==='1')return cb({ok:false,error:'BAD_INPUT'});
    if(em.mode==='echo')delete r.memoryMs;
    r.mode = em.mode; r.echoKey = em.key; r.seed = em.seed; r.seedHash = em.seedHash; r.stream = em.stream;
    if (em.stamp) r.stamp = em.stamp;
    if (em.mode === 'echo') r.seedHash = E.seedHash(em.seed, { room: r.code, key: em.key, stamp: em.stamp, stream: em.stream });
    rooms.set(r.code, r);
    const p = addPlayer(r, socket, prof, prof.color || 'red');
    r.host = p.color;
    cb({ ok: true, code: r.code, pid: p.pid, color: p.color });
    broadcast(r);
  });

  socket.on('room:peek', (d, cb) => {
    cb = ack(cb);
    if (rateLimited(socket, 'peek', 60)) return cb({ ok: false, error: 'RATE' });
    const r = rooms.get(normCode(d && d.code));
    if (!r) return cb({ ok: false, error: 'ROOM_NOT_FOUND' });
    cb({ ok: true, taken: seated(r), phase: r.phase, count: seated(r).length, mode: r.mode, echoKey: r.echoKey });
  });

  socket.on('room:join', (d, cb) => {
    cb = ack(cb);
    if (rateLimited(socket, 'join', 40)) return cb({ ok: false, error: 'RATE' });
    const r = rooms.get(normCode(d && d.code));
    if (!r) return cb({ ok: false, error: 'ROOM_NOT_FOUND' });
    const prof = readProfile(d);
    if (!prof) return cb({ ok: false, error: 'BAD_INPUT' });
    if (r.phase !== 'lobby') return cb({ ok: false, error: 'GAME_STARTED' });
    if (socket.data.code === r.code) leaveCurrent(socket);
    if (!rooms.has(r.code)) return cb({ ok: false, error: 'ROOM_NOT_FOUND' });
    if (seated(r).length >= 4) return cb({ ok: false, error: 'ROOM_FULL' });
    let color = prof.color;
    if (color && r.players[color]) return cb({ ok: false, error: 'COLOR_TAKEN' });
    if (!color) color = L.COLORS.find((c) => !r.players[c]);
    leaveCurrent(socket);
    const p = addPlayer(r, socket, prof, color);
    cb({ ok: true, code: r.code, pid: p.pid, color });
    socket.emit('chat:history', chatHistoryFor(r, p));
    notice(r, 'joined', p);
    broadcast(r);
  });

  socket.on('room:rejoin', (d, cb) => {
    cb = ack(cb);
    if (rateLimited(socket, 'rejoin', 40)) return cb({ ok: false, error: 'RATE' });
    d = d || {};
    const r = rooms.get(normCode(d.code));
    if (!r) return cb({ ok: false, error: 'ROOM_NOT_FOUND' });
    const p = L.COLORS.map((c) => r.players[c]).find((x) => x && !x.bot && typeof d.pid === 'string' && x.pid === d.pid);
    if (!p || p.left) return cb({ ok: false, error: 'NO_SESSION' });
    if (socket.data.code && socket.data.code !== r.code) leaveCurrent(socket);
    clearTimeout(p.dropTimer);
    if(p.card&&p.card.id!==socket.data.card?.id)return cb({ok:false,error:'NO_SESSION'});
    if(!r.local)attachCard(p,socket);

    if(r.local){
      if(p.color!==r.host){
        return cb({ok:false,error:'NO_SESSION'});
      }

      if(r.cxDisconnectedAt &&
         Date.now()-r.cxDisconnectedAt>=CX_LOCAL_RETENTION_MS){
        destroyRoom(r);
        return cb({ok:false,error:'ROOM_NOT_FOUND'});
      }

      delete r.cxDisconnectedAt;
      cxResumeLocal(r);

      for(const color of seated(r)){
        const seat=r.players[color];

        if(seat && !seat.bot && !seat.left){
          seat.sid=socket.id;
          seat.connected=true;
        }
      }
    }

    p.sid = socket.id; p.connected = true; p.auto = false; p.strikes = 0;
    if (!p.clientId) p.clientId = clientIdOf(d);
    cancelMatch(socket);
    socket.data.code = r.code; socket.data.color = p.color;
    socket.join(r.code);
    cb({ ok: true, code: r.code, pid: p.pid, color: p.color });
    socket.emit('chat:history', chatHistoryFor(r, p));
    notice(r, 'back', p);
    sync(r);
  });

  socket.on('room:color', (d, cb) => {
    cb = ack(cb);
    if (rateLimited(socket, 'color', 200)) return cb({ ok: false, error: 'RATE' });
    const c = ctxOf(socket);
    if (!c) return cb({ ok: false, error: 'NOT_IN_ROOM' });
    const { r, p } = c;
    if (r.phase !== 'lobby') return cb({ ok: false, error: 'BAD_STATE' });
    const nc = d && d.color;
    if (!L.COLORS.includes(nc)) return cb({ ok: false, error: 'BAD_INPUT' });
    if (nc === p.color) return cb({ ok: true, color: nc });
    if (r.players[nc]) return cb({ ok: false, error: 'COLOR_TAKEN' });
    delete r.players[p.color];
    if (r.host === p.color) r.host = nc;
    p.color = nc; p.ready = false;
    r.players[nc] = p;
    socket.data.color = nc;
    cb({ ok: true, color: nc });
    broadcast(r);
  });

  socket.on('room:ready', (d, cb) => {
    cb = ack(cb);
    if (rateLimited(socket, 'ready', 300)) return cb({ ok: false, error: 'RATE' });
    const c = ctxOf(socket);
    if (!c) return cb({ ok: false, error: 'NOT_IN_ROOM' });
    if (c.r.phase !== 'lobby') return cb({ ok: false, error: 'BAD_STATE' });
    c.p.ready = !!(d && d.ready);
    cb({ ok: true });
    broadcast(c.r);
  });

  // Pawn / finish / dice skins are cosmetic only: changing them mid-match
  // repaints the pawns and never touches dice, turns, legality or captures.
  socket.on('room:skin', (d, cb) => {
    cb = ack(cb);
    if (rateLimited(socket, 'skin', 200)) return cb({ ok: false, error: 'RATE' });
    const c = ctxOf(socket);
    if (!c) return cb({ ok: false, error: 'NOT_IN_ROOM' });
    const skin = C.cleanSkin(d && d.skin);
    if (!skin) return cb({ ok: false, error: 'BAD_INPUT' });
    c.p.skin = skin;
    cb({ ok: true });
    broadcast(c.r);
  });

  socket.on('room:settings', (d, cb) => {
    cb = ack(cb);
    if (rateLimited(socket, 'settings', 200)) return cb({ ok: false, error: 'RATE' });
    const c = hostCtx(socket, cb, 'lobby');
    if (!c) return;
    d = d || {};
    const s = c.r.settings;
    if (d.timer !== undefined) {
      if (!TIMERS.includes(d.timer)) return cb({ ok: false, error: 'BAD_INPUT' });
      s.timer = c.r.memoryMs?10:d.timer;
    }
    if (d.bonusCapture !== undefined) s.bonusCapture = !!d.bonusCapture;
    if (d.bonusHome !== undefined) s.bonusHome = !!d.bonusHome;
    if (d.chat !== undefined) s.chat = !!d.chat;
    if (d.botLevel !== undefined) {
      if (BOT_LEVELS.indexOf(d.botLevel) < 0) return cb({ ok: false, error: 'BAD_INPUT' });
      s.botLevel = d.botLevel;
    }
    cb({ ok: true });
    broadcast(c.r);
  });

  /* ---------- Ludo Echo: ghost seats, house-rule votes, sealed replays ----------
     All four events are lobby/cosmetic orchestration except the replay fetch.
     They never touch dice, turn order, legality or captures in a classic room. */
  socket.on('echo:addGhost', (d, cb) => {
    cb = ack(cb);
    if (rateLimited(socket, 'addGhost', 100)) return cb({ ok: false, error: 'RATE' });
    const c = hostCtx(socket, cb, 'lobby');
    if (!c) return;
    const r = c.r;
    if (r.mode !== 'echo') return cb({ ok: false, error: 'BAD_STATE' });
    const color = L.COLORS.find((k) => !r.players[k]);
    if (!color) return cb({ ok: false, error: 'ROOM_FULL' });
    const pick = (list) => list[crypto.randomInt(list.length)];
    const n = L.COLORS.filter((k) => r.players[k] && r.players[k].ghost).length + 1;
    const label = r.echoKey === 'ghost' ? 'صدى أمسك ' + n : 'صدى ' + n;
    r.players[color] = mkPlayer(color, label, C.BOT_AVATAR, null, true,
      { pawn: pick(C.PAWNS), finish: pick(C.FINISHES), dice: pick(C.DICES), frame: 'none' }, true);
    cb({ ok: true, color });
    broadcast(r);
  });

  socket.on('echo:ruleVote', (d, cb) => {
    cb = ack(cb);
    if (rateLimited(socket, 'ruleVote', 100)) return cb({ ok: false, error: 'RATE' });
    const c = ctxOf(socket);
    if (!c) return cb({ ok: false, error: 'NOT_IN_ROOM' });
    const r = c.r;
    if (r.mode !== 'echo' || r.phase !== 'lobby') return cb({ ok: false, error: 'BAD_STATE' });
    const id = d && d.rule;
    if (!E.ruleOf(id)) return cb({ ok: false, error: 'BAD_INPUT' });
    if (c.p.bot || c.p.left || r.votes[c.p.color]) return cb({ ok: false, error: 'BAD_STATE' });
    r.votes[c.p.color] = id;
    const voters = humans(r);
    if (voters.length && voters.every((k) => r.votes[k])) {
      const tally = {};
      votesOf(r, voters).forEach((v) => { tally[v] = (tally[v] || 0) + 1; });
      let winner = E.RULES[0].id, best = -1;
      E.RULES.forEach((rule) => { const n = tally[rule.id] || 0; if (n > best) { best = n; winner = rule.id; } });
      r.rules = r.rules.filter((x) => E.ruleOf(x));
      if (r.rules.indexOf(winner) < 0) { r.rules.push(winner); if (r.rules.length > 2) r.rules.shift(); }
    }
    cb({ ok: true, rule: id });
    broadcast(r);
  });

  socket.on('echo:replay', (d, cb) => {
    cb = ack(cb);
    if (rateLimited(socket, 'replay', 60)) return cb({ ok: false, error: 'RATE' });
    const c = ctxOf(socket);
    if (!c) return cb({ ok: false, error: 'NOT_IN_ROOM' });
    const rec = replays.get(c.r.code);
    if (!rec || !E.valid(rec)) return cb({ ok: false, error: 'BAD_STATE' });
    cb({ ok: true, replay: rec, verified: E.verifySeed(rec) });
  });

  socket.on('echo:leaderboard', (d, cb) => {
    cb = ack(cb);
    if (rateLimited(socket, 'leaderboard', 60)) return cb({ ok: false, error: 'RATE' });
    const key = d && d.key === 'weekly' ? E.weekKey() : E.dayKey();
    cb({ ok: true, key, list: (leagues.get(key) || []).slice() });
  });

  // Aggregate success indicators only: no names, no client ids, no replay text.
  socket.on('echo:metrics', (d, cb) => {
    cb = ack(cb);
    if (rateLimited(socket, 'metrics', 60)) return cb({ ok: false, error: 'RATE' });
    cb({ ok: true, metrics: echoMetrics() });
  });

  // Battle Arena scaffold (additive). No game rules yet; events are registered
  // so the client can probe/extend without changing existing Ludo behaviour.
  socket.on('battle:ping', (d, cb) => {
    cb = ack(cb);
    if (rateLimited(socket, 'battlePing', 60)) return cb({ ok: false, error: 'RATE' });
    cb({ ok: true, pong: true, version: VERSION });
  });

  socket.on('room:addBot', (d, cb) => {
    cb = ack(cb);
    if (rateLimited(socket, 'addBot', 100)) return cb({ ok: false, error: 'RATE' });
    const c = hostCtx(socket, cb, 'lobby');
    if (!c) return;
    const r = c.r;
    const color = L.COLORS.find((k) => !r.players[k]);
    if (!color) return cb({ ok: false, error: 'ROOM_FULL' });
    const pick = (list) => list[crypto.randomInt(list.length)];
    r.players[color] = mkPlayer(color, 'Bot', C.BOT_AVATAR, null, true, { pawn: pick(C.PAWNS), finish: pick(C.FINISHES), dice: pick(C.DICES) });
    cb({ ok: true });
    broadcast(r);
  });

  socket.on('room:removeBot', (d, cb) => {
    cb = ack(cb);
    if (rateLimited(socket, 'removeBot', 100)) return cb({ ok: false, error: 'RATE' });
    const c = hostCtx(socket, cb, 'lobby');
    if (!c) return;
    const k = d && d.color, b = L.COLORS.includes(k) && c.r.players[k];
    if (!b || !b.bot) return cb({ ok: false, error: 'BAD_INPUT' });
    delete c.r.players[k];
    cb({ ok: true });
    broadcast(c.r);
  });

  socket.on('room:leave', (d, cb) => {
    cb = ack(cb);
    if (rateLimited(socket, 'leave', 200)) return cb({ ok: false, error: 'RATE' });
    leaveCurrent(socket);
    cb({ ok: true });
  });

  socket.on('game:start', (d, cb) => {
    cb = ack(cb);
    if (rateLimited(socket, 'start', 100)) return cb({ ok: false, error: 'RATE' });
    const c = hostCtx(socket, cb, 'lobby');
    if (!c) return;
    const r = c.r, list = seated(r);
    if (list.length < 2) return cb({ ok: false, error: 'NEED_PLAYERS' });
    if (list.some((k) => k !== r.host && (!r.players[k].ready || !r.players[k].connected))) {
      return cb({ ok: false, error: 'NOT_READY' });
    }
    cb({ ok: true });
    startGame(r);
  });

  socket.on('game:roll', (d, cb) => {
    cb = ack(cb);
    // Turn-bound actions cannot be spammed into state changes, but cap them too.
    // Test mode runs hundreds of turns in seconds, so it is exempt.
    if (!FAST && rateLimited(socket, 'roll', 600)) return cb({ ok: false, error: 'RATE' });
    const c = ctxOf(socket);
    if (!c) return cb({ ok: false, error: 'NOT_IN_ROOM' });
    const { r } = c;
    // A hotseat room has one device for every seat, so the acting player is
    // whoever is on turn; an online room can only act for its own seat.
    const p = r.local ? r.players[r.turn] : c.p;
    if (!p) return cb({ ok: false, error: 'BAD_STATE' });
    if (r.phase !== 'playing') return cb({ ok: false, error: 'BAD_STATE' });
    if (r.turn !== p.color) return cb({ ok: false, error: 'NOT_YOUR_TURN' });
    if(r.memory)return cb({ok:false,error:'MEMORY_REQUIRED'});
    if (r.dice !== null) return cb({ ok: false, error: 'BAD_STATE' });
    p.auto = false; p.strikes = 0;
    cb({ ok: true });
    doRoll(r, p);
  });

  socket.on('game:move', (d, cb) => {
    cb = ack(cb);
    if (!FAST && rateLimited(socket, 'move', 600)) return cb({ ok: false, error: 'RATE' });
    const c = ctxOf(socket);
    if (!c) return cb({ ok: false, error: 'NOT_IN_ROOM' });
    const { r } = c;
    const p = r.local ? r.players[r.turn] : c.p;
    if (!p) return cb({ ok: false, error: 'BAD_STATE' });
    if (r.phase !== 'playing') return cb({ ok: false, error: 'BAD_STATE' });
    if (r.turn !== p.color) return cb({ ok: false, error: 'NOT_YOUR_TURN' });
    if(r.scene)return cb({ok:false,error:'COMBAT_ACTIVE'});
    if(r.memory&&r.deadline&&Date.now()>=r.deadline)return cb({ok:false,error:'TIMEOUT'});
    if(!M.stamp(r,d))return cb({ok:false,error:'STALE'});
    const ti = d && d.token;
    if (r.dice === null || !Number.isInteger(ti) || !r.legal.includes(ti)) {
      return cb({ ok: false, error: 'ILLEGAL_MOVE' });
    }
    p.auto = false; p.strikes = 0;
    cb({ ok: true });
    doMove(r, p, ti);
  });

  socket.on('game:scene-done',d=>{
    const ctx=ctxOf(socket),r=ctx?.r;
    if(!r?.scene||d?.id!==r.scene.id)return;
    if(!r.local&&ctx.p.color!==r.turn&&!(r.players[r.turn]?.bot&&ctx.p.color===r.host))return;
    finishClassicScene(r,d.id);
  });

  socket.on('game:again', (d, cb) => {
    cb = ack(cb);
    if (rateLimited(socket, 'again', 100)) return cb({ ok: false, error: 'RATE' });
    const c = ctxOf(socket);
    if (!c) return cb({ ok: false, error: 'NOT_IN_ROOM' });
    const { r } = c;
    if (r.phase === 'ended' && r.local) {
      // Hotseat rematch: same seats and colours, dealt again in place.
      cb({ ok: true });
      startGame(r);
      return;
    }
    if (r.phase === 'ended') {
      clearTimer(r);
      seated(r).forEach((k) => {
        const q = r.players[k];
        if (q.left) { delete r.players[k]; return; }
        q.tokens = [-1, -1, -1, -1]; q.ready = q.bot; q.auto = false; q.strikes = 0;
      });
      r.phase = 'lobby'; r.turn = null; r.dice = null; r.legal = []; r.winner = null; r.action = null; r.timerKey = null;
      r.votes = {}; // house-rule voting always starts fresh between Echo rounds
      if (r.mode === 'echo') r.rules = [];
      if (r.mode === 'echo' && r.echoKey === 'ghost') {
        r.seed = 'ghost-' + crypto.randomBytes(6).toString('hex');
        r.seedHash = E.seedHash(r.seed, { room: r.code, key: r.echoKey, stamp: r.stamp, stream: r.stream });
      }
      r.chatLog = []; // a rematch starts with a clean chat rather than the previous game's log
      if (!r.players[r.host]) pickHost(r);
      broadcast(r);
    }
    cb({ ok: true });
  });

  function throttled(c) {
    const now = Date.now();
    if (now - c.p.lastEmoji < 700) return true;
    c.p.lastEmoji = now;
    return false;
  }

  socket.on('game:emoji', (d, cb) => {
    cb = ack(cb);
    const c = ctxOf(socket);
    if (!c) return cb({ ok: false, error: 'NOT_IN_ROOM' });
    const e = d && d.emoji;
    if (!EMOJIS.includes(e)) return cb({ ok: false, error: 'BAD_INPUT' });
    if (throttled(c)) return cb({ ok: false, error: 'RATE' });
    io.to(c.r.code).emit('game:emoji', { color: c.p.color, emoji: e, id: Date.now() + ':' + c.p.color });
    cb({ ok: true });
  });

  // Admin gifts are cosmetic: validate and relay them, but never touch room state,
  // dice, turns or token positions. The client renders them as a celebration.
  socket.on('game:gift', (d, cb) => {
    cb = ack(cb);
    if (rateLimited(socket, 'gift', 30)) return cb({ ok: false, error: 'RATE' });
    const battle=d?.battle===true;
    const c = battle?battleCtx(socket):ctxOf(socket);
    if (!c) return cb({ ok: false, error: 'NOT_IN_ROOM' });
    const g = C.giftOf(d && d.gift);
    if (!g) return cb({ ok: false, error: 'BAD_INPUT' });
    const to = d && d.to;
    let target = null;
    if (to != null) {
      target = L.COLORS.includes(to) ? c.r.players[to] : null;
      if (!target || target === c.p || target.left) return cb({ ok: false, error: 'BAD_INPUT' });
    }
    io.to(battle?'battle:'+c.r.code:c.r.code).emit('game:gift', {
      id: Date.now() + ':' + c.p.color, from: battle?c.color:c.p.color, fromName: c.p.name,
      to: target ? target.color : null, gift: g.id, emoji: g.emoji
    });
    cb({ ok: true });
  });

  socket.on('game:chat', (d, cb) => {
    cb = ack(cb);
    const c = ctxOf(socket);
    if (!c) return cb({ ok: false, error: 'NOT_IN_ROOM' });
    const id = d && d.id;
    if (!Number.isInteger(id) || id < 0 || id >= QUICK_CHAT) return cb({ ok: false, error: 'BAD_INPUT' });
    if (throttled(c)) return cb({ ok: false, error: 'RATE' });
    io.to(c.r.code).emit('game:chat', { color: c.p.color, id });
    cb({ ok: true });
  });

  socket.on('chat:send', (d, cb) => {
    cb = ack(cb);
    const c = ctxOf(socket);
    if (!c) return cb({ ok: false, error: 'NOT_IN_ROOM' });
    const { r, p } = c;
    if (!r.settings.chat) return cb({ ok: false, error: 'CHAT_OFF' });
    d = d || {};
    const text = cleanChat(d.text);
    if (!text) return cb({ ok: false, error: 'BAD_INPUT' });
    let target = null;
    if (d.to != null) {
      target = L.COLORS.includes(d.to) ? r.players[d.to] : null;
      if (!target || target === p || target.bot || target.left) return cb({ ok: false, error: 'BAD_INPUT' });
    }
    const now = Date.now();
    p.chatTimes = (p.chatTimes || []).filter((t) => now - t < 6000);
    if (p.chatTimes.length >= 5) return cb({ ok: false, error: 'RATE' }); // max 5 messages per 6 seconds
    p.chatTimes.push(now);
    const m = { id: ++r.chatSeq, from: p.color, name: p.name, text, to: target ? target.color : null, toName: target ? target.name : null, t: now };
    r.chatLog.push({ m, fromPid: p.pid, toPid: target ? target.pid : null });
    if (r.chatLog.length > CHAT_KEEP) r.chatLog.shift();
    r.last = now;
    if (!target) io.to(r.code).emit('chat:msg', m);          // everyone in the room
    else {                                                     // private: only the two people involved
      if (p.sid) io.to(p.sid).emit('chat:msg', m);
      if (target.sid) io.to(target.sid).emit('chat:msg', m);
    }
    cb({ ok: true, id: m.id });
  });

  socket.on('chat:history', (d, cb) => {
    cb = ack(cb);
    const c = ctxOf(socket);
    if (!c) return cb({ ok: false, error: 'NOT_IN_ROOM' });
    cb({ ok: true, list: chatHistoryFor(c.r, c.p) });
  });

  /* ---------- Battle Arena socket events (Slice B) ---------- */
  socket.on('battle:local',(d,cb)=>{
    cb=ack(cb);
    if(rateLimited(socket,'battleCreate',20))return cb({ok:false,error:'RATE'});
    const seats=readLocalSeats(d);
    if(!seats)return cb({ok:false,error:'BAD_INPUT'});
    leaveBattleCurrent(socket);
    const colors=L.COLORS.slice(0,seats.length),pid=genBattlePid();
    const r={code:genBattleCode(),local:true,players:{},colors,host:colors[0],started:true,game:B.newGame(colors),version:0};
    colors.forEach((color,i)=>r.players[color]={...seats[i],kit:B.loadout(d.seats[i]?.kit||d.kit),pid: i?genBattlePid():pid,color,connected:true,ready:true,socketId:socket.id});
    M.configure(r,d);M.begin(r,true);
    battleRooms.set(r.code,r);
    Object.assign(socket.data,{battleCode:r.code,battleColor:r.host,battlePid:pid});
    socket.join('battle:'+r.code);
    cb({ok:true,code:r.code,color:r.host,pid});
    broadcastBattle(r);
  });

  socket.on('battle:seat',(d,cb)=>{
    cb=ack(cb);
    const ctx=battleCtx(socket);
    if(!ctx||ctx.r.started)return cb({ok:false,error:'BAD_STATE'});
    const {r,p,color}=ctx;
    const next=d?.color;
    if(!L.COLORS.includes(next)||(next!==color&&r.players[next]))return cb({ok:false,error:'TAKEN'});
    if(!Number.isInteger(d.avatar)||d.avatar<0||d.avatar>=AVATARS)return cb({ok:false,error:'BAD_INPUT'});
    delete r.players[color];r.players[next]=p;p.color=next;p.avatar=d.avatar;
    r.colors[r.colors.indexOf(color)]=next;
    if(r.host===color)r.host=next;
    socket.data.battleColor=next;
    cb({ok:true,color:next});broadcastBattle(r);
  });

  socket.on('battle:configure',(d,cb)=>{
    cb=ack(cb);
    const ctx=battleCtx(socket);
    if(!ctx||ctx.color!==ctx.r.host||ctx.r.started)return cb({ok:false,error:'NOT_HOST'});
    const {r}=ctx;
    if(d?.add&&['easy','normal','hard'].includes(d.add)){
      const c=L.COLORS.find(c=>!r.players[c]);
      if(!c)return cb({ok:false,error:'ROOM_FULL'});
      r.players[c]={color:c,name:'Bot '+(L.COLORS.indexOf(c)+1),avatar:11,pid:genBattlePid(),isBot:true,difficulty:d.add,ready:true,connected:true};
      r.colors.push(c);
    }else if(L.COLORS.includes(d?.remove)&&(r.players[d.remove]?.isBot||r.players[d.remove]?.connected===false)){
      delete r.players[d.remove];r.colors=r.colors.filter(c=>c!==d.remove);
    }else if(TIMERS.includes(d?.timer))r.timer=r.memoryMs?10:d.timer;
    else return cb({ok:false,error:'BAD_INPUT'});
    cb({ok:true});broadcastBattle(r);
  });

  socket.on('battle:create-room', (d, cb) => {
    cb = ack(cb);
    if (rateLimited(socket, 'battleCreate', 20)) return cb({ ok: false, error: 'RATE' });
    const prof = readProfile(d);
    if (!prof) return cb({ ok: false, error: 'BAD_INPUT' });
    leaveBattleCurrent(socket);
    const r = { code: genBattleCode(), players: {}, colors: [], host: null, timer:0,started: false, game: null, version: 0 };
    const color = (prof.color && L.COLORS.includes(prof.color)) ? prof.color : L.COLORS[0];
    const pid = genBattlePid();
    r.players[color] = { name: prof.name, avatar: prof.avatar, skin: prof.skin, color: color, pid: pid, socketId: socket.id, connected: true, ready: false };
    r.players[color].kit=B.loadout(d.kit);
    attachCard(r.players[color],socket);
    r.colors.push(color); r.host = color;
    M.configure(r,d);if(r.game)M.begin(r,true);
    battleRooms.set(r.code, r);
    socket.data.battleCode = r.code; socket.data.battleColor = color; socket.data.battlePid = pid;
    socket.join('battle:' + r.code);
    cb({ ok: true, code: r.code, pid: pid, color: color });
    broadcastBattle(r);
  });

  socket.on('battle:join-room', (d, cb) => {
    cb = ack(cb);
    if (rateLimited(socket, 'battleJoin', 40)) return cb({ ok: false, error: 'RATE' });
    const prof = readProfile(d);
    if (!prof) return cb({ ok: false, error: 'BAD_INPUT' });
    const code = (d && d.code) ? String(d.code).toUpperCase() : '';
    const r = battleRooms.get(code);
    if (!r) return cb({ ok: false, error: 'ROOM_NOT_FOUND' });
    if (r.started) return cb({ ok: false, error: 'ALREADY_STARTED' });
    if (r.colors.length >= 4) return cb({ ok: false, error: 'ROOM_FULL' });
    leaveBattleCurrent(socket);
    let color = prof.color && L.COLORS.includes(prof.color) && !r.players[prof.color] ? prof.color : null;
    if (!color) color = L.COLORS.find((c) => !r.players[c]);
    if (!color) return cb({ ok: false, error: 'ROOM_FULL' });
    const pid = genBattlePid();
    r.players[color] = { name: prof.name, avatar: prof.avatar, skin: prof.skin, color: color, pid: pid, socketId: socket.id, connected: true, ready: false };
    r.players[color].kit=B.loadout(d.kit);
    attachCard(r.players[color],socket);
    r.colors.push(color);
    socket.data.battleCode = r.code; socket.data.battleColor = color; socket.data.battlePid = pid;
    socket.join('battle:' + r.code);
    cb({ ok: true, code: r.code, pid: pid, color: color });
    broadcastBattle(r);
  });

  socket.on('battle:rejoin', (d, cb) => {
    cb = ack(cb);
    if (rateLimited(socket, 'battleRejoin', 40)) return cb({ ok: false, error: 'RATE' });
    const code = (d && d.code) ? String(d.code).toUpperCase() : '';
    const r = battleRooms.get(code);
    if (!r) return cb({ ok: false, error: 'ROOM_NOT_FOUND' });
    const pid = d && d.pid;
    const color = r.colors.find((c) => r.players[c] && r.players[c].pid === pid);
    if (!color) return cb({ ok: false, error: 'NO_SESSION' });
    const p = r.players[color];
    if(p.isBot)return cb({ok:false,error:'NO_SESSION'});
    if(p.card&&p.card.id!==socket.data.card?.id)return cb({ok:false,error:'NO_SESSION'});

    /* CX_BATTLE_RECOVERY_1114851 */
    if(r.local){
      if(color!==r.colors[0]){
        return cb({ok:false,error:'NO_SESSION'});
      }

      if(r.cxDisconnectedAt &&
         Date.now()-r.cxDisconnectedAt>=CX_LOCAL_RETENTION_MS){
        clearTimeout(r.sceneTimer);
        battleRooms.delete(r.code);
        return cb({ok:false,error:'ROOM_NOT_FOUND'});
      }

      delete r.cxDisconnectedAt;
      cxResumeLocal(r);

      for(const seatColor of r.colors){
        const seat=r.players[seatColor];

        if(!seat || seat.isBot)continue;

        if(seat.socketId && seat.socketId!==socket.id){
          io.sockets.sockets.get(seat.socketId)
            ?.leave('battle:'+r.code);
        }

        seat.socketId=socket.id;
        seat.connected=true;
      }

      r.host=r.colors[0];
    }

    if(!r.local)attachCard(p,socket);
    if(p.socketId&&p.socketId!==socket.id)io.sockets.sockets.get(p.socketId)?.leave('battle:'+r.code);
    cancelMatch(socket);
    p.connected = true; p.socketId = socket.id;
    battlePickHost(r);
    socket.data.battleCode = r.code; socket.data.battleColor = color; socket.data.battlePid = pid;
    socket.join('battle:' + r.code);
    cb({ ok: true, code: r.code, pid: pid, color: color });
    broadcastBattle(r);
  });

  socket.on('battle:leave-room', (d, cb) => {
    cb = ack(cb);
    const ctx = battleCtx(socket);
    if (!ctx) return cb({ ok: false, error: 'NOT_IN_ROOM' });
    const { r, p, color } = ctx;
    if (r.started) {
      p.connected = false; p.socketId = null;
      battlePickHost(r);
    } else {
      delete r.players[color]; r.colors = r.colors.filter((c) => c !== color);
      if (r.host === color) r.host = r.colors[0] || null;
    }
    socket.data.battleCode = null; socket.data.battleColor = null; socket.data.battlePid = null;
    socket.leave('battle:' + r.code);
    battlePickHost(r);
    if (r.local||!r.colors.some(c=>!r.players[c].isBot)) battleRooms.delete(r.code);
    else broadcastBattle(r);
    cb({ ok: true });
  });

  socket.on('battle:ready', (d, cb) => {
    cb = ack(cb);
    const ctx = battleCtx(socket);
    if (!ctx) return cb({ ok: false, error: 'NOT_IN_ROOM' });
    const { r, p } = ctx;
    if (r.started) return cb({ ok: false, error: 'ALREADY_STARTED' });
    p.ready = !!(d && d.ready);
    broadcastBattle(r);
    cb({ ok: true });
  });

  socket.on('battle:start', (d, cb) => {
    cb = ack(cb);
    const ctx = battleCtx(socket);
    if (!ctx) return cb({ ok: false, error: 'NOT_IN_ROOM' });
    const { r, color } = ctx;
    if (r.host !== color) return cb({ ok: false, error: 'NOT_HOST' });
    if (r.started) return cb({ ok: false, error: 'ALREADY_STARTED' });
    if (r.colors.length < 2) return cb({ ok: false, error: 'NOT_ENOUGH_PLAYERS' });
    if (!r.colors.every((c) => r.players[c].connected&&(c===r.host||r.players[c].ready))) return cb({ ok: false, error: 'NOT_READY' });
    r.started = true;
    r.game = B.newGame(r.colors);M.begin(r,true);
    broadcastBattle(r);
    cb({ ok: true });
  });

  function battleRequire(ctx, cb) {
    if (!ctx) { if (cb) cb({ ok: false, error: 'NOT_IN_ROOM' }); return null; }
    if (!ctx.r.started || !ctx.r.game) { if (cb) cb({ ok: false, error: 'NOT_STARTED' }); return null; }
    if(ctx.r.scene)return cb({ok:false,error:'COMBAT_ACTIVE'});
    if(ctx.r.memory&&ctx.r.deadline&&Date.now()>=ctx.r.deadline)return cb({ok:false,error:'TIMEOUT'});
    if(ctx.r.local)ctx.color=B.currentColor(ctx.r.game);
    if (B.currentColor(ctx.r.game) !== ctx.color) { if (cb) cb({ ok: false, error: 'NOT_YOUR_TURN' }); return null; }
    return ctx;
  }

  socket.on('battle:chat', (d, cb) => {
    cb=ack(cb);
    const ctx=battleCtx(socket);
    if(!ctx)return cb({ok:false,error:'NOT_IN_ROOM'});
    const text=typeof d?.text==='string'?cleanChat(d.text):'';
    if(!text)return cb({ok:false,error:'BAD_INPUT'});
    const {p,r,color}=ctx, now=Date.now();
    p.chatTimes=(p.chatTimes||[]).filter(t=>now-t<6000);
    if(p.chatTimes.length>=5)return cb({ok:false,error:'RATE'});
    p.chatTimes.push(now);
    io.to('battle:'+r.code).emit('battle:message',{color,name:p.name,text});
    cb({ok:true});
  });

  socket.on('battle:roll-dice', (d, cb) => {
    cb = ack(cb);
    const ctx = battleRequire(battleCtx(socket), cb);
    if (!ctx) return;
    if(ctx.r.memory)return cb({ok:false,error:'MEMORY_REQUIRED'});
    ctx.r.autoColor = null; // the player is back in control
    const roll = crypto.randomInt(1, 7);
    const res = B.rollDice(ctx.r.game, ctx.color, roll, d && d.opId);
    if (!res.ok) return cb({ ok: false, error: res.error });
    broadcastBattle(ctx.r);
    cb({ ok: true, roll: roll });
  });

  socket.on('battle:move-piece', (d, cb) => {
    cb = ack(cb);
    const ctx = battleRequire(battleCtx(socket), cb);
    if (!ctx) return;
    ctx.r.autoColor = null;
    if(!M.stamp(ctx.r,d))return cb({ok:false,error:'STALE'});
    const piece = d && d.piece;
    const res = B.movePiece(ctx.r.game, ctx.color, piece, d && d.opId);
    if (!res.ok) return cb({ ok: false, error: res.error });
    if(res.captured&&!res.duplicate)ctx.r.memory?.recordMove(ctx.color,res.from,ctx.r.game.pieces[ctx.color][piece],res.captured.length);
    broadcastBattle(ctx.r);
    cb({ ok: true });
  });

  socket.on('battle:scene-done',d=>{
    const ctx=battleCtx(socket),r=ctx?.r;
    if(!r?.scene||d?.id!==r.scene.id)return;
    const turn=B.currentColor(r.game);
    if(!r.local&&ctx.color!==turn&&!(r.players[turn]?.isBot&&ctx.color===r.host))return;
    finishBattleScene(r,d.id);
  });
  socket.on('battle:use-powerup', (d, cb) => {
    cb = ack(cb);
    const ctx = battleRequire(battleCtx(socket), cb);
    if (!ctx) return;
    ctx.r.autoColor = null;
    if(ctx.r.memory&&!M.stamp(ctx.r,d))return cb({ok:false,error:'STALE'});
    if(ctx.r.memory&&ctx.r.memory.active!==ctx.color)
      return cb({ok:false,error:'BAD_PHASE'});
    const res = B.usePowerup(ctx.r.game, ctx.color, d && d.kind, d || {}, d && d.opId);
    if (!res.ok) return cb({ ok: false, error: res.error });
    if(!res.duplicate){
      if(res.action?.kind==='sword'&&!res.action.blocked)
        ctx.r.memory?.recordMove(ctx.color,-1,-1,1);
      const counts=ctx.r.game.missionPowers??={};
      counts[ctx.color]=(counts[ctx.color]||0)+1;
    }
    broadcastBattle(ctx.r);
    cb({ ok: true, action: res.action });
  });

  socket.on('battle:restart', (d, cb) => {
    cb = ack(cb);
    const ctx = battleCtx(socket);
    if (!ctx) return cb({ ok: false, error: 'NOT_IN_ROOM' });
    const r = ctx.r;
    if (r.host !== ctx.color) return cb({ ok: false, error: 'NOT_HOST' });
    if (!r.started || !r.game || !r.game.winner) return cb({ ok: false, error: 'BAD_STATE' });
    r.game = B.newGame(r.colors);M.begin(r,true);
    r.botRunning = false;r.clockPhase=null;r.autoColor=null;
    broadcastBattle(r);
    cb({ ok: true });
  });

  socket.on('battle:request-state', (d, cb) => {
    cb = ack(cb);
    const ctx = battleCtx(socket);
    if (!ctx) return cb({ ok: false, error: 'NOT_IN_ROOM' });
    cb({ ok: true, state: battlePublicState(ctx.r) });
  });

  socket.on('battle:create-bot-match', (d, cb) => {
    cb = ack(cb);
    const prof = readProfile(d);
    if (!prof) return cb({ ok: false, error: 'BAD_INPUT' });
    const botCount = Math.max(1, Math.min(3, parseInt(d && d.botCount, 10) || 1));
    const difficulty = (d && ['easy','normal','hard'].indexOf(d.difficulty) >= 0) ? d.difficulty : 'normal';
    const total = 1 + botCount;
    if (total > 4) return cb({ ok: false, error: 'BAD_INPUT' });
    leaveBattleCurrent(socket);
    const r = { code: genBattleCode(), players: {}, colors: [], host: null, started: true, game: null, version: 0, botRunning: false };
    const botNames = ['Royal Bot', 'Shadow Bot', 'Golden Bot'];
    const colors = L.COLORS.slice(0, total);
    // host color first
    const hostColor = (prof.color && L.COLORS.includes(prof.color)) ? prof.color : colors[0];
    // ensure host color included
    const orderedColors = [hostColor].concat(colors.filter((c) => c !== hostColor).slice(0, total - 1));
    const pid = genBattlePid();
    r.players[hostColor] = { name: prof.name, avatar: prof.avatar, skin: prof.skin, color: hostColor, pid: pid, socketId: socket.id, connected: true, ready: true, isBot: false };
    r.players[hostColor].kit=B.loadout(d.kit);
    attachCard(r.players[hostColor],socket);
    r.colors.push(hostColor); r.host = hostColor;
    socket.data.battleCode = r.code; socket.data.battleColor = hostColor; socket.data.battlePid = pid;
    socket.join('battle:' + r.code);
    for (let i = 0; i < botCount; i++) {
      const bc = orderedColors[i + 1];
      const bpid = genBattlePid();
      r.players[bc] = { name: botNames[i] || ('Bot ' + (i + 1)), avatar: 0, skin: prof.skin, color: bc, pid: bpid, socketId: null, connected: true, ready: true, isBot: true, difficulty: difficulty };
      r.colors.push(bc);
    }
    r.game = B.newGame(orderedColors);
    M.configure(r,d);if(r.game)M.begin(r,true);
    battleRooms.set(r.code, r);
    cb({ ok: true, code: r.code, pid: pid, color: hostColor });
    broadcastBattle(r);
  });

  socket.on('disconnect', () => {
    cancelMatch(socket);
    // Battle Arena disconnect handling
    const bcode = socket.data.battleCode;
    const br = bcode ? battleRooms.get(bcode) : null;
    if (br) {
      const bcolor = socket.data.battleColor;
      const bp = br.players[bcolor];
      if (bp && bp.socketId === socket.id) {
        bp.connected = false; bp.socketId = null;
        if(br.local){
          br.cxDisconnectedAt=Date.now();
          cxSuspendLocal(br);

          for(const seatColor of br.colors){
            const seat=br.players[seatColor];

            if(seat && seat.socketId===socket.id){
              seat.connected=false;
              seat.socketId=null;
            }
          }

          br.host=br.colors[0];
        }else{
          battlePickHost(br);
        }
        if (br.started && br.game) { /* keep state */ }
        if (!br.started) { /* keep seat for rejoin */ }
        broadcastBattle(br);
      }
    }
    const c = ctxOf(socket);
    if (!c) return;
    const { r, p } = c;
    log('info', 'socket.disconnect', { phase: r.phase, mode: r.mode });
    // The shared device went away, so the whole hotseat match goes with it.
    if (r.local) {
      r.cxDisconnectedAt=Date.now();
      cxSuspendLocal(r);

      for(const color of seated(r)){
        const seat=r.players[color];

        if(seat && seat.sid===socket.id){
          seat.connected=false;
          seat.sid=null;
        }
      }

      r.last=Date.now();
      return;
    }
    p.connected = false; p.sid = null;
    notice(r, 'disc', p);
    if (r.phase === 'playing') sync(r);
    else {
      broadcast(r);
      p.dropTimer = setTimeout(() => {
        if (!p.connected && r.players[p.color] === p) removeSeat(r, p, 'left');
      }, T.lobbyDrop);
    }
  });
});

// Battle rooms keep no timer. This watchdog plays for a disconnected seat so a
// match can never freeze, and drops rooms that nobody is using.
const BATTLE_AUTO_MS = FAST ? 100 : 7000;
const BATTLE_IDLE_MS = FAST ? 500 : 30000; // a present player who stops acting
const BATTLE_DROP_MS = FAST ? 3000 : 5 * 60 * 1000;
const battleWatch = setInterval(() => {
  const now = Date.now();
  battleRooms.forEach((r) => {
    const anyone = r.local?r.players[r.host].connected:(r.colors || []).some((c) => r.players[c] && !r.players[c].isBot && r.players[c].connected);
    const idle = now - (r.lastActive || 0);
    if(r.local){
      if(anyone){
        delete r.cxDisconnectedAt;
      }else{
        r.cxDisconnectedAt ??= now;

        if(now-r.cxDisconnectedAt>=CX_LOCAL_RETENTION_MS){
          clearTimeout(r.sceneTimer);
          battleRooms.delete(r.code);
          return;
        }
      }
    }else if (!anyone && idle > BATTLE_DROP_MS) {
      battleRooms.delete(r.code);
      return;
    }
    if (r.local||!r.started || !r.game || r.game.winner || r.scene) return;
    const color = B.currentColor(r.game);
    const p = r.players[color];
    if (!p || p.isBot || r.botRunning) return;
    if (!p.connected) {
      if (idle > BATTLE_AUTO_MS) scheduleBotIfNeeded(r);
      return;
    }
    // Present but idle: play for the seat so one person cannot stall the table.
    if(r.memory&&r.timer)return;
    if (r.timer ? now>=r.deadline : (r.timer==null && idle > BATTLE_IDLE_MS)) {
      r.autoColor = color;
      scheduleBotIfNeeded(r);
    }
  });
}, 2000);
if (battleWatch.unref) battleWatch.unref();

// Remove abandoned rooms.
const roomPrune = setInterval(() => {
  const now = Date.now();
  rooms.forEach((r) => {
    const anyone = humans(r).some((c) => r.players[c].connected);
    if(r.local && r.cxDisconnectedAt){
      if(now-r.cxDisconnectedAt>=CX_LOCAL_RETENTION_MS){
        destroyRoom(r);
      }
      return;
    }

    if (!anyone && now - r.last > (r.phase === 'playing' ? 300000 : 60000)) destroyRoom(r);
  });
}, 30000);
roomPrune.unref();

let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  log('info', 'server.stop', { signal });
  [rlPrune, echoPrune, roomPrune].forEach((t) => clearInterval(t));
  let force;
  try { STORE.save({ leagues: [...leagues.entries()], echoStats: [...echoStats.entries()] }); } catch (e) { /* best-effort */ }
  const done = () => { if (force) clearTimeout(force); process.exit(0); };
  io.close(done);                       // closes HTTP + live sockets together
  force = setTimeout(done, 3000);       // never hang on a stuck client
  force.unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

server.listen(PORT, '0.0.0.0', () => log('info', 'server.start', { port: PORT, fast: FAST }));
module.exports = { server, io, rooms, replays, leagues, echoStats, echoSeen, health, pruneEcho, shutdown, VERSION };
