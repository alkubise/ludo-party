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

    /* ---- paper: warm ivory with a quiet light from the upper left ------- */
    var paper = el('linearGradient', { id: 'court-paper', x1: '0%', y1: '0%', x2: '86%', y2: '100%' }, d);
    stops(paper, [[0, '#FFFDF7'], [0.42, '#FBF3E1'], [0.78, '#F4E8CE'], [1, '#EDDDBB']]);
    var light = el('radialGradient', { id: 'court-light', cx: '32%', cy: '16%', r: '86%' }, d);
    stops(light, [[0, '#FFFFFF', 0.62], [0.46, '#FFF9E8', 0.22], [1, '#FFFFFF', 0]]);
    var vign = el('radialGradient', { id: 'court-vignette', cx: '50%', cy: '46%', r: '64%' }, d);
    stops(vign, [[0, '#4A3508', 0], [0.68, '#4A3508', 0.02], [0.92, '#4A3508', 0.09], [1, '#4A3508', 0.16]]);

    /* fine laid-paper grain: two hairlines and a fibre fleck per 3.2 units */
    var grain = el('pattern', { id: 'court-grain', width: '3.2', height: '3.2', patternUnits: 'userSpaceOnUse' }, d);
    el('path', { d: 'M0 3.2L3.2 0', fill: 'none', stroke: GOLD.deep, 'stroke-width': '.16', opacity: '.16' }, grain);
    el('path', { d: 'M1.1 0V3.2', fill: 'none', stroke: GOLD.deep, 'stroke-width': '.1', opacity: '.09' }, grain);
    el('circle', { cx: '2.6', cy: '2.5', r: '.11', fill: GOLD.deep, opacity: '.14' }, grain);

    /* ---- champagne gold foil: five specular bands, never a flat yellow -- */
    var foil = el('linearGradient', { id: 'court-foil', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, d);
    stops(foil, [
      [0, '#FFF9E4'], [0.14, '#F3DFAE'], [0.3, '#CDA55A'],
      [0.44, '#FFF4D2'], [0.57, '#D9B66D'], [0.72, '#B98D36'],
      [0.86, '#F7E7BF'], [1, '#E3C078']
    ]);
    var brass = el('linearGradient', { id: 'brass-rim', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, d);
    stops(brass, [[0, GOLD.light], [0.45, GOLD.mid], [0.7, '#B98D36'], [1, GOLD.light]]);

    /* ---- pale stone: two tones alternate so the track has a quiet beat --- */
    var faceA = el('linearGradient', { id: 'tile-face-a', x1: '18%', y1: '0%', x2: '82%', y2: '100%' }, d);
    stops(faceA, [[0, '#FFFEFA'], [0.44, '#FCF5E5'], [1, '#EFE1C4']]);
    var faceB = el('linearGradient', { id: 'tile-face-b', x1: '18%', y1: '0%', x2: '82%', y2: '100%' }, d);
    stops(faceB, [[0, '#FFFCF3'], [0.44, '#F8EED9'], [1, '#EADAB8']]);

    /* ---- centre: gold seal, warm halo, engraved ivory face --------------- */
    var halo = el('radialGradient', { id: 'court-halo', cx: '50%', cy: '50%', r: '50%' }, d);
    stops(halo, [[0, '#FFF0C4', 0.5], [0.5, '#E3C078', 0.22], [1, '#E3C078', 0]]);
    var sealFace = el('radialGradient', { id: 'seal-face', cx: '38%', cy: '30%', r: '72%' }, d);
    stops(sealFace, [[0, '#FFFDF6'], [0.52, '#F7EDD6'], [1, '#E1CB9C']]);
    // arena-glow filter (needed by pit/crystal hole design).
    var glow = el('filter', { id: 'arena-glow', x: '-30%', y: '-30%', width: '160%', height: '160%' }, d);
    el('feGaussianBlur', { stdDeviation: '1.1', result: 'b' }, glow);
    var merge = el('feMerge', null, glow);
    el('feMergeNode', { in: 'b' }, merge);
    el('feMergeNode', { in: 'SourceGraphic' }, merge);

    L.COLORS.forEach(function (c) {
      var p = JEWEL[c];
      /* enamel: one lit facet, one shaded facet — used by starts and lanes */
      var en = el('linearGradient', { id: 'enamel-' + c, x1: '16%', y1: '0%', x2: '84%', y2: '100%' }, d);
      stops(en, [[0, p.hi], [0.2, p.lane], [0.62, p.main], [1, p.dark]]);
      /* citadel plate: the owner metal band around the pale seat panel */
      var plate = el('linearGradient', { id: 'citadel-plate-' + c, x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, d);
      stops(plate, [[0, p.hi], [0.16, p.lane], [0.48, p.main], [0.82, p.dark], [1, p.main]]);
      /* seat panel: white enamel with a jewel-tinted edge */
      var panel = el('radialGradient', { id: 'citadel-panel-' + c, cx: '30%', cy: '22%', r: '86%' }, d);
      stops(panel, [[0, '#FFFFFF', 0.98], [0.58, '#FFFCF4', 0.94], [1, p.pale]]);
      /* pawn well: a shallow recessed cup */
      var well = el('radialGradient', { id: 'well-' + c, cx: '38%', cy: '30%', r: '74%' }, d);
      stops(well, [[0, '#FFFFFF', 0.98], [0.6, '#FFFDF6', 0.9], [1, p.pale]]);
      /* pit glow/ring (crystal hole design) */
      var pg = el('radialGradient', { id: 'pit-glow-' + c, cx: '50%', cy: '50%', r: '50%' }, d);
      stops(pg, [[0, p.hi, '.55'], [0.45, p.main, '.28'], [1, p.main, '0']]);
      var pr = el('radialGradient', { id: 'pit-ring-' + c, cx: '50%', cy: '50%', r: '50%' }, d);
      stops(pr, [[0, p.hi, '.9'], [0.25, p.main, '.85'], [0.5, p.main, '.78'], [0.75, p.dark, '.7'], [0.9, p.dark, '.65'], [1, '#081e37', '.5']]);
      /* seal quadrant: the seat's colour at half strength under the gold */
      var seal = el('linearGradient', { id: 'seal-' + c, x1: '0%', y1: '0%', x2: '80%', y2: '100%' }, d);
      stops(seal, [[0, p.lane], [0.5, p.main], [1, p.dark]]);
      var lanePlate = el('linearGradient', { id: 'lane-plate-' + c, x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, d);
      stops(lanePlate, [[0, p.hi], [0.12, p.main], [0.88, p.dark], [1, p.main]]);
      /* pawn art gradients kept byte-compatible with board.js paint ids */
      ['glossy', 'matte', 'gold', 'chrome', 'glass', 'neon'].forEach(function (fin) {
        var base = fin === 'gold' ? '#E8C17A' : fin === 'chrome' ? '#DDE5E6'
          : fin === 'matte' ? p.dark : fin === 'glass' || fin === 'neon' ? p.hi : p.main;
        var pg = el('linearGradient', { id: 'jewel-' + c + '-' + fin, x1: '18%', y1: '0%', x2: '82%', y2: '100%' }, d);
        stops(pg, [[0, p.hi], [0.22, base], [0.62, base], [1, p.dark]]);
      });
      var sg = el('radialGradient', { id: 'jewel-ground-' + c, cx: '50%', cy: '50%', r: '50%' }, d);
      stops(sg, [[0, 'rgba(8, 6, 3, .34)'], [0.6, 'rgba(8, 6, 3, .16)'], [1, 'rgba(8, 6, 3, 0)']]);
    });
  }

  /* ==========================================================================
     TRACK — a stone tile cut into the paper: contact shadow, bevel light,
     bottom shade and an engraved keyline. Two tones alternate for rhythm.
     ========================================================================== */
  function stoneTile(g, x, y, alt) {
    el('rect', { x: x + 0.5, y: y + 0.72, width: 9, height: 9, rx: 2.1, fill: GOLD.ink, opacity: '.11' }, g);
    el('rect', {
      x: x + 0.55, y: y + 0.55, width: 8.9, height: 8.9, rx: 2.05,
      fill: ref(alt ? 'tile-face-b' : 'tile-face-a'), stroke: '#C9A76B', 'stroke-width': '.3'
    }, g);
    el('rect', { x: x + 1.0, y: y + 0.95, width: 8.0, height: 1.25, rx: 0.62, fill: '#FFFDF6', opacity: '.78' }, g);
    el('rect', { x: x + 1.05, y: y + 8.05, width: 7.9, height: 0.5, rx: 0.25, fill: GOLD.deep, opacity: '.12' }, g);
    el('rect', { x: x + 1.45, y: y + 1.4, width: 7.1, height: 7.15, rx: 1.2, fill: 'none', stroke: '#C9A76B', 'stroke-width': '.22', opacity: '.5' }, g);
  }

  /* A start tile is a jewel enamel block with a gold keyline and a white
     direction chevron; the owner colour is always the strongest signal. */
  function startTile(g, x, y, c) {
    el('rect', { x: x + 0.5, y: y + 0.72, width: 9, height: 9, rx: 2.1, fill: GOLD.ink, opacity: '.2' }, g);
    el('rect', {
      x: x + 0.55, y: y + 0.55, width: 8.9, height: 8.9, rx: 2.05,
      fill: ref('enamel-' + c), stroke: GOLD.deep, 'stroke-width': '.45'
    }, g);
    el('path', {
      d: 'M' + (x + 1.7) + ' ' + (y + 1.1) + ' H' + (x + 8.3) +
        ' Q' + (x + 8.9) + ' ' + (y + 1.1) + ' ' + (x + 8.9) + ' ' + (y + 1.7),
      fill: 'none', stroke: '#FFFFFF', 'stroke-width': '.55', opacity: '.42'
    }, g);
    el('rect', { x: x + 1.15, y: y + 1.1, width: 7.7, height: 7.8, rx: 1.55, fill: 'none', stroke: GOLD.light, 'stroke-width': '.25', opacity: '.6' }, g);
  }

  /* A chevron is casting its own small shadow so it reads as an inlay. */
  function chevron(parent, x, y, deg, scale, opacity) {
    var t = 'rotate(' + deg + ')' + (scale === 1 ? '' : ' scale(' + scale + ')');
    el('path', {
      d: 'M-1.7 -2.1 L1.6 0 L-1.7 2.1', fill: 'none', stroke: GOLD.ink,
      'stroke-width': '1.05', 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
      opacity: '.22', transform: 'translate(' + x + ' ' + (y + 0.3) + ') ' + t
    }, parent);
    el('path', {
      d: 'M-1.7 -2.1 L1.6 0 L-1.7 2.1', fill: 'none', stroke: '#FFFFFF',
      'stroke-width': '1.05', 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
      opacity: opacity, transform: 'translate(' + x + ' ' + y + ') ' + t
    }, parent);
  }

  /* Emblem for a safe cell: an embossed gold star on the stone. */
  function safeStar(g, cx, cy, r) {
    el('polygon', { points: starPoints(cx, cy + 0.34, r, r * 0.43), fill: GOLD.ink, opacity: '.2', 'stroke-linejoin': 'round' }, g);
    el('polygon', {
      points: starPoints(cx, cy, r, r * 0.43), fill: ref('court-foil'),
      stroke: GOLD.deep, 'stroke-width': '.28', 'stroke-linejoin': 'round'
    }, g);
    el('polygon', {
      points: starPoints(cx, cy - 0.1, r * 0.62, r * 0.27), fill: 'none',
      stroke: GOLD.light, 'stroke-width': '.24', opacity: '.85', 'stroke-linejoin': 'round'
    }, g);
  }

  /* ==========================================================================
     CITADEL — a jewelled plaque: owner-metal frame, pale enamel seat panel,
     engraved filigree, a gold crest and four recessed pawn wells.
     ========================================================================== */
  function citadel(g, c) {
    var p = JEWEL[c], o = L.BASE_ORIGIN[c], bx = o[0] * 10, by = o[1] * 10;
    var bg = el('g', { 'class': 'base', 'data-color': c }, g);

    // plate depth
    el('rect', { x: bx + 1.1, y: by + 1.6, width: 57.8, height: 57.8, rx: 6.6, fill: GOLD.ink, opacity: '.17' }, bg);
    el('rect', {
      'class': 'base-bg', x: bx + 1, y: by + 1, width: 58, height: 58, rx: 6.2,
      fill: ref('citadel-plate-' + c), stroke: GOLD.deep, 'stroke-width': '.55'
    }, bg);
    // bevel light along the top and left of the metal band
    el('path', {
      d: 'M' + (bx + 4.2) + ' ' + (by + 1.7) + ' H' + (bx + 55.6) +
        ' Q' + (bx + 57.9) + ' ' + (by + 1.7) + ' ' + (bx + 57.9) + ' ' + (by + 4.0),
      fill: 'none', stroke: '#FFFFFF', 'stroke-width': '.85', opacity: '.4'
    }, bg);
    el('path', {
      d: 'M' + (bx + 1.7) + ' ' + (by + 4.2) + ' V' + (by + 55.6),
      fill: 'none', stroke: '#FFFFFF', 'stroke-width': '.7', opacity: '.22'
    }, bg);
    // gold keyline and dark inner rule separate metal from enamel
    el('rect', { x: bx + 2.5, y: by + 2.5, width: 55, height: 55, rx: 4.8, fill: 'none', stroke: GOLD.light, 'stroke-width': '.6', opacity: '.82' }, bg);
    el('rect', { x: bx + 3.3, y: by + 3.3, width: 53.4, height: 53.4, rx: 4.4, fill: 'none', stroke: GOLD.ink, 'stroke-width': '.35', opacity: '.5' }, bg);
    // seat panel
    el('rect', {
      x: bx + 3.7, y: by + 3.7, width: 52.6, height: 52.6, rx: 4.1,
      fill: ref('citadel-panel-' + c), stroke: GOLD.deep, 'stroke-width': '.3'
    }, bg);
    el('rect', { x: bx + 5.2, y: by + 5.2, width: 49.6, height: 49.6, rx: 3.2, fill: 'none', stroke: GOLD.mid, 'stroke-width': '.28', opacity: '.7' }, bg);

    // crest: a gold medallion with the crown cut in the owner's ink
    var crest = {
      red: [bx + 9.4, by + 9.4], green: [bx + 50.6, by + 9.4],
      yellow: [bx + 50.6, by + 50.6], blue: [bx + 9.4, by + 50.6]
    }[c];

    // corner filigree: three engraved brackets, never under the crest
    var ins = 6.6;
    [[bx + ins, by + ins, 1, 1], [bx + 60 - ins, by + ins, -1, 1],
      [bx + ins, by + 60 - ins, 1, -1], [bx + 60 - ins, by + 60 - ins, -1, -1]].forEach(function (k) {
      if (Math.abs(k[0] - crest[0]) < 8 && Math.abs(k[1] - crest[1]) < 8) return;
      el('path', {
        d: 'M' + (k[0] + 2.4 * k[2]) + ' ' + k[1] + ' H' + k[0] + ' V' + (k[1] + 2.4 * k[3]),
        fill: 'none', stroke: GOLD.mid, 'stroke-width': '.55', opacity: '.75',
        'stroke-linecap': 'round'
      }, bg);
      el('circle', { cx: k[0] + 3.3 * k[2], cy: k[1] + 3.3 * k[3], r: '.5', fill: p.main, opacity: '.75' }, bg);
    });
    el('circle', { cx: crest[0] + 0.3, cy: crest[1] + 0.4, r: 3.3, fill: GOLD.ink, opacity: '.22' }, bg);
    el('circle', { cx: crest[0], cy: crest[1], r: 3.2, fill: ref('court-foil'), stroke: GOLD.deep, 'stroke-width': '.35' }, bg);
    el('circle', { cx: crest[0], cy: crest[1], r: 2.45, fill: 'none', stroke: GOLD.ink, 'stroke-width': '.25', opacity: '.45' }, bg);
    el('path', {
      d: crown(crest[0], crest[1] + 0.35, 1.55, p.dark, GOLD.ink),
      fill: p.dark, stroke: GOLD.ink, 'stroke-width': '.2', 'stroke-linejoin': 'round'
    }, bg);
    el('circle', { cx: crest[0], cy: crest[1] - 1.55, r: '.32', fill: p.main }, bg);

    // pawn wells: recessed cups for the four pieces
    L.BASE_SPOTS.forEach(function (s) {
      var cx = (o[0] + s[0]) * 10, cy = (o[1] + s[1]) * 10;
      el('circle', { cx: cx + 0.2, cy: cy + 0.45, r: 4.6, fill: GOLD.ink, opacity: '.13' }, bg);
      // Crystal hole (copied from battle drawHole design) replaces the pawn well.
      if (window.Board && typeof window.Board.pit === 'function') {
        window.Board.pit(bg, cx, cy, c, { r: 3.6, markers: true, colored: true });
      }
    });
  }

  /* Home lanes are a single enamel inlay with a gold surround, cut into five
     cells; the chevrons are the direction of travel. */
  function lane(g, c) {
    var p = JEWEL[c], cells = L.LANES[c];
    var xs = cells.map(function (v) { return v[0] * 10; });
    var ys = cells.map(function (v) { return v[1] * 10; });
    var x0 = Math.min.apply(null, xs) - 0.55, x1 = Math.max.apply(null, xs) + 10.55;
    var y0 = Math.min.apply(null, ys) - 0.55, y1 = Math.max.apply(null, ys) + 10.55;

    el('rect', { x: x0, y: y0 + 0.45, width: x1 - x0, height: y1 - y0, rx: 2.8, fill: GOLD.ink, opacity: '.2' }, g);
    el('rect', {
      x: x0, y: y0, width: x1 - x0, height: y1 - y0, rx: 2.8,
      fill: ref('lane-plate-' + c), stroke: GOLD.deep, 'stroke-width': '.6'
    }, g);
    el('rect', {
      x: x0 + 0.55, y: y0 + 0.55, width: x1 - x0 - 1.1, height: y1 - y0 - 1.1, rx: 2.4,
      fill: 'none', stroke: GOLD.light, 'stroke-width': '.28', opacity: '.65'
    }, g);

    var ang = { red: 0, green: 90, yellow: 180, blue: 270 }[c];
    cells.forEach(function (cell) {
      var x = cell[0] * 10, y = cell[1] * 10;
      el('rect', {
        x: x + 0.4, y: y + 0.4, width: 9.2, height: 9.2, rx: 1.9,
        fill: ref('enamel-' + c), stroke: GOLD.ink, 'stroke-width': '.3', opacity: '.98'
      }, g);
      el('rect', { x: x + 1.1, y: y + 0.9, width: 7.8, height: 1.35, rx: 0.65, fill: '#FFFFFF', opacity: '.26' }, g);
      el('rect', { x: x + 1.2, y: y + 1.2, width: 7.6, height: 7.6, rx: 1.4, fill: 'none', stroke: p.hi, 'stroke-width': '.22', opacity: '.35' }, g);
      chevron(g, x + 5, y + 5.2, ang, 1.02, 0.92);
    });
  }

  /* ==========================================================================
     CENTRE — four enamel facets under a gold seal. The finished pawns park on
     the ivory medallion, so it is a display stand, not a logo.
     ========================================================================== */
  function centre(g) {
    el('circle', { cx: 75, cy: 75, r: 17, fill: ref('court-halo') }, g);

    var quads = [
      ['red', '60,60 60,90 75,75'], ['green', '60,60 90,60 75,75'],
      ['yellow', '90,60 90,90 75,75'], ['blue', '60,90 90,90 75,75']
    ];
    quads.forEach(function (q) {
      el('polygon', {
        points: q[1], fill: ref('seal-' + q[0]), stroke: GOLD.ink,
        'stroke-width': '.65', 'stroke-linejoin': 'round'
      }, g);
      el('polygon', { points: q[1], fill: '#FFFFFF', opacity: '.07', 'stroke-linejoin': 'round' }, g);
    });
    // bevel: a lit gold diamond edge and a fine inner keyline
    el('path', {
      d: 'M75 60.4 L89.6 75 L75 89.6 L60.4 75 Z', fill: 'none',
      stroke: ref('court-foil'), 'stroke-width': '1.3', 'stroke-linejoin': 'round'
    }, g);
    el('path', {
      d: 'M75 62.6 L87.4 75 L75 87.4 L62.6 75 Z', fill: 'none',
      stroke: GOLD.light, 'stroke-width': '.35', opacity: '.55', 'stroke-linejoin': 'round'
    }, g);

    // gold seal: shadow, foil ring, recess, engraved ivory face
    el('circle', { cx: 75, cy: 75.5, r: 7.5, fill: GOLD.ink, opacity: '.22' }, g);
    el('circle', { cx: 75, cy: 75, r: 7.1, fill: ref('court-foil'), stroke: GOLD.ink, 'stroke-width': '.4' }, g);
    el('circle', { cx: 75, cy: 75, r: 5.95, fill: GOLD.deep, opacity: '.3' }, g);
    el('circle', { cx: 75, cy: 75, r: 5.5, fill: ref('seal-face'), stroke: GOLD.light, 'stroke-width': '.45' }, g);
    el('circle', { cx: 75, cy: 75, r: 4.55, fill: 'none', stroke: GOLD.deep, 'stroke-width': '.25', opacity: '.45' }, g);

    // four compass points mark each seat's approach to the seal
    L.COLORS.forEach(function (c) {
      var d = L.FIN_DIR[c], cx = 75 + d[0] * 3.55, cy = 75 + d[1] * 3.55;
      el('polygon', {
        points: cx + ',' + (cy - 1.15) + ' ' + (cx + 1.15) + ',' + cy + ' ' +
          cx + ',' + (cy + 1.15) + ' ' + (cx - 1.15) + ',' + cy,
        fill: JEWEL[c].main, stroke: GOLD.ink, 'stroke-width': '.22', 'stroke-linejoin': 'round'
      }, g);
      el('polygon', {
        points: cx + ',' + (cy - 1.15) + ' ' + cx + ',' + cy + ' ' + (cx - 1.15) + ',' + cy,
        fill: '#FFFFFF', opacity: '.35'
      }, g);
    });

    // central gold star — the crown of the court
    el('polygon', {
      points: starPoints(75, 75, 2.35, 0.95), fill: ref('court-foil'),
      stroke: GOLD.ink, 'stroke-width': '.24', 'stroke-linejoin': 'round'
    }, g);
    el('circle', { cx: 75, cy: 75, r: '.72', fill: GOLD.deep }, g);
  }

  var fieldFill = FIELD.classic;

  function draw(board) {
    var svg = board.svg, theme = board.theme;
    fieldFill = fieldOf(theme);
    var dark = darkField(theme);
    svg.setAttribute('data-theme', theme);
    svg.innerHTML = '';
    defs(svg, theme);

    // ---- the court sheet ------------------------------------------------
    var table = el('g', { 'class': 'table-layer', 'pointer-events': 'none' }, svg);
    el('rect', { x: 0.4, y: 0.4, width: 149.2, height: 149.2, rx: 7.2, fill: dark ? fieldFill : '#FBF3E1' }, table);
    if (!dark) el('rect', { x: 0.4, y: 0.4, width: 149.2, height: 149.2, rx: 7.2, fill: ref('court-paper') }, table);
    el('rect', { x: 0.4, y: 0.4, width: 149.2, height: 149.2, rx: 7.2, fill: ref('court-grain'), opacity: dark ? '.35' : '.85' }, table);
    // engraved register inside the sheet edge
    el('rect', { x: 1.6, y: 1.6, width: 146.8, height: 146.8, rx: 6.2, fill: 'none', stroke: GOLD.mid, 'stroke-width': '.45', opacity: '.6' }, table);
    el('rect', { x: 2.35, y: 2.35, width: 145.3, height: 145.3, rx: 5.8, fill: 'none', stroke: GOLD.deep, 'stroke-width': '.22', opacity: '.4' }, table);

    var g = el('g', { 'class': 'court-layer' }, svg);

    // ---- citadels -------------------------------------------------------
    L.COLORS.forEach(function (c) { citadel(g, c); });

    // ---- track ----------------------------------------------------------
    var startOf = {};
    L.COLORS.forEach(function (c) { startOf[L.START[c]] = c; });
    L.TRACK.forEach(function (cell, i) {
      var x = cell[0] * 10, y = cell[1] * 10, owner = startOf[i];
      stoneTile(g, x, y, (i + cell[0] + cell[1]) % 2 === 0);
      if (owner) {
        startTile(g, x, y, owner);
        var nx = L.TRACK[(i + 1) % 52];
        var ang = Math.atan2(nx[1] - cell[1], nx[0] - cell[0]) * 180 / Math.PI;
        el('path', {
          d: 'M-1.55 -2.0 L1.45 0 L-1.55 2.0 Z', fill: GOLD.ink, opacity: '.25',
          transform: 'translate(' + (x + 5) + ' ' + (y + 5.32) + ') rotate(' + ang + ') scale(.95)'
        }, g);
        el('path', {
          d: 'M-1.55 -2.0 L1.45 0 L-1.55 2.0 Z', fill: '#FFFFFF',
          stroke: GOLD.ink, 'stroke-width': '.26', 'stroke-linejoin': 'round',
          transform: 'translate(' + (x + 5) + ' ' + (y + 5.1) + ') rotate(' + ang + ') scale(.95)'
        }, g);
      }
      if (L.SAFE.has(i) && !owner) safeStar(g, x + 5, y + 5, 3.15);
    });

    // ---- home lanes -----------------------------------------------------
    L.COLORS.forEach(function (c) { lane(g, c); });

    // ---- centre seal ----------------------------------------------------
    centre(g);

    // ---- table light: one warm wash from above and a soft corner vignette
    el('rect', { x: 0, y: 0, width: 150, height: 150, rx: 7.2, fill: ref('court-light'), opacity: dark ? '.34' : '.9', 'pointer-events': 'none' }, g);
    el('rect', { x: 0, y: 0, width: 150, height: 150, rx: 7.2, fill: ref('court-vignette'), 'pointer-events': 'none' }, g);

    // ---- brass register drawn last: it ties every edge of the grid in ----
    el('rect', { x: 0.75, y: 0.75, width: 148.5, height: 148.5, rx: 7, fill: 'none', stroke: ref('court-foil'), 'stroke-width': '.8', 'pointer-events': 'none' }, g);
    el('rect', { x: 2.1, y: 2.1, width: 145.8, height: 145.8, rx: 6, fill: 'none', stroke: GOLD.ink, 'stroke-width': '.28', opacity: '.28', 'pointer-events': 'none' }, g);

    board.gFoot = el('g', { 'class': 'foot-layer', 'pointer-events': 'none' }, svg);
    board.gDest = el('g', { 'class': 'dest-layer' }, svg);
    board.gTok = el('g', { 'class': 'tok-layer' }, svg);
    board.gFx = el('g', { 'class': 'fx-layer', 'pointer-events': 'none' }, svg);
  }

  B.prototype.draw = function () { draw(this); };
  window.LumenArt = { draw: draw, JEWEL: JEWEL, FIELD: FIELD };
})();
