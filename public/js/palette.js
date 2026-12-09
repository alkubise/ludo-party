/* Ludo Party — the one colour source for the playing table.
 *
 * Phase 1 consolidated three copies of the player palette (board.js PAL,
 * board-art.js JEWEL and board3d.js PAL/DARK) into this module. No value
 * changed: every hex string below is byte-identical to the copy it replaces.
 *
 *   NEON  — the palette board.js is written against (same seats as tokens.css).
 *   JEWEL — the enamel palette board-art.js paints with; the look on screen.
 *
 * The 3D integers are parsed from the JEWEL hex strings, so the SVG chips, the
 * art pass and the WebGL pawns can never drift apart again.
 *
 * Loaded as a classic script before board.js and read by board3d.js (ESM)
 * through window.LudoPalette.
 */
(function (global) {
  'use strict';

  var NEON = {
    red: { main: '#ff2f9e', dark: '#7c0b52', hi: '#ffb3dd', lane: '#ff6cc0' },
    green: { main: '#2ee6a8', dark: '#0c6f52', hi: '#b6ffe8', lane: '#63f5c2' },
    yellow: { main: '#a78bfa', dark: '#4c1d95', hi: '#ddd0ff', lane: '#c4b5fd' },
    blue: { main: '#22e6ff', dark: '#0b6f8f', hi: '#b8f7ff', lane: '#57efff' }
  };

  var JEWEL = {
    red: { main: '#E8355B', dark: '#8E1030', hi: '#FFD3DE', lane: '#F0567A', pale: '#FBE0E6' },
    green: { main: '#12A86B', dark: '#07603F', hi: '#CFF6E6', lane: '#2BC184', pale: '#DAF6EA' },
    yellow: { main: '#E09407', dark: '#8A5300', hi: '#FFE7BC', lane: '#F2B23C', pale: '#FDEBCB' },
    blue: { main: '#2D6FE8', dark: '#123A96', hi: '#D2E2FF', lane: '#5592F5', pale: '#DCE8FF' }
  };

  var SETS = { neon: NEON, jewel: JEWEL };

  // A fresh object per call: board-art.js mutates its copy of Board.PAL.
  function pawns(name) {
    var set = SETS[name] || JEWEL, out = {};
    Object.keys(set).forEach(function (c) {
      out[c] = {};
      Object.keys(set[c]).forEach(function (k) { out[c][k] = set[c][k]; });
    });
    return out;
  }

  // Integers for Three.js, parsed from the same hex strings (no second table).
  function numeric(name, part) {
    var set = SETS[name] || JEWEL, key = part || 'main', out = {};
    Object.keys(set).forEach(function (c) { out[c] = parseInt(set[c][key].slice(1), 16); });
    return out;
  }

  global.LudoPalette = { NEON: NEON, JEWEL: JEWEL, pawns: pawns, numeric: numeric };
})(typeof window !== 'undefined' ? window : this);
