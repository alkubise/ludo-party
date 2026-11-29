/*
 * Ludo Party — board adapter.
 *
 * One translation layer between the authoritative room state and *any* board
 * renderer. The existing SVG board (public/js/board.js) keeps its own drawing
 * code; new renderers (Three.js) consume only this model, so they can never
 * disagree with the rules, the geometry or the server state.
 *
 * The adapter is pure: it never mutates the room state and never decides that a
 * move or a capture happened. It only describes the state it was given.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../../shared/ludo.js'));
  else root.BoardAdapter = factory(root.Ludo);
})(typeof self !== 'undefined' ? self : this, function (L) {
  'use strict';

  var COLORS = L.COLORS;

  /* Corner order on screen is TL, TR, BR, BL (clockwise). Rotating the table by
   * k quarter turns moves the colour at index i to corner (i + k) % 4 — the same
   * mapping the player pods use, so pods and board corners always agree. */
  function corner(color, k) {
    var i = COLORS.indexOf(color);
    return i < 0 ? 0 : (i + (k || 0) + 8) % 4;
  }

  /* Board coordinates in cell units (0..15). Identical to the SVG renderer. */
  function coord(color, pos, ti) {
    return L.coord(color, pos, ti);
  }

  /* Cell units centred on the table: -7.5 .. 7.5. Used by 3D renderers. */
  function world(color, pos, ti) {
    var c = L.coord(color, pos, ti);
    return [c[0] - 7.5, c[1] - 7.5];
  }

  /* Every cell a token visits, in order. A token leaving the base lands directly
   * on its start cell; otherwise it walks one cell at a time, so an animation can
   * never skip a cell or invent a shortcut. */
  function path(color, from, to) {
    var steps = [];
    if (to == null || to < 0) return steps;
    if (from === -1) return [to === L.FINISH ? L.FINISH : 0];
    for (var p = from + 1; p <= to; p++) steps.push(p);
    return steps;
  }

  /* Tokens of every seated player, keyed by colour: {red:[a,b,c,d], ...} */
  function tokens(players) {
    var out = {};
    (players || []).forEach(function (p) {
      if (p && !p.left && out[p.color] == null) out[p.color] = (p.tokens || []).slice();
    });
    return out;
  }

  function normaliseSkin(skin) {
    return {
      pawn: (skin && skin.pawn) || 'classic',
      finish: (skin && skin.finish) || 'glossy'
    };
  }

  /* Full render model. `opts` may carry {theme, rotation}. */
  function scene(st, opts) {
    opts = opts || {};
    var players = [];
    COLORS.forEach(function (c) {
      var p = (st.players || []).filter(function (x) { return x && x.color === c; })[0];
      if (!p) return;
      if (p.left) return;
      players.push({
        color: c,
        name: p.name,
        avatar: p.avatar,
        tokens: (p.tokens || []).slice(),
        done: p.done || 0,
        connected: p.connected !== false,
        active: st.phase === 'playing' && st.turn === c,
        skin: normaliseSkin(p.skin)
      });
    });
    var legal = null;
    if (st.phase === 'playing' && st.dice !== null && st.dice !== undefined && st.legal && st.legal.length) {
      legal = { color: st.turn, list: st.legal.slice(), roll: st.dice };
    }
    return {
      phase: st.phase,
      turn: st.phase === 'playing' ? st.turn : null,
      dice: st.dice === undefined ? null : st.dice,
      players: players,
      tokens: tokens(st.players),
      legal: legal,
      theme: opts.theme || 'classic',
      rotation: opts.rotation || 0
    };
  }

  return {
    COLORS: COLORS,
    corner: corner,
    coord: coord,
    world: world,
    path: path,
    tokens: tokens,
    normaliseSkin: normaliseSkin,
    scene: scene
  };
});
