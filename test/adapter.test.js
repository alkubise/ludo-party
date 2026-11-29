/* Adapter contract tests: the 3D renderer must describe exactly the same board
 * as the authoritative rules and the existing SVG renderer. */
'use strict';

const assert = require('assert');
const L = require('../shared/ludo.js');
const A = require('../public/js/board-adapter.js');

let checks = 0;
function ok(name, fn) { fn(); checks++; void name; }
function eq(a, b, msg) { assert.deepStrictEqual(a, b, msg); }

/* 1. Coordinates are the shared geometry, untouched. */
ok('coords', () => {
  L.COLORS.forEach((c) => {
    for (let pos = -1; pos <= L.FINISH; pos++) {
      for (let ti = 0; ti < 4; ti++) {
        eq(A.coord(c, pos, ti), L.coord(c, pos, ti), `${c} ${pos} ${ti}`);
        const w = A.world(c, pos, ti);
        const c0 = L.coord(c, pos, ti);
        assert.ok(Math.abs(w[0] + 7.5 - c0[0]) < 1e-9 && Math.abs(w[1] + 7.5 - c0[1]) < 1e-9, `world ${c} ${pos} ${ti}`);
      }
    }
  });
});

/* 2. Walking a token shows every cell, never a jump. */
ok('paths', () => {
  eq(A.path('red', -1, 0), [0], 'leaving the base lands on the start cell');
  eq(A.path('red', 0, 4), [1, 2, 3, 4], 'four cells, one at a time');
  eq(A.path('red', 50, 56), [51, 52, 53, 54, 55, 56], 'into the home lane and centre');
  eq(A.path('green', 12, 13), [13], 'single step');
  eq(A.path('blue', 39, 40), [40], 'single step from a start cell');
});

/* 3. Pods and board corners share one mapping. */
ok('corners', () => {
  L.COLORS.forEach((c, i) => {
    for (let k = 0; k < 4; k++) {
      eq(A.corner(c, k), (i + k) % 4, `${c} rotated ${k}`);
    }
  });
  // The local player always ends up bottom-left (corner 3) after rotationFor().
  L.COLORS.forEach((c) => {
    const k = (3 - L.COLORS.indexOf(c) + 4) % 4;
    eq(A.corner(c, k), 3, `${c} should sit bottom-left`);
  });
});

/* 4. Scene model mirrors the server state and never invents a legal move. */
ok('scene', () => {
  const players = L.COLORS.map((c) => ({
    color: c, name: c, avatar: 0, left: false, done: 0, connected: true,
    tokens: [-1, -1, -1, -1], skin: null
  }));
  const st = { phase: 'playing', turn: 'green', dice: null, legal: [], players };
  let m = A.scene(st, { theme: 'royal', rotation: 2 });
  eq(m.players.length, 4);
  eq(m.legal, null, 'no legal moves before a roll');
  eq(m.turn, 'green');
  eq(m.theme, 'royal');
  eq(m.rotation, 2);
  eq(m.players[1].skin, { pawn: 'classic', finish: 'glossy' });

  st.dice = 6;
  st.legal = [0, 1];
  m = A.scene(st);
  eq(m.legal, { color: 'green', list: [0, 1], roll: 6 });

  // A token that leaves mid-game is not rendered.
  players[3].left = true;
  m = A.scene(st);
  eq(m.players.length, 3);
  eq(Object.prototype.hasOwnProperty.call(m.tokens, 'blue'), false);
});

/* 5. Adapter coordinates survive a real, rules-validated move + capture. */
ok('move + capture', () => {
  const players = {};
  L.COLORS.forEach((c) => {
    players[c] = { color: c, left: false, tokens: [-1, -1, -1, -1] };
  });
  // Red sits on track index 5 and steps to 6; green waits on 6 (not a safe cell).
  players.red.tokens[0] = 5;
  players.green.tokens[0] = (6 - L.START.green + L.TRACK_LEN) % L.TRACK_LEN;
  eq(L.trackIndex('green', players.green.tokens[0]), 6, 'green sits on the threatened cell');
  eq(L.trackIndex('red', 5), 5, 'red starts one cell short');
  assert.ok(!L.SAFE.has(6), 'capture cell must not be safe');

  const before = A.scene({ phase: 'playing', turn: 'red', dice: 1, legal: [0], players: L.COLORS.map((c) => players[c]) });
  const victim = A.coord('green', players.green.tokens[0], 0);

  const res = L.moveToken(players, 'red', 0, 1);
  eq(res.captured.length, 1, 'capture happened');
  const after = A.scene({ phase: 'playing', turn: 'red', dice: 1, legal: [], players: L.COLORS.map((c) => players[c]) });

  eq(after.tokens.red[0], 6, 'red advanced one cell');
  eq(after.tokens.green[0], -1, 'green returned to base');
  eq(A.coord('green', -1, 0), L.coord('green', -1, 0), 'base position is stable');
  assert.notDeepStrictEqual(victim, A.coord('green', -1, 0), 'victim moved');
  assert.ok(before.tokens.red[0] === 5, 'scene() does not mutate state');
});

/* 6. Rendering a full game never throws and always matches the token count. */
ok('full game', () => {
  const players = {};
  L.COLORS.forEach((c) => { players[c] = { color: c, left: false, tokens: [-1, -1, -1, -1], done: 0, name: c, avatar: 0, connected: true }; });
  let rolls = 0;
  let guard = 0;
  while (guard++ < 5000) {
    const color = L.COLORS[rolls % 4];
    const roll = 1 + ((rolls * 7 + 3) % 6);
    rolls++;
    const legal = L.legalMoves(players[color].tokens, roll);
    if (legal.length) {
      const ti = legal[0];
      const from = players[color].tokens[ti];
      const to = from === -1 ? 0 : from + roll;
      const steps = A.path(color, from, to);
      eq(steps[steps.length - 1], to, 'path ends on the authoritative target');
      L.moveToken(players, color, ti, roll);
      if (to === L.FINISH) players[color].done++;
      A.scene({ phase: 'playing', turn: color, dice: roll, legal, players: L.COLORS.map((c) => players[c]) });
    }
    const finished = L.COLORS.filter((c) => players[c].tokens.every((t) => t === L.FINISH));
    if (finished.length) break;
  }
  assert.ok(guard < 5000, 'game finished inside the guard');
});

console.log(`adapter.test.js: ${checks} assertions passed`);
