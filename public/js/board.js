/* Ludo Party – flat 2D SVG board renderer.
 * Draws the board from the shared geometry (shared/ludo.js) in a fixed 150x150
 * viewBox (1 cell = 10 units) so proportions are identical on every screen.
 * Visual style: flat tiles, solid player colours, flat pawns and a flat centre
 * medallion — no perspective, bevels, gloss or contact shadows. */
(function () {
  'use strict';
  var L = window.Ludo;
  var NS = 'http://www.w3.org/2000/svg';
  var STEP = 190; // ms per cell while a token walks

  var PAL = {
    red: { main: '#ef4444', dark: '#a61b1b', hi: '#ff9b9b', lane: '#f87171' },
    green: { main: '#22c55e', dark: '#117a38', hi: '#86efac', lane: '#4ade80' },
    yellow: { main: '#fbbf24', dark: '#b36b00', hi: '#fff0a0', lane: '#fcd34d' },
    blue: { main: '#3b82f6', dark: '#1a47b8', hi: '#9cc4ff', lane: '#60a5fa' }
  };

  // Board themes (local to each player). Player colours stay constant so the
  // game remains readable; only the table and tiles change. White is the
  // default: a crisp paper surface with ink trim and warm gold accents.
  var THEMES = {
    classic: { paper: ['#ffffff', '#ffffff'], tile: ['#ffffff', '#f8fafc'], home: '#ffffff', stroke: '#cbd5e1', edge: '#0f172a' },
    wood: { paper: ['#fffaf2', '#f3e3c8'], tile: ['#ffffff', '#f7ecd8'], home: '#fffaf2', stroke: '#d6b98f', edge: '#7c4a1e' },
    neon: { paper: ['#111a3a', '#070b1c'], tile: ['#1c2954', '#101733'], home: '#101733', stroke: '#3a4aa0', edge: '#00e5ff' },
    royal: { paper: ['#ffffff', '#fdf6e3'], tile: ['#ffffff', '#fbf1d6'], home: '#fffaf0', stroke: '#d9b45c', edge: '#8a6117' },
    ocean: { paper: ['#f0f9ff', '#dff2f8'], tile: ['#ffffff', '#e6f6fa'], home: '#f0fbff', stroke: '#9ed7e2', edge: '#0e7490' },
    desert: { paper: ['#fff8ed', '#f4e3c6'], tile: ['#ffffff', '#f9edd8'], home: '#fff8ed', stroke: '#d9b98f', edge: '#92400e' },
    cyberpunk: { paper: ['#160b2e', '#090418'], tile: ['#2a144d', '#160a30'], home: '#160a30', stroke: '#ff2f92', edge: '#ff2f92' },
    sunset: { paper: ['#fff5ee', '#ffe0cd'], tile: ['#ffffff', '#ffead9'], home: '#fff5ee', stroke: '#efb195', edge: '#9a3412' },
    forest: { paper: ['#f2f8f3', '#e2efe4'], tile: ['#ffffff', '#eaf4ec'], home: '#f2f8f3', stroke: '#b6d6bc', edge: '#166534' },
    space: { paper: ['#0f0b2a', '#050314'], tile: ['#211453', '#0f0a2a'], home: '#0f0a2a', stroke: '#5b3fb0', edge: '#8b5cf6' },
    halloween: { paper: ['#fff6eb', '#fde5cc'], tile: ['#ffffff', '#fff1e0'], home: '#fff6eb', stroke: '#f0ad6e', edge: '#9a3412' },
    ice: { paper: ['#f5fcff', '#e2f4fb'], tile: ['#ffffff', '#eaf8fd'], home: '#f5fcff', stroke: '#a9dced', edge: '#0369a1' }
  };
  function themeOf(id) { return THEMES[id] || THEMES.classic; }

  /* One SVG shell for every pawn: shaded body, contact patch, selection ring
     and hit target. Shape data below is the only thing that varies. Characters
     are drawn by the same parametric parts table, so no shape repeats the shell. */
  var PAWN_SHELL = {
    ground: '<ellipse class="ground" cx="0" cy="3.5" rx="4.3" ry="1.7" fill="GROUND"/>',
    ring: '<circle class="ring" r="6" fill="none" stroke="#fff" stroke-width="1.1" stroke-dasharray="2 1.5"/>',
    hit: '<circle class="hit" r="6.6" fill="transparent"/>'
  };
  // Flat fills for the cosmetic finishes: a finish changes the colour only,
  // never adds shading that would read as a raised or glossy 3D piece.
  var FINISH_FLAT = {
    glossy: function (p) { return p.main; },
    matte: function (p) { return p.dark; },
    gold: function () { return '#f0b92a'; },
    chrome: function () { return '#dbe3f0'; },
    glass: function (p) { return p.hi; },
    neon: function (p) { return p.hi; }
  };
  var PAWN_ART = {
    classic: {
      body: '<ellipse cx="0" cy="3.1" rx="3.7" ry="1.5" fill="DARK"/>' +
        '<ellipse cx="0" cy="2.6" rx="3.7" ry="1.45" fill="GRAD" stroke="#fff" stroke-width=".45"/>' +
        '<path d="M-2.7 2.4C-2.5.5-1.4-.2-1.2-1.3L1.2-1.3C1.4-.2 2.5.5 2.7 2.4Z" fill="GRAD" stroke="#fff" stroke-width=".4" stroke-linejoin="round"/>' +
        '<ellipse cx="0" cy="-1.3" rx="2" ry=".75" fill="DARK" opacity=".55"/>',
      head: '<circle cx="0" cy="-3" r="2.5" fill="GRAD" stroke="#fff" stroke-width=".5"/>',
      face: '<ellipse cx="-.85" cy="-3.9" rx=".85" ry=".5" fill="#fff" opacity=".85"/>'
    },
    crown: {
      body: '<path d="M0,-5.5 L-2,-1.5 L-2.5,-2.5 L-1.5,0 L-2.5,2.5 L-2,3.5 L0,0.5 L2,3.5 L2.5,2.5 L1.5,0 L2.5,-2.5 L2,-1.5 Z" fill="GRAD" stroke="#fff" stroke-width=".4"/>',
      head: '<circle cx="0" cy="-5.5" r="1.2" fill="GRAD" stroke="#fff" stroke-width=".4"/>',
      face: '<circle cx="-2.5" cy="-2.5" r="0.8" fill="#fff" opacity=".8"/><circle cx="2.5" cy="-2.5" r="0.8" fill="#fff" opacity=".8"/>' +
        '<circle cx="-1.5" cy="0" r="0.6" fill="#fff" opacity=".6"/><circle cx="1.5" cy="0" r="0.6" fill="#fff" opacity=".6"/>' +
        '<circle cx="-2" cy="3.5" r="0.5" fill="#fff" opacity=".5"/><circle cx="2" cy="3.5" r="0.5" fill="#fff" opacity=".5"/>'
    },
    gem: {
      body: '<polygon points="0,-4.5 -3.5,-0.5 0,3.5 3.5,-0.5" fill="GRAD" stroke="#fff" stroke-width=".4"/>' +
        '<polygon points="0,-3.5 -2.5,0 0,2.5 2.5,0" fill="#fff" opacity=".3"/>' +
        '<ellipse cx="0" cy="-0.5" rx="1.5" ry="0.8" fill="#fff" opacity=".2"/>'
    },
    orb: {
      body: '<circle cx="0" cy="0" r="3.8" fill="GRAD" stroke="#fff" stroke-width=".4"/>' +
        '<ellipse cx="-1" cy="-1.5" rx="1.8" ry="1" fill="#fff" opacity=".3"/>' +
        '<ellipse cx="1" cy="1.5" rx="1" ry="0.6" fill="#fff" opacity=".15"/>'
    },
    rook: {
      body: '<rect x="-3" y="-3" width="6" height="5.5" rx="0.5" fill="GRAD" stroke="#fff" stroke-width=".4"/>' +
        '<rect x="-3.5" y="-4.5" width="7" height="1.5" fill="DARK"/>' +
        '<rect x="-2.5" y="-6" width="1.5" height="1.5" fill="DARK"/><rect x="1" y="-6" width="1.5" height="1.5" fill="DARK"/>' +
        '<rect x="-2.5" y="2.5" width="5" height="1" fill="#fff" opacity=".2"/>'
    },
    king: {
      body: '<path d="M-3.2 3.3C-3 .5-2-.7-1.4-1.6L1.4-1.6C2-.7 3 .5 3.2 3.3Z" fill="GRAD" stroke="#fff" stroke-width=".4"/>' +
        '<path d="M-3.3 -2.4 L-2.7 -5.3 L0 -3.4 L2.7 -5.3 L3.3 -2.4 Z" fill="#F6C445" stroke="#8A4E04" stroke-width=".35" stroke-linejoin="round"/>' +
        '<circle cx="0" cy="-3.5" r=".6" fill="#E5524F"/>',
      head: '<circle cx="0" cy="-0.2" r="2.85" fill="GRAD" stroke="#fff" stroke-width=".45"/>',
      face: '<ellipse cx="-1" cy="-.6" rx=".38" ry=".52" fill="#201234"/><ellipse cx="1" cy="-.6" rx=".38" ry=".52" fill="#201234"/>' +
        '<path d="M-1 1 Q0 1.9 1 1" fill="none" stroke="#201234" stroke-width=".35" stroke-linecap="round"/>' +
        '<circle cx="-1.9" cy=".55" r=".5" fill="#fff" opacity=".3"/><circle cx="1.9" cy=".55" r=".5" fill="#fff" opacity=".3"/>'
    },
    cat: {
      body: '<path d="M-3 3.3C-2.8 .6-1.9-.7-1.3-1.5L1.3-1.5C1.9-.7 2.8 .6 3 3.3Z" fill="GRAD" stroke="#fff" stroke-width=".4"/>' +
        '<path d="M-3.1 3 C-5 2.6 -5.4 .5 -4.4 -.8" fill="none" stroke="DARK" stroke-width="1.35" stroke-linecap="round"/>',
      head: '<path d="M-3 -1.1 L-2.8 -4.4 L-1 -2.6 L1 -2.6 L2.8 -4.4 L3 -1.1 Z" fill="GRAD" stroke="#fff" stroke-width=".4" stroke-linejoin="round"/>' +
        '<circle cx="0" cy="-.4" r="2.75" fill="GRAD" stroke="#fff" stroke-width=".4"/>',
      face: '<ellipse cx="-1" cy="-.7" rx=".35" ry=".5" fill="#201234"/><ellipse cx="1" cy="-.7" rx=".35" ry=".5" fill="#201234"/>' +
        '<path d="M-.45 .45 L0 .85 L.45 .45 Z" fill="#E8798B"/>' +
        '<path d="M-1.1 .8 L-3 .5 M1.1 .8 L3 .5" stroke="#fff" stroke-width=".28" stroke-linecap="round" opacity=".85"/>'
    },
    bird: {
      body: '<ellipse cx="0" cy="1" rx="3.2" ry="3.7" fill="GRAD" stroke="#fff" stroke-width=".4"/>' +
        '<path d="M-2.7 .7 Q-4.6 1.5 -3.5 3.5 Q-1.6 3.1 -1.4 1.4Z" fill="DARK" opacity=".65"/>' +
        '<path d="M2.7 .7 Q4.6 1.5 3.5 3.5 Q1.6 3.1 1.4 1.4Z" fill="DARK" opacity=".65"/>',
      head: '<circle cx="0" cy="-2.4" r="2.4" fill="GRAD" stroke="#fff" stroke-width=".4"/>' +
        '<path d="M0 -4.8 L.8 -6 L1 -4.6 Z" fill="#F6C445" stroke="#8A4E04" stroke-width=".25"/>',
      face: '<ellipse cx="-1" cy="-2.6" rx=".35" ry=".48" fill="#201234"/><ellipse cx="1" cy="-2.6" rx=".35" ry=".48" fill="#201234"/>' +
        '<path d="M0 -2 L-1.2 -1.2 L0 -.6 L1.2 -1.2 Z" fill="#F6C445" stroke="#8A4E04" stroke-width=".25" stroke-linejoin="round"/>'
    },
    car: {
      body: '<rect x="-4.1" y="1.2" width="8.2" height="3.4" rx="1.3" fill="GRAD" stroke="#fff" stroke-width=".45"/>' +
        '<path d="M-2.5 1.2 L-1.5 -1.9 L1.7 -1.9 L2.8 1.2 Z" fill="GRAD" stroke="#fff" stroke-width=".4" stroke-linejoin="round"/>' +
        '<path d="M-1.5 .7 L-.9 -1.2 L.5 -1.2 L.5 .7 Z M1 .7 L1 -1.2 L1.4 -1.2 L2.2 .7 Z" fill="#EAF6FF" opacity=".8"/>' +
        '<rect x="-3.5" y="2.1" width="7" height=".8" rx=".4" fill="#fff" opacity=".18"/>',
      face: '<circle cx="-2.6" cy="3" r="1.05" fill="#201234"/><circle cx="2.6" cy="3" r="1.05" fill="#201234"/>' +
        '<circle cx="-2.6" cy="3" r=".42" fill="#fff" opacity=".55"/><circle cx="2.6" cy="3" r=".42" fill="#fff" opacity=".55"/>' +
        '<circle cx="-3.2" cy="1.4" r=".45" fill="#FFF3C4"/><circle cx="3.2" cy="1.4" r=".45" fill="#FFF3C4"/>'
    },
    robot: {
      body: '<rect x="-3.1" y=".3" width="6.2" height="4.3" rx="1.1" fill="GRAD" stroke="#fff" stroke-width=".4"/>' +
        '<rect x="-4.2" y="1.4" width="1.1" height="2.5" rx=".5" fill="DARK"/><rect x="3.1" y="1.4" width="1.1" height="2.5" rx=".5" fill="DARK"/>' +
        '<path d="M0 .3 L0 -2.1" stroke="DARK" stroke-width=".4"/><circle cx="0" cy="-2.4" r=".55" fill="#F6C445" stroke="#8A4E04" stroke-width=".25"/>',
      head: '<rect x="-2.8" y="-4.6" width="5.6" height="3.6" rx=".9" fill="GRAD" stroke="#fff" stroke-width=".45"/>',
      face: '<rect x="-1.7" y="-3.7" width="1.15" height=".85" rx=".3" fill="#7DF9FF"/><rect x=".55" y="-3.7" width="1.15" height=".85" rx=".3" fill="#7DF9FF"/>' +
        '<path d="M-1.2 -2.2 Q0 -1.3 1.2 -2.2" fill="none" stroke="#201234" stroke-width=".32" stroke-linecap="round"/>'
    },
    fox: {
      body: '<path d="M-3 3.3C-2.8 .6-1.9-.7-1.3-1.5L1.3-1.5C1.9-.7 2.8 .6 3 3.3Z" fill="GRAD" stroke="#fff" stroke-width=".4"/>' +
        '<path d="M3 2.7 C5.2 2.3 5.3 -.2 3.9 -1.5 C3.4 -.6 2.8 .4 2.5 1.5Z" fill="DARK" opacity=".7"/>',
      head: '<path d="M-3.1 -1.2 L-2.7 -4.5 L-.8 -2.6 L.8 -2.6 L2.7 -4.5 L3.1 -1.2 Z" fill="GRAD" stroke="#fff" stroke-width=".4" stroke-linejoin="round"/>' +
        '<circle cx="0" cy="-.4" r="2.7" fill="GRAD" stroke="#fff" stroke-width=".4"/>',
      face: '<ellipse cx="-1" cy="-.7" rx=".35" ry=".5" fill="#201234"/><ellipse cx="1" cy="-.7" rx=".35" ry=".5" fill="#201234"/>' +
        '<path d="M-1.15 .35 L0 1.6 L1.15 .35 Z" fill="#FFF6E3" stroke="#8A4E04" stroke-width=".2" stroke-linejoin="round"/>' +
        '<circle cx="0" cy=".55" r=".32" fill="#201234"/>'
    }
  };
  function pawnMarkup(p, shape, finish) {
    var a = PAWN_ART[shape] || PAWN_ART.classic;
    var art = (a.body || '') + (a.head || '') + (a.face || '');
    var key = FINISH_FLAT[finish] ? finish : 'glossy';
    var fill = FINISH_FLAT[key](p);
    art = art.split('COLOR').join(p.color).split('DARK').join(p.dark)
      .split('MAIN').join(fill).split('GRAD').join('url(#p3-' + p.color + '-' + key + ')');
    var ground = PAWN_SHELL.ground.split('GROUND').join('url(#p3-ground-' + p.color + ')');
    return ground + '<g class="hop">' + art + '</g>' + PAWN_SHELL.ring + PAWN_SHELL.hit;
  }

  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(n);
    return n;
  }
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
  function chevron(parent, cx, cy, deg, op, w) {
    return el('path', {
      d: 'M-1.5 -2L1.5 0L-1.5 2', fill: 'none', stroke: '#fff', 'stroke-width': w || 1.1,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: op,
      transform: 'translate(' + cx + ' ' + cy + ') rotate(' + deg + ')'
    }, parent);
  }
  function clone(o) { var r = {}; Object.keys(o).forEach(function (k) { r[k] = o[k].slice(); }); return r; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function Board(svg, skins, opts) {
    this.svg = svg;
    this.tokens = {};
    this.snap = null;
    this.epoch = 0;
    this.chain = Promise.resolve();
    this.busy = 0;
    this.k = 0;       // quarter turns (0..3) the board is rotated so the local player sits bottom-left
    this.angle = 0;   // accumulated rotation in degrees (never wraps, so it never spins backwards)
    this.onPick = this.onStep = this.onCapture = this.onFinish = this.onIdle = null;
    this.p3d = null; // optional pawn-only WebGL layer; the SVG board stays authoritative
    this.skins = skins || {};
    this.theme = (opts && opts.theme) || 'classic';
    this.draw();
  }
  Board.PAL = PAL;
  Board.THEMES = THEMES;

  Board.prototype.defs = function (svg) {
    var th = themeOf(this.theme);
    var d = el('defs', null, svg);
    var cp = el('clipPath', { id: 'bclip' }, d);
    el('rect', { x: 0, y: 0, width: 150, height: 150, rx: 7 }, cp);
    // Only the table background keeps a gentle two-tone wash. Every playing
    // surface is a solid colour so the map always reads as flat 2D.
    var g = el('linearGradient', { id: 'g-paper', x1: 0, y1: 0, x2: 1, y2: 1 }, d);
    stops(g, [[0, th.paper[0]], [1, th.paper[1]]]);
    // Pawn-only shading: the table and tiles stay flat, while every piece gets
    // a soft radial bevel and a contact patch so it reads as a solid object.
    Object.keys(PAL).forEach(function (c) {
      Object.keys(FINISH_FLAT).forEach(function (f) {
        var base = FINISH_FLAT[f](PAL[c]);
        var pg = el('radialGradient', { id: 'p3-' + c + '-' + f, cx: '32%', cy: '22%', r: '82%' }, d);
        stops(pg, [[0, PAL[c].hi, .9], [.3, base, 1], [.74, base, 1], [1, PAL[c].dark, 1]]);
      });
      var sg = el('radialGradient', { id: 'p3-ground-' + c }, d);
      stops(sg, [[0, 'rgba(1, 7, 16, .42)'], [1, 'rgba(1, 7, 16, 0)']]);
    });
  };

  // One flat tile: a single solid cell with a crisp outline — no thickness,
  // no bevel and no glossy top edge.
  function tile(g, x, y, fill, stroke) {
    el('rect', { x: x + 0.6, y: y + 0.6, width: 8.8, height: 8.8, rx: 1.6, fill: fill, stroke: stroke, 'stroke-width': 0.6 }, g);
  }

  Board.prototype.draw = function () {
    var svg = this.svg;
    var th = themeOf(this.theme);
    svg.setAttribute('data-theme', this.theme);
    svg.innerHTML = '';
    this.defs(svg);
    var g = el('g', { 'clip-path': 'url(#bclip)' }, svg);
    el('rect', { x: 0, y: 0, width: 150, height: 150, fill: 'url(#g-paper)' }, g);

    // flat home bases: a solid colour field with four solid parking spots
    L.COLORS.forEach(function (c) {
      var o = L.BASE_ORIGIN[c], ox = o[0] * 10, oy = o[1] * 10, bg = el('g', { 'class': 'base', 'data-color': c }, g);
      el('rect', { 'class': 'base-bg', x: ox, y: oy, width: 60, height: 60, fill: PAL[c].dark }, bg);
      el('rect', { x: ox + 7, y: oy + 7, width: 46, height: 46, rx: 9, fill: th.home, stroke: PAL[c].dark, 'stroke-width': 0.7 }, bg);
      L.BASE_SPOTS.forEach(function (s) {
        var cx = ox + s[0] * 10, cy = oy + s[1] * 10;
        el('circle', { cx: cx, cy: cy, r: 7.6, fill: PAL[c].main, stroke: PAL[c].dark, 'stroke-width': 1 }, bg);
        el('circle', { cx: cx, cy: cy, r: 5.4, fill: 'none', stroke: '#fff', 'stroke-width': 0.8, opacity: 0.55 }, bg);
      });
    });

    // track tiles
    var startOf = {};
    L.COLORS.forEach(function (c) { startOf[L.START[c]] = c; });
    L.TRACK.forEach(function (cell, i) {
      var x = cell[0] * 10, y = cell[1] * 10, owner = startOf[i];
      tile(g, x, y, owner ? PAL[owner].main : th.tile[0], owner ? PAL[owner].dark : th.stroke);
      if (owner) {
        var nx = L.TRACK[(i + 1) % 52];
        chevron(g, x + 5, y + 5.2, Math.atan2(nx[1] - cell[1], nx[0] - cell[0]) * 180 / Math.PI, 1, 1.6);
      } else if (L.SAFE.has(i)) {
        el('polygon', { points: starPoints(x + 5, y + 5.3, 3.7, 1.6), fill: '#f0b92a', stroke: '#9a6a05', 'stroke-width': 0.35, 'stroke-linejoin': 'round' }, g);
      }
    });

    // home lanes
    var ang = { red: 0, green: 90, yellow: 180, blue: 270 };
    L.COLORS.forEach(function (c) {
      L.LANES[c].forEach(function (cell) {
        var x = cell[0] * 10, y = cell[1] * 10;
        tile(g, x, y, PAL[c].lane, PAL[c].dark);
        chevron(g, x + 5, y + 5.2, ang[c], 0.75, 1.2);
      });
    });

    // centre: four flat colour triangles and a flat gold medallion
    [['red', '60,60 60,90 75,75'], ['green', '60,60 90,60 75,75'], ['yellow', '90,60 90,90 75,75'], ['blue', '60,90 90,90 75,75']].forEach(function (p) {
      el('polygon', { points: p[1], fill: PAL[p[0]].main, stroke: '#fff8e8', 'stroke-width': 0.7, 'stroke-linejoin': 'round' }, g);
    });
    el('circle', { cx: 75, cy: 75, r: 4.8, fill: '#f2bd2e', stroke: '#fff8e8', 'stroke-width': 0.8 }, g);
    el('polygon', { points: starPoints(75, 75, 3.1, 1.3), fill: '#fff', opacity: 0.92 }, g);

    // one crisp flat outline around the map
    el('rect', { x: 0.5, y: 0.5, width: 149, height: 149, rx: 6.6, fill: 'none', stroke: th.edge, 'stroke-width': 1.6 }, g);

    this.gFoot = el('g', { 'class': 'foot-layer', 'pointer-events': 'none' }, svg);
    this.gDest = el('g', { 'class': 'dest-layer' }, svg);
    this.gTok = el('g', { 'class': 'tok-layer' }, svg);
    this.gFx = el('g', { 'class': 'fx-layer', 'pointer-events': 'none' }, svg);
  };

  Board.prototype.makeToken = function (c, i, pos, skin) {
    var self = this, p = PAL[c];
    var shape = PAWN_ART[(skin && skin.pawn) || 'classic'] ? (skin && skin.pawn) : 'classic';
    var finish = (skin && skin.finish) || 'glossy';
    var g = el('g', { 'class': 'tok', 'data-c': c, 'data-i': i, 'data-shape': shape, 'data-finish': finish }, this.gTok);
    var shapeData = { color: c, main: p.main, dark: p.dark, hi: p.hi, lane: p.lane };
    g.innerHTML = pawnMarkup(shapeData, shape, finish);
    function pick() {
      if (g.classList.contains('legal') && self.onPick) self.onPick(c, i);
    }
    g.addEventListener('click', pick);
    // Keyboard equivalent for the glowing tokens (SVG elements accept tabindex).
    g.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
      e.preventDefault();
      pick();
    });
    return { g: g, c: c, i: i, pos: pos, hop: g.querySelector('.hop') };
  };

  Board.prototype.build = function (snap, skins) {
    this.epoch++;
    this.tokens = {};
    this.gTok.innerHTML = ''; this.gDest.innerHTML = ''; this.gFx.innerHTML = ''; this.gFoot.innerHTML = '';
    var self = this;
    Object.keys(snap).forEach(function (c) {
      var skin = skins && skins[c] ? skins[c] : null;
      for (var i = 0; i < 4; i++) self.tokens[c + i] = self.makeToken(c, i, snap[c][i], skin);
    });
    this.svg.querySelectorAll('.base').forEach(function (b) {
      b.classList.toggle('empty', !snap[b.getAttribute('data-color')]);
    });
    this.svg.classList.add('notrans');
    this.layout();
    this.svg.getBoundingClientRect(); // flush so the first placement does not animate
    this.svg.classList.remove('notrans');
    if (this.p3d) this.p3d.build(this.tokens, this.angle, this.svg.style.transform);
  };

  // Re-render the table for a new local theme without losing the current position.
  Board.prototype.setTheme = function (id) {
    id = THEMES[id] ? id : 'classic';
    if (id === this.theme) return;
    this.theme = id;
    var snap = this.snap;
    this.draw();
    if (snap) this.build(snap, this.skins);
  };

  // Pawn / finish skins are shared through the room state; rebuild the pawns in place.
  Board.prototype.setSkins = function (skins) {
    this.skins = skins || {};
    if (this.snap) this.build(this.snap, this.skins);
  };

  // Rotates the whole board so the local player's corner is always bottom-left.
  Board.prototype.setRotation = function (k, animate) {
    var delta = (k - this.k + 4) % 4;
    if (delta === 3) delta = -1;
    this.k = k;
    this.angle += delta * 90;
    var svg = this.svg, self = this;
    svg.style.transition = animate && delta ? 'transform .7s cubic-bezier(.4,0,.2,1)' : 'none';
    svg.style.transform = 'rotate(' + this.angle + 'deg)';
    if (animate && delta) {
      svg.classList.add('rotating');
      setTimeout(function () { svg.classList.remove('rotating'); }, 750);
    }
    this.layout();
  };

  var OFFS = {
    2: [[-2.3, 0], [2.3, 0]],
    3: [[-2.4, -1.5], [2.4, -1.5], [0, 2.3]],
    4: [[-2.3, -2.3], [2.3, -2.3], [-2.3, 2.3], [2.3, 2.3]]
  };

  Board.prototype.layout = function () {
    var groups = {}, self = this;
    Object.keys(this.tokens).forEach(function (k) {
      var t = self.tokens[k];
      t.xy = L.coord(t.c, t.pos, t.i);
      t.dx = 0; t.dy = 0; t.sc = t.pos === L.FINISH ? 0.62 : 1.1;
      if (t.pos > -1 && t.pos < L.FINISH) {
        var key = t.xy[0].toFixed(2) + ',' + t.xy[1].toFixed(2);
        (groups[key] = groups[key] || []).push(t);
      }
    });
    Object.keys(groups).forEach(function (key) {
      var arr = groups[key], n = Math.min(arr.length, 4);
      if (n < 2) return;
      arr.forEach(function (t, idx) {
        var o = OFFS[n][Math.min(idx, 3)];
        t.dx = o[0]; t.dy = o[1]; t.sc = 0.8;
      });
    });
    Object.keys(this.tokens).forEach(function (k) {
      var t = self.tokens[k];
      // pawns are counter-rotated so they always stand upright on screen
      t.g.style.transform = 'translate(' + (t.xy[0] * 10 + t.dx).toFixed(2) + 'px,' + (t.xy[1] * 10 + t.dy).toFixed(2) + 'px) scale(' + t.sc + ') rotate(' + (-self.angle) + 'deg)';
    });
    if (this.p3d) this.p3d.layout(this.tokens, this.angle, this.svg.style.transform);
  };

  Board.prototype.raise = function (t) {
    this.gTok.appendChild(t.g);
    t.g.getBoundingClientRect(); // keep the CSS transition working after re-insertion
  };

  Board.prototype.hop = function (t) {
    if (!t.hop || !t.hop.animate) return;
    // A small squash, stretch and landing gives each cell a real step without
    // changing the authoritative cell timing or the server-approved path.
    t.hop.animate([
      { transform: 'translateY(0) scale(1, 1)', offset: 0 },
      { transform: 'translateY(1px) scale(1.12, .86)', offset: .18 },
      { transform: 'translateY(-5.2px) scale(.94, 1.08)', offset: .5 },
      { transform: 'translateY(-1.4px) scale(1.05, .96)', offset: .78 },
      { transform: 'translateY(0) scale(1, 1)', offset: 1 }
    ], { duration: STEP, easing: 'cubic-bezier(.3, .6, .3, 1)' });
    if (this.p3d) this.p3d.hop(t);
  };

  Board.prototype.foot = function (xy, c) {
    // A little dust puff on each landing keeps the walk lively without adding
    // any new render layer — it lives in the existing footprint group.
    var puff = el('g', { transform: 'translate(' + (xy[0] * 10).toFixed(2) + ',' + (xy[1] * 10).toFixed(2) + ')', 'class': 'foot' }, this.gFoot);
    el('ellipse', { cx: 0, cy: 0, rx: 2.3, ry: .9, fill: PAL[c].lane, opacity: .55 }, puff);
    el('circle', { cx: -2.5, cy: -.7, r: .42, fill: PAL[c].main }, puff);
    el('circle', { cx: 2.4, cy: -.5, r: .38, fill: PAL[c].main }, puff);
    setTimeout(function () { if (puff.parentNode) puff.parentNode.removeChild(puff); }, 1300);
  };

  Board.prototype.burst = function (xy, c, gold) {
    if (this.p3d) this.p3d.burst(xy, c, gold);
    var col = gold ? '#ffd34d' : PAL[c].main, k, s;
    for (k = 0; k < 2; k++) {
      var ring = el('circle', { cx: xy[0] * 10, cy: xy[1] * 10, r: 3, fill: 'none', stroke: col, 'stroke-width': 1.6, 'class': 'burst' }, this.gFx);
      ring.style.animationDelay = (k * 0.12) + 's';
      (function (r) { setTimeout(function () { if (r.parentNode) r.parentNode.removeChild(r); }, 800); })(ring);
    }
    var n = gold ? 10 : 6;
    for (s = 0; s < n; s++) {
      var a = s * 2 * Math.PI / n, spark = el('circle', { cx: xy[0] * 10, cy: xy[1] * 10, r: gold ? 1.3 : 1.1, fill: gold ? '#fff2a8' : '#fff', 'class': 'spark' }, this.gFx);
      spark.style.setProperty('--sx', (Math.cos(a) * (gold ? 10 : 7)).toFixed(1) + 'px');
      spark.style.setProperty('--sy', (Math.sin(a) * (gold ? 10 : 7)).toFixed(1) + 'px');
      (function (r) { setTimeout(function () { if (r.parentNode) r.parentNode.removeChild(r); }, 700); })(spark);
    }
  };

  // Diff-based update: animates token movement towards the new server state.
  // A friendly capture: the attacker leans in holding a little wooden stick,
  // taps the opponent, and the opponent spins home in a puff of soft sparkles.
  Board.prototype.smash = function (att, caps) {
    var self = this;
    if (!this.gFx || !att || !caps || !caps.length) return;
    if (this.p3d) this.p3d.smash(att, caps, this.angle);
    var a = L.coord(att.c, att.to == null ? att.from : att.to, att.i);
    var v = caps[0];
    var pv = L.coord(v.c, v.from, v.i);
    // The token groups cancel the board rotation, so turn the board-space vector
    // by the same angle to get a direction in the pawn's own screen-aligned space.
    var rad = (this.angle || 0) * Math.PI / 180;
    var dx = pv[0] - a[0], dy = pv[1] - a[1];
    var lx = dx * Math.cos(rad) - dy * Math.sin(rad);
    var ly = dx * Math.sin(rad) + dy * Math.cos(rad);
    var aim = Math.atan2(ly, lx) * 180 / Math.PI;
    var len = Math.sqrt(lx * lx + ly * ly) || 1;
    var ux = lx / len, uy = ly / len;
    var lunge = Math.min(5.2, Math.max(2.6, len * .2));
    var atk = this.tokens[att.c + att.i];

    // One temporary grip on the attacker itself — no floating weapon layer.
    if (atk && atk.hop) {
      var grip = el('g', { 'class': 'smash-grip' }, atk.hop);
      grip.innerHTML =
        '<circle cx="0" cy="0" r="1.5" fill="' + PAL[att.c].main + '" stroke="#fff" stroke-width=".5"/>' +
        '<rect x="1.1" y="-.55" width="9.2" height="1.1" rx=".55" fill="#a97a3c"/>' +
        '<rect x="1.6" y="-.5" width="8.2" height=".3" rx=".15" fill="#f2d9a8" opacity=".75"/>' +
        '<circle cx="10.6" cy="0" r="1.25" fill="#f6c445" stroke="#8a4e04" stroke-width=".35"/>' +
        '<path d="M10.6 -2.2 L11 -3.3 M12.1 -1.6 L13 -2.4" stroke="#fff3b0" stroke-width=".5" stroke-linecap="round"/>';
      var swing = grip.animate([
        { transform: 'rotate(' + (aim - 76) + 'deg) scale(.82)', opacity: 0, offset: 0 },
        { transform: 'rotate(' + (aim - 68) + 'deg) scale(1)', opacity: 1, offset: .26 },
        { transform: 'rotate(' + (aim + 8) + 'deg) scale(1.04)', opacity: 1, offset: .56 },
        { transform: 'rotate(' + (aim + 16) + 'deg) scale(1)', opacity: 1, offset: .76 },
        { transform: 'rotate(' + (aim + 16) + 'deg) scale(1)', opacity: 0, offset: 1 }
      ], { duration: 520, easing: 'cubic-bezier(.32,.05,.25,1)', fill: 'forwards' });
      var dropGrip = function () { if (grip.parentNode) grip.parentNode.removeChild(grip); };
      swing.onfinish = dropGrip;
      setTimeout(dropGrip, 700);

      atk.hop.animate([
        { transform: 'translate(0,0) scale(1)', offset: 0 },
        { transform: 'translate(' + (-ux * 1.2).toFixed(2) + 'px,' + (-uy * 1.2).toFixed(2) + 'px) scale(1.08,.92)', offset: .24 },
        { transform: 'translate(' + (ux * lunge).toFixed(2) + 'px,' + (uy * lunge).toFixed(2) + 'px) scale(1.1,.9)', offset: .56 },
        { transform: 'translate(' + (ux * lunge * .75).toFixed(2) + 'px,' + (uy * lunge * .75).toFixed(2) + 'px) scale(1,.98)', offset: .76 },
        { transform: 'translate(0,0) scale(1)', offset: 1 }
      ], { duration: 520, easing: 'cubic-bezier(.3,.65,.25,1)' });
    }

    caps.forEach(function (cp) {
      var c = L.coord(cp.c, cp.from, cp.i);
      var cx = c[0] * 10, cy = c[1] * 10;
      for (var k = 0; k < 8; k++) {
        var ang = (Math.PI * 2 * k) / 8 + Math.random() * .4;
        var dist = 4 + Math.random() * 7;
        var holder = el('g', { transform: 'translate(' + cx.toFixed(2) + ',' + cy.toFixed(2) + ')' }, self.gFx);
        var spark = el('circle', { cx: 0, cy: 0, r: (.85 + Math.random() * .5).toFixed(2), fill: k % 2 ? '#fff4c2' : PAL[cp.c].hi }, holder);
        var anim = spark.animate([
          { transform: 'translate(0,0) scale(.6)', opacity: 0 },
          { transform: 'translate(' + (Math.cos(ang) * dist * .5).toFixed(2) + 'px,' + (Math.sin(ang) * dist * .5 - 3).toFixed(2) + 'px) scale(1)', opacity: 1, offset: .45 },
          { transform: 'translate(' + (Math.cos(ang) * dist).toFixed(2) + 'px,' + (Math.sin(ang) * dist + 8).toFixed(2) + 'px) scale(.5)', opacity: 0 }
        ], { duration: 620, easing: 'cubic-bezier(.2,.6,.3,1)', fill: 'forwards' });
        anim.onfinish = function () { if (holder.parentNode) holder.parentNode.removeChild(holder); };
      }
      var rg = el('g', { transform: 'translate(' + cx.toFixed(2) + ',' + cy.toFixed(2) + ')' }, self.gFx);
      var flashG = el('g', { transform: 'translate(' + cx.toFixed(2) + ',' + cy.toFixed(2) + ')' }, self.gFx);
      var flash = el('circle', { cx: 0, cy: 0, r: 6, fill: '#fff9e0' }, flashG);
      var fla = flash.animate([{ opacity: 0 }, { opacity: .7, offset: .35 }, { opacity: 0 }], { duration: 300, delay: 120 });
      fla.onfinish = function () { if (flashG.parentNode) flashG.parentNode.removeChild(flashG); };
      var ring = el('circle', { cx: 0, cy: 0, r: 3, fill: 'none', stroke: '#fff7c2', 'stroke-width': 2 }, rg);
      ring.style.transformBox = 'fill-box';
      ring.style.transformOrigin = 'center';
      var ra = ring.animate([{ transform: 'scale(.4)', opacity: 1 }, { transform: 'scale(3.6)', opacity: 0 }], { duration: 430, easing: 'ease-out' });
      ra.onfinish = function () { if (rg.parentNode) rg.parentNode.removeChild(rg); };
    });

    var frame = this.svg.closest ? this.svg.closest('.board-wrap') : null;
    if (frame) {
      frame.classList.remove('hit-shake');
      void frame.offsetWidth;
      frame.classList.add('hit-shake');
      setTimeout(function () { frame.classList.remove('hit-shake'); }, 400);
    }
  };

  Board.prototype.update = function (snap, reset) {
    var newKeys = Object.keys(snap).sort().join(), oldKeys = this.snap ? Object.keys(this.snap).sort().join() : null;
    if (reset || !this.snap || newKeys !== oldKeys) {
      this.snap = clone(snap);
      this.build(snap, this.skins);
      return;
    }
    var prev = this.snap, movers = [], caps = [];
    this.snap = clone(snap);
    Object.keys(snap).forEach(function (c) {
      snap[c].forEach(function (b, i) {
        var a = prev[c][i];
        if (a === b) return;
        if (b === -1) caps.push({ c: c, i: i, from: a });
        else movers.push({ c: c, i: i, from: a, to: b });
      });
    });
    if (!movers.length && !caps.length) return;
    var self = this, ep = this.epoch;
    this.busy++;
    this.chain = this.chain.then(async function () {
      for (var m = 0; m < movers.length; m++) {
        var mv = movers[m], t = self.tokens[mv.c + mv.i];
        if (!t || ep !== self.epoch) return;
        self.raise(t);
        var steps = [];
        if (mv.from === -1) steps.push(mv.to);
        else for (var p = mv.from + 1; p <= mv.to; p++) steps.push(p);
        for (var s = 0; s < steps.length; s++) {
          if (ep !== self.epoch) return;
          if (t.pos >= 0 && t.pos < L.FINISH) self.foot(L.coord(t.c, t.pos, t.i), t.c);
          t.pos = steps[s];
          self.layout();
          self.hop(t);
          if (self.onStep) self.onStep(mv, steps[s]);
          await sleep(STEP);
        }
        if (mv.to === L.FINISH) {
          self.burst(L.coord(mv.c, L.FINISH, mv.i), mv.c, true);
          if (self.onFinish) self.onFinish(mv);
        }
      }
      if (caps.length) {
        await sleep(60);
        if (ep !== self.epoch) return;
        var attacker = movers[movers.length - 1];
        if (self.onCapture) self.onCapture(caps, attacker);
        self.smash(attacker, caps);
        await sleep(260);
        if (ep !== self.epoch) return;
        caps.forEach(function (cp) {
          var t = self.tokens[cp.c + cp.i];
          if (!t) return;
          t.g.classList.add('hit-shake', 'bonked');
          if (self.p3d) self.p3d.hit(t, cp);
        });
        await sleep(240);
        if (ep !== self.epoch) return;
        caps.forEach(function (cp) {
          var t = self.tokens[cp.c + cp.i];
          if (!t) return;
          t.g.classList.remove('hit-shake', 'bonked');
          t.g.classList.add('fly'); // captured pawns fly back to their base
          self.raise(t);
          if (self.p3d) self.p3d.fly(cp, t);
          t.pos = -1;
        });
        self.layout();
        await sleep(620);
        caps.forEach(function (cp) { var t = self.tokens[cp.c + cp.i]; if (t) t.g.classList.remove('fly'); });
      }
    }).catch(function () { /* animation errors must never break the game */ }).then(function () {
      self.busy--;
      if (!self.busy && self.onIdle) self.onIdle();
    });
  };

  Board.prototype.clearLegal = function () {
    var self = this;
    Object.keys(this.tokens).forEach(function (k) {
      var g = self.tokens[k].g;
      g.classList.remove('legal');
      g.removeAttribute('tabindex');
      g.removeAttribute('role');
      g.removeAttribute('aria-label');
    });
    this.gDest.innerHTML = '';
    if (this.p3d) this.p3d.clearLegal();
  };

  // Highlights the tokens that may move and previews where each would land.
  Board.prototype.setLegal = function (color, list, roll) {
    this.clearLegal();
    var self = this, T = window.I18N && window.I18N.t;
    var colorName = T ? T('c.' + color) : color;
    list.forEach(function (ti) {
      var t = self.tokens[color + ti];
      if (!t) return;
      var dest = t.pos === -1 ? 0 : t.pos + roll, xy = L.coord(color, dest, ti);
      var gh = el('g', { 'class': 'ghost' }, self.gDest);
      gh.style.transform = 'translate(' + (xy[0] * 10).toFixed(2) + 'px,' + (xy[1] * 10).toFixed(2) + 'px)';
      el('circle', { r: dest === L.FINISH ? 2.3 : 4.4, fill: PAL[color].main, 'fill-opacity': 0.3, stroke: '#fff', 'stroke-width': 1, 'stroke-dasharray': '1.6 1.4', 'class': 'ghost-ring' }, gh);
      el('circle', { r: 6, fill: 'transparent' }, gh);
      gh.addEventListener('click', function () { if (self.onPick) self.onPick(color, ti); });
      t.g.classList.add('legal');
      t.g.setAttribute('tabindex', '0');
      t.g.setAttribute('role', 'button');
      t.g.setAttribute('aria-label', (T ? T('pickToken') : 'Move token') + ' — ' + colorName + ' ' + (ti + 1));
      self.raise(t);
    });
    if (this.p3d) this.p3d.setLegal(color, list, roll, this.angle);
  };

  Board.prototype.setTurn = function (color) {
    this.svg.querySelectorAll('.base').forEach(function (b) {
      b.classList.toggle('turn', b.getAttribute('data-color') === color);
    });
  };

  Board.prototype.dispose = function () {
    if (this.p3d) { this.p3d.dispose(); this.p3d = null; }
  };

  window.Board = Board;
})();
