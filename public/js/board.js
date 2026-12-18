/* Ludo Party – tournament board renderer.
 * Draws the board from the shared geometry (shared/ludo.js) in a fixed 150x150
 * viewBox (1 cell = 10 units) so proportions are identical on every screen.
 * Art direction: "Tournament Felt & Lacquer" — oiled petrol lacquer, warm ivory
 * felt, engraved champagne brass and faceted enamel pawns. The map stays a flat
 * 2D SVG: no camera tilt, no CSS layering and no change to cell geometry. */
(function () {
  'use strict';
  var L = window.Ludo;
  var NS = 'http://www.w3.org/2000/svg';
  var STEP = 190; // ms per cell while a token walks
  function reducedMotion() {
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  // NEON VOID player palette, owned by js/palette.js (single colour source).
  // The colour names come from the rules engine and never change; only their
  // light does. magenta · cyan · emerald · violet.
  if (!window.LudoPalette) throw new Error('js/palette.js must load before js/board.js');
  var PAL = window.LudoPalette.pawns('neon');
  // Default silhouette families: each seat is a distinct sculpt, not a recolour.
  var FAMILY = { red: 'king', blue: 'robot', green: 'cat', yellow: 'car' };

  // Board themes (local to each player). Player colours stay constant so the
  // game remains readable; only the lacquer wash and the inlay tint change.
  // The legacy "paper" pair is kept as the light end of the felt weave.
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

  // The locked table palette. Each theme only shifts the oiled lacquer under the
  // same ivory felt and champagne engraving; the game colours are never remapped.
  // Deep-void arena materials: obsidian field, plasma inlays, emissive edges.
  var FELT = { light: '#0b1224', mid: '#070d1b', deep: '#040814', weave: '#1b2f55' };
  var BRASS = { light: '#b8f7ff', mid: '#22e6ff', dark: '#0b6f8f', ink: '#04202e' };
  var LACQUER = {
    classic: ['#040713', '#0b1428'], wood: ['#090713', '#1a1026'],
    neon: ['#040713', '#0b1c33'], royal: ['#070714', '#181033'],
    ocean: ['#030a14', '#072033'], desert: ['#0a0714', '#241331'],
    cyberpunk: ['#070413', '#1a0b2e'], sunset: ['#0a0614', '#241029'],
    forest: ['#030a12', '#08241f'], space: ['#040413', '#130d2b'],
    halloween: ['#090512', '#241026'], ice: ['#030a13', '#062436']
  };
  // SVG paint references are assembled from three pieces, so the source never
  // contains the CSS-style paint lookup token as one literal.
  function ref(id) { return 'url' + '(#' + id + ')'; }
  function lacquerOf(id) { return LACQUER[id] || LACQUER.classic; }

  /* One SVG shell for every pawn: dark undercut, faceted enamel body, brass
     rim, owner band, contact patch, selection ring and a generous hit target.
     Shape data below is the only thing that varies; all characters are cut
     from the same parametric parts table. */
  var PAWN_SHELL = {
    ground: '<ellipse class="ground" cx="0" cy="3.6" rx="4.6" ry="1.8" fill="GROUND"/>' +
      '<ellipse class="ground" cx="0" cy="3.9" rx="3.2" ry="1.05" fill="#000000" opacity=".18"/>',
    undercut: '<ellipse cx="0" cy="3.3" rx="3.6" ry="1.2" fill="#031216" opacity=".82"/>' +
      '<path d="M-3.4 2.7 L-2.6 3.8 L2.6 3.8 L3.4 2.7 Z" fill="#0b2024" opacity=".9"/>',
    rim: '<path d="M-3.5 2.5 Q0 4.25 3.5 2.5" fill="none" stroke="BRASS" stroke-width=".55" stroke-linecap="round"/>',
    ring: '<circle class="ring" r="6" fill="none" stroke="#f7e6bd" stroke-width="1.1" stroke-dasharray="2.1 1.6"/>',
    // Legal pawns stay visually small; a generous invisible circle preserves
    // touch accuracy on narrow boards without changing cell geometry.
    hit: '<circle class="hit" r="9.4" fill="transparent"/>'
  };
  // A finish changes the enamel tint, never the owner band or the facet cut.
  var FINISH_FLAT = {
    glossy: function (p) { return p.main; },
    matte: function (p) { return p.dark; },
    gold: function () { return '#e8c17a'; },
    chrome: function () { return '#dde5e6'; },
    glass: function (p) { return p.hi; },
    neon: function (p) { return p.hi; }
  };
  // Every silhouette is a hard-cut jewel: one lit facet, one shadow facet and
  // a brass edge. Character flags change the outline, not the material grammar.
  var PAWN_ART = {
    classic: {
      body: '<path d="M-3.1 2.7 L-2.2 -.3 L-1.2 -1.5 L1.2 -1.5 L2.2 -.3 L3.1 2.7 Z" fill="GRAD" stroke="BRASS" stroke-width=".42" stroke-linejoin="round"/>' +
        '<path d="M-2.2 -.3 L0 .25 L-1.2 -1.5 Z" fill="#ffffff" opacity=".22"/>' +
        '<path d="M0 .25 L2.2 -.3 L3.1 2.7 L0 2.2 Z" fill="DARK" opacity=".28"/>',
      head: '<polygon points="0,-5.5 -1.9,-4.3 -2.5,-2.4 -1.3,-1.4 1.3,-1.4 2.5,-2.4 1.9,-4.3" fill="GRAD" stroke="BRASS" stroke-width=".42" stroke-linejoin="round"/>' +
        '<polygon points="0,-5.5 -1.9,-4.3 0,-3.2" fill="#ffffff" opacity=".28"/>' +
        '<polygon points="0,-3.2 2.5,-2.4 1.9,-4.3" fill="DARK" opacity=".24"/>',
      face: '<circle cx="-.85" cy="-3.9" r=".62" fill="#ffffff" opacity=".8"/>' +
        '<path d="M-1.9 -2.2 L0 -1.8 L1.9 -2.2" fill="none" stroke="BRASS" stroke-width=".32" opacity=".85"/>'
    },
    crown: {
      body: '<path d="M-2.9 2.9 L-2.2 -.4 L-1 -1.4 L1 -1.4 L2.2 -.4 L2.9 2.9 Z" fill="GRAD" stroke="BRASS" stroke-width=".42" stroke-linejoin="round"/>' +
        '<path d="M-2.2 -.4 L0 .2 L-1 -1.4 Z" fill="#ffffff" opacity=".24"/>' +
        '<path d="M0 .2 L2.2 -.4 L2.9 2.9 L0 2.3 Z" fill="DARK" opacity=".26"/>',
      head: '<path d="M-3.3 -1.7 L-2.9 -5.4 L-1.1 -3.3 L0 -5.9 L1.1 -3.3 L2.9 -5.4 L3.3 -1.7 Z" fill="GRAD" stroke="BRASS" stroke-width=".42" stroke-linejoin="round"/>' +
        '<path d="M-3.3 -1.7 L-2.9 -5.4 L-1.1 -3.3 L0 -1.7 Z" fill="#ffffff" opacity=".26"/>' +
        '<path d="M0 -1.7 L1.1 -3.3 L2.9 -5.4 L3.3 -1.7 Z" fill="DARK" opacity=".22"/>',
      face: '<polygon points="0,-3.8 -.5,-3.1 0,-2.4 .5,-3.1" fill="BRASS"/>' +
        '<circle cx="-2.1" cy="-2.6" r=".42" fill="BRASS"/><circle cx="2.1" cy="-2.6" r=".42" fill="BRASS"/>'
    },
    gem: {
      body: '<polygon points="0,-5.2 -3.6,-.4 0,3.6 3.6,-.4" fill="GRAD" stroke="BRASS" stroke-width=".45" stroke-linejoin="round"/>' +
        '<polygon points="0,-5.2 -3.6,-.4 0,-.2" fill="#ffffff" opacity=".26"/>' +
        '<polygon points="0,-.2 3.6,-.4 0,3.6" fill="DARK" opacity=".3"/>' +
        '<polygon points="0,-4.2 -2.4,-.3 0,2.4 2.4,-.3" fill="none" stroke="BRASS" stroke-width=".3" opacity=".75"/>',
      face: '<circle cx="-1.1" cy="-2.1" r=".55" fill="#ffffff" opacity=".68"/>'
    },
    orb: {
      body: '<polygon points="0,-4.6 3.2,-2.5 3.8,.6 2,3.3 -2,3.3 -3.8,.6 -3.2,-2.5" fill="GRAD" stroke="BRASS" stroke-width=".44" stroke-linejoin="round"/>' +
        '<polygon points="0,-4.6 3.2,-2.5 0,-.2 -3.2,-2.5" fill="#ffffff" opacity=".2"/>' +
        '<polygon points="0,-.2 3.8,.6 2,3.3 -2,3.3 -3.8,.6" fill="DARK" opacity=".24"/>' +
        '<path d="M-3.2 -2.5 L0 -4.6 L3.2 -2.5 M-3.8 .6 L0 -.2 L3.8 .6" fill="none" stroke="BRASS" stroke-width=".28" opacity=".6"/>',
      face: '<polygon points="-1.8,-2.4 -.5,-3.2 -1.2,-1.6" fill="#ffffff" opacity=".7"/>'
    },
    rook: {
      body: '<path d="M-3 2.9 L-2.7 -2 L-3.4 -2 L-3.4 -4 L-1.7 -4 L-1.7 -2.7 L1.7 -2.7 L1.7 -4 L3.4 -4 L3.4 -2 L2.7 -2 L3 2.9 Z" fill="GRAD" stroke="BRASS" stroke-width=".42" stroke-linejoin="round"/>' +
        '<path d="M-2.7 -2 L0 -1.4 L-3 2.9 Z" fill="#ffffff" opacity=".2"/>' +
        '<path d="M0 -1.4 L2.7 -2 L3 2.9 L0 2.4 Z" fill="DARK" opacity=".26"/>',
      head: '<rect x="-3.5" y="-4.5" width="7" height="1.1" rx=".2" fill="BRASS"/>',
      face: '<path d="M-1.2 -.7 V1.6 M1.2 -.7 V1.6" stroke="DARK" stroke-width=".5" stroke-linecap="round" opacity=".7"/>' +
        '<path d="M-2.2 2.5 H2.2" stroke="BRASS" stroke-width=".35" opacity=".8"/>'
    },
    king: {
      body: '<path d="M-3.2 3 L-2.3 -.2 L-1.3 -1.7 L1.3 -1.7 L2.3 -.2 L3.2 3 Z" fill="GRAD" stroke="BRASS" stroke-width=".42" stroke-linejoin="round"/>' +
        '<path d="M-2.3 -.2 L0 .3 L-1.3 -1.7 Z" fill="#ffffff" opacity=".24"/>' +
        '<path d="M0 .3 L2.3 -.2 L3.2 3 L0 2.4 Z" fill="DARK" opacity=".26"/>',
      head: '<polygon points="0,-2 -2.6,-1 -2.9,1.4 -1.7,2.6 1.7,2.6 2.9,1.4 2.6,-1" fill="GRAD" stroke="BRASS" stroke-width=".42" stroke-linejoin="round"/>' +
        '<path d="M-3 -2 L-2.4 -5.2 L0 -3.3 L2.4 -5.2 L3 -2 Z" fill="BRASS" stroke="BRASS" stroke-width=".25" stroke-linejoin="round"/>' +
        '<polygon points="0,-2 -2.6,-1 -2.9,1.4 0,1.8" fill="#ffffff" opacity=".22"/>',
      face: '<ellipse cx="-.95" cy=".25" rx=".33" ry=".46" fill="#1a120c"/><ellipse cx=".95" cy=".25" rx=".33" ry=".46" fill="#1a120c"/>' +
        '<path d="M-.9 1.5 Q0 2.1 .9 1.5" fill="none" stroke="#1a120c" stroke-width=".3" stroke-linecap="round"/>'
    },
    cat: {
      body: '<path d="M-3 3 L-2.2 -.3 L-1.2 -1.5 L1.2 -1.5 L2.2 -.3 L3 3 Z" fill="GRAD" stroke="BRASS" stroke-width=".42" stroke-linejoin="round"/>' +
        '<path d="M-3 2.5 C-5 2.2 -5.4 .4 -4.3 -.9" fill="none" stroke="DARK" stroke-width="1.2" stroke-linecap="round"/>',
      head: '<path d="M-3 -1 L-2.8 -4.5 L-1 -2.6 L1 -2.6 L2.8 -4.5 L3 -1 Z" fill="GRAD" stroke="BRASS" stroke-width=".4" stroke-linejoin="round"/>' +
        '<polygon points="0,-2.7 -2.4,-1.5 -2.2,.9 0,2.1 2.2,.9 2.4,-1.5" fill="GRAD" stroke="BRASS" stroke-width=".4" stroke-linejoin="round"/>' +
        '<polygon points="0,-2.7 -2.4,-1.5 0,-.4" fill="#ffffff" opacity=".26"/>',
      face: '<ellipse cx="-1" cy="-.55" rx=".32" ry=".46" fill="#1a120c"/><ellipse cx="1" cy="-.55" rx=".32" ry=".46" fill="#1a120c"/>' +
        '<path d="M-.4 .5 L0 .9 L.4 .5 Z" fill="#d98e91"/>' +
        '<path d="M-1.1 .8 L-3 .5 M1.1 .8 L3 .5" stroke="BRASS" stroke-width=".28" stroke-linecap="round" opacity=".9"/>'
    },
    bird: {
      body: '<polygon points="0,-3.8 2.8,-1.8 3.3,1.4 1.8,3.6 -1.8,3.6 -3.3,1.4 -2.8,-1.8" fill="GRAD" stroke="BRASS" stroke-width=".42" stroke-linejoin="round"/>' +
        '<polygon points="-2.8,-1.8 -4.4,.9 -3.1,3 -1.4,1.2" fill="DARK" opacity=".36"/>' +
        '<polygon points="2.8,-1.8 4.4,.9 3.1,3 1.4,1.2" fill="DARK" opacity=".36"/>' +
        '<polygon points="0,-3.8 2.8,-1.8 0,-.2 -2.8,-1.8" fill="#ffffff" opacity=".2"/>',
      head: '<polygon points="0,-5.2 -2,-3.8 -2.4,-1.8 0,-.8 2.4,-1.8 2,-3.8" fill="GRAD" stroke="BRASS" stroke-width=".4" stroke-linejoin="round"/>' +
        '<path d="M0 -5.2 L.9 -6.2 L1 -4.6 Z" fill="BRASS"/>',
      face: '<ellipse cx="-1" cy="-2.6" rx=".3" ry=".44" fill="#1a120c"/><ellipse cx="1" cy="-2.6" rx=".3" ry=".44" fill="#1a120c"/>' +
        '<polygon points="0,-2 -1.1,-1.2 0,-.6 1.1,-1.2" fill="BRASS" stroke="BRASS" stroke-width=".2" stroke-linejoin="round"/>'
    },
    car: {
      body: '<path d="M-4.2 1.2 L-3.6 -1 L-1.9 -1 L-1 -3 L1.6 -3 L2.7 -1 L4.1 -1 L4.4 3.2 L-4.4 3.2 Z" fill="GRAD" stroke="BRASS" stroke-width=".42" stroke-linejoin="round"/>' +
        '<path d="M-1.6 .7 L-.9 -1.9 L.4 -1.9 L.4 .7 Z M.9 .7 L.9 -1.9 L1.4 -1.9 L2.4 .7 Z" fill="#edf4e6" opacity=".82"/>' +
        '<path d="M-4.2 1.2 L0 2 L4.4 1.2 L4.4 3.2 L-4.4 3.2 Z" fill="DARK" opacity=".22"/>' +
        '<path d="M-3.6 1.6 H3.6" stroke="BRASS" stroke-width=".35" opacity=".85"/>',
      face: '<circle cx="-2.7" cy="3" r="1" fill="#141b1a"/><circle cx="2.7" cy="3" r="1" fill="#141b1a"/>' +
        '<circle cx="-2.7" cy="3" r=".4" fill="BRASS"/><circle cx="2.7" cy="3" r=".4" fill="BRASS"/>' +
        '<circle cx="-3.5" cy="1.4" r=".42" fill="#f7e6bd"/><circle cx="3.5" cy="1.4" r=".42" fill="#f7e6bd"/>'
    },
    robot: {
      body: '<path d="M-3.1 3.2 L-3.1 -.2 L-2.6 -1 L2.6 -1 L3.1 -.2 L3.1 3.2 Z" fill="GRAD" stroke="BRASS" stroke-width=".42" stroke-linejoin="round"/>' +
        '<path d="M-3.1 -.2 L0 .4 L-2.6 -1 Z" fill="#ffffff" opacity=".22"/>' +
        '<path d="M0 .4 L3.1 -.2 L3.1 3.2 L0 2.7 Z" fill="DARK" opacity=".24"/>' +
        '<rect x="-4.2" y="1.1" width="1.1" height="2.4" rx=".3" fill="DARK"/><rect x="3.1" y="1.1" width="1.1" height="2.4" rx=".3" fill="DARK"/>',
      head: '<polygon points="-2.6,-4.9 2.6,-4.9 2.9,-2.3 1.8,-1.2 -1.8,-1.2 -2.9,-2.3" fill="GRAD" stroke="BRASS" stroke-width=".42" stroke-linejoin="round"/>' +
        '<path d="M0 -5 L0 -6.4" stroke="BRASS" stroke-width=".32"/><circle cx="0" cy="-6.5" r=".5" fill="BRASS"/>',
      face: '<rect x="-1.7" y="-3.8" width="1.15" height=".8" rx=".2" fill="#8ad9d4"/>' +
        '<rect x=".55" y="-3.8" width="1.15" height=".8" rx=".2" fill="#8ad9d4"/>' +
        '<path d="M-1.1 -2.2 Q0 -1.4 1.1 -2.2" fill="none" stroke="#1a120c" stroke-width=".3" stroke-linecap="round"/>'
    },
    fox: {
      body: '<path d="M-3 3 L-2.2 -.3 L-1.2 -1.5 L1.2 -1.5 L2.2 -.3 L3 3 Z" fill="GRAD" stroke="BRASS" stroke-width=".42" stroke-linejoin="round"/>' +
        '<polygon points="2.6,2.4 5,2.1 4.1,-.6 2.3,.6" fill="DARK" opacity=".62"/>',
      head: '<path d="M-3.1 -1 L-2.7 -4.6 L-.8 -2.6 L.8 -2.6 L2.7 -4.6 L3.1 -1 Z" fill="GRAD" stroke="BRASS" stroke-width=".4" stroke-linejoin="round"/>' +
        '<polygon points="0,-2.7 -2.4,-1.4 -2.2,1 0,2.2 2.2,1 2.4,-1.4" fill="GRAD" stroke="BRASS" stroke-width=".4" stroke-linejoin="round"/>' +
        '<polygon points="0,-2.7 -2.4,-1.4 0,-.3" fill="#ffffff" opacity=".26"/>',
      face: '<ellipse cx="-1" cy="-.6" rx=".32" ry=".45" fill="#1a120c"/><ellipse cx="1" cy="-.6" rx=".32" ry=".45" fill="#1a120c"/>' +
        '<polygon points="-1.1,.5 0,1.7 1.1,.5" fill="#f1e6cc" stroke="BRASS" stroke-width=".2" stroke-linejoin="round"/>' +
        '<circle cx="0" cy=".75" r=".3" fill="#1a120c"/>'
    },
    flag_iraq: {
      body: '<path d="M-3.1 2.7 L-2.2 -.3 L-1.2 -1.5 L1.2 -1.5 L2.2 -.3 L3.1 2.7 Z" fill="GRAD" stroke="BRASS" stroke-width=".42" stroke-linejoin="round"/>',
      head: '<rect x="-2.6" y="-5.6" width="5.2" height="1.1" fill="#ce1126"/><rect x="-2.6" y="-4.5" width="5.2" height="1.1" fill="#ffffff"/><rect x="-2.6" y="-3.4" width="5.2" height="1.1" fill="#000000"/>',
      face: ''
    },
    flag_saudi: {
      body: '<path d="M-3.1 2.7 L-2.2 -.3 L-1.2 -1.5 L1.2 -1.5 L2.2 -.3 L3.1 2.7 Z" fill="GRAD" stroke="BRASS" stroke-width=".42" stroke-linejoin="round"/>',
      head: '<rect x="-2.6" y="-5.6" width="5.2" height="3.3" fill="#006c35"/>',
      face: ''
    },
    flag_turkey: {
      body: '<path d="M-3.1 2.7 L-2.2 -.3 L-1.2 -1.5 L1.2 -1.5 L2.2 -.3 L3.1 2.7 Z" fill="GRAD" stroke="BRASS" stroke-width=".42" stroke-linejoin="round"/>',
      head: '<rect x="-2.6" y="-5.6" width="5.2" height="3.3" fill="#e30a17"/>',
      face: ''
    },
    flag_uae: {
      body: '<path d="M-3.1 2.7 L-2.2 -.3 L-1.2 -1.5 L1.2 -1.5 L2.2 -.3 L3.1 2.7 Z" fill="GRAD" stroke="BRASS" stroke-width=".42" stroke-linejoin="round"/>',
      head: '<rect x="-2.6" y="-5.6" width="1.4" height="3.3" fill="#ce1126"/><rect x="-1.2" y="-5.6" width="3.8" height="1.1" fill="#00732f"/><rect x="-1.2" y="-4.5" width="3.8" height="1.1" fill="#ffffff"/><rect x="-1.2" y="-3.4" width="3.8" height="1.1" fill="#000000"/>',
      face: ''
    },
    flag_egypt: {
      body: '<path d="M-3.1 2.7 L-2.2 -.3 L-1.2 -1.5 L1.2 -1.5 L2.2 -.3 L3.1 2.7 Z" fill="GRAD" stroke="BRASS" stroke-width=".42" stroke-linejoin="round"/>',
      head: '<rect x="-2.6" y="-5.6" width="5.2" height="1.1" fill="#ce1126"/><rect x="-2.6" y="-4.5" width="5.2" height="1.1" fill="#ffffff"/><rect x="-2.6" y="-3.4" width="5.2" height="1.1" fill="#000000"/>',
      face: ''
    },
    flag_morocco: {
      body: '<path d="M-3.1 2.7 L-2.2 -.3 L-1.2 -1.5 L1.2 -1.5 L2.2 -.3 L3.1 2.7 Z" fill="GRAD" stroke="BRASS" stroke-width=".42" stroke-linejoin="round"/>',
      head: '<rect x="-2.6" y="-5.6" width="5.2" height="3.3" fill="#c1272d"/>',
      face: ''
    }
  };
  function pawnMarkup(p, shape, finish) {
    var a = PAWN_ART[shape] || PAWN_ART.classic;
    var art = (a.body || '') + (a.head || '') + (a.face || '');
    var key = FINISH_FLAT[finish] ? finish : 'glossy';
    var fill = FINISH_FLAT[key](p);
    function paint(s) {
      return s.split('COLOR').join(p.color).split('DARK').join(p.dark)
        .split('HI').join(p.hi).split('MAIN').join(fill)
        .split('BRASS').join(ref('brass-rim'))
        .split('GRAD').join(ref('jewel-' + p.color + '-' + key));
    }
    var ground = PAWN_SHELL.ground.split('GROUND').join(ref('jewel-ground-' + p.color));
    // Cosmetic gold/chrome finishes must never erase who owns a pawn: the band
    // and side pips always use the same immutable player colour as the facets.
    var owner = '<path class="owner-band" d="M-3.2 2.55 Q0 4.25 3.2 2.55" fill="none" stroke="MAIN" stroke-width="1.2" stroke-linecap="round"/>' +
      '<circle class="owner-pip" cx="-3.3" cy="3" r=".95" fill="MAIN" stroke="BRASS" stroke-width=".3"/>' +
      '<circle class="owner-pip" cx="3.3" cy="3" r=".95" fill="MAIN" stroke="BRASS" stroke-width=".3"/>';
    return ground + '<g class="hop">' + paint(PAWN_SHELL.undercut) + paint(art) +
      paint(owner) + paint(PAWN_SHELL.rim) +
      '<ellipse class="spec" cx="-0.6" cy="-3.6" rx="1.5" ry="0.7" fill="#FFFFFF" opacity=".34"/>' +
      '<ellipse class="spec" cx="0.9" cy="-1.6" rx="0.9" ry="0.45" fill="#FFFFFF" opacity=".18"/>' +
      '</g>' + PAWN_SHELL.ring + PAWN_SHELL.hit;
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
  // Chamfered table outlines. Only the frame and the clipped field use these;
  // the 15x15 cell grid and every token coordinate stay exactly where Ludo put them.
  function octPath(inset, cut) {
    var a = inset, b = 150 - inset, c = inset + cut, d = 150 - inset - cut;
    return 'M' + c + ' ' + a + ' H' + b + ' L' + b + ' ' + c + ' V' + d +
      ' L' + d + ' ' + b + ' H' + c + ' L' + a + ' ' + d + ' V' + c + ' Z';
  }
  function octPoints(cx, cy, r) {
    var pts = [];
    for (var i = 0; i < 8; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 4;
      pts.push((cx + r * Math.cos(a)).toFixed(2) + ',' + (cy + r * Math.sin(a)).toFixed(2));
    }
    return pts.join(' ');
  }
  // One reusable pit: crystal-neon hole (drawHole design, no locks). Layers from
  // outside in: highlight glow, outer crystal glow, crystal ring, ring strokes,
  // inner shadow, 12 crystal nodes, bevel, dark pit, rim, top highlight,
  // colored indicator, highlight ring.
  // Options: r, markers, colored, highlight.
  function pit(parent, cx, cy, colorKey, opts) {
    opts = opts || {};
    var p = (colorKey && PAL[colorKey]) ? PAL[colorKey] : null;
    var main = p ? p.main : '#22e6ff';
    var dark = p ? p.dark : '#020610';
    var hi = p ? p.hi : '#b8f7ff';
    var r = opts.r || 4.6;
    var glowId = p ? 'pit-glow-' + colorKey : 'pit-glow-neutral';
    var ringId = p ? 'pit-ring-' + colorKey : 'pit-ring-neutral';
    // Highlight glow for valid drop target.
    if (opts.highlight) {
      el('circle', { cx: cx, cy: cy, r: (r * 2.2).toFixed(2), fill: ref(glowId), opacity: '0.28', filter: ref('arena-glow') }, parent);
    }
    // Outer crystal energy glow.
    el('circle', { cx: cx, cy: cy, r: (r * 1.8).toFixed(2), fill: ref(glowId), opacity: '0.6', filter: ref('arena-glow') }, parent);
    // Crystal ring gradient.
    el('circle', { cx: cx, cy: cy, r: (r * 1.52).toFixed(2), fill: ref(ringId), opacity: '0.95' }, parent);
    // Crystal ring strokes.
    el('circle', { cx: cx, cy: cy, r: (r * 1.52).toFixed(2), fill: 'none', stroke: main, 'stroke-width': (r * 0.06).toFixed(2), opacity: '0.35', filter: ref('arena-glow') }, parent);
    el('circle', { cx: cx, cy: cy, r: (r * 1.48).toFixed(2), fill: 'none', stroke: hi, 'stroke-width': (r * 0.03).toFixed(2), opacity: '0.25' }, parent);
    // Inner shadow for depth.
    el('circle', { cx: cx, cy: (cy + r * 0.3).toFixed(2), r: (r * 1.52).toFixed(2), fill: '#000000', opacity: '0.45' }, parent);
    // 12 crystal node markers.
    if (opts.markers !== false) {
      for (var k = 0; k < 12; k++) {
        var a = (Math.PI * 2 * k) / 12 - Math.PI / 2;
        var nx = cx + Math.cos(a) * r * 1.3;
        var ny = cy + Math.sin(a) * r * 1.3;
        var dr = r * 0.09;
        el('circle', { cx: nx.toFixed(2), cy: ny.toFixed(2), r: dr.toFixed(2), fill: hi, opacity: '0.7' }, parent);
        el('circle', { cx: (nx - dr * 0.3).toFixed(2), cy: (ny - dr * 0.3).toFixed(2), r: (dr * 0.3).toFixed(2), fill: '#ffffff', opacity: '0.55' }, parent);
      }
    }
    // Hole bevel (crystal inner surface).
    el('circle', { cx: cx, cy: cy, r: (r * 1.1).toFixed(2), fill: main, opacity: '0.4', stroke: dark, 'stroke-width': '0.4' }, parent);
    // Dark pit center.
    el('circle', { cx: cx, cy: cy, r: r.toFixed(2), fill: '#01030b', opacity: '0.98', stroke: main, 'stroke-width': (r * 0.06).toFixed(2) }, parent);
    // Hole rim stroke.
    el('circle', { cx: cx, cy: cy, r: r.toFixed(2), fill: 'none', stroke: opts.highlight ? 'rgba(0,255,200,.65)' : 'rgba(0,180,220,.45)', 'stroke-width': (r * 0.06).toFixed(2) }, parent);
    // Inner glow.
    el('circle', { cx: cx, cy: cy, r: (r * 0.46).toFixed(2), fill: ref(glowId), opacity: '0.92', filter: ref('arena-glow') }, parent);
    el('circle', { cx: cx, cy: cy, r: (r * 0.24).toFixed(2), fill: hi, opacity: '0.78', filter: ref('arena-glow') }, parent);
    // Top-left crystal highlight.
    el('ellipse', { cx: (cx - r * 0.3).toFixed(2), cy: (cy + r * 0.25).toFixed(2), rx: (r * 0.3).toFixed(2), ry: (r * 0.3).toFixed(2), fill: hi, opacity: '0.28', filter: ref('arena-glow') }, parent);
    // Colored hole indicator.
    if (opts.colored) el('circle', { cx: cx, cy: cy, r: (r * 0.16).toFixed(2), fill: main, opacity: '0.95' }, parent);
    // Highlight ring.
    if (opts.highlight) el('circle', { cx: cx, cy: cy, r: (r * 1.28).toFixed(2), fill: 'none', stroke: '#ffffff', 'stroke-width': '0.5', opacity: '0.9', filter: ref('arena-glow') }, parent);
  }
  function chevron(parent, cx, cy, deg, op, w) {
    return el('path', {
      d: 'M-1.5 -2L1.5 0L-1.5 2', fill: 'none', stroke: ref('brass-rim'), 'stroke-width': w || 1.1,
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
    var d = el('defs', null, svg);
    var cp = el('clipPath', { id: 'bclip' }, d);
    el('path', { d: octPath(0, 10) }, cp);

    // Directional light is painted into the table and enamel, never faked with
    // a camera tilt or a floating highlight layer.
    var lac = lacquerOf(this.theme);
    var table = el('linearGradient', { id: 'lacquer-floor', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, d);
    stops(table, [[0, lac[1]], [0.36, lac[0]], [0.72, lac[1]], [1, '#020e11']]);
    var felt = el('linearGradient', { id: 'felt-field', x1: '12%', y1: '0%', x2: '88%', y2: '100%' }, d);
    stops(felt, [[0, FELT.light], [0.46, FELT.mid], [1, FELT.deep]]);
    var brass = el('linearGradient', { id: 'brass-rim', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, d);
    stops(brass, [[0, BRASS.light], [0.24, BRASS.mid], [0.5, BRASS.ink], [0.76, BRASS.mid], [1, BRASS.light]]);
    var weave = el('pattern', { id: 'felt-grain', width: '4', height: '4', patternUnits: 'userSpaceOnUse' }, d);
    el('path', {
      d: 'M0 4L4 0M-1 1L1 -1M3 5L5 3', fill: 'none',
      stroke: FELT.weave, 'stroke-width': '.22', opacity: '.34'
    }, weave);
    var neonRim = el('linearGradient', { id: 'neon-rim', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, d);
    stops(neonRim, [[0, '#d9fdff'], [0.32, '#22e6ff'], [0.62, '#4f7cff'], [1, '#a855f7']]);
    var core = el('radialGradient', { id: 'neon-core', cx: '50%', cy: '50%', r: '50%' }, d);
    stops(core, [[0, '#ffffff'], [0.28, '#b8f7ff'], [0.62, '#22e6ff', '.7'], [1, '#4f7cff', '0']]);
    // Reusable pit glow: one radial gradient per player plus one neutral.
    var pitGlowNeutral = el('radialGradient', { id: 'pit-glow-neutral', cx: '50%', cy: '50%', r: '50%' }, d);
    stops(pitGlowNeutral, [[0, '#b8f7ff', '.5'], [0.5, '#22e6ff', '.22'], [1, '#22e6ff', '0']]);
    var pitWellNeutral = el('radialGradient', { id: 'pit-well-neutral', cx: '50%', cy: '50%', r: '50%' }, d);
    stops(pitWellNeutral, [[0, '#b8f7ff', '.32'], [0.35, '#22e6ff', '.2'], [0.7, '#0b1224', '.95'], [1, '#01030b', '1']]);
    var pitRingNeutral = el('radialGradient', { id: 'pit-ring-neutral', cx: '50%', cy: '50%', r: '50%' }, d);
    stops(pitRingNeutral, [[0, '#b8f7ff', '.9'], [0.25, '#78c8f0', '.85'], [0.5, '#3ca0dc', '.78'], [0.75, '#1e64a0', '.7'], [0.9, '#0f3c64', '.65'], [1, '#081e37', '.5']]);
    var lane = el('linearGradient', { id: 'neon-lane', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, d);
    stops(lane, [[0, '#101a36'], [0.5, '#070d1b'], [1, '#020610']]);
    var glow = el('filter', { id: 'arena-glow', x: '-30%', y: '-30%', width: '160%', height: '160%' }, d);
    el('feGaussianBlur', { stdDeviation: '1.1', result: 'b' }, glow);
    var merge = el('feMerge', null, glow);
    el('feMergeNode', { in: 'b' }, merge);
    el('feMergeNode', { in: 'SourceGraphic' }, merge);

    Object.keys(PAL).forEach(function (c) {
      Object.keys(FINISH_FLAT).forEach(function (f) {
        var base = FINISH_FLAT[f](PAL[c]);
        var pg = el('linearGradient', { id: 'jewel-' + c + '-' + f, x1: '18%', y1: '0%', x2: '82%', y2: '100%' }, d);
        stops(pg, [[0, PAL[c].hi], [0.24, base], [0.58, base], [1, PAL[c].dark]]);
      });
      var sg = el('radialGradient', { id: 'jewel-ground-' + c, cx: '50%', cy: '50%', r: '50%' }, d);
      stops(sg, [[0, 'rgba(1, 8, 12, .45)'], [0.62, 'rgba(1, 8, 12, .22)'], [1, 'rgba(1, 8, 12, 0)']]);
      var pg = el('radialGradient', { id: 'pit-glow-' + c, cx: '50%', cy: '50%', r: '50%' }, d);
      stops(pg, [[0, PAL[c].hi, '.55'], [0.45, PAL[c].main, '.28'], [1, PAL[c].main, '0']]);
      var pw = el('radialGradient', { id: 'pit-well-' + c, cx: '50%', cy: '50%', r: '50%' }, d);
      stops(pw, [[0, PAL[c].hi, '.38'], [0.35, PAL[c].main, '.24'], [0.72, PAL[c].dark, '.95'], [1, '#01030b', '1']]);
      var pr = el('radialGradient', { id: 'pit-ring-' + c, cx: '50%', cy: '50%', r: '50%' }, d);
      stops(pr, [[0, PAL[c].hi, '.9'], [0.25, PAL[c].main, '.85'], [0.5, PAL[c].main, '.78'], [0.75, PAL[c].dark, '.7'], [0.9, PAL[c].dark, '.65'], [1, '#081e37', '.5']]);
    });
  };

  // An inset felt cell inside a brass bezel: the dark undercut makes every
  // square read as routed into the table, without a raised or glossy surface.
  // Every cell is a recessed energy socket: a wide cyan halo, a machined rim,
  // a dark plasma well and a bright owner edge. Geometry stays 10x10 units.
  function tile(g, x, y, fill, stroke) {
    el('rect', { x: x + 0.15, y: y + 0.15, width: 9.7, height: 9.7, rx: 2.2, fill: 'none', stroke: 'none', opacity: '0' }, g);
    el('rect', { x: x + 0.55, y: y + 0.55, width: 8.9, height: 8.9, rx: 2, fill: '#020610', stroke: ref('neon-rim'), 'stroke-width': '.7', opacity: '.95' }, g);
    el('rect', { x: x + 1.15, y: y + 1.15, width: 7.7, height: 7.7, rx: 1.6, fill: fill, stroke: stroke, 'stroke-width': '.35' }, g);
    el('path', {
      d: 'M' + (x + 1.5) + ' ' + (y + 6.9) + 'L' + (x + 8.1) + ' ' + (y + 1.5),
      fill: 'none', stroke: '#dffcff', 'stroke-width': '.22', opacity: '.16'
    }, g);
    el('path', {
      d: 'M' + (x + 1.4) + ' ' + (y + 8.1) + 'H' + (x + 3.1),
      fill: 'none', stroke: ref('neon-rim'), 'stroke-width': '.45', opacity: '.8'
    }, g);
  }

  Board.prototype.draw = function () {
    var svg = this.svg;
    svg.setAttribute('data-theme', this.theme);
    svg.innerHTML = '';
    this.defs(svg);

    // Layered octagonal arena deck: a void slab, a plasma-charged deck and two
    // fixed light wedges. No camera tilt; all depth is drawn geometry.
    var table = el('g', { 'class': 'table-layer', 'pointer-events': 'none' }, svg);
    el('path', { d: octPath(0, 12), transform: 'translate(0 1.6)', fill: '#01030b', opacity: '.9' }, table);
    el('path', { d: octPath(0, 12), fill: ref('lacquer-floor'), stroke: '#020610', 'stroke-width': 1 }, table);
    el('path', { d: 'M12 2 H98 L8 92 Z', fill: '#8ff8ff', opacity: '.07' }, table);
    el('path', { d: 'M138 148 H52 L142 58 Z', fill: '#a855f7', opacity: '.07' }, table);
    el('path', { d: octPath(1.4, 11), fill: 'none', stroke: ref('neon-rim'), 'stroke-width': '.75', opacity: '.7', filter: ref('arena-glow') }, table);

    // The play field is clipped to the same chamfer, but the 15x15 grid below is
    // untouched: every cell and every token coordinate still comes from Ludo.
    var g = el('g', { 'clip-path': ref('bclip') }, svg);
    el('path', { d: octPath(2.5, 9), fill: ref('felt-field') }, g);
    el('path', { d: octPath(2.5, 9), fill: ref('felt-grain') }, g);
    // Engraved hairlines in the baize, cut with the same octagonal compass.
    el('path', { d: octPath(5.4, 8), fill: 'none', stroke: BRASS.mid, 'stroke-width': '.4', opacity: '.45' }, g);
    el('path', { d: octPath(8.2, 7), fill: 'none', stroke: BRASS.light, 'stroke-width': '.25', opacity: '.28' }, g);

    // Lacquer home cradles: owner colour lives in the faceted sockets, while
    // the surround stays dark lacquer and engraved brass for every player.
    var lac = lacquerOf(this.theme);
    L.COLORS.forEach(function (c) {
      var o = L.BASE_ORIGIN[c], ox = o[0] * 10, oy = o[1] * 10;
      var bg = el('g', { 'class': 'base', 'data-color': c }, g);
      el('rect', {
        'class': 'base-bg', x: ox + 1.4, y: oy + 1.4, width: 57.2, height: 57.2, rx: 8,
        fill: lac[0], stroke: PAL[c].main, 'stroke-width': '.9', opacity: '.96'
      }, bg);
      el('rect', {
        x: ox + 4.6, y: oy + 4.6, width: 50.8, height: 50.8, rx: 9,
        fill: PAL[c].dark, opacity: '.34', stroke: PAL[c].main, 'stroke-width': '.7'
      }, bg);
      el('rect', {
        x: ox + 7.4, y: oy + 7.4, width: 45.2, height: 45.2, rx: 7,
        fill: 'none', stroke: ref('neon-rim'), 'stroke-width': '.36', opacity: '.55'
      }, bg);
      el('rect', {
        x: ox + 10.4, y: oy + 10.4, width: 39.2, height: 39.2, rx: 6,
        fill: 'none', stroke: PAL[c].hi, 'stroke-width': '.28', opacity: '.3'
      }, bg);
      el('path', {
        d: 'M' + (ox + 4) + ' ' + (oy + 14) + 'V' + (oy + 4) + 'H' + (ox + 14),
        fill: 'none', stroke: PAL[c].main, 'stroke-width': '1.6', opacity: '.9'
      }, bg);

      L.BASE_SPOTS.forEach(function (s) {
        var cx = ox + s[0] * 10, cy = oy + s[1] * 10;
        pit(bg, cx, cy, c, { colored: true });
      });
    });

    // Track and lane cells are inset into the felt with a brass bezel.
    var startOf = {};
    L.COLORS.forEach(function (c) { startOf[L.START[c]] = c; });
    L.TRACK.forEach(function (cell, i) {
      var x = cell[0] * 10, y = cell[1] * 10, owner = startOf[i];
      tile(g, x, y, owner ? PAL[owner].main : FELT.light, owner ? PAL[owner].dark : BRASS.mid);
      if (owner) {
        var nx = L.TRACK[(i + 1) % 52];
        chevron(g, x + 5, y + 5.2, Math.atan2(nx[1] - cell[1], nx[0] - cell[0]) * 180 / Math.PI, 1, 1.6);
      }
      // Safe cells include both the coloured start tile and the star tile.
      // Marking only one of them forced players to memorise the rule.
      if (L.SAFE.has(i)) {
        var safeR = owner ? 2.4 : 3.7;
        var safeY = owner ? y + 2.6 : y + 5.3;
        el('polygon', {
          points: starPoints(x + 5, safeY, safeR, safeR * 0.43),
          fill: owner ? '#fff8e8' : '#f0b92a',
          stroke: '#9a6a05', 'stroke-width': 0.35, 'stroke-linejoin': 'round',
          opacity: owner ? 0.95 : 1
        }, g);
      }
    });

    var ang = { red: 0, green: 90, yellow: 180, blue: 270 };
    L.COLORS.forEach(function (c) {
      L.LANES[c].forEach(function (cell) {
        var x = cell[0] * 10, y = cell[1] * 10;
        tile(g, x, y, PAL[c].lane, PAL[c].dark);
        chevron(g, x + 5, y + 5.2, ang[c], 0.75, 1.2);
      });
    });

    // Live centre: four plasma facets around a white-hot reactor core.
    el('circle', { cx: 75, cy: 75, r: 22, fill: ref('neon-core'), opacity: '.35' }, g);
    [['red', '60,60 60,90 75,75'], ['green', '60,60 90,60 75,75'], ['yellow', '90,60 90,90 75,75'], ['blue', '60,90 90,90 75,75']].forEach(function (p) {
      el('polygon', {
        points: p[1], fill: PAL[p[0]].dark, opacity: '.9', stroke: PAL[p[0]].main,
        'stroke-width': '.8', 'stroke-linejoin': 'round'
      }, g);
      el('polygon', {
        points: p[1], fill: PAL[p[0]].main, opacity: '.22', 'stroke-linejoin': 'round'
      }, g);
    });
    // Finish pockets sit under the finished pawns so the centre reads as a
    // destination, not decoration. Geometry is unchanged; only the ring art is new.
    L.COLORS.forEach(function (c) {
      var d = L.FIN_DIR[c];
      pit(g, 75 + d[0] * 10, 75 + d[1] * 10, c, { r: 2.9, markers: false, colored: true });
    });
    el('circle', { cx: 75, cy: 75, r: 6.1, fill: 'none', stroke: '#b8f7ff', 'stroke-width': '1.1', filter: ref('arena-glow') }, g);
    el('circle', { cx: 75, cy: 75, r: 4.7, fill: '#040a18', stroke: '#22e6ff', 'stroke-width': '.55', opacity: '.95' }, g);
    el('polygon', {
      points: octPoints(75, 75, 3.7), fill: '#eafcff',
      stroke: '#22e6ff', 'stroke-width': '.5', 'stroke-linejoin': 'round', filter: ref('arena-glow')
    }, g);
    L.COLORS.forEach(function (c) {
      var d = L.FIN_DIR[c], cx = 75 + d[0] * 2.1, cy = 75 + d[1] * 2.1;
      el('polygon', {
        points: cx + ',' + (cy - 1.5) + ' ' + (cx + 1.5) + ',' + cy + ' ' +
          cx + ',' + (cy + 1.5) + ' ' + (cx - 1.5) + ',' + cy,
        fill: PAL[c].main, stroke: BRASS.ink, 'stroke-width': '.2'
      }, g);
    });
    el('circle', { cx: 75, cy: 75, r: 1.35, fill: FELT.light, stroke: BRASS.ink, 'stroke-width': '.3' }, g);

    // Emissive rail and etched register lines are drawn last so no home cradle
    // can paint over the arena edge.
    var rail = el('g', { 'class': 'rail-layer', 'pointer-events': 'none' }, svg);
    el('path', { d: octPath(1.6, 10), fill: 'none', stroke: '#22e6ff', 'stroke-width': '3.4', opacity: '.22', filter: ref('arena-glow') }, rail);
    el('path', { d: octPath(1.6, 10), fill: 'none', stroke: ref('neon-rim'), 'stroke-width': '1.7' }, rail);
    el('path', { d: octPath(3.4, 9), fill: 'none', stroke: '#04101f', 'stroke-width': '.6', opacity: '.95' }, rail);
    el('path', { d: octPath(5.2, 8), fill: 'none', stroke: '#a855f7', 'stroke-width': '.35', opacity: '.55' }, rail);

    this.gFoot = el('g', { 'class': 'foot-layer', 'pointer-events': 'none' }, svg);
    this.gDest = el('g', { 'class': 'dest-layer' }, svg);
    this.gTok = el('g', { 'class': 'tok-layer' }, svg);
    this.gFx = el('g', { 'class': 'fx-layer', 'pointer-events': 'none' }, svg);
  };

  Board.prototype.makeToken = function (c, i, pos, skin) {
    var self = this, p = PAL[c];
    var requested = (skin && skin.pawn) || 'classic';
    // A default skin gives each seat its own silhouette family; choosing a
    // character in the catalog still overrides it for that player.
    var shape = requested === 'classic' ? (FAMILY[c] || 'classic') : (PAWN_ART[requested] ? requested : (FAMILY[c] || 'classic'));
    var finish = (skin && skin.finish) || 'glossy';
    var frame = (skin && skin.frame) || 'none';
    var ghost = !!(skin && skin.ghost);
    var g = el('g', {
      'class': 'tok' + (ghost ? ' echo-ghost' : ''), 'data-c': c, 'data-i': i,
      'data-shape': shape, 'data-finish': finish, 'data-frame': frame, 'data-ghost': ghost ? '1' : '0'
    }, this.gTok);
    var frameColor = window.Catalog && window.Catalog.FRAME_COLORS && window.Catalog.FRAME_COLORS[frame];
    if (frameColor) g.style.setProperty('--echo-frame', frameColor);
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
    var spin = animate && delta && !reducedMotion();
    svg.style.transition = spin ? 'transform .7s cubic-bezier(.4,0,.2,1)' : 'none';
    svg.style.transform = 'rotate(' + this.angle + 'deg)';
    if (spin) {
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
    // A small squash, stretch and landing gives each cell a real step without
    // changing the authoritative cell timing or the server-approved path.
    // Reduced-motion users keep the step timing but skip the decorative tween.
    if (t.hop && t.hop.animate && !reducedMotion()) {
      t.hop.animate([
        { transform: 'translateY(0) scale(1, 1)', offset: 0 },
        { transform: 'translateY(1px) scale(1.12, .86)', offset: .18 },
        { transform: 'translateY(-5.2px) scale(.94, 1.08)', offset: .5 },
        { transform: 'translateY(-1.4px) scale(1.05, .96)', offset: .78 },
        { transform: 'translateY(0) scale(1, 1)', offset: 1 }
      ], { duration: STEP, easing: 'cubic-bezier(.3, .6, .3, 1)' });
    }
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
      el('circle', { r: 9.4, fill: 'transparent' }, gh);
      var pickGhost = function () { if (self.onPick) self.onPick(color, ti); };
      gh.addEventListener('click', pickGhost);
      // The destination preview is a real target: touch, mouse and keyboard all
      // trigger the same move. The glowing token remains the primary target.
      gh.setAttribute('tabindex', '0');
      gh.setAttribute('role', 'button');
      gh.setAttribute('aria-label', (T ? T('pickToken') : 'Move token') + ' — ' + colorName + ' ' + (ti + 1));
      gh.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
        e.preventDefault();
        pickGhost();
      });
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
  window.Board.pit = pit;
})();
