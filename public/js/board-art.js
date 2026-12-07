/* Ludo Party — Lumen Court art layer.
 *
 * This module owns *only* the look of the table. It replaces the 2D board's
 * paint pass while every coordinate, path, tap target, animation timing and
 * capture/finish effect keeps running through shared/ludo.js and board.js.
 * Nothing here can change a move: the renderer reads the same geometry object
 * the server uses.
 *
 * Identity: an ivory crystal court inside a gold rail. Four jewelled citadels
 * hold the player seats, the 52-cell track is cut as pale stone tiles and the
 * centre is a gold seal with a crown. Deliberately not a wooden board and not
 * a copy of any competitor's layout.
 */
(function () {
  'use strict';
  var B = window.Board;
  if (!B) return;
  var L = window.Ludo;
  var NS = 'http://www.w3.org/2000/svg';

  /* ---- palette: muted jewel enamel, chosen for contrast on pale stone ----
     Owned by js/palette.js — the same hex strings feed the 3D pawns. */
  if (!window.LudoPalette) throw new Error('js/palette.js must load before js/board-art.js');
  var JEWEL = window.LudoPalette.pawns('jewel');
  // Mutating the shared object keeps chips, dice glow and 3D pawns in step.
  Object.keys(JEWEL).forEach(function (c) {
    var p = B.PAL[c], j = JEWEL[c];
    if (!p) return;
    p.main = j.main; p.dark = j.dark; p.hi = j.hi; p.lane = j.lane; p.pale = j.pale;
  });

  /* Every board theme is now a field wash under the same ivory stone, so
     readability never depends on which theme a player unlocked. */
  var FIELD = {
    classic: '#FCF8EE', wood: '#F8EEDB', neon: '#101B36', royal: '#FFFAEA',
    ocean: '#EEF8FB', desert: '#FBF1DC', cyberpunk: '#170F2B', sunset: '#FFF2E7',
    forest: '#F1F7F0', space: '#0D0A22', halloween: '#FFF4E4', ice: '#F1FAFF'
  };
  var GOLD = { light: '#FFF3D0', mid: '#E3C078', deep: '#8A6420', ink: '#4A3508' };

  function fieldOf(id) { return FIELD[id] || FIELD.classic; }
  function darkField(id) {
    return id === 'neon' || id === 'cyberpunk' || id === 'space';
  }

  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(n);
    return n;
  }
  function ref(id) { return 'url' + '(#' + id + ')'; }
  function stops(parent, list) {
    list.forEach(function (s) { el('stop', { offset: s[0], 'stop-color': s[1], 'stop-opacity': s[2] == null ? 1 : s[2] }, parent); });
  }
  function starPoints(cx, cy, ro, ri) {
    var pts = [];
    for (var i = 0; i < 10; i++) {
      var r = i % 2 ? ri : ro, a = -Math.PI / 2 + i * Math.PI / 5;
      pts.push((cx + r * Math.cos(a)).toFixed(2) + ',' + (cy + r * Math.sin(a)).toFixed(2));
    }
    return pts.join(' ');
  }
  function crown(cx, cy, s, fill, stroke) {
    return 'M' + (cx - s) + ' ' + (cy + s * 0.55) + ' L' + (cx - s * 1.1) + ' ' + (cy - s * 0.5) +
      ' L' + (cx - s * 0.4) + ' ' + (cy + s * 0.1) + ' L' + cx + ' ' + (cy - s) +
      ' L' + (cx + s * 0.4) + ' ' + (cy + s * 0.1) + ' L' + (cx + s * 1.1) + ' ' + (cy - s * 0.5) +
      ' L' + (cx + s) + ' ' + (cy + s * 0.55) + ' Z';
  }

  function defs(svg, theme) {
    var d = el('defs', null, svg);
    var goldRail = el('linearGradient', { id: 'lumen-rail', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, d);
    stops(goldRail, [[0, GOLD.light], [0.18, GOLD.mid], [0.42, GOLD.light], [0.68, GOLD.mid], [1, GOLD.deep]]);
    var brass = el('linearGradient', { id: 'brass-rim', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, d);
    stops(brass, [[0, '#FFF6DA'], [0.4, GOLD.mid], [0.72, GOLD.deep], [1, '#FFEFC2']]);
    var field = el('linearGradient', { id: 'lumen-field', x1: '10%', y1: '0%', x2: '90%', y2: '100%' }, d);
    var f = fieldOf(theme), dark = darkField(theme);
    stops(field, [[0, f], [0.55, f], [1, dark ? f : '#F4EBD8']]);
    var grain = el('pattern', { id: 'lumen-grain', width: '2.4', height: '2.4', patternUnits: 'userSpaceOnUse' }, d);
    el('circle', { cx: '.7', cy: '.7', r: '.16', fill: GOLD.deep, opacity: dark ? '.22' : '.14' }, grain);
    var glow = el('filter', { id: 'lumen-soft', x: '-40%', y: '-40%', width: '180%', height: '180%' }, d);
    el('feGaussianBlur', { stdDeviation: '.9', result: 'b' }, glow);
    var merge = el('feMerge', null, glow);
    el('feMergeNode', { in: 'b' }, merge);
    el('feMergeNode', { in: 'SourceGraphic' }, merge);

    L.COLORS.forEach(function (c) {
      var p = JEWEL[c];
      ['glossy', 'matte', 'gold', 'chrome', 'glass', 'neon'].forEach(function (fin) {
        var base = fin === 'gold' ? '#E8C17A' : fin === 'chrome' ? '#DDE5E6'
          : fin === 'matte' ? p.dark : fin === 'glass' || fin === 'neon' ? p.hi : p.main;
        var pg = el('linearGradient', { id: 'jewel-' + c + '-' + fin, x1: '18%', y1: '0%', x2: '82%', y2: '100%' }, d);
        stops(pg, [[0, p.hi], [0.22, base], [0.62, base], [1, p.dark]]);
      });
      var sg = el('radialGradient', { id: 'jewel-ground-' + c, cx: '50%', cy: '50%', r: '50%' }, d);
      stops(sg, [[0, 'rgba(8, 6, 3, .34)'], [0.6, 'rgba(8, 6, 3, .16)'], [1, 'rgba(8, 6, 3, 0)']]);
      var panel = el('linearGradient', { id: 'lumen-panel-' + c, x1: '0%', y1: '0%', x2: '70%', y2: '100%' }, d);
      stops(panel, [[0, '#FFFFFF', 0.75], [0.52, p.pale], [1, p.pale, 0.85]]);
      var seal = el('linearGradient', { id: 'lumen-seal-' + c, x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, d);
      stops(seal, [[0, p.main], [0.6, p.main], [1, p.dark]]);
    });
  }

  /* One stone tile: inset face, top light, bottom shade, engraved edge. */
  function tile(g, x, y, face, edge, width) {
    el('rect', { x: x + 0.45, y: y + 0.45, width: 9.1, height: 9.1, rx: 1.6, fill: face, stroke: edge, 'stroke-width': width || 0.35 }, g);
    el('rect', { x: x + 0.95, y: y + 0.9, width: 8.1, height: 2.9, rx: 1.1, fill: '#FFFFFF', opacity: '.42' }, g);
    el('path', { d: 'M' + (x + 1.4) + ' ' + (y + 8.6) + 'H' + (x + 8.6), stroke: GOLD.deep, 'stroke-width': '.3', opacity: '.14' }, g);
  }

  function citadel(g, c) {
    var p = JEWEL[c], o = L.BASE_ORIGIN[c], bx = o[0] * 10, by = o[1] * 10;
    var bg = el('g', { 'class': 'base', 'data-color': c }, g);
    el('rect', { 'class': 'base-halo', x: bx + 0.6, y: by + 0.6, width: 58.8, height: 58.8, rx: 6.4, fill: 'none', stroke: p.main, 'stroke-width': '1.4', opacity: '.0' }, bg);
    el('rect', { x: bx - 0.15, y: by + 0.15, width: 58.3, height: 58.3, rx: 5.6, fill: p.dark, opacity: '.5' }, bg);
    el('rect', { x: bx + 0.1, y: by + 0.1, width: 57.8, height: 57.8, rx: 5.2, fill: p.main, stroke: p.dark, 'stroke-width': '.35' }, bg);
    el('rect', { x: bx + 1.4, y: by + 1.4, width: 55.2, height: 55.2, rx: 4.4, fill: ref('lumen-panel-' + c) }, bg);
    el('rect', { x: bx + 1.4, y: by + 1.4, width: 55.2, height: 55.2, rx: 4.4, fill: 'none', stroke: p.dark, 'stroke-width': '.28', opacity: '.45' }, bg);
    el('rect', { x: bx + 2.7, y: by + 2.7, width: 52.6, height: 52.6, rx: 3.6, fill: 'none', stroke: GOLD.mid, 'stroke-width': '.45', opacity: '.9' }, bg);
    el('rect', { x: bx + 4.1, y: by + 4.1, width: 49.8, height: 49.8, rx: 3, fill: 'none', stroke: p.main, 'stroke-width': '.22', opacity: '.38' }, bg);
    // seat crest, facing into the court: crown over a base bar
    var crest = {
      red: [bx + 6.6, by + 6.8], green: [bx + 51, by + 6.8],
      yellow: [bx + 51, by + 51], blue: [bx + 6.6, by + 51]
    }[c];
    // seat badge: one gold keyed stud in the player's jewel, readable at any size
    el('circle', { cx: crest[0], cy: crest[1], r: 2.7, fill: p.main, stroke: GOLD.deep, 'stroke-width': '.45' }, bg);
    el('circle', { cx: crest[0], cy: crest[1], r: 1.35, fill: 'none', stroke: GOLD.light, 'stroke-width': '.4', opacity: '.95' }, bg);

    L.BASE_SPOTS.forEach(function (s) {
      var cx = (o[0] + s[0]) * 10, cy = (o[1] + s[1]) * 10;
      el('circle', { cx: cx + 0.28, cy: cy + 0.36, r: 6.3, fill: p.dark, opacity: '.22' }, bg);
      el('circle', { cx: cx, cy: cy, r: 6.2, fill: '#FFFFFF', opacity: '.66' }, bg);
      el('circle', { cx: cx, cy: cy, r: 6.2, fill: 'none', stroke: p.main, 'stroke-width': '.6' }, bg);
      el('circle', { cx: cx, cy: cy, r: 5.05, fill: 'none', stroke: GOLD.mid, 'stroke-width': '.3', opacity: '.95' }, bg);
    });
  }

  function centre(g) {
    el('circle', { cx: 75, cy: 75, r: 23, fill: '#EADFC6', opacity: '.55' }, g);
    [
      ['red', '60,60 60,90 75,75'], ['green', '60,60 90,60 75,75'],
      ['yellow', '90,60 90,90 75,75'], ['blue', '60,90 90,90 75,75']
    ].forEach(function (p) {
      el('polygon', { points: p[1], fill: ref('lumen-seal-' + p[0]), stroke: GOLD.mid, 'stroke-width': '.5', 'stroke-linejoin': 'round' }, g);
    });
    // finish pockets: where each seat's pawns park
    L.COLORS.forEach(function (c) {
      var d = L.FIN_DIR[c];
      el('circle', { cx: 75 + d[0] * 5.4, cy: 75 + d[1] * 5.4, r: 2.1, fill: JEWEL[c].main, opacity: '.85', stroke: GOLD.deep, 'stroke-width': '.25' }, g);
    });
    el('circle', { cx: 75, cy: 75, r: 8.6, fill: fieldFill, stroke: GOLD.mid, 'stroke-width': '1.1' }, g);
    el('circle', { cx: 75, cy: 75, r: 7.1, fill: 'none', stroke: GOLD.deep, 'stroke-width': '.3', opacity: '.5' }, g);
    el('circle', { cx: 75, cy: 75, r: 6.25, fill: 'none', stroke: GOLD.mid, 'stroke-width': '.3', opacity: '.8', 'stroke-dasharray': '1.1 1.4' }, g);
    // faceted centre gem: instantly readable at any board size
    el('path', { d: 'M75 70.6 L78.6 75 L75 79.4 L71.4 75 Z', fill: GOLD.light, stroke: GOLD.deep, 'stroke-width': '.45', 'stroke-linejoin': 'round' }, g);
    el('path', { d: 'M75 70.6 L78.6 75 L75 75 Z', fill: '#FFFFFF', opacity: '.85' }, g);
    el('path', { d: 'M75 75 L78.6 75 L75 79.4 Z', fill: GOLD.deep, opacity: '.35' }, g);
  }

  var fieldFill = FIELD.classic;

  function draw(board) {
    var svg = board.svg, theme = board.theme;
    fieldFill = fieldOf(theme);
    var dark = darkField(theme);
    svg.setAttribute('data-theme', theme);
    svg.innerHTML = '';
    defs(svg, theme);

    // ---- rail + field -----------------------------------------------------
    var table = el('g', { 'class': 'table-layer', 'pointer-events': 'none' }, svg);
    el('rect', { x: 1.4, y: 3.2, width: 147.4, height: 147.4, rx: 9, fill: '#05070D', opacity: '.30' }, table);
    el('rect', { x: 0.5, y: 0.5, width: 149, height: 149, rx: 8, fill: ref('lumen-rail'), stroke: GOLD.deep, 'stroke-width': '.5' }, table);
    el('rect', { x: 1.9, y: 1.9, width: 146.2, height: 146.2, rx: 5.8, fill: '#FFF9E8', stroke: GOLD.deep, 'stroke-width': '.22', opacity: '.95' }, table);
    el('rect', { x: 2.8, y: 2.8, width: 144.4, height: 144.4, rx: 5, fill: ref('lumen-field') }, table);
    el('rect', { x: 2.8, y: 2.8, width: 144.4, height: 144.4, rx: 5, fill: ref('lumen-grain'), opacity: '.7' }, table);
    // four gold studs on the rail
    [[4.9, 4.9], [145.1, 4.9], [145.1, 145.1], [4.9, 145.1]].forEach(function (s) {
      el('path', { d: 'M' + s[0] + ' ' + (s[1] - 1.8) + ' L' + (s[0] + 1.8) + ' ' + s[1] + ' L' + s[0] + ' ' + (s[1] + 1.8) + ' L' + (s[0] - 1.8) + ' ' + s[1] + ' Z',
        fill: GOLD.light, stroke: GOLD.deep, 'stroke-width': '.3' }, table);
    });

    var g = el('g', { 'class': 'court-layer' }, svg);

    // ---- citadels ---------------------------------------------------------
    L.COLORS.forEach(function (c) { citadel(g, c); });

    // ---- track ------------------------------------------------------------
    var startOf = {};
    L.COLORS.forEach(function (c) { startOf[L.START[c]] = c; });
    L.TRACK.forEach(function (cell, i) {
      var x = cell[0] * 10, y = cell[1] * 10, owner = startOf[i];
      if (owner) {
        tile(g, x, y, JEWEL[owner].main, JEWEL[owner].dark, '.5');
        el('rect', { x: x + 0.95, y: y + 0.95, width: 8.1, height: 2.6, rx: 1, fill: '#FFFFFF', opacity: '.18' }, g);
        var nx = L.TRACK[(i + 1) % 52];
        var ang = Math.atan2(nx[1] - cell[1], nx[0] - cell[0]) * 180 / Math.PI;
        el('g', { transform: 'translate(' + (x + 5) + ' ' + (y + 5) + ') rotate(' + ang + ')' }, g).innerHTML =
          '<path d="M-1.7 -1.9 L2.3 0 L-1.7 1.9 Z" fill="#FFFFFF" stroke="' + JEWEL[owner].dark + '" stroke-width=".28" stroke-linejoin="round"/>';
      } else {
        tile(g, x, y, dark ? '#FBF3E1' : '#FFFFFF', '#D8C4A2');
        if (L.SAFE.has(i)) {
          el('polygon', { points: starPoints(x + 5, y + 5, 3.2, 1.35), fill: GOLD.mid, stroke: GOLD.deep, 'stroke-width': '.25', 'stroke-linejoin': 'round' }, g);
        }
      }
    });

    // ---- home lanes -------------------------------------------------------
    var ang = { red: 0, green: 90, yellow: 180, blue: 270 };
    L.COLORS.forEach(function (c) {
      L.LANES[c].forEach(function (cell) {
        var x = cell[0] * 10, y = cell[1] * 10;
        el('rect', { x: x + 0.45, y: y + 0.45, width: 9.1, height: 9.1, rx: 1.6, fill: JEWEL[c].main, stroke: JEWEL[c].dark, 'stroke-width': '.45' }, g);
        el('rect', { x: x + 0.95, y: y + 0.9, width: 8.1, height: 2.7, rx: 1, fill: '#FFFFFF', opacity: '.2' }, g);
        el('g', { transform: 'translate(' + (x + 5) + ' ' + (y + 5.1) + ') rotate(' + ang[c] + ')' }, g).innerHTML =
          '<path d="M-1.4 -1.9 L1.4 0 L-1.4 1.9" fill="none" stroke="#FFFFFF" stroke-width=".9" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/>';
      });
    });

    // ---- centre seal ------------------------------------------------------
    centre(g);

    // inner rail register drawn last so no tile can bleed over it
    el('rect', { x: 2.7, y: 2.7, width: 144.6, height: 144.6, rx: 5.1, fill: 'none', stroke: GOLD.deep, 'stroke-width': '.28', opacity: '.42' }, table);
    el('rect', { x: 2.05, y: 2.05, width: 145.9, height: 145.9, rx: 5.7, fill: 'none', stroke: GOLD.light, 'stroke-width': '.3', opacity: '.7' }, table);

    board.gFoot = el('g', { 'class': 'foot-layer', 'pointer-events': 'none' }, svg);
    board.gDest = el('g', { 'class': 'dest-layer' }, svg);
    board.gTok = el('g', { 'class': 'tok-layer' }, svg);
    board.gFx = el('g', { 'class': 'fx-layer', 'pointer-events': 'none' }, svg);
  }

  B.prototype.draw = function () { draw(this); };
  window.LumenArt = { draw: draw, JEWEL: JEWEL, FIELD: FIELD };
})();
