/*
 * Ludo Party — Three.js board renderer.
 *
 * Drop-in replacement for the SVG board (public/js/board.js): same constructor
 * shape and the same public surface — draw / build / update / setLegal /
 * setTheme / setSkins / setRotation / clearLegal / setTurn / dispose / busy and
 * onPick / onStep / onCapture / onFinish / onIdle callbacks.
 *
 * It renders ONLY what BoardAdapter describes, so the authoritative server state
 * is the single source of truth for positions, moves and captures.
 */
import * as THREE from '/vendor/three.module.js';

const A = () => window.BoardAdapter;
const CELL = 1;                    // one board cell = one world unit
const STEP = 190;                  // ms per cell, matches the SVG renderer
const BASE_Y = 0.075;              // top of a tile
const TILE_H = 0.13;               // extruded height of one tile
const WELL_FLOOR = 0.0535;         // floor of a yard socket (the grout top)
const MEDAL_TOP = 0.215;           // top of the centre seal

/* The two approved shots. Each map owns its own values and never borrows from
   the other. A camera is fixed for the whole match: the renderer never moves,
   follows, zooms or shakes it. Screen size only changes the projection fit in
   _frame(), never these twelve values. */
export const CAMERA_SHOTS = Object.freeze({
  1: Object.freeze({
    azimuth: 33, elevation: 32, distanceScale: 0.55, fov: 62,
    targetX: 1.05, targetY: -0.7, targetZ: 2.4
  }),
  2: Object.freeze({
    azimuth: 90, elevation: 75, distanceScale: 0.89, fov: 20,
    targetX: 0.05, targetY: -1, targetZ: 0.05
  })
});

// Player colours come from js/palette.js: the integers are parsed from the same
// hex strings the SVG board paints with, so 2D and 3D cannot drift apart.
export const PAL = window.LudoPalette.numeric('jewel', 'main');
export const DARK = window.LudoPalette.numeric('jewel', 'dark');

/* One descriptor per character. makePawn builds the meshes from these flags so
   the 3D family stays in step with the 2D catalog without cloning model code. */
export const CHARACTER_MODELS = {
  king:  { body: 'robe', head: 'round', crown: true, face: true },
  cat:   { body: 'robe', head: 'round', ears: true, whiskers: true, tail: true, tailSide: -1, face: true },
  bird:  { body: 'oval', head: 'round', crest: true, beak: true, wings: true, face: true },
  car:   { body: 'car',  wheels: true },
  robot: { body: 'box',  head: 'box', antenna: true, arms: true, face: true },
  fox:   { body: 'robe', head: 'round', ears: true, snout: true, tail: true, tailSide: 1, face: true }
};

/* Table looks. Player colours never change — only the table, tiles and frame.
   surf = the surface family of the skin: each one brings its own grain and gloss
   (see SURF), so a marble skin is marble and a metal skin is brushed metal. */
const THEMES = {
  classic: { tile: 0xfffbf0, tileDark: 0xf0e4cb, felt: 0x101b21, frame: 0x3a2314, edge: 0xd9b25f, surf: 'lacquer' },
  wood: { tile: 0xfff3d8, tileDark: 0xe4c9a0, felt: 0x4a2f18, frame: 0x8a5a30, edge: 0xd8a95a, surf: 'wood' },
  neon: { tile: 0x2a3272, tileDark: 0x161c46, felt: 0x090d26, frame: 0x2b2f6e, edge: 0x00e5ff, surf: 'metal' },
  royal: { tile: 0x9a2440, tileDark: 0x6d1529, felt: 0x3a0712, frame: 0x6d1a2a, edge: 0xe8c25a, surf: 'marble' },
  ocean: { tile: 0x16889c, tileDark: 0x0b5666, felt: 0x062f3a, frame: 0x0d5d6a, edge: 0x39c7d3, surf: 'marble' },
  desert: { tile: 0xf5cf94, tileDark: 0xd2a05f, felt: 0x8c5a24, frame: 0xb07a3a, edge: 0xf0c56a, surf: 'stone' },
  iraq: { tile: 0xffffff, tileDark: 0xe8e8e8, felt: 0x1a3a2a, frame: 0x1a1a1a, edge: 0xc41e3a, surf: 'lacquer' },
  saudi: { tile: 0xffffff, tileDark: 0xe8f5e9, felt: 0x0d4f2b, frame: 0xffffff, edge: 0x1a7a3d, surf: 'marble' },
  turkey: { tile: 0xffffff, tileDark: 0xfde8e8, felt: 0x7a1a1a, frame: 0xffffff, edge: 0xc41e3a, surf: 'marble' },
  uae: { tile: 0xffffff, tileDark: 0xe8f5e9, felt: 0x00732f, frame: 0x000000, edge: 0xce1126, surf: 'lacquer' },
  egypt: { tile: 0xffffff, tileDark: 0xfde8e8, felt: 0x000000, frame: 0xce1126, edge: 0xce1126, surf: 'marble' },
  morocco: { tile: 0x006233, tileDark: 0x004d28, felt: 0xc1272d, frame: 0x006233, edge: 0x006233, surf: 'stone' }
};

/* How each surface family behaves under light. The tile shader takes the same
   numbers for every skin of a family, so one marble table and the next differ in
   colour only, and both stay true to the material. */
const SURF = {
  lacquer: { tex: 'lacquer', roughness: 0.34, metalness: 0.03, clearcoat: 0.62, coatRough: 0.16, frame: { roughness: 0.5, metalness: 0.04, clearcoat: 0.9, clearcoatRoughness: 0.2 } },
  wood: { tex: 'wood', roughness: 0.46, metalness: 0.02, clearcoat: 0.4, coatRough: 0.3, frame: { roughness: 0.58, metalness: 0.04, clearcoat: 0.86, clearcoatRoughness: 0.26 } },
  marble: { tex: 'marble', roughness: 0.18, metalness: 0.02, clearcoat: 0.82, coatRough: 0.08, frame: { roughness: 0.42, metalness: 0.04, clearcoat: 0.92, clearcoatRoughness: 0.18 } },
  stone: { tex: 'stone', roughness: 0.88, metalness: 0.01, clearcoat: 0, coatRough: 1, frame: { roughness: 0.78, metalness: 0.02, clearcoat: 0.3, clearcoatRoughness: 0.5 } },
  metal: { tex: 'metal', roughness: 0.38, metalness: 0.4, clearcoat: 0.35, coatRough: 0.2, frame: { roughness: 0.44, metalness: 0.14, clearcoat: 0.52, clearcoatRoughness: 0.24 } },
  frost: { tex: 'frost', roughness: 0.24, metalness: 0.04, clearcoat: 0.7, coatRough: 0.12, frame: { roughness: 0.46, metalness: 0.04, clearcoat: 0.8, clearcoatRoughness: 0.22 } }
};

/* Pip layout per face, row-major on a 3x3 grid — the same table the HUD die
   uses, so the table die and the catalogue can never disagree. */
const PIPS_FACE = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
/* Which local direction each face points at: opposites sum to seven. */
const FACE_NORMAL = { 1: [0, 1, 0], 6: [0, -1, 0], 2: [1, 0, 0], 5: [-1, 0, 0], 3: [0, 0, 1], 4: [0, 0, -1] };

const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeIn = (t) => t * t * t;

/* ---------------- duel poses ----------------
   A duel pose is one fixed set of joint angles, not a random motion per frame.
   The knight is a group of separate parts (no skin, no animation clip), so each
   state of the fight is a named pose with a fixed duration, and every transition
   hands the joints from the old pose to the new one.

   sz = sword swing around the arm axis, sx = sword tip up or down,
   lean = rider torso pitch, twist = rider torso yaw, arm = shoulder pitch,
   neck/head/tail = horse joints. */
export const DUEL_POSE = Object.freeze({
  rest: Object.freeze({ neck: 0, head: 0, tail: 0, lean: 0, twist: 0, sz: -0.48, sx: 0, sy: 0, arm: 0 }),
  ready: Object.freeze({ neck: -0.3, head: -0.2, tail: 0.25, lean: -0.06, twist: 0.1, sz: -1.05, sx: 0.1, sy: 1.45, arm: -0.2 }),
  guard: Object.freeze({ neck: -0.1, head: 0.1, tail: 0.15, lean: 0.04, twist: -0.35, sz: -1.35, sx: -0.75, sy: 1.45, arm: 0.35 }),
  windup: Object.freeze({ neck: -0.35, head: -0.25, tail: 0.3, lean: -0.22, twist: 0.45, sz: -2.15, sx: 0.25, sy: 1.45, arm: -0.5 }),
  strike: Object.freeze({ neck: 0.25, head: 0.15, tail: 0.1, lean: 0.3, twist: -0.25, sz: 0.75, sx: -0.35, sy: 1.45, arm: 0.6 }),
  block: Object.freeze({ neck: 0.05, head: 0.05, tail: 0.1, lean: -0.1, twist: -0.5, sz: -1.6, sx: -1.05, sy: 1.45, arm: 0.4 }),
  hurt: Object.freeze({ neck: 0.4, head: 0.3, tail: -0.2, lean: -0.45, twist: 0.2, sz: -0.2, sx: 0.4, sy: 1.45, arm: 0.9 }),
  fall: Object.freeze({ neck: 0.5, head: 0.35, tail: -0.35, lean: -0.6, twist: 0.3, sz: 0.1, sx: 0.5, sy: 1.2, arm: 1.1 }),
  // The beats of a real exchange: a salute before the charge, a deep
  // follow-through after the cut, the jolt of a stopped blow, a braced
  // guard and the stagger that leads into the fall.
  salute: Object.freeze({ neck: -0.42, head: -0.3, tail: 0.3, lean: -0.12, twist: 0.18, sz: -1.9, sx: 0.35, sy: 1.45, arm: -0.6 }),
  follow: Object.freeze({ neck: 0.12, head: 0.06, tail: 0.22, lean: 0.44, twist: -0.55, sz: 1.2, sx: -0.1, sy: 1.45, arm: 0.9 }),
  recoil: Object.freeze({ neck: -0.16, head: -0.12, tail: 0.05, lean: -0.32, twist: 0.3, sz: -1.7, sx: -1.15, sy: 1.45, arm: -0.35 }),
  brace: Object.freeze({ neck: -0.06, head: 0.06, tail: 0.14, lean: -0.16, twist: -0.48, sz: -1.52, sx: -0.98, sy: 1.45, arm: 0.55 }),
  stagger: Object.freeze({ neck: 0.38, head: 0.26, tail: -0.12, lean: -0.38, twist: 0.34, sz: -0.55, sx: 0.2, sy: 1.3, arm: 1 })
});
const DUEL_KEYS = ['neck', 'head', 'tail', 'lean', 'twist', 'sz', 'sx', 'sy', 'arm'];

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

function lowEndDevice() {
  const c = navigator.hardwareConcurrency || 4;
  const m = navigator.deviceMemory || 4;
  return c <= 4 || m <= 2;
}

/* Shared pawn builders. The dormant full-board renderer and the pawn-only WebGL
   layer both call these, so every character keeps exactly one 3D model table. */
const BRASS3D = 0xd9b45e;
const UNDERCUT3D = 0x14100a;
const FLAG_STRIPES = {
  flag_iraq: ['#ce1126', '#ffffff', '#000000'],
  flag_egypt: ['#ce1126', '#ffffff', '#000000'],
  flag_saudi: ['#006c35', '#ffffff', '#006c35'],
  flag_turkey: ['#e30a17', '#ffffff', '#e30a17'],
  flag_uae: ['#00732f', '#ffffff', '#000000'],
  flag_morocco: ['#c1272d', '#006233', '#c1272d']
};

// Cosmetic finishes tint the enamel exactly as the SVG facets do; the owner band
// below always uses PAL[c], so gold/chrome pieces never lose their player.
function enamelColor(THREE, c, finish) {
  if (finish === 'gold') return 0xe8c17a;
  if (finish === 'chrome') return 0xdde5e6;
  if (finish === 'matte') return DARK[c];
  if (finish === 'glass') return new THREE.Color(PAL[c]).lerp(new THREE.Color(0xffffff), 0.35).getHex();
  return PAL[c];
}

export function addCharacter(THREE, g, m, material, trim, mat) {
  const ink = mat('chInk', 0x1a120c, { roughness: 0.45, flatShading: true });
  const brass = mat('chBrass', BRASS3D, { roughness: 0.24, metalness: 0.72, envMapIntensity: 2, flatShading: true });
  const cream = mat('chCream', 0xd9fbff, { roughness: 0.4, emissive: 0x0a2b33, flatShading: true });
  const glass = mat('chGlass', 0x0a1a22, {
    roughness: 0.08, metalness: 0.2, clearcoat: 0.9, clearcoatRoughness: 0.05
  });
  const cyan = mat('chCyan', 0x22e6ff, { roughness: 0.25, emissive: 0x22e6ff, emissiveIntensity: 0.9, flatShading: true });
  const tyre = mat('chTyre', 0x141b1a, { roughness: 0.9, flatShading: true });
  const add = (mesh, x, y, z) => {
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    g.add(mesh);
    return mesh;
  };
  let primary;

  if (m.body === 'car') {
    primary = add(new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.34, 0.62), material), 0, 0.35, 0);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.56), material), 0, 0.62, 0);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.04, 0.04), brass), 0, 0.4, 0.32);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.02), cyan), 0, 0.64, 0.29);
    const screen = add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.035), glass), 0, 0.66, 0.2);
    screen.rotation.x = -0.34;
    [-0.44, 0.44].forEach((x) => [-0.28, 0.28].forEach((z) => {
      const wheel = add(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.09, 8), tyre), x, 0.22, z);
      wheel.rotation.z = Math.PI / 2;
    }));
    [-0.3, 0.3].forEach((x) => add(new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), brass), x, 0.38, 0.33));
    return primary;
  }

  if (m.body === 'box') primary = add(new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.64, 0.52), material), 0, 0.5, 0);
  else if (m.body === 'oval') {
    primary = add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.44, 1), material), 0, 0.53, 0);
    primary.scale.set(1, 1.12, 1);
  } else primary = add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.4, 0.62, 6), material), 0, 0.47, 0);

  const headY = m.head === 'box' ? 1.12 : 1;
  let head = null;
  if (m.head === 'box') head = add(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.5, 0.46), material), 0, headY, 0);
  else if (m.head === 'round') head = add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.31, 1), material), 0, headY, 0);

  if (m.ears) [-1, 1].forEach((side) => {
    const ear = add(new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 4), material), side * 0.24, headY + 0.33, -0.02);
    ear.rotation.z = side * -0.22;
  });
  if (m.crown) {
    add(new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.3, 6), brass), 0, headY + 0.39, 0);
    add(new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), brass), 0, headY + 0.57, 0);
  }
  if (m.crest) add(new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 6), brass), 0, headY + 0.4, 0);
  if (m.beak) {
    const beak = add(new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 4), brass), 0, headY - 0.02, 0.31);
    beak.rotation.x = Math.PI / 2;
  }
  if (m.snout) {
    const snout = add(new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.32, 6), cream), 0, headY - 0.12, 0.31);
    snout.rotation.x = Math.PI / 2;
  }
  if (m.tail) {
    const side = m.tailSide || -1;
    const tail = add(new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.62, 6), trim), side * 0.52, 0.48, -0.08);
    tail.rotation.z = side === 1 ? -1.05 : 1.15;
  }
  if (m.wings) [-1, 1].forEach((side) => {
    const wing = add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 0), material), side * 0.44, 0.62, 0.04);
    wing.scale.set(0.55, 1, 0.8);
    wing.rotation.z = side * 0.35;
  });
  if (m.arms) [-1, 1].forEach((side) => add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.36, 0.2), trim), side * 0.52, 0.5, 0));
  if (m.antenna) {
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 6), trim), 0, headY + 0.48, 0);
    add(new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), brass), 0, headY + 0.7, 0);
  }
  if (m.face) {
    const eyeMat = m.head === 'box' ? cyan : ink;
    [-1, 1].forEach((side) => {
      if (m.head === 'box') add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.02), eyeMat), side * 0.14, headY + 0.06, 0.24);
      else add(new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), eyeMat), side * 0.12, headY + 0.06, 0.28);
    });
  }
  if (m.whiskers) [-1, 1].forEach((side) => {
    [-0.06, 0.06].forEach((dy) => {
      const whisker = add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.012, 0.012), cream), side * 0.3, headY - 0.07 + dy, 0.27);
      whisker.rotation.z = side * dy * 3;
    });
  });
  return head || primary;
}

/* Each seat keeps a distinct family even with the default skin, so the four
   pieces stay readable by silhouette in the top-down arena camera. */
const FAMILY = { magenta: 'king', cyan: 'robot', emerald: 'cat', violet: 'car',
  red: 'king', blue: 'robot', green: 'cat', yellow: 'car' };

export function createKnightPawn(THREE, c, i, skin, mat, opts) {
  const finish = (skin && skin.finish) || 'glossy';
  const primary = mat('knightCoat' + c + finish, enamelColor(THREE, c, finish), {
    roughness: finish === 'matte' ? 0.72 : 0.24,
    metalness: finish === 'chrome' ? 0.58 : 0.1,
    clearcoat: 0.82, clearcoatRoughness: 0.2
  });
  const dark = mat('knightDark' + c, DARK[c], { roughness: 0.62, metalness: 0.08 });
  const gold = mat('knightGold', 0xc7a15a, { roughness: 0.22, metalness: 0.82 });
  const leather = mat('knightLeather', 0x302018, { roughness: 0.86 });
  const steel = mat('knightSteel', 0xb8c4cc, { roughness: 0.2, metalness: 0.9, clearcoat: 0.72 });
  const ivory = mat('knightIvory', 0xe7ddc8, { roughness: 0.48, metalness: 0.04 });
  const g = new THREE.Group();
  g.userData.ludo = { c, i, cavalry: true };
  const mesh = (geo, material, x, y, z, parent=g) => {
    const o = new THREE.Mesh(geo, material);
    o.position.set(x,y,z); o.castShadow = true; o.receiveShadow = true;
    parent.add(o); return o;
  };

  // Horse anatomy: no pedestal or artificial ground plate.
  const horse = new THREE.Group(); horse.position.y = 0.04; g.add(horse);
  const body = mesh(new THREE.SphereGeometry(.34, 28, 20), primary, 0,.57,0,horse);
  body.scale.set(.78,.82,1.34);
  const rump = mesh(new THREE.SphereGeometry(.265,24,18), primary,0,.57,-.31,horse);
  rump.scale.set(1,1.04,.92);
  const chest = mesh(new THREE.SphereGeometry(.265,24,18), primary,0,.59,.29,horse);
  chest.scale.set(.92,1.12,.88);
  const neck = new THREE.Group(); neck.position.set(0,.72,.30); horse.add(neck);
  const neckMesh = mesh(new THREE.CapsuleGeometry(.145,.43,8,16), primary,0,.16,.06,neck);
  neckMesh.rotation.x = -.42;
  const head = new THREE.Group(); head.position.set(0,.39,.17); neck.add(head);
  const cheek = mesh(new THREE.SphereGeometry(.17,22,16), primary,0,.04,.02,head);
  cheek.scale.set(.82,.82,1.18);
  const muzzle = mesh(new THREE.SphereGeometry(.115,20,14), dark,0,-.03,.21,head);
  muzzle.scale.set(.9,.72,1.18);
  // Ears, eyes, nostrils and sculpted mane.
  for (const side of [-1,1]) {
    const ear=mesh(new THREE.ConeGeometry(.055,.2,12),primary,side*.105,.21,-.04,head);
    ear.rotation.z=side*.24;
    const eye=mesh(new THREE.SphereGeometry(.027,12,10),steel,side*.145,.07,.095,head);
    const pupil=mesh(new THREE.SphereGeometry(.013,10,8),leather,side*.145,.07,.118,head);
    const nostril=mesh(new THREE.SphereGeometry(.018,10,8),leather,side*.07,-.035,.30,head);
  }
  const mane=mesh(new THREE.CapsuleGeometry(.075,.46,6,10),dark,0,.20,-.06,neck);
  mane.rotation.x=-.48;
  for (let n=0; n<5; n++) {
    const lock = mesh(new THREE.ConeGeometry(.065,.19,9), dark, 0,.40-n*.085,-.15+n*.095,neck);
    lock.rotation.x = -.34;
  }
  for(let n=0;n<4;n++){
    const tuft=mesh(new THREE.ConeGeometry(.075,.2,8),dark,0,.38-n*.105,-.14+n*.105,neck);
    tuft.rotation.x=-.35;
  }
  const tailPivot=new THREE.Group(); tailPivot.position.set(0,.49,-.51); horse.add(tailPivot);
  const tail=mesh(new THREE.CapsuleGeometry(.045,.34,5,8),dark,0,-.12,-.04,tailPivot);
  tail.rotation.x=-.7;

  // Refined tack, reins and saddle.
  const bridle=mesh(new THREE.TorusGeometry(.145,.018,8,24),leather,0,1.13,.59,horse);
  bridle.rotation.x=Math.PI/2;
  const noseBand=mesh(new THREE.TorusGeometry(.105,.014,8,20),gold,0,1.075,.69,horse);
  noseBand.rotation.x=Math.PI/2;
  const saddle=mesh(new THREE.SphereGeometry(.245,20,12),leather,0,.84,-.025,horse);
  saddle.scale.set(.95,.24,1.12);
  const blanket=mesh(new THREE.BoxGeometry(.43,.055,.48),primary,0,.79,-.02,horse);
  const blanketTrim=mesh(new THREE.BoxGeometry(.445,.018,.49),gold,0,.755,-.02,horse);
  // Breast collar, rear girth and hanging stirrups add believable riding tack.
  const breastStrap=mesh(new THREE.TorusGeometry(.245,.022,8,28),leather,0,.69,.25,horse);
  breastStrap.rotation.x=Math.PI/2;
  const girth=mesh(new THREE.TorusGeometry(.205,.018,8,28),leather,0,.69,-.12,horse);
  girth.rotation.x=Math.PI/2;
  for (const side of [-1,1]) {
    const strap=mesh(new THREE.CylinderGeometry(.012,.012,.25,8),gold,side*.255,.64,-.03,horse);
    strap.rotation.z=side*.12;
    const stirrup=mesh(new THREE.TorusGeometry(.075,.014,7,16),gold,side*.27,.39,-.015,horse);
    stirrup.rotation.x=Math.PI/2;
  }

  const legs=[];
  for (const x of [-.2,.2]) for (const z of [-.31,.3]) {
    const hip=new THREE.Group(); hip.position.set(x,.48,z); horse.add(hip);
    mesh(new THREE.CapsuleGeometry(.065,.22,5,10),primary,0,-.12,0,hip);
    const knee=new THREE.Group(); knee.position.set(0,-.23,.01); hip.add(knee);
    mesh(new THREE.CylinderGeometry(.037,.05,.19,12),dark,0,-.095,.015,knee);
    mesh(new THREE.SphereGeometry(.055,12,10),primary,0,-.18,.015,knee);
    mesh(new THREE.CylinderGeometry(.065,.08,.09,12),leather,0,-.235,.035,knee);
    legs.push({ hip, knee, front: z > 0 });
  }

  // Mounted knight: layered plate armour, articulated shoulders and closed helmet.
  const rider=new THREE.Group(); rider.position.set(0,.98,-.035); horse.add(rider);
  const torso=mesh(new THREE.CapsuleGeometry(.145,.23,7,14),steel,0,.13,0,rider);
  torso.rotation.x=-.16;
  const breast=mesh(new THREE.SphereGeometry(.155,20,16),primary,0,.16,.105,rider);
  breast.scale.set(.92,1.12,.48);
  const chestBadge=mesh(new THREE.OctahedronGeometry(.055,1),gold,0,.18,.17,rider);
  const arms=[];
  for(const side of [-1,1]){
    const shoulder=mesh(new THREE.SphereGeometry(.105,16,12),steel,side*.19,.27,0,rider);
    shoulder.scale.set(1,.8,1);
    const arm=mesh(new THREE.CapsuleGeometry(.055,.22,5,10),primary,side*.22,.08,.04,rider);
    arm.rotation.z=side*.22;
    arms.push(arm);
  }
  const headR=mesh(new THREE.SphereGeometry(.125,20,16),leather,0,.43,.015,rider);
  const helmet=mesh(new THREE.SphereGeometry(.17,24,18),steel,0,.49,.015,rider);
  helmet.scale.set(1,1.12,1);
  const visor=mesh(new THREE.BoxGeometry(.22,.055,.045),dark,0,.465,.155,rider);
  const crest=mesh(new THREE.ConeGeometry(.045,.22,10),gold,0,.69,-.005,rider);
  const gorget=mesh(new THREE.TorusGeometry(.13,.027,8,20),gold,0,.36,.01,rider);
  gorget.rotation.x=Math.PI/2;
  // Shield with raised rim and heraldic boss.
  const shield=mesh(new THREE.SphereGeometry(.15,18,14),primary,-.255,.08,.13,rider);
  shield.scale.set(.72,1.12,.28);
  const shieldBoss=mesh(new THREE.SphereGeometry(.045,14,10),gold,-.255,.08,.174,rider);
  const swordPivot=new THREE.Group(); swordPivot.position.set(.22,.18,.08); rider.add(swordPivot);
  mesh(new THREE.CylinderGeometry(.022,.026,.16,10),leather,0,-.02,0,swordPivot);
  const blade=mesh(new THREE.BoxGeometry(.045,.62,.018),steel,0,.36,0,swordPivot);
  const bladeEdge=mesh(new THREE.BoxGeometry(.012,.59,.008),gold,.025,.36,.012,swordPivot);
  mesh(new THREE.BoxGeometry(.19,.035,.045),gold,0,.1,0,swordPivot);
  swordPivot.rotation.z=-.48;
  g.userData.cavalry={horse,legs,rider,swordPivot,neck,head,tailPivot,arms};
  // Flag pawns carry a small country flag on the rider so the chosen country is
  // readable on the 3D board instead of collapsing into the generic knight.
  const flagName = skin && skin.pawn;
  const flagStripes = flagName && FLAG_STRIPES[flagName];
  if (false && flagStripes && rider) {
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 40;
    const cx = cv.getContext('2d');
    const sh = cv.height / flagStripes.length;
    flagStripes.forEach((col, idx) => {
      cx.fillStyle = col;
      cx.fillRect(0, idx * sh, cv.width, sh + 1);
    });
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const poleMat = mat('flagPole', BRASS3D, { roughness: 0.3, metalness: 0.6 });
    const clothMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, side: THREE.DoubleSide });
    clothMat.userData.ownMaterial = true;
    mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 6), poleMat, -0.32, 0.95, -0.12, rider).userData.keepFlag = true;
    const cloth = mesh(new THREE.PlaneGeometry(0.34, 0.22), clothMat, -0.15, 1.08, -0.12, rider);
    cloth.userData.keepFlag = true;
    cloth.rotation.y = Math.PI / 2;
  }
  return { c, i, pos: opts.pos, g, head:headR, scale: opts.pos===opts.finish?.72:1 };
}


function createPawn(THREE, c, i, skin, mat, opts) {
  let shape = (skin && skin.pawn) || 'classic';
  if (shape === 'classic' || shape === 'default') shape = FAMILY[c] || shape;
  const finish = (skin && skin.finish) || 'glossy';
  const material = mat('pawn' + c + finish, enamelColor(THREE, c, finish), {
    roughness: finish === 'matte' ? 0.85 : finish === 'chrome' ? 0.18 : finish === 'glass' ? 0.12 : 0.32,
    metalness: finish === 'chrome' ? 0.82 : finish === 'gold' ? 0.6 : 0.06,
    clearcoat: finish === 'matte' ? 0 : 0.55,
    clearcoatRoughness: finish === 'chrome' ? 0.08 : 0.24,
    flatShading: true,
    emissive: finish === 'neon' ? PAL[c] : 0x000000,
    emissiveIntensity: finish === 'neon' ? 0.35 : 0
  });
  const owner = mat('pawnOwner' + c, PAL[c], { roughness: 0.4, metalness: 0.08, flatShading: true });
  const trim = mat('pawnTrim' + c, DARK[c], { roughness: 0.6, flatShading: true });
  const undercut = mat('pawnUndercut', UNDERCUT3D, { roughness: 0.85, flatShading: true });
  const brass = mat('pawnBrass', BRASS3D, { roughness: 0.3, metalness: 0.55, envMapIntensity: 1.9, flatShading: true });

  const g = new THREE.Group();
  g.userData.ludo = { c, i };

  // A turned plinth, not a cylinder: foot chamfer, waisted neck, flat seat. That
  // moulding line is what catches a highlight and tells the eye a piece was cast
  // as one part on a lathe instead of stacked out of primitives.
  const base = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(0, 0), new THREE.Vector2(0.36, 0),
    new THREE.Vector2(0.455, 0.03), new THREE.Vector2(0.462, 0.058),
    new THREE.Vector2(0.44, 0.078), new THREE.Vector2(0.398, 0.088),
    new THREE.Vector2(0.386, 0.126), new THREE.Vector2(0.398, 0.14),
    new THREE.Vector2(0, 0.14)
  ], 36), undercut);
  base.castShadow = true;
  g.add(base);

  // Emissive energy core: every piece carries its owner's light, and the glow
  // is additive so it reads as plasma rather than painted plastic.
  const coreMat = new THREE.MeshBasicMaterial({
    color: PAL[c], transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false
  });
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), coreMat);
  core.position.y = 0.42;
  core.userData.ownMaterial = true;
  g.add(core);
  const coreRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.43, 0.018, 6, 20),
    new THREE.MeshBasicMaterial({ color: PAL[c], transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  coreRing.rotation.x = Math.PI / 2;
  coreRing.position.y = 0.16;
  coreRing.userData.ownMaterial = true;
  g.add(coreRing);

  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.425, 0.425, 0.1, 8, 1, true), owner);
  band.position.y = 0.19;
  band.castShadow = true;
  g.add(band);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.035, 6, 16), brass);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.15;
  g.add(rim);

  let head;
  const model = CHARACTER_MODELS[shape];
  if (model) {
    head = opts.addCharacter
      ? opts.addCharacter(g, model, material, trim)
      : addCharacter(THREE, g, model, material, trim, mat);
  } else {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.34, 0.62, 6), material);
    body.position.y = 0.47;
    body.castShadow = true;
    g.add(body);

    if (shape === 'gem') head = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), material);
    else if (shape === 'rook') head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.4, 0.44), material);
    else if (shape === 'orb') head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), material);
    else if (shape === 'crown') head = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.38, 6), material);
    else head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 1), material);
    head.position.y = shape === 'crown' ? 0.98 : 0.94;
    head.castShadow = true;
    g.add(head);
  }

  // One brass collar ties the faceted head or crown into the owner band. Cars
  // keep their brass grille instead, so no ring floats above the roof.
  if (shape !== 'car') {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.04, 6, 12), brass);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = model && model.head === 'box' ? 0.78 : 0.8;
    g.add(collar);
  }

  return { c, i, pos: opts.pos, g, head, scale: opts.pos === opts.finish ? 0.72 : 1 };
}

export class Board3D {
  constructor(host, skins, opts) {
    this.host = host;
    this.viewport = (host && host.closest && host.closest('#screen-game')) || host;
    this.skins = skins || {};
    this.theme = (opts && opts.theme) || 'classic';
    this.opts = opts || {};
    this.tokens = {};
    this.snap = null;
    this.epoch = 0;
    this.busy = 0;
    this.k = 0;
    this.angle = 0;
    this.legal = null;
    this.turnColor = null;
    this.anims = [];
    this.disposed = false;
    this._dragged = false;
    this.low = lowEndDevice();
    // The map is chosen before the scene is built, so the first frame already
    // shows the approved shot of that map and never a half-applied one.
    this.cameraMap = String((opts && opts.cameraMap) || '1') === '2' ? '2' : '1';
    this.cameraPreset = CAMERA_SHOTS[this.cameraMap];

    this.onPick = this.onStep = this.onCapture = this.onFinish = this.onIdle = null;

    // Bind the loop and its frame slot BEFORE anything can schedule a frame.
    // draw() marks the board dirty, so the old order reached requestAnimationFrame
    // with an unbound method and then threw "Cannot set properties of undefined
    // (setting '_raf')" on the first callback.
    this._loop = this._loop.bind(this);
    // The floor arrows breathe on their own clock. It is throttled and it stops
    // when the table is off screen, so a glowing arrow never spins the GPU.
    this._pulseLoop = this._pulseLoop.bind(this);
    this._pulseTimer = 0;
    this._pulseSlow = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.neonBits = [];
    this.tileGlows = [];
    this._raf = 0;
    this._pending = [];
    this._draining = false;
    this._building = false;
    // Duel bookkeeping: one fight at a time, one fight per confirmed event.
    this._duelOn = false;
    this.duelPair = null;
    this._duelAbort = false;
    this._duelSeen = new Set();
    this._cues = [];
    this.duelState = 'IDLE';
    // Presentation clock. A duel can slow the world for the killing blow
    // without touching the wall clock, the server or any rule.
    this._speed = 1;
    this._tlast = 0;
    // Camera shake, used by the cinematic camera only.
    this._shk = { amp: 0, dur: 1, t0: 0 };
    // Reduced motion turns shake and slow motion off; the hits still show.
    this._reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    this._createRenderer();
    this._createScene();
    // Keep the board on a single forward render pass. The former half-float
    // bloom pipeline rendered the full scene repeatedly and caused GPU stalls
    // on mid-range/mobile devices.
    this.post = null;

    // The static table is a heavy build (geometry, textures, shaders). Let the
    // browser paint the game screen first, then build in the next frame so a
    // click or a tap still lands while the map is being made.
    this._dirty = false;
    this._drawQueued = requestAnimationFrame(() => {
      this._drawQueued = 0;
      if (this.disposed) return;
      this.draw();
      // Compile the shaders in parallel where the driver allows it: the first
      // render then costs a frame instead of a one-to-two second stall.
      this._precompile();
    });

    this._observeSize();
    this._bindPointer();
    this._watchVisibility();
    if (this.dirty) this._scheduleRender();
  }

  _scheduleRender() {
    if (this.disposed || !this._loop || this._raf) return;
    this._raf = requestAnimationFrame(this._loop);
  }

  /* A hidden tab gets no frames. Coming back must restart the loop from a clean
     slot and must not leave a tween, a move chain or the die waiting forever. */
  _watchVisibility() {
    this._onVis = () => {
      if (this.disposed) return;
      if (document.visibilityState === 'hidden') return;
      this._resume();
    };
    document.addEventListener('visibilitychange', this._onVis);
  }

  async _precompile() {
    try {
      if (this.renderer.compileAsync) await this.renderer.compileAsync(this.scene, this.camera);
    } catch (e) { /* the first render compiles whatever is left */ }
    if (this.disposed) return;
    this._dirty = true;
    this._scheduleRender();
  }

  _resume() {
    if (this.disposed) return;
    // The frame that should have finished these tweens never came: complete the
    // ones that already ran past their duration, so the move chain continues.
    const late = this.anims.filter((a) => now() - a.t0 >= a.dur);
    if (late.length) {
      this.anims = this.anims.filter((a) => late.indexOf(a) < 0);
      late.forEach((a) => { try { a.fn(1, 1); a.resolve(); } catch (e) { /* keep going */ } });
    }
    this._dirty = true;
    this._scheduleRender();
  }

  get dirty() { return !!this._dirty; }
  set dirty(value) {
    this._dirty = !!value;
    if (this._dirty) this._scheduleRender();
  }

  /* ---------------- setup ---------------- */
  _createRenderer() {
    const canvas = document.createElement('canvas');
    canvas.className = 'board-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    // Keep board-frame AND add gl-board: the viewport rules, the hidden fallback
    // SVG and the canvas placement are all written as `.board-frame.gl-board`.
    // Removing the first class used to leave the old SVG map visible under the
    // table and the frame rules dead.
    this.host.classList.add('board-frame', 'gl-board');
    this.host.appendChild(canvas);
    this.canvas = canvas;

    const renderer = new THREE.WebGLRenderer({
      canvas, antialias: true, alpha: true, powerPreference: 'high-performance',
      stencil: false, depth: true
    });
    /* CX_GPU_RECOVERY_111572 */
    this._cxContextLost = false;

    this._cxOnContextLost = (event) => {
      event.preventDefault();
      if (this.disposed) return;

      this._cxContextLost = true;
      this._dirty = true;

      canvas.dataset.cxGpuState = 'lost';

      /* CX_GPU_OWNERSHIP_1115752 */
      this._cxRetiredEnvRT = null;

      if (this.envRT && this.scene &&
          this.scene.environment === this.envRT.texture) {

        const retired = this.envRT;

        // Retire GPU allocations before renderer restoration.
        this._cxRetiredEnvRT = retired;

        try {
          retired.dispose();
          canvas.dataset.cxGpuOwnership = 'retired';
        } catch (error) {
          canvas.dataset.cxGpuOwnership = 'retire-failed';
          console.warn('[CROWNIX] GPU retirement:', error);
        }
      }
    };

    this._cxOnContextRestored = () => {
      if (this.disposed) return;

      this._cxContextLost = false;
      canvas.dataset.cxGpuState = 'restored';
      this._dirty = true;

      /* CX_PMREM_RECOVERY_1115742 */
      if (this.scene && this.renderer) {
        const previous = this.envRT;
        const intensity = this.scene.environmentIntensity;
        const owned = previous &&
          this.scene.environment === previous.texture;

        if (owned) {
          this.scene.environment = null;
          this.envRT = null;

          // Old GPU handles belong to the lost context.
          // Never dispose them again after context restoration.
          if (this._cxRetiredEnvRT !== previous) {
            console.warn('[CROWNIX] PMREM retirement missing');
          }

          this._cxRetiredEnvRT = null;

          this._setupEnv();
          this.scene.environmentIntensity = intensity;

          canvas.dataset.cxReflectionState =
            this.envRT ? 'restored' : 'fallback';
        }
      }

      if (document.hidden) return;

      try {
        this._resize();
      } catch (error) {
        console.warn('[CROWNIX] GPU resize:', error);
      }

      this._scheduleRender();
    };

    canvas.addEventListener(
      'webglcontextlost',
      this._cxOnContextLost
    );

    canvas.addEventListener(
      'webglcontextrestored',
      this._cxOnContextRestored
    );

    canvas.dataset.cxGpuState = 'ready';

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.low ? 1.25 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
          renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.98;
    if (!this.low) {
      renderer.shadowMap.enabled = true;
      // PCF with a radius: four bilinear taps spread over a wider kernel, so the
      // edge of a shadow is a penumbra instead of a cut line. VSM softens further
      // but its blurred depth map stair-steps along a 1-unit tile and bleeds light
      // through the thin inlays; at this camera PCF reads cleaner.
      renderer.shadowMap.type = THREE.PCFShadowMap;
    }
    this.renderer = renderer;
  }

  _createScene() {
    const scene = new THREE.Scene();
    const w = this.host.clientWidth || 600;
    const h = this.host.clientHeight || 600;
    // A long lens: the table reads as a hand-built miniature photographed
    // close, which is where the toy-and-real feeling comes from.
    const camera = new THREE.PerspectiveCamera(30, w / h, 0.1, 200);
    scene.add(camera);
    this.scene = scene;
    this.camera = camera;
    // Showcase-style orbit: one camera, driven by a small spherical state.
    this.camAngle = 0;
    // A second camera, used only while a duel plays. The map camera above is
    // never moved, so the board comes back to the exact same shot afterwards.
    this.cine = new THREE.PerspectiveCamera(38, w / h, 0.1, 200);
    this.activeCamera = camera;
    this._cineLook = new THREE.Vector3(0, 0.6, 2.4);
    this._frame();

    // Court lighting: a warm ivory key over the table, a cool sky bounce so the
    // shadow side never goes black, and one low warm bounce onto the far rail.
    scene.add(new THREE.HemisphereLight(0xfff4e0, 0x0e1a22, 0.55));

    const key = new THREE.DirectionalLight(0xfff4dc, 3.0);
    key.position.set(9, 18, 11);
    key.castShadow = !this.low;
    if (key.castShadow) {
      key.shadow.mapSize.set(this.low ? 1024 : 2048, this.low ? 1024 : 2048);
      const cam = key.shadow.camera;
      cam.left = -13; cam.right = 13; cam.top = 13; cam.bottom = -13;
      cam.near = 1; cam.far = 60;
      // The radius widens the PCF kernel, which is the whole penumbra: 2.6 keeps
      // the edge soft at the board's scale without smearing a piece's contact
      // shadow out from under it. The bias clears acne on the glazed tile tops.
      key.shadow.radius = 2.6;
      key.shadow.bias = -0.0006;
      key.shadow.normalBias = 0.018;
    }
    scene.add(key);

    const rim = new THREE.PointLight(0xffdca6, 34, 42, 2);
    rim.position.set(-10, 8, 10);
    scene.add(rim);
    this.rim = rim;

    const cool = new THREE.PointLight(0x86b8ff, 14, 40, 2);
    cool.position.set(11, 9, -10);
    scene.add(cool);

    // Soft frontal fill: lifts the near rail and the player's own citadel so the
    // board reads as a lit product shot instead of half the table in shade.
    const fill = new THREE.DirectionalLight(0xfff1dc, 0.85);
    fill.position.set(-6, 12, 16);
    scene.add(fill);

    this.root = new THREE.Group();          // rotates so the local player sits bottom-left
    scene.add(this.root);

    this.staticGroup = new THREE.Group();
    this.root.add(this.staticGroup);
    this.tokenGroup = new THREE.Group();
    this.root.add(this.tokenGroup);
    this.fxGroup = new THREE.Group();
    this.root.add(this.fxGroup);

    this.matCache = new Map();
    this.glowMat = null;
    this._setupEnv();
    this.turnRing = this._turnRing();
    if (this.viewport.id === "screen-game") {
      const arena = document.body.classList.contains('arena');
      const castleModule = arena ? '/js/citadel.js?v=8.17.61&p05c=1&p05d=1&p05e=1&arena=3&island=ao-v66-20261226-210946&ocean=light7-20261226-220535-863' : '/js/citadel.js?v=8.17.61&p05c=1&p05d=1&p05e=1&island=ao-v66-20261226-210946&ocean=light7-20261226-220535-863';
      import(castleModule).then(m => m.install(this)).catch(error => {
        if(!this.disposed){console.error('[CROWNIX] World initialization',error);document.documentElement.dataset.cxWorldError=String(error?.message||error);}
        if (arena && !this.disposed) {
          console.warn('Battle castle initialization failed', error);
          this.tableFallback?.();
        }
      });
    }
    this.die = this._die();
    this._resize();
  }

  /* A procedural studio environment. Without one, metalness has nothing to
     reflect and brass reads as flat paint; one small equirect gradient with two
     window highlights is enough to make gold, chrome and glass look real. */
  _setupEnv() {
    let cxEnvTexture = null;
    let cxEnvGenerator = null;

    try {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 256;
      const x = c.getContext('2d');
      const sky = x.createLinearGradient(0, 0, 0, 256);
      sky.addColorStop(0, '#0a1424');
      sky.addColorStop(0.4, '#29405e');
      sky.addColorStop(0.5, '#a6bad2');
      sky.addColorStop(0.62, '#1b2536');
      sky.addColorStop(1, '#04070d');
      x.fillStyle = sky;
      x.fillRect(0, 0, 512, 256);
      x.fillStyle = 'rgba(255, 238, 202, .92)';
      x.beginPath(); x.ellipse(128, 92, 54, 28, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = 'rgba(148, 196, 255, .55)';
      x.beginPath(); x.ellipse(372, 100, 68, 24, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = 'rgba(255, 208, 140, .38)';
      x.beginPath(); x.ellipse(72, 150, 32, 18, 0, 0, Math.PI * 2); x.fill();
      const tex = cxEnvTexture = new THREE.CanvasTexture(c);
      tex.mapping = THREE.EquirectangularReflectionMapping;
      tex.colorSpace = THREE.SRGBColorSpace;

      const pmrem = cxEnvGenerator =
        new THREE.PMREMGenerator(this.renderer);

      this.envRT = pmrem.fromEquirectangular(tex);
      this.scene.environment = this.envRT.texture;
      // Only enough to give metal a reflection. Higher values flood the enamel
      // with diffuse light and bleach the player colours.
      this.scene.environmentIntensity = 0.12;
    } catch (e) {
      console.warn('[CROWNIX] PMREM generation:', e);
    } finally {
      if (cxEnvTexture) {
        try { cxEnvTexture.dispose(); } catch (e) {}
      }

      if (cxEnvGenerator) {
        try { cxEnvGenerator.dispose(); } catch (e) {}
      }
    }
  }

  /* Whose turn it is, painted on the table itself: a lit ring and a soft pool of
     the owner's colour around their yard, so the board answers the question
     without reading the HUD. */
  _turnRing() {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    // A lit rim along the four edges of the yard: a ring would bulge over the
    // track at the corners, and a filled halo washes the player's colour out.
    const side = new THREE.BoxGeometry(6.16, 0.02, 0.1);
    const end = new THREE.BoxGeometry(0.1, 0.02, 6.16);
    [[0, -3.03, side], [0, 3.03, side], [-3.03, 0, end], [3.03, 0, end]].forEach(([x, z, geo]) => {
      const bar = new THREE.Mesh(geo, mat);
      bar.position.set(x, 0.09, z);
      g.add(bar);
    });
    // A soft filled glow under the rim so the whole yard reads as "active".
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.12,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 5.8), glowMat);
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(0, 0.05, 0);
    g.add(glow);
    this.turnGlow = glow;
    this.turnGlowMat = glowMat;
    g.visible = false;
    this.root.add(g);
    this.turnMat = mat;
    return g;
  }

  /* ---------------- the die ----------------
     A real die on the table, not a picture of one. The server owns the value:
     this only animates a throw that has to END on that number, so the dice can
     never be read as anything but the authoritative roll. */
  /* A rounded cube: every BoxGeometry vertex is pulled onto the surface of a box
     with rounded corners, so the die's edges catch a highlight like moulded
     plastic instead of a razor edge. */
  _roundedCube(size, radius, seg) {
    const geo = new THREE.BoxGeometry(size, size, size, seg, seg, seg);
    const pos = geo.attributes.position;
    const half = size / 2, inner = Math.max(0.001, half - radius);
    const v = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      c.set(
        Math.max(-inner, Math.min(inner, v.x)),
        Math.max(-inner, Math.min(inner, v.y)),
        Math.max(-inner, Math.min(inner, v.z))
      );
      v.sub(c);
      if (v.lengthSq() > 0) v.normalize().multiplyScalar(radius);
      v.add(c);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }

  _die() {
    const size = 1.15, half = size / 2, inset = half - 0.012;
    this.dieSize = size;
    this.dieBodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, roughness: 0.34, metalness: 0.02,
      clearcoat: 0.6, clearcoatRoughness: 0.28, envMapIntensity: 1.2
    });
    this.diePipMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a, roughness: 0.42, metalness: 0.06
    });

    const g = new THREE.Group();
    const body = new THREE.Mesh(this._roundedCube(size, size * 0.14, 4), this.dieBodyMat);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Pips are real inlaid cylinders, not a texture: they sink into the face and
    // pick up the same key light as the board, so the number reads at any angle.
    const pipGeo = new THREE.CylinderGeometry(size * 0.075, size * 0.075, 0.028, 14);
    const pitch = size * 0.255;
    Object.keys(FACE_NORMAL).forEach((key) => {
      const v = Number(key), n = FACE_NORMAL[key];
      PIPS_FACE[v].forEach((idx) => {
        const a = (idx % 3 - 1) * pitch, b = (Math.floor(idx / 3) - 1) * pitch;
        const pip = new THREE.Mesh(pipGeo, this.diePipMat);
        if (n[1]) pip.position.set(a, n[1] * inset, b);
        else if (n[0]) { pip.rotation.z = Math.PI / 2; pip.position.set(n[0] * inset, b, a); }
        else { pip.rotation.x = Math.PI / 2; pip.position.set(a, b, n[2] * inset); }
        g.add(pip);
      });
    });

    // It rests on the gold medallion at the centre of the board, which is the one
    // spot on the playfield that no token can ever occupy.
    this.dieRestY = MEDAL_TOP + half;
    g.position.set(0, this.dieRestY, 0);
    g.visible = false;
    this.root.add(g);

    this.dieShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(size * 2.6, size * 2.6),
      new THREE.MeshBasicMaterial({
        map: this._glowTexture(), color: 0x000000, transparent: true,
        opacity: 0.34, depthWrite: false
      })
    );
    this.dieShadow.rotation.x = -Math.PI / 2;
    this.dieShadow.position.set(0, MEDAL_TOP + 0.002, 0);
    this.dieShadow.renderOrder = 1;
    this.dieShadow.visible = false;
    this.root.add(this.dieShadow);
    return g;
  }

  /* The rotation that brings face `v` up. */
  _dieFaceQuat(v) {
    const n = FACE_NORMAL[v] || FACE_NORMAL[1];
    return new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(n[0], n[1], n[2]),
      new THREE.Vector3(0, 1, 0)
    );
  }

  /* Height above its resting place: toss, fall, two quick bounces, still. */
  _dieHop(p) {
    if (p < 0.2) return 1.15 * Math.sin((p / 0.2) * Math.PI / 2);
    if (p < 0.62) { const q = (p - 0.2) / 0.42; return 1.15 * (1 - q * q); }
    if (p < 0.78) return 0.26 * Math.sin(Math.PI * ((p - 0.62) / 0.16));
    if (p < 0.9) return 0.07 * Math.sin(Math.PI * ((p - 0.78) / 0.12));
    return 0;
  }

  /* The roller's cosmetic dice skin, broadcast by the server like every skin. */
  setDiceSkin(face, pip) {
    if (!this.dieBodyMat) return;
    if (face) this.dieBodyMat.color.set(face);
    if (pip) this.diePipMat.color.set(pip);
    this.dirty = true;
  }

  /* Show a value without a throw: on entry, or after a rejoin. */
  setDice(value) {
    if (!this.die) return;
    this.dieSeq = (this.dieSeq || 0) + 1;          // cancels any throw in flight
    const v = Math.round(Number(value));
    const ok = v >= 1 && v <= 6;
    this.die.visible = ok;
    this.dieShadow.visible = ok;
    if (!ok) { this.dirty = true; return; }
    this.die.position.set(0, this.dieRestY, 0);
    this.die.quaternion.copy(this._dieFaceQuat(v));
    this.dieShadow.scale.setScalar(1);
    this.dieShadow.material.opacity = 0.34;
    this.dirty = true;
  }

  /* Throw the die and land it exactly on `value`, which came from the server. */
  rollDice(value) {
    const v = Math.round(Number(value));
    if (!this.die || !(v >= 1 && v <= 6)) return;
    const seq = this.dieSeq = (this.dieSeq || 0) + 1;
    const g = this.die, rest = this.dieRestY;
    g.visible = true;
    this.dieShadow.visible = true;
    const q0 = g.quaternion.clone();
    // A random yaw keeps repeat rolls from looking identical; the up face is
    // fixed by the server value, so the number is never left to chance.
    const qEnd = new THREE.Quaternion()
      .setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI * 2)
      .multiply(this._dieFaceQuat(v));
    const axis = new THREE.Vector3(
      Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5
    ).normalize();
    const spin = 9 + Math.random() * 7;

    this._tween(1120, (e, p) => {
      if (seq !== this.dieSeq) return;
      const hop = this._dieHop(p);
      g.position.set(0, rest + hop, 0);
      g.quaternion.copy(q0).slerp(qEnd, easeInOut(p));
      // Tumble that decays to nothing as it lands, so the face is never off.
      g.quaternion.multiply(
        new THREE.Quaternion().setFromAxisAngle(axis, spin * Math.pow(1 - p, 2.4))
      );
      const near = 1 - Math.min(0.85, hop / 1.2);
      this.dieShadow.scale.setScalar(0.72 + near * 0.34);
      this.dieShadow.material.opacity = 0.1 + near * 0.26;
    }, (x) => x).then(() => {
      if (seq !== this.dieSeq) return;
      g.position.set(0, rest, 0);
      g.quaternion.copy(qEnd);
      this.dieShadow.scale.setScalar(1);
      this.dieShadow.material.opacity = 0.34;
      this.dirty = true;
    });
  }

  /* The table is framed to fill its own box: the distance comes from the field
     of view, so the same shot works on a phone and on a wide desktop. */
  _frame() {
    const aspect = (this.host.clientWidth || 1) / (this.host.clientHeight || 1);
    const preset = this.cameraPreset;
    this.camera.fov = preset.fov;
    this.camera.updateProjectionMatrix();
    const fov = this.camera.fov * Math.PI / 180;
    const tan = Math.tan(fov / 2);
    this.camAngle = preset.azimuth * Math.PI / 180;
    this.camElev = preset.elevation * Math.PI / 180;
    const half = 9.55;
    const widen = Math.max(1, 1 / Math.min(aspect, 1));
    const need = Math.max(half * Math.sin(this.camElev), half * widen) / tan;
    const fitDistance = (need + half * Math.cos(this.camElev) * 0.5) * 1.02;
    this.camDist = fitDistance * preset.distanceScale;
    this.camTarget = new THREE.Vector3(preset.targetX, preset.targetY, preset.targetZ);
    this._setCamera();
    this.dirty = true;
  }

  // One camera placement path: gameplay shake and user drag both use it.
  _setCamera(dx, dy) {
    const h = Math.cos(this.camElev) * this.camDist;
    const target = this.camTarget || new THREE.Vector3(0, 0.6, 2.4);
    this.camera.position.set(
      target.x + Math.sin(this.camAngle) * h + (dx || 0),
      target.y + Math.sin(this.camElev) * this.camDist + (dy || 0),
      target.z + Math.cos(this.camAngle) * h
    );
    this.camera.lookAt(target);
  }

  _observeSize() {
    this._onResize = () => this._resize();
    if (window.ResizeObserver) {
      this.ro = new ResizeObserver(this._onResize);
      this.ro.observe(this.host);
    } else {
      window.addEventListener('resize', this._onResize);
    }
  }

  _resize() {
    /* CX_GPU_RESIZE_1115741 */
    if (this.disposed || this._cxContextLost) return;
    if (this.castle?.active) return this.castle.resize();
    if (this.disposed) return;
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.cine) { this.cine.aspect = w / h; this.cine.updateProjectionMatrix(); }
    this._frame();
    this.dirty = true;
  }

  _bindPointer() {
    /* CX_PRECISION_TOUCH_111552 */
    let drag = null;
    const cxPickRay = new THREE.Raycaster();
    const cxPickPoint = new THREE.Vector2();
    let cxAcceptedPointer = null;
    const cxThreshold = ev =>
      ev.pointerType === 'touch' ? 10 :
      ev.pointerType === 'pen' ? 7 : 6;
    const pick = (ev) => {
      if (!this.onPick) return;
      const r = this.canvas.getBoundingClientRect();
      if(this.disposed || document.hidden ||
         r.width <= 0 || r.height <= 0)return;

      const x = ev.clientX - r.left;
      const y = ev.clientY - r.top;

      if(!Number.isFinite(x) || !Number.isFinite(y) ||
         x < 0 || y < 0 ||
         x > r.width || y > r.height)return;

      cxPickPoint.set(
        (x / r.width) * 2 - 1,
        -(y / r.height) * 2 + 1
      );

      const ray = cxPickRay;
      ray.setFromCamera(cxPickPoint, this.camera);
      const hits = ray.intersectObjects(this.tokenGroup.children, true);
      for (const hit of hits) {
        let o = hit.object;
        while (o && !o.userData.ludo) o = o.parent;
        if (o && o.userData.ludo) {
          const { c, i } = o.userData.ludo;
          if (this._isLegal(c, i)) this.onPick(c, i);
          return;
        }
      }
      const rings = ray.intersectObjects(this.fxGroup.children, true);
      for (const hit of rings) {
        let o = hit.object;
        while (o && !o.userData.dest) o = o.parent;
        if (o && o.userData.dest) { this.onPick(o.userData.dest.c, o.userData.dest.i); return; }
      }
    };
    // Drag orbits the showcase camera; a tap still picks a token.
    this._onPointerDown = (ev) => {
      if(ev.isPrimary === false){
        if(drag)drag.moved=true;
        return;
      }

      if(ev.button !== 0 || this.disposed)return;

      cxAcceptedPointer=null;
      this._dragged=false;

      drag={
        id:ev.pointerId,
        x:ev.clientX,
        y:ev.clientY,
        moved:false,
        threshold:cxThreshold(ev)
      };

      try{
        this.canvas.setPointerCapture?.(ev.pointerId);
      }catch(_){}
    };
    // The shot is fixed: a drag only marks the gesture as a drag, so a swipe
    // over the table never counts as a tap on a pawn. It never moves the camera.
    this._onPointerMove = (ev) => {
      if(!drag || drag.moved ||
         ev.pointerId !== drag.id)return;

      if(Math.hypot(
        ev.clientX-drag.x,
        ev.clientY-drag.y
      ) < drag.threshold)return;

      drag.moved=true;
    };
    // Capture phase marks a drag before the bubble-phase tap handler runs.
    this._onPointerUpCapture = (ev) => {
      cxAcceptedPointer=null;

      if(!drag || ev.pointerId !== drag.id)return;

      const distance=Math.hypot(
        ev.clientX-drag.x,
        ev.clientY-drag.y
      );

      this._dragged=
        drag.moved || distance>=drag.threshold;

      if(!this._dragged){
        cxAcceptedPointer=ev.pointerId;
      }

      drag=null;
    };

    this._onPointerCancel = (ev) => {
      if(drag && ev.pointerId===drag.id){
        drag=null;
        cxAcceptedPointer=null;
        this._dragged=false;
      }
    };
    this.canvas.addEventListener('pointerup', this._onPointerUpCapture, true);
    this.canvas.addEventListener('pointercancel', this._onPointerCancel);
    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    this.canvas.addEventListener('pointermove', this._onPointerMove);
    this._onPointer = (ev) => {
      if(ev.isPrimary===false)return;

      const accepted=
        cxAcceptedPointer===ev.pointerId;

      cxAcceptedPointer=null;
      this._dragged=false;

      if(!accepted)return;

      pick(ev);
    };
    this.canvas.addEventListener('pointerup', this._onPointer);
  }

  /* ---------------- materials ---------------- */
  mat(key, color, extra) {
    const id = key + color + (extra ? JSON.stringify(extra) : '');
    if (this.matCache.has(id)) return this.matCache.get(id);
    const o = Object.assign({ color, roughness: 0.62, metalness: 0.05 }, extra || {});
    // A glaze is a coat over the paint, which only a physical material models:
    // the clearcoat catches the key light as its own highlight while the enamel
    // under it keeps its own roughness. Everything else stays on the cheaper
    // standard shader, so only the surfaces that need a coat pay for one.
    const coated = o.clearcoat != null || o.iridescence != null || o.sheen != null;
    const m = new (coated ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)(o);
    this.matCache.set(id, m);
    return m;
  }

  themeOf(id) { return THEMES[id] || THEMES.classic; }

  /* A moulded, rounded box: the silhouette a real toy part has, built by
     extruding a rounded rectangle so every edge carries a highlight. */
  _roundedBox(w, h, d, r, bevel) {
    const b = Math.min(bevel == null ? 0.02 : bevel, h / 3);
    const x = Math.max(0.01, Math.min(r, w / 2)), z = Math.max(0.01, Math.min(r, d / 2));
    const s = new THREE.Shape();
    s.moveTo(-w / 2 + x, -d / 2);
    s.lineTo(w / 2 - x, -d / 2);
    s.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + z);
    s.lineTo(w / 2, d / 2 - z);
    s.quadraticCurveTo(w / 2, d / 2, w / 2 - x, d / 2);
    s.lineTo(-w / 2 + x, d / 2);
    s.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - z);
    s.lineTo(-w / 2, -d / 2 + z);
    s.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + x, -d / 2);
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: Math.max(0.001, h - b * 2), bevelEnabled: true, bevelThickness: b,
      bevelSize: b, bevelSegments: 3, curveSegments: 6
    });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, b, 0);           // base sits on y = 0
    geo.computeVertexNormals();
    return geo;
  }

  /* Bevelled tile: one geometry reused by every instanced cell. Chunky, hand-made
     plastic: a wider gap between cells and a fat bevel so the edges catch light. */
  _tileGeometry() {
    const s = 0.455, r = 0.085;
    const shape = new THREE.Shape();
    shape.moveTo(-s + r, -s);
    shape.lineTo(s - r, -s);
    shape.quadraticCurveTo(s, -s, s, -s + r);
    shape.lineTo(s, s - r);
    shape.quadraticCurveTo(s, s, s - r, s);
    shape.lineTo(-s + r, s);
    shape.quadraticCurveTo(-s, s, -s, s - r);
    shape.lineTo(-s, -s + r);
    shape.quadraticCurveTo(-s, -s, -s + r, -s);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.058, bevelEnabled: false, bevelThickness: 0,
      bevelSize: 0, bevelSegments: 0, curveSegments: 6
    });
    geo.rotateX(-Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  }

  /* A yard plate with the four seat wells cut clean through it. Shape holes give
     a real recess: the plate's own inner wall becomes the rim of the hole, which
     is what the eye reads as depth. A disc of paint on top of a slab never does —
     it reads as a sticker. No bevel here: three's bevel walks a hole outline well
     only on simple shapes, and the moulded lip is made as a separate ring. */
  _wellPlate(w, h, d, r, holes, holeR) {
    const x = Math.max(0.01, Math.min(r, w / 2)), z = Math.max(0.01, Math.min(r, d / 2));
    const s = new THREE.Shape();
    s.moveTo(-w / 2 + x, -d / 2);
    s.lineTo(w / 2 - x, -d / 2);
    s.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + z);
    s.lineTo(w / 2, d / 2 - z);
    s.quadraticCurveTo(w / 2, d / 2, w / 2 - x, d / 2);
    s.lineTo(-w / 2 + x, d / 2);
    s.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - z);
    s.lineTo(-w / 2, -d / 2 + z);
    s.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + x, -d / 2);
    holes.forEach((p) => {
      const hole = new THREE.Path();
      // the plate is laid flat by the rotation below, so shape y is board -z
      hole.absarc(p[0], -p[1], holeR, 0, Math.PI * 2, true);
      s.holes.push(hole);
    });
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: h, bevelEnabled: false, curveSegments: 20
    });
    geo.rotateX(-Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  }

  /* Procedural emissive outline: a glowing rim on every tile, no image assets. */
  _gridTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    x.clearRect(0, 0, 128, 128);
    x.shadowColor = '#fff';
    x.shadowBlur = 12;
    x.strokeStyle = 'rgba(255,255,255,.95)';
    x.lineWidth = 7;
    x.beginPath();
    x.roundRect(12, 12, 104, 104, 16);
    x.stroke();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /* Procedural walnut: warm grain for the colour map and, from the same strokes,
     a roughness map. The grain is therefore glossy in the hollows and matte on
     the raised fibres, which is what tells the eye the table is varnished wood
     and not a printed picture of wood. */
  _woodTextures() {
    const S = 512;
    const col = document.createElement('canvas');
    const rgh = document.createElement('canvas');
    col.width = col.height = rgh.width = rgh.height = S;
    const cx = col.getContext('2d');
    const rx = rgh.getContext('2d');
    cx.fillStyle = '#5a3a22';
    cx.fillRect(0, 0, S, S);
    rx.fillStyle = '#b0b0b0';
    rx.fillRect(0, 0, S, S);
    for (let i = 0; i < 130; i++) {
      const y = Math.random() * S;
      const light = Math.random() < 0.5;
      const a = 0.04 + Math.random() * 0.16;
      const p = new Path2D();
      const wobble = 3 + (i % 5);
      const phase = Math.random() * 6;
      for (let px = 0; px <= S; px += 16) {
        const wy = y + Math.sin(px * 0.014 + phase) * wobble + Math.sin(px * 0.045 + i) * 0.8;
        if (px === 0) p.moveTo(px, wy); else p.lineTo(px, wy);
      }
      const lw = 0.8 + Math.random() * 4.5;
      cx.lineWidth = lw;
      cx.strokeStyle = light
        ? 'rgba(216,172,120,' + a + ')'
        : 'rgba(28,16,8,' + (a * 1.15) + ')';
      cx.stroke(p);
      // lighter fibres sit a little prouder, so they scatter more light
      rx.lineWidth = lw;
      rx.strokeStyle = light ? 'rgba(255,255,255,' + (a * 0.9) + ')' : 'rgba(90,90,90,' + (a * 1.2) + ')';
      rx.stroke(p);
    }
    const map = new THREE.CanvasTexture(col);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(2, 2);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const roughness = new THREE.CanvasTexture(rgh);
    roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;
    roughness.repeat.set(2, 2);
    roughness.anisotropy = 4;
    return { map, roughness };
  }

  /* Wool felt: the nap is fine and even, so a little carded grain in both the
     colour and the bump is all it takes for grazing light to skim the surface
     instead of sliding off a perfect plane. */
  _feltTextures() {
    const S = 256;
    const col = document.createElement('canvas');
    const bmp = document.createElement('canvas');
    col.width = col.height = bmp.width = bmp.height = S;
    const cx = col.getContext('2d');
    const bx = bmp.getContext('2d');
    const ci = cx.createImageData(S, S);
    const bi = bx.createImageData(S, S);
    for (let i = 0; i < S * S; i++) {
      const n = (Math.random() - 0.5) * 30 + (Math.random() - 0.5) * 16;
      const o = i * 4;
      const v = Math.max(0, Math.min(255, 248 + n * 0.7));
      ci.data[o] = ci.data[o + 1] = ci.data[o + 2] = v;
      ci.data[o + 3] = 255;
      const b = Math.max(0, Math.min(255, 128 + n * 1.7));
      bi.data[o] = bi.data[o + 1] = bi.data[o + 2] = b;
      bi.data[o + 3] = 255;
    }
    cx.putImageData(ci, 0, 0);
    bx.putImageData(bi, 0, 0);
    const map = new THREE.CanvasTexture(col);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(6, 6);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const bump = new THREE.CanvasTexture(bmp);
    bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
    bump.repeat.set(6, 6);
    bump.anisotropy = 4;
    return { map, bump };
  }

  /* One grain per surface family. The colour map stays near white, so the theme
     colour still sets the hue and the grain only shapes the light. The roughness
     map comes from the same strokes: veins, pores and brush lines catch light
     differently from the ground, and that is what tells marble, stone and metal
     apart at a glance instead of a printed sheet of colour. */
  _surfTextures(kind) {
    this.surfTex = this.surfTex || {};
    if (this.surfTex[kind]) return this.surfTex[kind];
    const S = 256;
    const col = document.createElement('canvas');
    const rgh = document.createElement('canvas');
    col.width = col.height = rgh.width = rgh.height = S;
    const cx = col.getContext('2d');
    const rx = rgh.getContext('2d');
    cx.fillStyle = '#f4f4f4';
    cx.fillRect(0, 0, S, S);
    rx.fillStyle = '#8a8a8a';
    rx.fillRect(0, 0, S, S);
    const line = (p, w, color, rough) => {
      cx.lineWidth = w; cx.strokeStyle = color; cx.stroke(p);
      rx.lineWidth = w; rx.strokeStyle = rough; rx.stroke(p);
    };
    if (kind === 'marble') {
      for (let i = 0; i < 16; i++) {
        const p = new Path2D();
        let y = Math.random() * S;
        for (let x = 0; x <= S; x += 8) {
          y = Math.max(0, Math.min(S, y + (Math.random() - 0.5) * 10));
          if (x === 0) p.moveTo(x, y); else p.lineTo(x, y);
        }
        line(p, 0.5 + Math.random() * 2.2,
          'rgba(96,82,90,' + (0.05 + Math.random() * 0.13) + ')',
          'rgba(215,215,215,' + (0.2 + Math.random() * 0.4) + ')');
      }
      for (let i = 0; i < 900; i++) {
        cx.fillStyle = 'rgba(255,255,255,' + Math.random() * 0.05 + ')';
        cx.fillRect(Math.random() * S, Math.random() * S, 2, 2);
      }
    } else if (kind === 'wood') {
      for (let i = 0; i < 90; i++) {
        const p = new Path2D();
        const y = Math.random() * S;
        const ph = Math.random() * 6;
        for (let x = 0; x <= S; x += 12) {
          const wy = y + Math.sin(x * 0.02 + ph) * 3;
          if (x === 0) p.moveTo(x, wy); else p.lineTo(x, wy);
        }
        const light = Math.random() < 0.5;
        line(p, 0.6 + Math.random() * 3,
          light ? 'rgba(226,206,178,' + (0.06 + Math.random() * 0.12) + ')' : 'rgba(112,86,60,' + (0.05 + Math.random() * 0.12) + ')',
          light ? 'rgba(205,205,205,.25)' : 'rgba(95,95,95,.35)');
      }
    } else if (kind === 'metal') {
      for (let i = 0; i < 420; i++) {
        const y = Math.random() * S;
        const w = 20 + Math.random() * 180;
        const x = Math.random() * S;
        const a = Math.random() * 0.1;
        cx.strokeStyle = Math.random() < 0.5 ? 'rgba(255,255,255,' + a + ')' : 'rgba(70,70,70,' + a + ')';
        cx.lineWidth = 0.6 + Math.random() * 1.4;
        cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x + w, y + (Math.random() - 0.5) * 2); cx.stroke();
        rx.strokeStyle = 'rgba(255,255,255,' + a * 0.9 + ')';
        rx.lineWidth = cx.lineWidth;
        rx.beginPath(); rx.moveTo(x, y); rx.lineTo(x + w, y + (Math.random() - 0.5) * 2); rx.stroke();
      }
    } else if (kind === 'frost') {
      for (let i = 0; i < 260; i++) {
        const x = Math.random() * S;
        const y = Math.random() * S;
        const r = 2 + Math.random() * 9;
        const g = cx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(255,255,255,' + (0.1 + Math.random() * 0.25) + ')');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        cx.fillStyle = g;
        cx.beginPath(); cx.arc(x, y, r, 0, Math.PI * 2); cx.fill();
        rx.fillStyle = 'rgba(225,225,225,.35)';
        rx.beginPath(); rx.arc(x, y, r * 0.7, 0, Math.PI * 2); rx.fill();
      }
    } else if (kind === 'stone') {
      const img = cx.getImageData(0, 0, S, S);
      const rimg = rx.getImageData(0, 0, S, S);
      for (let i = 0; i < S * S; i++) {
        const n = (Math.random() - 0.5) * 26 + (Math.random() - 0.5) * 14;
        const o = i * 4;
        img.data[o] += n; img.data[o + 1] += n; img.data[o + 2] += n;
        rimg.data[o] += n * 1.1; rimg.data[o + 1] += n * 1.1; rimg.data[o + 2] += n * 1.1;
      }
      cx.putImageData(img, 0, 0);
      rx.putImageData(rimg, 0, 0);
      for (let i = 0; i < 160; i++) {
        cx.fillStyle = 'rgba(70,60,50,' + (0.04 + Math.random() * 0.1) + ')';
        cx.beginPath();
        cx.arc(Math.random() * S, Math.random() * S, 0.6 + Math.random() * 2.2, 0, Math.PI * 2);
        cx.fill();
      }
    } else {
      for (let i = 0; i < 500; i++) {
        cx.fillStyle = 'rgba(255,255,255,' + Math.random() * 0.06 + ')';
        cx.fillRect(Math.random() * S, Math.random() * S, 2, 2);
      }
    }
    const map = new THREE.CanvasTexture(col);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const rough = new THREE.CanvasTexture(rgh);
    rough.wrapS = rough.wrapT = THREE.RepeatWrapping;
    rough.anisotropy = 4;
    const out = { map, rough };
    this.surfTex[kind] = out;
    return out;
  }

  /* Engraved detail, all drawn on canvases: a scroll band for the gold rails, the
     cut border of every tile, the stitched hem of the felt, the riveted ring of a
     home plate and the rosette of the centre seal. No image files, and each sheet
     is built once per board and reused while the page lives. */
  _craftTextures() {
    const sheet = (w, h) => {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const x = c.getContext('2d');
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return { c, x, t };
    };

    // 1. Rail band: one scroll unit, tiled along the gold strip.
    const rail = sheet(256, 64);
    {
      const x = rail.x;
      const paths = [];
      for (let k = 0; k < 4; k++) {
        const ox = k * 64;
        const p1 = new Path2D(); p1.arc(ox + 32, 32, 17, Math.PI * 0.15, Math.PI * 0.85);
        const p2 = new Path2D(); p2.arc(ox + 32, 32, 17, Math.PI * 1.15, Math.PI * 1.85);
        const p3 = new Path2D();
        p3.moveTo(ox, 32); p3.quadraticCurveTo(ox + 16, 12, ox + 32, 32);
        p3.quadraticCurveTo(ox + 48, 52, ox + 64, 32);
        paths.push(p1, p2, p3);
      }
      // Cut the groove first, then lay the lit edge a hair above it: the pair
      // reads as engraving on gold, on lacquer and on dark metal alike.
      x.lineCap = 'round';
      x.strokeStyle = 'rgba(26,14,4,.62)';
      x.lineWidth = 5.5;
      paths.forEach((p) => x.stroke(p));
      x.save();
      x.translate(0, -1.4);
      x.strokeStyle = 'rgba(255,243,208,.95)';
      x.lineWidth = 3;
      paths.forEach((p) => x.stroke(p));
      x.restore();
      for (let k = 0; k < 4; k++) {
        const ox = k * 64;
        x.fillStyle = 'rgba(255,246,222,.65)';
        x.beginPath(); x.arc(ox + 32, 32, 3, 0, Math.PI * 2); x.fill();
        x.fillStyle = 'rgba(26,14,4,.7)';
        x.beginPath(); x.arc(ox + 8, 32, 2.4, 0, Math.PI * 2); x.fill();
        x.beginPath(); x.arc(ox + 56, 32, 2.4, 0, Math.PI * 2); x.fill();
      }
      rail.t.wrapS = rail.t.wrapT = THREE.RepeatWrapping;
      rail.t.repeat.set(6, 1);
    }

    // 2. Tile borders: a cut line plus the light catch on its upper lip.
    const cells = sheet(900, 900);
    {
      const x = cells.x, n = 15, s = 900 / n;
      for (let gy = 0; gy < n; gy++) {
        for (let gx = 0; gx < n; gx++) {
          const px = gx * s + s * 0.07, py = gy * s + s * 0.07;
          const w = s * 0.86, r = s * 0.16;
          x.strokeStyle = 'rgba(40,24,12,.3)';
          x.lineWidth = 1.6;
          x.beginPath(); x.roundRect(px, py, w, w, r); x.stroke();
          x.strokeStyle = 'rgba(255,255,255,.2)';
          x.lineWidth = 1;
          x.beginPath(); x.roundRect(px + 1.2, py + 1.2, w, w, r); x.stroke();
        }
      }
    }

    // 3. Felt hem: a run of stitching a machine would leave round the edge.
    const stitch = sheet(512, 512);
    {
      const x = stitch.x;
      x.strokeStyle = 'rgba(255,255,255,.42)';
      x.lineWidth = 3;
      x.setLineDash([10, 8]);
      x.beginPath(); x.roundRect(14, 14, 484, 484, 16); x.stroke();
      x.setLineDash([]);
      x.strokeStyle = 'rgba(0,0,0,.35)';
      x.lineWidth = 1.4;
      x.beginPath(); x.roundRect(23, 23, 466, 466, 12); x.stroke();
    }

    // 4. Home base frame: a cast border with four rivets. It lives on the wide
    //    base plate, outside the four sockets, so nothing crosses a hole.
    const yard = sheet(512, 512);
    {
      const x = yard.x, inset = 16, size = 512 - inset * 2;
      x.strokeStyle = 'rgba(20,10,4,.55)';
      x.lineWidth = 5;
      x.beginPath(); x.roundRect(inset, inset, size, size, 26); x.stroke();
      x.strokeStyle = 'rgba(255,246,220,.4)';
      x.lineWidth = 2;
      x.beginPath(); x.roundRect(inset + 5, inset + 5, size - 10, size - 10, 22); x.stroke();
      [[32, 32], [480, 32], [32, 480], [480, 480]].forEach((p) => {
        x.fillStyle = 'rgba(20,10,4,.65)';
        x.beginPath(); x.arc(p[0], p[1], 9, 0, Math.PI * 2); x.fill();
        x.fillStyle = 'rgba(255,248,226,.7)';
        x.beginPath(); x.arc(p[0] - 2, p[1] - 2, 3.4, 0, Math.PI * 2); x.fill();
      });
    }

    // 5. Centre seal: petals of a struck medallion.
    const seal = sheet(512, 512);
    {
      const x = seal.x, cx = 256, cy = 256;
      x.strokeStyle = 'rgba(60,36,6,.75)';
      x.lineWidth = 5;
      x.beginPath(); x.arc(cx, cy, 232, 0, Math.PI * 2); x.stroke();
      x.lineWidth = 3;
      x.beginPath(); x.arc(cx, cy, 196, 0, Math.PI * 2); x.stroke();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        x.beginPath();
        x.moveTo(cx + Math.cos(a) * 60, cy + Math.sin(a) * 60);
        x.quadraticCurveTo(
          cx + Math.cos(a + 0.18) * 150, cy + Math.sin(a + 0.18) * 150,
          cx + Math.cos(a) * 188, cy + Math.sin(a) * 188
        );
        x.stroke();
        x.beginPath();
        x.moveTo(cx + Math.cos(a) * 60, cy + Math.sin(a) * 60);
        x.quadraticCurveTo(
          cx + Math.cos(a - 0.18) * 150, cy + Math.sin(a - 0.18) * 150,
          cx + Math.cos(a) * 188, cy + Math.sin(a) * 188
        );
        x.stroke();
      }
      x.fillStyle = 'rgba(255,244,206,.35)';
      x.beginPath(); x.arc(cx, cy, 44, 0, Math.PI * 2); x.fill();
      x.strokeStyle = 'rgba(60,36,6,.8)';
      x.lineWidth = 4;
      x.beginPath();
      for (let i = 0; i < 16; i++) {
        const r = i % 2 ? 26 : 46, a = -Math.PI / 2 + i * Math.PI / 8;
        const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
        if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
      }
      x.closePath(); x.stroke();
    }

    return { rail: rail.t, cells: cells.t, stitch: stitch.t, yard: yard.t, seal: seal.t };
  }

  /* A one-way darkness gradient, laid on the field at the foot of the frame: the
     contact shadow that tells the eye the play surface is sunk into the table. */
  _shadeTexture() {
    if (this.shadeTex) return this.shadeTex;
    const c = document.createElement('canvas');
    c.width = 64; c.height = 4;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 64, 0);
    g.addColorStop(0, 'rgba(0,0,0,.92)');
    g.addColorStop(0.28, 'rgba(0,0,0,.45)');
    g.addColorStop(0.62, 'rgba(0,0,0,.12)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 4);
    this.shadeTex = new THREE.CanvasTexture(c);
    this.shadeTex.colorSpace = THREE.SRGBColorSpace;
    return this.shadeTex;
  }

  /* A soft occlusion ring: dark at the rim, clear in the middle and at the
     outer edge. Laid around a socket it darkens the dais right where it turns
     down into the hole, which is what carries the depth at a shallow camera. */
  _aoRingTexture() {
    if (this.aoRingTex) return this.aoRingTex;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 26, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,0)');
    g.addColorStop(0.63, 'rgba(255,255,255,.8)');
    g.addColorStop(0.74, 'rgba(255,255,255,.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    this.aoRingTex = t;
    return t;
  }

  _glowTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /* Neon tile flash: a rounded-square lamp the size of one cell. White here;
     the mesh material tints it with the moving horse's colour. The bright rim
     plus the soft inner wash read as a glowing tube around the tile edge. */
  _neonTileTexture() {
    if (this._neonTileTex) return this._neonTileTex;
    const S = 128;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const x = c.getContext('2d');
    const box = (pad, rad) => {
      const a = pad, b = S - pad, r = Math.min(rad, (b - a) / 2);
      x.beginPath();
      x.moveTo(a + r, a);
      x.lineTo(b - r, a);
      x.quadraticCurveTo(b, a, b, a + r);
      x.lineTo(b, b - r);
      x.quadraticCurveTo(b, b, b - r, b);
      x.lineTo(a + r, b);
      x.quadraticCurveTo(a, b, a, b - r);
      x.lineTo(a, a + r);
      x.quadraticCurveTo(a, a, a + r, a);
      x.closePath();
    };
    // Soft wash over the tile face: brighter toward the rim.
    const g = x.createRadialGradient(S / 2, S / 2, 8, S / 2, S / 2, S * 0.62);
    g.addColorStop(0, 'rgba(255,255,255,.36)');
    g.addColorStop(0.62, 'rgba(255,255,255,.24)');
    g.addColorStop(1, 'rgba(255,255,255,.08)');
    x.fillStyle = g;
    box(12, 20);
    x.fill();
    // Neon tube: a wide blurred stroke, then a thin white-hot core.
    x.lineJoin = 'round';
    x.shadowColor = 'rgba(255,255,255,1)';
    x.shadowBlur = 20;
    x.strokeStyle = 'rgba(255,255,255,.96)';
    x.lineWidth = 8;
    box(21, 15);
    x.stroke();
    x.stroke();
    x.shadowBlur = 0;
    x.strokeStyle = 'rgba(255,255,255,1)';
    x.lineWidth = 2.6;
    box(21, 15);
    x.stroke();
    const t = this._neonTileTex = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  _crystalHoleTexture() {
    if (this._crystalHoleTex) return this._crystalHoleTex;
    const S = 128;
    const c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d');
    const cx = S / 2, cy = S / 2, r = S * 0.28;
    // Highlight glow.
    let g = x.createRadialGradient(cx, cy, r * 0.3, cx, cy, r * 2.2);
    g.addColorStop(0, 'rgba(0,255,200,0.28)'); g.addColorStop(1, 'rgba(0,255,200,0)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r * 2.2, 0, Math.PI * 2); x.fill();
    // Outer crystal energy glow.
    g = x.createRadialGradient(cx, cy, r * 1.2, cx, cy, r * 1.8);
    g.addColorStop(0, 'rgba(0,180,220,0.6)'); g.addColorStop(1, 'rgba(0,80,120,0)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r * 1.8, 0, Math.PI * 2); x.fill();
    // Crystal ring gradient.
    g = x.createRadialGradient(cx - r * 0.15, cy - r * 0.18, r * 0.5, cx, cy, r * 1.52);
    g.addColorStop(0, 'rgba(180,230,255,0.9)');
    g.addColorStop(0.25, 'rgba(120,200,240,0.85)');
    g.addColorStop(0.5, 'rgba(60,160,220,0.78)');
    g.addColorStop(0.75, 'rgba(30,100,160,0.7)');
    g.addColorStop(0.9, 'rgba(15,60,100,0.65)');
    g.addColorStop(1, 'rgba(8,30,55,0.5)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r * 1.52, 0, Math.PI * 2); x.fill();
    // Ring strokes: hide faint outer cyan border; keep soft inner ring.
    x.strokeStyle = 'rgba(150,230,255,0.2)'; x.lineWidth = r * 0.025;
    x.beginPath(); x.arc(cx, cy, r * 1.48, 0, Math.PI * 2); x.stroke();
    // Inner shadow.
    g = x.createRadialGradient(cx, cy + r * 0.3, r * 0.3, cx, cy, r * 1.52);
    g.addColorStop(0, 'rgba(0,0,0,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r * 1.52, 0, Math.PI * 2); x.fill();
    // 12 crystal nodes.
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2 - Math.PI / 2;
      const nx = cx + Math.cos(a) * r * 1.3, ny = cy + Math.sin(a) * r * 1.3;
      const dr = r * 0.09;
      x.fillStyle = 'rgba(150,220,255,0.7)'; x.beginPath(); x.arc(nx, ny, dr, 0, Math.PI * 2); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.55)'; x.beginPath(); x.arc(nx - dr * 0.3, ny - dr * 0.3, dr * 0.3, 0, Math.PI * 2); x.fill();
    }
    // Bevel.
    g = x.createRadialGradient(cx - r * 0.12, cy - r * 0.12, r * 0.5, cx, cy, r * 1.1);
    g.addColorStop(0, 'rgba(140,200,240,0.6)');
    g.addColorStop(0.3, 'rgba(80,140,200,0.55)');
    g.addColorStop(0.7, 'rgba(20,50,90,0.7)');
    g.addColorStop(1, 'rgba(5,10,25,0.9)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r * 1.1, 0, Math.PI * 2); x.fill();
    // Dark pit center.
    g = x.createRadialGradient(cx + r * 0.08, cy + r * 0.1, r * 0.03, cx, cy, r);
    g.addColorStop(0, 'rgba(2,6,12,1)');
    g.addColorStop(0.4, 'rgba(5,12,22,0.99)');
    g.addColorStop(0.8, 'rgba(10,22,40,0.95)');
    g.addColorStop(1, 'rgba(18,35,60,0.9)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
    // Rim stroke.
    x.strokeStyle = 'rgba(0,180,220,0.45)'; x.lineWidth = r * 0.06;
    x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.stroke();
    // Inner glow.
    g = x.createRadialGradient(cx, cy, 0, cx, cy, r * 0.46);
    g.addColorStop(0, 'rgba(184,247,255,0.92)'); g.addColorStop(1, 'rgba(34,230,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r * 0.46, 0, Math.PI * 2); x.fill();
    // Top-left highlight.
    g = x.createRadialGradient(cx - r * 0.3, cy + r * 0.25, 0, cx - r * 0.2, cy + r * 0.15, r * 0.3);
    g.addColorStop(0, 'rgba(180,240,255,0.28)'); g.addColorStop(1, 'rgba(80,160,220,0)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
    // Colored indicator dot.
    x.fillStyle = '#22e6ff'; x.beginPath(); x.arc(cx, cy, r * 0.16, 0, Math.PI * 2); x.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    this._crystalHoleTex = t;
    return t;
  }

  _sprite(color, size, x, y, z, opacity) {
    // One material per sprite: a shared material would repaint every glow with
    // the colour of the last theme accent that asked for one.
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this._glowTexture(), color: color, transparent: true,
      opacity: opacity, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    s.scale.set(size, size, 1);
    s.position.set(x, y, z);
    this.staticGroup.add(s);
    return s;
  }

  /* ---------------- bloom ----------------
     A real bloom, not a sprite: the scene renders into a half-float buffer, the
     pixels above a luminance threshold are blurred at a third of the resolution
     and added back. Rendering into a target skips the renderer's tone mapping
     and writes linear HDR, so the composite is where ACES and sRGB happen — and
     it takes its alpha from the scene, which keeps the glow from spilling onto
     the page behind the transparent canvas. */
  _createPost() {
    if (this.low || this.post) return;
    const r = this.renderer;
    const size = r.getDrawingBufferSize(new THREE.Vector2());
    const q = new THREE.Vector2(Math.max(2, Math.floor(size.x / 3)), Math.max(2, Math.floor(size.y / 3)));
    try {
      this.rtScene = new THREE.WebGLRenderTarget(size.x, size.y, {
        type: THREE.HalfFloatType, samples: 4, depthBuffer: true, stencilBuffer: false
      });
      const half = () => new THREE.WebGLRenderTarget(q.x, q.y, {
        type: THREE.HalfFloatType, depthBuffer: false
      });
      this.rtBright = half();
      this.rtBlurA = half();
      this.rtBlurB = half();

      this.postScene = new THREE.Scene();
      this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      this.postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
      this.postQuad.frustumCulled = false;
      this.postScene.add(this.postQuad);

      const vert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
      this.brightMat = new THREE.ShaderMaterial({
        uniforms: {
          tScene: { value: this.rtScene.texture },
          threshold: { value: 1.0 },
          knee: { value: 0.45 }
        },
        vertexShader: vert,
        fragmentShader: [
          'uniform sampler2D tScene; uniform float threshold; uniform float knee;',
          'varying vec2 vUv;',
          'void main(){',
          '  vec3 c = texture2D(tScene, vUv).rgb;',
          '  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));',
          '  float w = smoothstep(threshold, threshold + knee, l);',
          '  gl_FragColor = vec4(c * w, 1.0);',
          '}'
        ].join('\n'),
        depthTest: false, depthWrite: false, toneMapped: false
      });
      // Five-tap gaussian, separable: the weights are the 9-tap kernel folded in
      // pairs, so one horizontal and one vertical pass give a smooth falloff for
      // two texture reads per pixel.
      this.blurMat = new THREE.ShaderMaterial({
        uniforms: { tDiffuse: { value: null }, dir: { value: new THREE.Vector2() } },
        vertexShader: vert,
        fragmentShader: [
          'uniform sampler2D tDiffuse; uniform vec2 dir;',
          'varying vec2 vUv;',
          'void main(){',
          '  vec3 s = texture2D(tDiffuse, vUv).rgb * 0.2270270;',
          '  s += (texture2D(tDiffuse, vUv + dir * 1.3846154).rgb',
          '     + texture2D(tDiffuse, vUv - dir * 1.3846154).rgb) * 0.3162162;',
          '  s += (texture2D(tDiffuse, vUv + dir * 3.2307692).rgb',
          '     + texture2D(tDiffuse, vUv - dir * 3.2307692).rgb) * 0.0702703;',
          '  gl_FragColor = vec4(s, 1.0);',
          '}'
        ].join('\n'),
        depthTest: false, depthWrite: false, toneMapped: false
      });
      this.compositeMat = new THREE.ShaderMaterial({
        uniforms: {
          tScene: { value: this.rtScene.texture },
          tBloom: { value: this.rtBlurB.texture },
          strength: { value: 0.42 }
        },
        vertexShader: vert,
        fragmentShader: [
          'uniform sampler2D tScene; uniform sampler2D tBloom; uniform float strength;',
          'varying vec2 vUv;',
          'void main(){',
          '  vec4 base = texture2D(tScene, vUv);',
          '  vec3 bloom = texture2D(tBloom, vUv).rgb;',
          '  gl_FragColor = vec4(base.rgb + bloom * strength, base.a);',
          '  #include <tonemapping_fragment>',
          '  #include <colorspace_fragment>',
          '}'
        ].join('\n'),
        depthTest: false, depthWrite: false
      });
      this.post = { q };
    } catch (e) {
      // Bloom is a finish; a device without float render targets keeps the plain
      // forward render rather than losing the board.
      this.post = null;
    }
  }

  _sizePost() {
    if (!this.post) return;
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.rtScene.setSize(size.x, size.y);
    const qx = Math.max(2, Math.floor(size.x / 3));
    const qy = Math.max(2, Math.floor(size.y / 3));
    this.rtBright.setSize(qx, qy);
    this.rtBlurA.setSize(qx, qy);
    this.rtBlurB.setSize(qx, qy);
    this.post.q.set(qx, qy);
  }

  _renderPost() {
    const r = this.renderer;
    const q = this.post.q;
    r.setRenderTarget(this.rtScene);
    r.render(this.scene, this.camera);

    this.postQuad.material = this.brightMat;
    r.setRenderTarget(this.rtBright);
    r.render(this.postScene, this.postCam);

    // Two blur passes: the second runs on the widened direction so the halo has
    // a soft outer falloff instead of a single gaussian lobe.
    this.postQuad.material = this.blurMat;
    const blur = (from, to, x, y) => {
      this.blurMat.uniforms.tDiffuse.value = from.texture;
      this.blurMat.uniforms.dir.value.set(x / q.x, y / q.y);
      r.setRenderTarget(to);
      r.render(this.postScene, this.postCam);
    };
    blur(this.rtBright, this.rtBlurA, 1, 0);
    blur(this.rtBlurA, this.rtBlurB, 0, 1);
    blur(this.rtBlurB, this.rtBlurA, 1.8, 0);
    blur(this.rtBlurA, this.rtBlurB, 0, 1.8);

    this.postQuad.material = this.compositeMat;
    r.setRenderTarget(null);
    r.render(this.postScene, this.postCam);
  }

  /* ---------------- static board ---------------- */
  draw() {
    if (this.glowMat) { this.glowMat.dispose(); this.glowMat = null; }
    if (this.woodTex) {
      this.woodTex.map.dispose();
      this.woodTex.roughness.dispose();
      this.woodTex = null;
    }
    if (this.feltTex) {
      this.feltTex.map.dispose();
      this.feltTex.bump.dispose();
      this.feltTex = null;
    }
    if (this.aoRingTex) { this.aoRingTex.dispose(); this.aoRingTex = null; }
    if (this.tileMat) { this.tileMat.dispose(); this.tileMat = null; }
    this.neonBits = [];
    this.holeRings = [];
    while (this.staticGroup.children.length) {
      const c = this.staticGroup.children.pop();
      this._kill(c);
    }
    const th = this.themeOf(this.theme);
    const surf = SURF[th.surf] || SURF.lacquer;
    const L = window.Ludo;
    const add = (mesh) => { this.staticGroup.add(mesh); return mesh; };
    // Neon showcase finish: the table rim and safe stars catch the theme colour.
    const neon = this.theme === 'neon' || this.theme === 'cyberpunk' || this.theme === 'space';
    this.rim.color.setHex(th.edge);
    this.rim.intensity = neon ? 34 : 26;

    // table: one slab of varnished walnut, the play field dropped into it. The
    // finish of the skin sets how that wood answers the light.
    const wood = this.woodTex = this._woodTextures();
    const woodMat = new THREE.MeshPhysicalMaterial({
      map: wood.map, roughnessMap: wood.roughness,
      // The grain already carries the walnut: the theme tint only leans it.
      color: new THREE.Color(th.frame).lerp(new THREE.Color(0xffffff), 0.34),
      roughness: surf.frame.roughness, metalness: surf.frame.metalness,
      clearcoat: surf.frame.clearcoat, clearcoatRoughness: surf.frame.clearcoatRoughness
    });
    const table = new THREE.Mesh(this._roundedBox(18.4, 0.7, 18.4, 0.5, 0.14), woodMat);
    table.position.y = -0.77;
    table.receiveShadow = true;
    table.castShadow = true;
    add(table);
    table.visible = false;
    // Brass corner ornaments: the frame reads as a crafted table, not a slab.
    const cornerMat = this.mat('cornerOrn' + this.theme, 0xf0d79a, {
      roughness: 0.26, metalness: 0.55, envMapIntensity: 1.4,
      emissive: 0x3a2606, emissiveIntensity: 0.35
    });
    [[-8.0, -8.0], [8.0, -8.0], [-8.0, 8.0], [8.0, 8.0]].forEach(([x, z]) => {
      const orn = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), cornerMat);
      orn.position.set(x, -0.42, z);
      orn.castShadow = true;
      add(orn);
      orn.visible = false;
    });

    // A soft pool of shadow on the floor under the table: without it the table
    // floats, and a floating board never reads as a real object.
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(26, 26),
      new THREE.MeshBasicMaterial({
        map: this._glowTexture(), color: 0x000000, transparent: true,
        opacity: 0.42, depthWrite: false
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.79;
    floor.renderOrder = -1;
    add(floor);
    floor.visible = false;

    const feltTex = this.feltTex = this._feltTextures();
    const felt = new THREE.Mesh(
      new THREE.BoxGeometry(16.2, 0.22, 16.2),
      new THREE.MeshStandardMaterial({
        color: th.felt, map: feltTex.map, bumpMap: feltTex.bump, bumpScale: 0.012,
        roughness: 0.99, metalness: 0
      })
    );
    felt.position.y = -0.13;
    felt.receiveShadow = true;
    add(felt);
    felt.visible = false;

    // A vignette over the felt: darkens the edges so the field reads as a
    // recessed well instead of a flat sheet.
    const vigCanvas = document.createElement('canvas');
    vigCanvas.width = vigCanvas.height = 256;
    const vigCtx = vigCanvas.getContext('2d');
    const vigGrad = vigCtx.createRadialGradient(128, 128, 40, 128, 128, 128);
    vigGrad.addColorStop(0, 'rgba(0,0,0,0)');
    vigGrad.addColorStop(0.6, 'rgba(0,0,0,0.18)');
    vigGrad.addColorStop(1, 'rgba(0,0,0,0.55)');
    vigCtx.fillStyle = vigGrad;
    vigCtx.fillRect(0, 0, 256, 256);
    const vigTex = new THREE.CanvasTexture(vigCanvas);
    vigTex.colorSpace = THREE.SRGBColorSpace;
    const vig = new THREE.Mesh(
      new THREE.PlaneGeometry(16.2, 16.2),
      new THREE.MeshBasicMaterial({ map: vigTex, transparent: true, opacity: 1, depthWrite: false })
    );
    vig.rotation.x = -Math.PI / 2;
    vig.position.y = -0.015;
    vig.renderOrder = 1;
    add(vig);
    vig.visible = false;

    // Contact shading around the field: four gradient strips at the foot of the
    // frame. Real boards are recessed into their frame, and the eye only believes
    // that if darkness gathers where the two meet.
    const shadeTex = this._shadeTexture();
    const shadeMat = new THREE.MeshBasicMaterial({
      map: shadeTex, transparent: true, opacity: 0.42, depthWrite: false
    });
    const shadeStrip = (rot, x, z) => {
      const g = new THREE.PlaneGeometry(0.9, 15.1);
      g.rotateX(-Math.PI / 2);
      g.rotateY(rot);
      const m = new THREE.Mesh(g, shadeMat);
      m.position.set(x, 0.145, z);
      m.renderOrder = 2;
      add(m);
      m.visible = false;
    };
    shadeStrip(0, -6.85, 0);
    shadeStrip(Math.PI, 6.85, 0);
    shadeStrip(-Math.PI / 2, 0, -6.85);
    shadeStrip(Math.PI / 2, 0, 6.85);

    // Playing surface: this is the grout between the tiles, not a sheet beneath
    // them. Its top face sits 23 mm below the tile tops; level with them, every
    // cell disappears into the slab and the track reads as one blank sheet.
    const grout = new THREE.Mesh(
      new THREE.BoxGeometry(15, 0.2, 15),
      this.mat('grout' + this.theme,
        new THREE.Color(th.tile).multiplyScalar(0.44).lerp(new THREE.Color(0x2a1c10), 0.22).getHex(),
        { roughness: 0.94, metalness: 0 })
    );
    grout.position.y = (BASE_Y - 0.023) - 0.1;
    grout.receiveShadow = true;
    add(grout);
    grout.visible = false;

    const tileGeo = this._tileGeometry();
    const grid = this.gridTex = this._gridTexture();
    const glow = 0;
    // The neutral track tiles carry the skin's own surface: marble veins, sandstone
    // pores, brushed steel or frost under a glaze, never a flat sheet of colour.
    const stex = this._surfTextures(surf.tex);
    const ivory = this.tileMat = new THREE.MeshPhysicalMaterial({
      color: th.tile, map: stex.map, roughnessMap: stex.rough,
      roughness: surf.roughness, metalness: surf.metalness, flatShading: true,
      clearcoat: surf.clearcoat, clearcoatRoughness: surf.coatRough,
      emissive: 0x000000, emissiveMap: null, emissiveIntensity: 0
    });

    // Tiles are batched per material into InstancedMesh: one draw call per colour
    // instead of one per cell (the board is mostly tiles).
    const batches = new Map();
    const cellMesh = (cx, cy, material, key) => {
      if (!batches.has(key)) batches.set(key, { material, spots: [] });
      batches.get(key).spots.push([cx - 7.5, cy - 7.5]);
    };
    // One record per tile cell, so a moving horse can turn that tile's own
    // colour to its player colour and put it back afterwards.
    this.tileCells = new Map();
    const flushTiles = () => {
      const m4 = new THREE.Matrix4();
      for (const b of batches.values()) {
        const inst = new THREE.InstancedMesh(tileGeo, b.material, b.spots.length);
        b.spots.forEach((p, idx) => {
          // The tile geometry spans +-bevelThickness around its extruded core,
          // so its top face is 0.094 above the origin, not TILE_H. Aligning on
          // TILE_H buried every cell 3 mm under the field slab.
          m4.makeTranslation(p[0], BASE_Y - 0.094, p[1]);
          inst.setMatrixAt(idx, m4);
        });
        inst.instanceMatrix.needsUpdate = true;
        inst.receiveShadow = true;
        add(inst);
        // A whisper of per-tile brightness: a hand-cast board is never uniform,
        // and the variation is what keeps 200 identical cells from reading as
        // one flat sheet of colour.
        const tint = new THREE.Color();
        b.spots.forEach((p, idx) => {
          tint.setScalar(0.955 + Math.random() * 0.09);
          inst.setColorAt(idx, tint);
          const key = Math.round(p[0] + 7) + ',' + Math.round(p[1] + 7);
          this.tileCells.set(key, {
            inst, idx, mat: b.material, base: tint.clone(), baseColor: b.material.color.clone(), flashId: 0
          });
        });
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      }
      batches.clear();
    };

    // home bases
    // One halo geometry and one soft occlusion texture for all sixteen sockets:
    // the dark ring around each lip is what makes the dais curve into the hole.
    const haloGeo = new THREE.PlaneGeometry(1.85, 1.85);
    haloGeo.rotateX(-Math.PI / 2);
    const haloMat = this.mat('wellHalo', 0x000000, {
      map: this._aoRingTexture(), transparent: true, opacity: 0.34, depthWrite: false
    });
    const yardGold = this.mat('yardGold' + this.theme, 0xf0d79a, {
      roughness: 0.26, metalness: 0.55, envMapIntensity: 1.4,
      emissive: 0x3a2606, emissiveIntensity: 0.4
    });
    L.COLORS.forEach((c) => {
      const o = L.BASE_ORIGIN[c];
      const cx = o[0] + 3 - 7.5, cz = o[1] + 3 - 7.5;
      const baseMat = this.mat('base' + c, PAL[c], { roughness: 0.55, metalness: 0.08, flatShading: true });
      const base = new THREE.Mesh(this._wellPlate(6, 0.14, 6, 0.16, [[0, 0]], 2.25), baseMat);
      base.position.set(cx, BASE_Y - 0.14, cz);
      base.receiveShadow = true;
      add(base);
      base.visible = false;

      // The dais: one cast block in the yard's deep enamel, raised 10 mm over the
      // track and cut with four real sockets. Deep enamel inside a bright outer
      // ring is what makes the quadrant read as a plate let into the table
      // instead of a pale square painted onto a coloured one.
      const wells = L.BASE_SPOTS.map((s) => [s[0] - 3, s[1] - 3]);
      const plateTop = BASE_Y + 0.085;
      // Deeper wells: the plate is thicker so the home sockets read as real
      // recesses instead of shallow dents.
      const wellH = 0.22;
      const plate = new THREE.Mesh(
        this._wellPlate(4.5, wellH, 4.5, 0.14, wells, 0.66),
        this.mat('plate' + c + this.theme,
          new THREE.Color(PAL[c]).lerp(new THREE.Color(th.tile), 0.55).multiplyScalar(0.97).getHex(),
          { roughness: 0.46, metalness: 0.04, flatShading: true, clearcoat: 0.3, clearcoatRoughness: 0.32 })
      );
      plate.position.set(cx, plateTop - wellH, cz);
      plate.receiveShadow = true;
      add(plate);
      plate.visible = false;
      // A brass rim around the yard: the plate reads as a tray, not a slab.
      const rimH = 0.05;
      const rimBar = (bw, bd) => new THREE.Mesh(new THREE.BoxGeometry(bw, rimH, bd), yardGold);
      [[4.5, 0.12, 0, -2.19], [4.5, 0.12, 0, 2.19], [0.12, 4.5, -2.19, 0], [0.12, 4.5, 2.19, 0]].forEach(([bw, bd, ox, oz]) => {
        const b = rimBar(bw, bd);
        b.position.set(cx + ox, plateTop + rimH / 2, cz + oz);
        b.castShadow = true;
        add(b);
        b.visible = false;
      });

      // A gold crest in the middle of the yard: the detail that makes a home
      // base read as a designed citadel instead of a coloured square.
      const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), yardGold);
      crest.position.set(cx, plateTop + 0.075, cz);
      crest.scale.set(1, 0.5, 1);
      crest.castShadow = true;
      add(crest);
      crest.visible = false;
      // Brass studs at the four corners: the detail that makes a home yard read
      // as a designed citadel instead of a coloured square.
      [[-1.9, -1.9], [1.9, -1.9], [-1.9, 1.9], [1.9, 1.9]].forEach(([ox, oz]) => {
        const stud = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), yardGold);
        stud.position.set(cx + ox, plateTop + 0.12, cz + oz);
        stud.castShadow = true;
        add(stud);
        stud.visible = false;
      });
      const crestRing = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.028, 8, 28), yardGold);
      crestRing.rotation.x = Math.PI / 2;
      crestRing.position.set(cx, plateTop + 0.004, cz);
      add(crestRing);
      crestRing.visible = false;

      // Sockets: the hole is cut clean through the dais and a dish is dropped
      // 50 mm inside it, under a moulded enamel lip. That depth is the whole
      // effect — a dish level with the plate only ever reads as a printed ring.
      const socketTint = new THREE.Color(PAL[c]).multiplyScalar(0.3).lerp(new THREE.Color(0x0d0803), 0.5);
      const wellMat = this.mat('well' + c + this.theme, socketTint.getHex(), {
        roughness: 0.86, metalness: 0.02, side: THREE.DoubleSide
      });
      // The bore is lined with an open tube: without it the cut faces of the dais
      // are what the player sees, and a bright enamelled tube never reads as a hole.
      const boreGeo = new THREE.CylinderGeometry(0.645, 0.645, 0.11, 32, 1, true);
      const floorGeo = new THREE.CircleGeometry(0.68, 32);
      floorGeo.rotateX(-Math.PI / 2);
      const floorMat = this.mat('wellFloor' + c + this.theme,
        new THREE.Color(PAL[c]).multiplyScalar(0.22).lerp(new THREE.Color(0x080502), 0.55).getHex(),
        { roughness: 0.9, metalness: 0 })
      const rimGeo = new THREE.TorusGeometry(0.66, 0.045, 10, 40);
      const rimMat = this.mat('wellRim' + c + this.theme, PAL[c], { roughness: 0.3, metalness: 0.1 });
      const crystalTex = this._crystalHoleTexture();
      wells.forEach((s) => {
        const wx = cx + s[0];
        const wz = cz + s[1];
        const bore = new THREE.Mesh(boreGeo, wellMat);
        bore.position.set(wx, WELL_FLOOR + 0.055, wz);
        bore.receiveShadow = true;
        add(bore);
        bore.visible = false;
        const floor = new THREE.Mesh(floorGeo, floorMat);
        floor.position.set(wx, WELL_FLOOR + 0.001, wz);
        floor.receiveShadow = true;
        add(floor);
        floor.visible = false;
        // the moulded lip: a ring, so the cut edge never reads as a raw boolean
        const rim = new THREE.Mesh(rimGeo, rimMat);
        rim.rotation.x = -Math.PI / 2;
        rim.position.set(wx, plateTop + 0.012, wz);
        rim.castShadow = true;
        add(rim);
        rim.visible = false;
        const halo = new THREE.Mesh(haloGeo, haloMat);
        halo.position.set(wx, plateTop + 0.002, wz);
        halo.renderOrder = 2;
        add(halo);
        halo.visible = false;
        // Crystal hole plane (drawHole design) — copied from battle.
        const holePlane = new THREE.Mesh(
          new THREE.PlaneGeometry(1.5, 1.5),
          new THREE.MeshBasicMaterial({ map: crystalTex, transparent: true, depthWrite: false, toneMapped: false })
        );
        holePlane.rotation.x = -Math.PI / 2;
        holePlane.position.set(wx, plateTop + 0.006, wz);
        holePlane.renderOrder = 3;
        add(holePlane);
        // Colored outer ring around the crystal hole (red/blue/green/yellow per player).
        // HDR colour above the bloom threshold, so the ring glows like a neon tube.
        const ringCoreMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(PAL[c]).lerp(new THREE.Color(0xffffff), 0.18).multiplyScalar(2.1),
          transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending,
          depthWrite: false, toneMapped: false
        });
        const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.05, 12, 48), ringCoreMat);
        ringMesh.rotation.x = -Math.PI / 2;
        ringMesh.position.set(wx, plateTop + 0.009, wz);
        ringMesh.renderOrder = 4;
        add(ringMesh);
        // Soft outer halo under the core, so the glow reads even without bloom.
        const ringHaloMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(PAL[c]).multiplyScalar(1.15),
          transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending,
          depthWrite: false, toneMapped: false
        });
        const ringHalo = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.11, 12, 48), ringHaloMat);
        ringHalo.rotation.x = -Math.PI / 2;
        ringHalo.position.set(wx, plateTop + 0.007, wz);
        ringHalo.renderOrder = 4;
        add(ringHalo);
        this.holeRings.push({ core: ringCoreMat, halo: ringHaloMat, haloMesh: ringHalo });
      });
    });

    // track
    const startOf = {};
    L.COLORS.forEach((c) => { startOf[L.START[c]] = c; });
    // Decorations are inlays, not solids. A cone or an octahedron standing on a
    // cell floats above the tile, slices through it and reads as a speck of
    // debris at this camera; a flat shape 3 mm over the tile reads as printing
    // and can never lift off the board.
    const flatShape = (shape) => {
      const g = new THREE.ShapeGeometry(shape, 12);
      g.rotateX(-Math.PI / 2);
      return g;
    };
    const inlay = (geo, mat, x, z, rot) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x - 7.5, BASE_Y + 0.003, z - 7.5);
      m.rotation.y = rot || 0;
      add(m);
      return m;
    };
    // Neon inlay: the arrow carries the colour of the square it stands on and
    // lights itself. One material per colour keeps four lanes at four materials.
    const arrowMats = {};
    const neonInlay = (c) => {
      if (!arrowMats[c]) {
        // Pale core of the player's own hue: the square under it already carries
        // the full colour, so the inlay has to sit lighter to read at all.
        const bright = new THREE.Color(PAL[c]).lerp(new THREE.Color(0xffffff), 0.62).getHex();
        arrowMats[c] = this.mat('arrowNeon' + c, bright, {
          roughness: 0.24, metalness: 0.1,
          emissive: bright, emissiveIntensity: 1.1, toneMapped: false
        });
      }
      return arrowMats[c];
    };
    const shine = (m, c, ph) => {
      if (!m) return;
      this.neonBits.push({ m, mat: arrowMats[c], ph });
    };
    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(-0.26, -0.085);
    arrowShape.lineTo(0.06, -0.085);
    arrowShape.lineTo(0.06, -0.19);
    arrowShape.lineTo(0.29, 0);
    arrowShape.lineTo(0.06, 0.19);
    arrowShape.lineTo(0.06, 0.085);
    arrowShape.lineTo(-0.26, 0.085);
    arrowShape.closePath();
    const arrowGeo = flatShape(arrowShape);
    // Safe marker: a flat icon decal sized to the safe tile.
    const safeIconTex = new THREE.TextureLoader().load('/assets/icons/horse_shield_marker_64.png');
    safeIconTex.colorSpace = THREE.SRGBColorSpace;
    const safeIconMat = new THREE.MeshBasicMaterial({
      map: safeIconTex, transparent: true, depthWrite: false,
      side: THREE.DoubleSide
    });
    this.safeStars = [];
    L.TRACK.forEach((cell, i) => {
      const owner = startOf[i];
      cellMesh(cell[0] + 0.5, cell[1] + 0.5,
        owner ? this.mat('cell' + this.theme + owner, PAL[owner], {
          roughness: 0.5, flatShading: true, clearcoat: 0.32, clearcoatRoughness: 0.3,
          emissive: 0x000000, emissiveMap: null, emissiveIntensity: 0
        }) : ivory,
        owner ? 'cell' + owner : 'track');
      if (owner) {
        const nx = L.TRACK[(i + 1) % L.TRACK_LEN];
        const ang = Math.atan2(-(nx[1] - cell[1]), nx[0] - cell[0]);
        const arrow = inlay(arrowGeo, neonInlay(owner), cell[0] + 0.5, cell[1] + 0.5, ang);
        shine(arrow, owner, 0);
      } else if (L.SAFE.has(i)) {
        const icon = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), safeIconMat);
        icon.rotation.x = -Math.PI / 2;
        icon.position.set(cell[0] + 0.5 - 7.5, BASE_Y + 0.004, cell[1] + 0.5 - 7.5);
        add(icon);
        this.safeStars.push(icon);
      }
    });

    // home lanes: a runway of ivory chevrons pointing at the centre
    const chevShape = new THREE.Shape();
    chevShape.moveTo(-0.19, -0.2);
    chevShape.lineTo(0.02, 0);
    chevShape.lineTo(-0.19, 0.2);
    chevShape.lineTo(-0.06, 0.2);
    chevShape.lineTo(0.15, 0);
    chevShape.lineTo(-0.06, -0.2);
    chevShape.closePath();
    const chevGeo = flatShape(chevShape);
    const laneDir = { red: 0, green: -Math.PI / 2, yellow: Math.PI, blue: Math.PI / 2 };
    L.COLORS.forEach((c) => {
      L.LANES[c].forEach((cell, k) => {
        cellMesh(cell[0] + 0.5, cell[1] + 0.5, this.mat('lane' + this.theme + c, PAL[c], {
          roughness: 0.45, flatShading: true, clearcoat: 0.32, clearcoatRoughness: 0.3,
          emissive: 0x000000, emissiveMap: null, emissiveIntensity: 0
        }), 'lane' + c);
        // A wave of light: every chevron starts a little later than the one behind
        // it, so the lane reads as a runway that pulls toward the centre.
        const chev = inlay(chevGeo, neonInlay(c), cell[0] + 0.5, cell[1] + 0.5, laneDir[c]);
        chev.position.y = BASE_Y + 0.04;
        shine(chev, c, k * 0.75 + L.COLORS.indexOf(c) * 0.4);
      });
    });
    flushTiles();

    // Neon tile flash pool: one lamp per recently crossed cell. Additive and
    // depth-write free, so it lies on the tile top without hiding the tile or
    // the horse. The material colour is set to the mover's colour at use time.
    const tgTex = this._neonTileTexture();
    const tgGeo = new THREE.PlaneGeometry(1.0, 1.0);
    tgGeo.rotateX(-Math.PI / 2);
    this.tileGlows = [];
    for (let k = 0; k < 12; k++) {
      const mat = new THREE.MeshBasicMaterial({
        map: tgTex, color: 0xffffff, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
      });
      const m = new THREE.Mesh(tgGeo, mat);
      m.position.y = BASE_Y + 0.02;
      m.renderOrder = 3;
      m.visible = false;
      add(m);
      this.tileGlows.push({ mesh: m, mat, busy: false });
    }

    // centre: four inlaid triangles around a stepped gold seal
    const tri = (pts, color) => {
      const shape = new THREE.Shape();
      shape.moveTo(pts[0][0], pts[0][1]);
      shape.lineTo(pts[1][0], pts[1][1]);
      shape.lineTo(pts[2][0], pts[2][1]);
      shape.closePath();
      const g = new THREE.ExtrudeGeometry(shape, {
        depth: 0.05, bevelEnabled: true, bevelThickness: 0.01,
        bevelSize: 0.01, bevelSegments: 2, curveSegments: 4
      });
      const m = new THREE.Mesh(g, this.mat('ctr' + color + this.theme, PAL[color], {
        roughness: 0.38, metalness: 0.06, flatShading: true
      }));
      m.rotation.x = Math.PI / 2;
      m.position.set(0, BASE_Y + 0.002, 0);
      m.receiveShadow = true;
      add(m);
    };
    tri([[-1.5, -1.5], [-1.5, 1.5], [0, 0]], 'red');
    tri([[-1.5, -1.5], [1.5, -1.5], [0, 0]], 'green');
    tri([[1.5, -1.5], [1.5, 1.5], [0, 0]], 'yellow');
    tri([[-1.5, 1.5], [1.5, 1.5], [0, 0]], 'blue');

    // The seal is two cast steps with a moulded seam, not one flat puck. Gold is
    // metal: at 0.9 metalness it mirrors this deliberately dark room and turns
    // brown, so it is kept pale in colour and only half metallic.
    const sealColor = new THREE.Color(th.edge).lerp(new THREE.Color(0xfff1cb), 0.38);
    const sealGold = this.mat('sealGold' + this.theme, sealColor.getHex(), {
      roughness: 0.24, metalness: 0.55, envMapIntensity: 1.5,
      emissive: 0x3d2707, emissiveIntensity: 0.45
    });
    this.sealGoldMat = sealGold;
    const sealStep = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.94, 0.07, 48), sealGold);
    sealStep.position.set(0, 0.12, 0);
    sealStep.castShadow = true;
    sealStep.receiveShadow = true;
    add(sealStep);
    this.sealStep = sealStep;
    const sealTop = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.76, 0.06, 44), sealGold);
    sealTop.position.set(0, MEDAL_TOP - 0.03, 0);
    sealTop.castShadow = true;
    add(sealTop);
    this.sealTop = sealTop;
    // A glossy disc on top of the seal: catches the light like polished brass.
    const sealDiscMat = new THREE.MeshPhysicalMaterial({
      color: 0xfff4dc, roughness: 0.12, metalness: 0.35,
      clearcoat: 1.0, clearcoatRoughness: 0.06, envMapIntensity: 1.6,
      transparent: true, opacity: 0.7
    });
    const sealDisc = new THREE.Mesh(new THREE.CircleGeometry(0.62, 40), sealDiscMat);
    sealDisc.rotation.x = -Math.PI / 2;
    sealDisc.position.set(0, MEDAL_TOP + 0.003, 0);
    sealDisc.receiveShadow = true;
    add(sealDisc);
    this.sealDisc = sealDisc;
    // A raised crown ring + finial so the centre reads as a medal, not a puck.
    const sealCrown = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.032, 10, 40), sealGold);
    sealCrown.rotation.x = Math.PI / 2;
    sealCrown.position.set(0, MEDAL_TOP + 0.02, 0);
    sealCrown.castShadow = true;
    add(sealCrown);
    this.sealCrown = sealCrown;
    const sealFinial = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), sealGold);
    sealFinial.position.set(0, MEDAL_TOP + 0.09, 0);
    sealFinial.castShadow = true;
    add(sealFinial);
    this.sealFinial = sealFinial;
    const sealSeam = new THREE.Mesh(new THREE.TorusGeometry(0.755, 0.026, 10, 48), sealGold);
    sealSeam.rotation.x = Math.PI / 2;
    sealSeam.position.set(0, 0.155, 0);
    add(sealSeam);
    if (neon) this._sprite(th.edge, 3.1, 0, MEDAL_TOP + 0.02, 0, 0.45);

    // frame: four bars of the same walnut + gold trim
    const frameMat = woodMat;
    // Metals live or die by their reflection: the scene-wide environment is kept
    // low so enamel colours stay true, so each metal opts into more of it.
    const trimMat = this.mat('trim', th.edge, {
      roughness: 0.2, metalness: 0.6, envMapIntensity: 1.5,
      emissive: th.edge, emissiveIntensity: neon ? 0.45 : 0.08
    });
    const bar = (w, d, x, z) => {
      const b = new THREE.Mesh(this._roundedBox(w, 0.62, d, 0.28, 0.085), frameMat);
      b.position.set(x, -0.23, z);
      b.castShadow = true;
      b.receiveShadow = true;
      add(b);
      b.visible = false;
      // A slim brass inlay down the middle of each rail: a 1-unit brass cap
      // turns the whole table into a gold picture frame.
      const alongX = w > d;
      const t = new THREE.Mesh(this._roundedBox(
        alongX ? w - 0.32 : 0.44, 0.09, alongX ? 0.44 : d - 0.32, 0.14, 0.03
      ), trimMat);
      t.position.set(x, 0.395, z);
      add(t);
      t.visible = false;
    };
    bar(16.6, 1.0, 0, -7.8);
    bar(16.6, 1.0, 0, 7.8);
    bar(1.0, 16.6, -7.8, 0);
    bar(1.0, 16.6, 7.8, 0);

    // brass corner posts with a cut gem each: the four points that make a table
    // look milled and finished rather than assembled from four boxes.
    const postMat = this.mat('post', th.edge, { roughness: 0.18, metalness: 0.6, envMapIntensity: 1.5 });
    const gemMat = this.mat('postGem', th.edge, {
      roughness: 0.1, metalness: 0.6, envMapIntensity: 1.5,
      emissive: th.edge, emissiveIntensity: 0.35
    });
    [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.25, 0.3, 12), postMat);
      post.position.set(sx * 7.92, 0.52, sz * 7.92);
      post.castShadow = true;
      add(post);
      post.visible = false;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), gemMat);
      gem.position.set(sx * 7.92, 0.74, sz * 7.92);
      gem.rotation.y = Math.PI / 4;
      gem.castShadow = true;
      add(gem);
      gem.visible = false;
    }));

    // ---- engraved detail, every sheet drawn on a canvas ----
    if (this.craftMats) {
      Object.keys(this.craftMats).forEach((k) => this.craftMats[k].dispose());
      this.craftMats = null;
    }
    const craft = this.craftTex || (this.craftTex = this._craftTextures());
    const decalMat = (tex, opacity) => new THREE.MeshBasicMaterial({
      map: tex, transparent: true, opacity, depthWrite: false, toneMapped: false,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4
    });
    this.craftMats = {
      rail: decalMat(craft.rail, 0.85),
      cells: decalMat(craft.cells, 0.5),
      stitch: decalMat(craft.stitch, 0.5),
      yard: decalMat(craft.yard, 0.7),
      seal: decalMat(craft.seal, 0.8)
    };
    const decal = (material, w, d, x, y, z, rot) => {
      const g = new THREE.PlaneGeometry(w, d);
      g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, material);
      m.position.set(x, y, z);
      if (rot) m.rotation.y = rot;
      m.renderOrder = 3;
      add(m);
      return m;
    };
    // decorations removed per user request
    // decal(this.craftMats.rail, 16.2, 0.4, 0, 0.4425, -7.8);
    // decal(this.craftMats.rail, 16.2, 0.4, 0, 0.4425, 7.8);
    // decal(this.craftMats.rail, 16.2, 0.4, -7.8, 0.4425, 0, Math.PI / 2);
    // decal(this.craftMats.rail, 16.2, 0.4, 7.8, 0.4425, 0, Math.PI / 2);
    // decal(this.craftMats.cells, 15, 15, 0, BASE_Y + 0.0016, 0);
    // decal(this.craftMats.stitch, 16.0, 16.0, 0, -0.0188, 0);
    // riveted frame of each home base, then the struck seal
    L.COLORS.forEach((c) => {
      const o = L.BASE_ORIGIN[c];
      decal(this.craftMats.yard, 5.6, 5.6, o[0] + 3 - 7.5, BASE_Y + 0.0022, o[1] + 3 - 7.5);
    });
    decal(this.craftMats.seal, 1.34, 1.34, 0, MEDAL_TOP + 0.0018, 0);

    // The inlays exist now: light them once, then let the glow clock keep them
    // moving. A reduced-motion user keeps the colour and loses only the pulse.
    this._pulse();
    if (!this._pulseSlow && !this._pulseTimer && !this.disposed) {
      this._pulseTimer = setTimeout(this._pulseLoop, 60);
    }

    this._courtyardBackdrop();
    this.dirty = true;
  }

  _kill(obj) {
    obj.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
    if (obj.parent) obj.parent.remove(obj);
  }

  /* Battle-only portrait backdrop, ported to Ludo so the classic map shares
     the same courtyard background. */
  _courtyardBackdrop() {
    if (!this.scene || !this.viewport) return;
    if (!this._courtyardBackdropOriginal) {
      const style = this.viewport.style;
      const properties = ['background-image', 'background-size', 'background-position', 'background-repeat', 'background-color'];
      this._courtyardBackdropOriginal = {};
      properties.forEach((property) => {
        this._courtyardBackdropOriginal[property] = {
          value: style.getPropertyValue(property),
          priority: style.getPropertyPriority(property)
        };
      });
    }
    const style = this.viewport.style;
    style.setProperty('background-image', 'url("/assets/bg/battle-stone-background.webp")');
    style.setProperty('background-size', 'cover', 'important');
    style.setProperty('background-position', 'center center', 'important');
    style.setProperty('background-repeat', 'no-repeat', 'important');
    style.setProperty('background-color', '#24170f', 'important');
    this.scene.background = null;
    this.scene.fog = null;
  }

  _clearCourtyardBackdrop() {
    if (!this._courtyardBackdropOriginal || !this.viewport) return;
    const style = this.viewport.style;
    const original = this._courtyardBackdropOriginal;
    Object.entries(original).forEach(([property, saved]) => {
      if (saved.value) style.setProperty(property, saved.value, saved.priority);
      else style.removeProperty(property);
    });
    this._courtyardBackdropOriginal = null;
  }

  /* ---------------- pawns ---------------- */
  _addCharacter(g, m, material, trim) {
    return addCharacter(THREE, g, m, material, trim, this.mat.bind(this));
  }

  makePawn(c, i, pos, skin) {
    // The board uses one consistent cavalry unit: horse + mounted knight.
    // Do not create the legacy character/pawn families on the 3D board.
    const p = createKnightPawn(THREE, c, i, skin, this.mat.bind(this), {
      pos, finish: window.Ludo.FINISH
    });
    this.tokenGroup.add(p.g);
    // Soft contact shadow: a radial gradient, not a cut-out disc, so the piece
    // looks touched down into the surface instead of pasted over it.
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 1.5),
      new THREE.MeshBasicMaterial({
        map: this._glowTexture(), color: 0x000000, transparent: true,
        opacity: 0.5, depthWrite: false
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = BASE_Y + 0.005;
    shadow.renderOrder = 1;
    this.root.add(shadow);
    p.shadow = shadow;
    p.g.position.y = BASE_Y;
    p.g.rotation.x = 0;
    import('/js/red-knight.js?v=8.17.61&ride=2&stable=2').then(m => m.attach(this, p, DUEL_POSE))
      .catch(() => { /* Keep the procedural knight when offline. */ });
    return p;
  }

  /* Which way a piece faces. The heading comes from the two cells around the
     token, read through the shared board adapter, so a different map path turns
     the horse by itself: no table of angles to keep in step with the track. */
  _heading(color, pos, ti) {
    const ad = A();
    const fin = window.Ludo.FINISH;
    let a, b;
    if (pos > 0 && pos <= fin) { a = ad.coord(color, pos - 1, ti); b = ad.coord(color, pos, ti); }
    else if (pos >= 0 && pos < fin) { a = ad.coord(color, pos, ti); b = ad.coord(color, pos + 1, ti); }
    else { a = ad.coord(color, -1, ti); b = ad.coord(color, 0, ti); } // in the yard: face the way out
    const dx = b[0] - a[0], dz = b[1] - a[1];
    if (!dx && !dz) return 0;
    // The horse model looks down +Z, so this yaw points its head along travel.
    return Math.atan2(dx, dz);
  }

  layout() {
    const L = window.Ludo;
    Object.keys(this.tokens).forEach((key) => {
      const t = this.tokens[key];
      const xy = A().coord(t.c, t.pos, t.i);
      this._placeAt(t, xy[0], xy[1], 0);
      t.yaw = this._heading(t.c, t.pos, t.i);
      t.g.rotation.set(0, t.yaw, 0);
      t.scale = t.pos === L.FINISH ? 0.72 : 1;
      t.g.scale.setScalar(Math.max(t.scale, 1));
    });
    this.dirty = true;
  }

  _placeAt(t, cellX, cellY, lift) {
    const x = cellX - 7.5;
    const z = cellY - 7.5;
    // A pawn in its yard stands on the floor of its socket, ten centimetres
    // under the dais: one shared ground for every surface is what made the yard
    // pieces hover over their own wells.
    const ground = t.pos === -1 ? WELL_FLOOR : BASE_Y;
    // A token sunk in a socket must not cast: the light clears the lip and drops
    // its silhouette onto the plate beside the hole, where it reads as a stain.
    const cast = t.pos !== -1;
    if (t.cast !== cast) {
      t.cast = cast;
      t.g.traverse((o) => { if (o.isMesh) o.castShadow = cast; });
    }
    t.g.position.set(x, ground + lift, z);
    t.shadow.position.set(x, ground + 0.006, z);
    t.shadow.scale.setScalar(Math.max(0.4, 1 - lift * 0.6));
  }

  /* Pawns are built in small slices, a few per frame, so the main thread keeps
     answering clicks and painting the table while the 16 pieces are made. */
  build(snap, skins) {
    this.epoch++;
    const ep = this.epoch;
    Object.keys(this.tokens).forEach((k) => {
      const t = this.tokens[k];
      t.royal?.dispose();
      this._kill(t.g);
      this._kill(t.shadow);
    });
    this.tokens = {};
    this.skins = skins || {};
    this._building = true;
    const sig = JSON.stringify(snap);
    const jobs = [];
    Object.keys(snap).forEach((c) => {
      const skin = this.skins[c] || null;
      for (let i = 0; i < 4; i++) jobs.push(() => { this.tokens[c + i] = this.makePawn(c, i, snap[c][i], skin); });
    });
    const run = (from) => {
      if (this.disposed || ep !== this.epoch) return;
      const t0 = now();
      let n = from;
      while (n < jobs.length && now() - t0 < 6) { jobs[n++](); }
      if (n < jobs.length) { requestAnimationFrame(() => run(n)); return; }
      this._building = false;
      this.layout();
      // A newer state may have arrived while the pieces were being made: place
      // it now instead of leaving the board on the older snapshot.
      if (this.snap && JSON.stringify(this.snap) !== sig) this.build(this.snap, this.skins);
    };
    run(0);
  }

  setSkins(skins) {
    this.skins = skins || {};
    if (this.snap) this.build(this.snap, this.skins);
  }

  setTheme(id) {
    id = THEMES[id] ? id : 'classic';
    if (id === this.theme) return;
    this.theme = id;
    this.castle?.refresh();
    // The mounted realm owns the board surface. Preserve the current riders,
    // including their movement and combat state, on a cosmetic swap.
    if (this.castle?.active) { this.dirty = true; return; }
    this.draw();
    // keep the current position while only the table changes
    if (this.snap) this.build(this.snap, this.skins);
  }

  /* ---------------- selection ---------------- */
  _isLegal(c, i) {
    const lg = this.legal;
    return !!(lg && lg.color === c && lg.list.indexOf(i) >= 0);
  }

  clearLegal() {
    this.legal = null;
    // only the selection rings are cleared: a mallet swing or a burst that is
    // already playing must never be cut off by the next render pass
    this.fxGroup.children.slice().forEach((o) => {
      if (!o.userData.dest && !o.userData.path) return;
      if (o.material && o.material.dispose) o.material.dispose();
      this._kill(o);
    });
    const L = window.Ludo;
    Object.keys(this.tokens).forEach((k) => {
      const t = this.tokens[k];
      t.scale = t.pos === L.FINISH ? 0.72 : 1;
      t.g.scale.setScalar(Math.max(t.scale, 1));
    });
    this.dirty = true;
  }

  setLegal(color, list, roll) {
    this.clearLegal();
    this.legal = { color, list: list.slice(), roll };
    const L = window.Ludo;
    const mat = new THREE.MeshBasicMaterial({ color: PAL[color], transparent: true, opacity: 0.55, side: THREE.DoubleSide });
    list.forEach((ti) => {
      const t = this.tokens[color + ti];
      if (!t) return;
      const dest = t.pos === -1 ? 0 : t.pos + roll;
      if (dest > L.FINISH) return;
      const xy = A().coord(color, dest, ti);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.42, 24), mat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(xy[0] - 7.5, BASE_Y + 0.03, xy[1] - 7.5);
      ring.userData.dest = { c: color, i: ti };
      this.fxGroup.add(ring);
      // the pawn itself is also a click target and lifts slightly when choosable
      const spot = A().coord(color, t.pos, ti);
      const halo = new THREE.Mesh(new THREE.RingGeometry(0.44, 0.56, 24), mat);
      halo.rotation.x = -Math.PI / 2;
      halo.position.set(spot[0] - 7.5, BASE_Y + 0.03, spot[1] - 7.5);
      halo.userData.dest = { c: color, i: ti };
      this.fxGroup.add(halo);
      // path trail: small dots along the cells the pawn will cross.
      const pathMat = new THREE.MeshBasicMaterial({ color: PAL[color], transparent: true, opacity: 0.32, side: THREE.DoubleSide });
      const start = t.pos === -1 ? 0 : t.pos + 1;
      for (let p = start; p < dest; p++) {
        const px = A().coord(color, p, ti);
        const dot = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), pathMat);
        dot.rotation.x = -Math.PI / 2;
        dot.position.set(px[0] - 7.5, BASE_Y + 0.025, px[1] - 7.5);
        dot.userData.path = true;
        this.fxGroup.add(dot);
      }
      /* CX_OCEAN_FIXED_SCALE_11103 */
      t.g.scale.setScalar(Math.max(t.scale, 1) * (document.querySelector('#keep-scene')?.dataset.realm === 'ocean' ? 1 : 1.12));
    });
    this.dirty = true;
  }

  setTurn(color) {
    this.turnColor = color;
    if (this.turnRing) {
      this.turnRing.visible = false;
      if (color) {
        const o = window.Ludo.BASE_ORIGIN[color];
        this.turnRing.position.set(o[0] + 3 - 7.5, 0, o[1] + 3 - 7.5);
        this.turnMat.color.setHex(PAL[color]);
        if (this.turnGlowMat) this.turnGlowMat.color.setHex(PAL[color]);
      }
    }
    this.dirty = true;
  }

  /* ---------------- tweening ---------------- */
  _tween(dur, fn, ease) {
    return new Promise((resolve) => {
      this.anims.push({ t0: now(), dur, acc: 0, fn, ease: ease || easeOut, resolve });
      this._scheduleRender();
    });
  }

  _advance(t) {
    // Animations run on their own clock, so _slow() can stretch a beat without
    // touching the timers, the server state or the tween list.
    const dt = this._tlast ? Math.min(80, Math.max(0, t - this._tlast)) : 0;
    this._tlast = t;
    if (!this.anims.length) return;
    const keep = [];
    for (const a of this.anims) {
      a.acc += dt * this._speed;
      const p = Math.min(1, a.acc / a.dur);
      a.fn(a.ease(p), p);
      if (p >= 1) a.resolve(); else keep.push(a);
    }
    this.anims = keep;
    this.dirty = true;
  }

  _loop(t) {
    this._raf = 0;
    if (this.disposed) return;
    // Hidden tab: stop drawing but leave the board dirty, so _resume() can pick
    // the loop up again when the page becomes visible.
    if (document.visibilityState === 'hidden') { this._dirty = true; return; }
    this._advance(t || now());
    if (this.dirty && this._cxContextLost) {
      this._dirty = true;
    } else if (this.dirty) {
      // Sample idle only on frames the board already needs.
      const frameTime = t || now();
      for (const key in this.tokens) this.tokens[key].royal?.idle(frameTime);
      this._dirty = false;
      const cam = this.activeCamera || this.camera;
      const held = this._shakeOffset(t || now(), cam);
      if (this.castle?.active) this.castle.render(cam);
      else this.renderer.render(this.scene, cam);
      if (held) { cam.position.copy(held.pos); cam.rotation.z = held.rz; }
    }
    // Keep RAF alive only while a tween is genuinely in progress.
    if (this.anims.length) this._scheduleRender();
  }

  /* ---------------- neon floor inlays ----------------
     The arrows on the floor are lamps, not paint: each one holds the colour of
     its square and breathes, and the chevrons of a home lane follow one another
     in a slow wave toward the centre. The timer runs at roughly 18 frames a
     second and only marks the board dirty, so the real drawing stays in the one
     render loop and an idle table never costs a full 60 frames. */
  _pulse() {
    const bits = this.neonBits;
    const t = now() / 1000;
    // Turn glow removed per user request.
    if (this.turnRing) this.turnRing.visible = false;
    // The centre seal breathes and turns slowly, so the middle of the board
    // never reads as a frozen puck.
    if (this.sealTop) this.sealTop.rotation.y = t * 0.35;
    if (this.sealStep) this.sealStep.rotation.y = -t * 0.2;
    if (this.sealCrown) this.sealCrown.rotation.y = t * 0.6;
    if (this.sealFinial) this.sealFinial.position.y = MEDAL_TOP + 0.09 + 0.02 * Math.sin(t * 2.4);
    if (this.sealGoldMat) this.sealGoldMat.emissiveIntensity = 0.3 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2.2));
    // Safe stars are static: no breathing animation.
    // Legal-move rings breathe while the player is choosing a token.
    if (this.fxGroup) {
      for (const o of this.fxGroup.children) {
        if (!o.userData || !o.userData.dest) continue;
        o.scale.setScalar(1 + 0.1 * Math.sin(t * 4.5 + o.position.x * 0.7));
      }
    }
    // Colored hole rings glow: the core pulses and the halo breathes with it.
    if (this.holeRings && this.holeRings.length) {
      const rl = 0.5 + 0.5 * Math.sin(t * 2.2);
      for (const hr of this.holeRings) {
        hr.core.opacity = 0.8 + 0.2 * rl;
        hr.halo.opacity = 0.16 + 0.2 * rl;
        hr.haloMesh.scale.setScalar(1 + 0.04 * rl);
      }
    }
    if (!bits || !bits.length) return;
    // One light level for all four colours, so the table breathes as one object.
    const level = 0.55 + 1.05 * (0.5 + 0.5 * Math.sin(t * 2.6));
    const lit = new Set();
    for (const b of bits) {
      if (b.mat && !lit.has(b.mat)) {
        lit.add(b.mat);
        b.mat.emissiveIntensity = level;
      }
      if (b.m) {
        const w = 0.5 + 0.5 * Math.sin(t * 4 - b.ph);
        b.m.scale.setScalar(1 + 0.14 * w);
      }
    }
  }

  _pulseLoop() {
    this._pulseTimer = 0;
    if (this.disposed) return;
    // A hidden tab or a closed board makes no frames: wait, do not burn a timer.
    if (document.visibilityState === 'hidden' || !this.host.getClientRects().length) {
      this._pulseTimer = setTimeout(this._pulseLoop, 400);
      return;
    }
    this._pulse();
    this.dirty = true;
    this._pulseTimer = setTimeout(this._pulseLoop, this._pulseSlow ? 240 : 55);
  }

  /* ---------------- movement ---------------- */
  /* Colour a tile in the moving player's colour while the horse stands on it.
     The tile's own colour (instance tint) turns to the player colour, then
     returns to its original tint. A small neon rim glow rides on top. */
  _neonTile(cell, color) {
    if (this.castle?.active) return; // The visible castle tiles follow the feet.
    const hex = PAL[color];
    if (hex == null) return;

    // 1. Recolour the tile itself through its instanced tint.
    const e = this.tileCells && this.tileCells.get(Math.round(cell[0] - 0.5) + ',' + Math.round(cell[1] - 0.5));
    if (e && e.inst) {
      const id = ++e.flashId;
      const inst = e.inst, idx = e.idx, base = e.base;
      // Desired lit colour, divided by the tile's material colour so the result
      // after multiplying is the player colour even on a coloured lane tile.
      const goal = new THREE.Color(hex).multiplyScalar(1.25);
      const mc = e.baseColor;
      const target = new THREE.Color(
        Math.min(5, goal.r / Math.max(0.03, mc.r)),
        Math.min(5, goal.g / Math.max(0.03, mc.g)),
        Math.min(5, goal.b / Math.max(0.03, mc.b))
      );
      const mid = new THREE.Color();
      this._tween(700, (p) => {
        if (e.flashId !== id) return;
        let k;
        if (p < 0.12) k = p / 0.12;
        else if (p < 0.52) k = 1;
        else k = 1 - (p - 0.52) / 0.48;
        mid.copy(base).lerp(target, k);
        inst.setColorAt(idx, mid);
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      }, (x) => x).then(() => {
        if (e.flashId !== id) return;
        inst.setColorAt(idx, base);
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        this.dirty = true;
      });
    }

    // 2. Neon rim overlay on the tile top.
    const pool = this.tileGlows;
    if (!pool || !pool.length) return;
    let slot = pool.find((s) => !s.busy);
    if (!slot) {
      slot = pool.reduce((a, b) => (b.mat.opacity < a.mat.opacity ? b : a), pool[0]);
    }
    slot.busy = true;
    slot.mat.color.setHex(hex).lerp(new THREE.Color(0xffffff), 0.16).multiplyScalar(1.7);
    slot.mat.opacity = 1;
    slot.mesh.position.set(cell[0] - 7.5, BASE_Y + 0.02, cell[1] - 7.5);
    slot.mesh.scale.setScalar(0.9);
    slot.mesh.visible = true;
    this._tween(560, (p) => {
      const rise = Math.min(1, p / 0.16);
      const fall = p < 0.16 ? 1 : Math.max(0, 1 - (p - 0.16) / 0.84);
      slot.mat.opacity = rise * fall * fall;
      slot.mesh.scale.setScalar(0.9 + 0.14 * p);
    }, (x) => x).then(() => {
      slot.mesh.visible = false;
      slot.mat.opacity = 0;
      slot.busy = false;
    });
    this.dirty = true;
  }

  async _walk(mv, steps, ep) {
    const t = this.tokens[mv.c + mv.i];
    if (!t) return;
    if (t.royal) {
      if (this._reduce) {
        for (const step of steps) {
          t.pos=step;
          const xy=A().coord(t.c,step,t.i);
          this._placeAt(t,xy[0],xy[1],0);
          this.onStep?.(mv,step);
        }
      } else await t.royal.walk(this,t,mv,steps,ep,A());
      if (this.disposed || this.epoch !== ep) return;
    } else await this._legacyWalk(t,mv,steps,ep);
    if (this.disposed || this.epoch !== ep) return;
    if (mv.to === window.Ludo.FINISH) {
      const home = A().coord(mv.c, window.Ludo.FINISH, mv.i);
      this._burst(home, 0xffe9a6, 14);
      this._shockwave(home, 0x00e5ff, t);
      this._shake(0.05, 300);
      this._slow(0.55);
      setTimeout(() => this._slow(1), 260);
      if (this.onFinish) this.onFinish(mv);
    }
  }

  async _legacyWalk(t,mv,steps,ep) {
    // Leaving home is a moment: a little hop, dust and a hoof beat so the
    // exit from the yard feels earned instead of a silent slide.
    if (mv.from === -1) {
      this._hoofDust(t, 1.6);
      this._sound('hoof');
      this._tween(200, (p) => {
        t.g.scale.setScalar(document.querySelector('#keep-scene')?.dataset.realm === 'ocean' ? 1 : 1 + 0.16 * Math.sin(Math.PI * p));
      }, easeOut).then(() => { if (t.g) t.g.scale.setScalar(1); });
    }
    this.tokenGroup.add(t.g);   // draw on top of the others
    for (const step of steps) {
      if (ep !== this.epoch) return;
      const from = t.pos;
      const a = A().coord(mv.c, from, mv.i);
      const b = A().coord(mv.c, step, mv.i);
      if (from === -1 && this.castle?.active) {
        a[0]=t.g.position.x+7.5; a[1]=t.g.position.z+7.5;
      }
      this._neonTile(b, mv.c);
      t.pos = step;
      // The horse turns into the step it takes, then keeps that heading.
      const yaw = this._heading(mv.c, step, mv.i);
      t.yaw = yaw;
      const cav = this._cav(t);
      t.dustStep = false;
      await this._tween(STEP, (p) => {
        const x = a[0] + (b[0] - a[0]) * p;
        const z = a[1] + (b[1] - a[1]) * p;
        // A step is a stride, not a jump: the body keeps a small rise, and the
        // legs carry the weight of the move.
        this._placeAt(t, x, z, Math.sin(Math.PI * p) * 0.1);
        t.g.rotation.y = yaw + Math.sin(Math.PI * p) * 0.1;
        if (cav) {
          const gait = p * Math.PI * 2.2;
          this._legs(t, gait, 0.55);
          t.royal?.pose(steps.length > 1 ? 'Run' : 'Walk', p);
          if (cav.horse) {
            cav.horse.position.y = 0.04 + (1 - Math.abs(Math.cos(gait))) * 0.03;
            cav.horse.rotation.x = Math.sin(gait) * 0.045;
          }
          if (cav.neck) cav.neck.rotation.x = Math.sin(gait + 0.4) * 0.07;
          if (cav.head) cav.head.rotation.x = Math.sin(gait + 1.1) * 0.06;
          if (cav.tailPivot) cav.tailPivot.rotation.x = Math.sin(gait * 0.8) * 0.2;
          if (cav.rider) {
            cav.rider.rotation.x = -Math.sin(gait) * 0.045;
            cav.rider.position.y = 0.98 + (1 - Math.abs(Math.cos(gait))) * 0.015;
          }
          if (!t.dustStep && p > 0.55) { t.dustStep = true; this._hoofDust(t, 1.1); }
        }
      }, easeInOut);
      if (ep !== this.epoch) return;
      this._placeAt(t, b[0], b[1], 0);
      t.g.rotation.y = yaw;
      if (cav) {
        this._legs(t, 0, 0);
        if (cav.horse) { cav.horse.position.y = 0.04; cav.horse.rotation.x = 0; }
        if (cav.neck) cav.neck.rotation.x = 0;
        if (cav.head) cav.head.rotation.set(0, 0, 0);
        if (cav.tailPivot) cav.tailPivot.rotation.x = 0;
        if (cav.rider) { cav.rider.rotation.set(0, 0, 0); cav.rider.position.y = 0.98; }
      }
      if (this.onStep) this.onStep(mv, step);
      this._sound('hoof');
    }
  }

  _burst(xy, color, n) {
    const geo = new THREE.OctahedronGeometry(0.1, 0);
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let k = 0; k < n; k++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(xy[0] - 7.5, BASE_Y + 0.4, xy[1] - 7.5);
      this.fxGroup.add(m);
      const ang = (Math.PI * 2 * k) / n + Math.random() * 0.4;
      const dist = 0.8 + Math.random() * 1.2;
      this._tween(520, (p) => {
        m.position.set(
          xy[0] - 7.5 + Math.cos(ang) * dist * p,
          BASE_Y + 0.4 + Math.sin(Math.PI * p) * 1.1,
          xy[1] - 7.5 + Math.sin(ang) * dist * p
        );
        m.rotation.y = p * 6;
        m.scale.setScalar(1 - p * 0.6);
      }).then(() => this._kill(m));
    }
  }

  _shockwave(xy, color, pawn) {
    const mat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.85, side: THREE.DoubleSide,
      depthWrite: false, blending: THREE.AdditiveBlending
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.34, 32), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(xy[0] - 7.5, BASE_Y + 0.14, xy[1] - 7.5);
    this.fxGroup.add(ring);
    this._tween(420, (p) => {
      pawn.royal?.pose('Victory', p);
      ring.scale.setScalar(1 + p * 4);
      mat.opacity = 0.85 * (1 - p);
    }).then(() => { this._kill(ring); mat.dispose(); });
  }

  /* ---------------- cinematic duel ----------------
     A capture is a presentation event. The server has already moved the
     attacker and sent the victim home; nothing below decides or changes a rule,
     and the logical position of every token is restored by layout() at the end.

     The fight runs through DUEL_STATES in order. Every state has a fixed
     duration, a guard timeout cancels a stuck scene, and _endDuel always runs
     (even on error) so the board can never stay busy or locked.
  */
  _cav(t) { return t && t.g && t.g.userData ? t.g.userData.cavalry : null; }

  _sound(name, arg) {
    const S = window.Sound;
    if (!S || typeof S[name] !== 'function') return;
    try { S[name](arg); } catch (e) { /* audio is optional */ }
  }

  _setPose(t, o) {
    const c = this._cav(t);
    if (!c) return;
    if (c.neck) c.neck.rotation.x = o.neck || 0;
    if (c.head) c.head.rotation.x = o.head || 0;
    if (c.tailPivot) c.tailPivot.rotation.x = o.tail || 0;
    if (c.rider) { c.rider.rotation.x = o.lean || 0; c.rider.rotation.y = o.twist || 0; }
    if (c.swordPivot) {
      // sy turns the whole swing plane toward the opponent, so the blade cuts at
      // the enemy instead of sweeping past the rider's own shoulder.
      c.swordPivot.rotation.z = o.sz == null ? -0.48 : o.sz;
      c.swordPivot.rotation.x = o.sx || 0;
      c.swordPivot.rotation.y = o.sy || 0;
    }
    // The shield arm counterbalances the sword arm, so the torso never looks
    // like one rigid piece while the blade moves.
    if (c.arms) c.arms.forEach((arm, n) => {
      arm.rotation.x = n === 0 ? -(o.arm || 0) * 0.45 : (o.arm || 0);
    });
    this.dirty = true;
  }

  _poseMix(t, a, b, p) {
    const out = {};
    for (const k of DUEL_KEYS) {
      const x = a[k] || 0, y = b[k] || 0;
      out[k] = x + (y - x) * p;
    }
    this._setPose(t, out);
    t.royal?.duel(a, b, p);
  }

  _poseTween(t, from, to, dur) {
    const a = from || DUEL_POSE.rest, b = to || DUEL_POSE.rest;
    return this._tween(dur, (p) => this._poseMix(t, a, b, p), easeInOut);
  }

  /* Four legs in a two-beat gait: each hind leg leads its own front leg by half
     a stride, and the right side trails the left. The knee folds only on the
     swing and the hoof lifts with it, so the horse drives off the ground instead
     of skating over it. amp 0 puts every joint back on its rest value. */
  _legs(t, phase, amp) {
    const c = this._cav(t);
    if (!c || !c.legs) return;
    const amt = amp || 0;
    c.legs.forEach((L) => {
      const side = L.hip.position.x > 0 ? Math.PI * 0.12 : 0;
      const off = (L.front ? Math.PI * 0.55 : 0) + side;
      const swing = Math.sin(phase + off);
      const lift = Math.max(0, Math.sin(phase + off + 0.9));
      L.hip.rotation.x = swing * amt;
      L.knee.rotation.x = lift * amt * 2;
      L.hip.position.y = 0.48 + lift * amt * 0.06;
    });
  }

  _shadowFollow(t) {
    if (!t.shadow) return;
    t.shadow.position.set(t.g.position.x, BASE_Y + 0.006, t.g.position.z);
  }

  /* World position of the blade tip, so sparks land where the steel meets. */
  _bladeTip(t) {
    if (t?.royal) return t.royal.tip();
    const c = this._cav(t);
    if (!c || !c.swordPivot) return null;
    c.swordPivot.updateWorldMatrix(true, false);
    return new THREE.Vector3(0, 0.62, 0).applyMatrix4(c.swordPivot.matrixWorld);
  }

  _sparks(world, n, color) {
    if (!this._sparkGeo) this._sparkGeo = new THREE.OctahedronGeometry(0.05, 0);
    if (!this._sparkMats) this._sparkMats = new Map();
    const hex = color || 0xffe6a0;
    let mat = this._sparkMats.get(hex);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({
        color: hex, transparent: true, opacity: 0.95,
        depthWrite: false, blending: THREE.AdditiveBlending
      });
      this._sparkMats.set(hex, mat);
    }
    const at = this.fxGroup.worldToLocal(world.clone());
    for (let k = 0; k < (n || 8); k++) {
      const m = new THREE.Mesh(this._sparkGeo, mat);
      m.position.copy(at);
      m.renderOrder = 5;
      this.fxGroup.add(m);
      const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8 + 0.25, Math.random() - 0.5).normalize();
      const reach = 0.32 + Math.random() * 0.45;
      const spin = Math.random() * 3;
      this._tween(340, (p) => {
        m.position.set(
          at.x + dir.x * reach * p,
          at.y + dir.y * reach * p - 1.1 * p * p,
          at.z + dir.z * reach * p
        );
        m.scale.setScalar(1 - p * 0.85);
        m.rotation.y = spin * p;
      }, easeOut).then(() => { if (m.parent) m.parent.remove(m); });
    }
    this.dirty = true;
  }

  /* The point where two blades meet, in world space. */
  _midPoint(a, b) {
    const p = this._bladeTip(a);
    const q = this._bladeTip(b);
    if (p && q) return p.clone().add(q).multiplyScalar(0.5);
    return p || q || new THREE.Vector3(0, BASE_Y + 0.6, 0);
  }

  _sparksBetween(a, b, n) {
    this._sparks(this._midPoint(a, b), n);
  }

  /* A short white flash on the contact point. It pops and is gone in 200 ms,
     which is long enough for the eye to catch the hit and short enough to keep
     the frame from looking like a photo flash. */
  _flash(world, size, color) {
    if (!this.fxGroup) return;
    const at = this.fxGroup.worldToLocal(world.clone());
    const z = size || 1.2;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this._glowTexture(), color: color == null ? 0xfff4d0 : color,
      transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    s.scale.set(z * 0.4, z * 0.4, 1);
    s.position.copy(at);
    s.renderOrder = 6;
    this.fxGroup.add(s);
    this._tween(200, (p) => {
      const k = z * (0.4 + p * 1.3);
      s.scale.set(k, k, 1);
      s.material.opacity = 0.95 * (1 - p) * (1 - p);
    }, easeOut).then(() => { this._kill(s); s.material.dispose(); });
    this.dirty = true;
  }

  /* A cut, not a slide: the blade starts slow out of the wind-up and arrives
     fast, so the contact frame carries the weight of the swing. */
  _strike(t, from, to, dur) {
    return this._tween(dur, (p) => this._poseMix(t, from, to, p), (x) => x * x);
  }

  /* Ground dust: a puff of board-coloured powder that grows, rises and fades.
     It lives in the effect group like the sparks, and removes itself, so the
     board never keeps a particle that has finished its life. */
  _dust(world, n, power, color) {
    if (!this.fxGroup) return;
    const at = this.fxGroup.worldToLocal(world.clone());
    at.y = 0.03;
    const pw = power || 1;
    for (let k = 0; k < (n || 3); k++) {
      const mat = new THREE.MeshBasicMaterial({
        color: color == null ? 0xd8cbb2 : color, transparent: true, opacity: 0, depthWrite: false
      });
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 7, 5), mat);
      const ang = Math.random() * Math.PI * 2;
      const off = Math.random() * 0.2 * pw;
      const start = 0.06 + Math.random() * 0.05;
      m.position.set(at.x + Math.cos(ang) * off, at.y, at.z + Math.sin(ang) * off);
      m.scale.setScalar(start);
      m.renderOrder = 3;
      this.fxGroup.add(m);
      const rise = (0.12 + Math.random() * 0.22) * pw;
      const grow = (0.18 + Math.random() * 0.26) * pw;
      const life = 420 + Math.random() * 280;
      this._tween(life, (p) => {
        m.position.y = at.y + rise * p;
        m.scale.setScalar(start + grow * p);
        mat.opacity = 0.4 * (1 - p) * (1 - p);
      }, easeOut).then(() => { this._kill(m); mat.dispose(); });
    }
    this.dirty = true;
  }

  /* Dust from the hooves that are actually planted: the two back legs lift the
     most powder, so two live leg positions are sampled per call. */
  _hoofTrail(point,yaw,power=1){
    if(this.disposed||this._reduce||!this.fxGroup)return;
    if(!this._powder){
      const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
      const c=canvas.getContext('2d');
      for(let j=0;j<95;j++){
        const a=Math.random()*Math.PI*2,r=Math.random()**.7*43;
        const x=64+Math.cos(a)*r,y=64+Math.sin(a)*r;
        const g=c.createRadialGradient(x,y,0,x,y,8+Math.random()*13);
        g.addColorStop(0,'rgba(255,255,255,.38)');g.addColorStop(1,'rgba(255,255,255,0)');
        c.fillStyle=g;c.fillRect(x-22,y-22,44,44);
      }
      this._powder=new THREE.CanvasTexture(canvas);
      this._plumes=new Set();
    }
    const at=this.fxGroup.worldToLocal(point.clone());
    const dx=Math.sin(yaw),dz=Math.cos(yaw);
    for(let i=0;i<(this.low?2:4)&&this._plumes.size<(this.low?12:32);i++){
      const mat=new THREE.SpriteMaterial({map:this._powder,color:i%2?0xe4bf8d:0xc39966,transparent:true,depthWrite:false,rotation:Math.random()*6});
      const puff=new THREE.Sprite(mat);puff.raycast=()=>{};puff.renderOrder=3;
      const side=(Math.random()-.5)*.42,back=(.22+Math.random()*.48)*power;
      const rise=.12+Math.random()*.21, size=(.34+Math.random()*.35)*power;
      puff.position.set(at.x,Math.max(BASE_Y,at.y)+.025,at.z);
      const origin=puff.position.clone();puff.scale.setScalar(.06);mat.opacity=0;
      this.fxGroup.add(puff);this._plumes.add(puff);
      this._tween(400+Math.random()*210,p=>{
        const d=1-(1-p)**2;
        puff.position.set(origin.x+(side*dz-back*dx)*d,origin.y+rise*d,origin.z-(side*dx+back*dz)*d);
        puff.scale.setScalar(.09+size*d);mat.rotation+=.009;
        mat.opacity=.52*Math.min(1,p*9)*(1-p)**1.6;
      },x=>x).then(()=>{puff.removeFromParent();mat.dispose();this._plumes.delete(puff);});
    }
  }

  _hoofDust(t, power) {
    const c = this._cav(t);
    if (!c || !c.legs) return;
    t.g.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    let used = 0;
    c.legs.forEach((L) => {
      if (used >= 2 || Math.random() < 0.25) return;
      L.hip.getWorldPosition(v);
      used++;
      this._dust(v, 1, power || 1);
    });
  }

  /* Bright arc that trails the blade through a swing. It hangs off the rider, so
     it follows the lean and the twist, and it removes itself at the end. */
  _bladeTrail(t, dur) {
    const c = this._cav(t);
    if (!c || !c.swordPivot || !c.rider) return Promise.resolve();
    const geo = new THREE.RingGeometry(0.2, 0.92, 24, 1, 0, 1.15);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xfff2cc, transparent: true, opacity: 0, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(c.swordPivot.position);
    m.renderOrder = 4;
    c.rider.add(m);
    return this._tween(dur, (p) => {
      // The arc lies in the same plane as the blade, so it reads as a real cut.
      m.rotation.y = c.swordPivot.rotation.y;
      m.rotation.z = c.swordPivot.rotation.z + Math.PI / 2 - 1.15;
      mat.opacity = Math.sin(Math.PI * Math.min(1, p * 1.05)) * 0.72;
    }, (x) => x).then(() => {
      if (m.parent) m.parent.remove(m);
      geo.dispose();
      mat.dispose();
      this.dirty = true;
    });
  }

  _knock(t, axis, dist) {
    const d = axis.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.root.rotation.y).multiplyScalar(dist);
    const from = t.g.position.clone();
    const to = from.clone().add(d);
    return this._tween(150, (p) => {
      t.g.position.lerpVectors(from, to, p);
      this._shadowFollow(t);
    }, easeOut);
  }

  /* A short, decaying camera shake on an impact. It only ever moves the
     cinematic camera: the map camera must stay on its approved shot. */
  _shake(amp, dur) {
    if (this._reduce) return;
    this._shk = { amp: amp || 0.05, dur: dur || 220, t0: 0 };
    this.dirty = true;
  }

  /* Offset the camera for this frame only, then put it back, so the shake never
     leaks into the next camera move. Returns the saved state. */
  _shakeOffset(t, cam) {
    const s = this._shk;
    if (!s.amp || cam !== this.cine) return null;
    if (!s.t0) s.t0 = t;
    const p = (t - s.t0) / s.dur;
    if (p >= 1) { s.amp = 0; s.t0 = 0; return null; }
    const k = (1 - p) * (1 - p) * s.amp;
    const held = { pos: cam.position.clone(), rz: cam.rotation.z };
    cam.position.x += Math.sin(t * 0.11) * k;
    cam.position.y += Math.sin(t * 0.17 + 1.3) * k * 0.75;
    cam.rotation.z = held.rz + Math.sin(t * 0.09 + 0.6) * k * 0.35;
    this.dirty = true;   // keep frames coming while the shake runs
    return held;
  }

  /* Slow motion: 0.4 runs the animation clock at 40%. _endDuel always restores
     normal speed, so a cancelled scene can never leave the table in slow-mo. */
  _slow(v) { this._speed = this._reduce ? 1 : v; }

  _cineSet(pos, look) {
    this._cineLook.copy(look);
    this.cine.position.copy(pos);
    this.cine.lookAt(this._cineLook);
    this.activeCamera = this.cine;
    this.dirty = true;
  }

  _cineTo(pos, look, dur) {
    const p0 = this.cine.position.clone(), l0 = this._cineLook.clone();
    if (this.activeCamera !== this.cine) { this._cineSet(pos, look); return Promise.resolve(); }
    // A short crane lift over the table in the middle of the move: the camera
    // travels on an arc instead of sliding along a straight line.
    const lift = Math.min(0.55, p0.distanceTo(pos) * 0.1);
    return this._tween(dur || 300, (p) => {
      this.cine.position.lerpVectors(p0, pos, p);
      this.cine.position.y += Math.sin(Math.PI * p) * lift;
      this._cineLook.lerpVectors(l0, look, p);
      this.cine.lookAt(this._cineLook);
      this.dirty = true;
    }, easeInOut);
  }

  _cue(ms, fn) {
    const id = setTimeout(() => { if (!this.disposed && this._duelOn) { try { fn(); } catch (e) { /* optional */ } } }, ms);
    this._cues.push(id);
    return id;
  }

  /* The only place a duel ends. Idempotent, and it always releases the scene. */
  _endDuel(aT, dT) {
    if (!this._duelOn) return;
    this._duelOn = false;
    this.duelPair = null;
    this._duelAbort = false;
    this._slow(1);
    this._shk = { amp: 0, dur: 1, t0: 0 };
    if (this.host) this.host.classList.remove('is-cinema');
    this._cues.forEach(clearTimeout);
    this._cues = [];
    // Release any tween still waiting so no await stays pending.
    const pending = this.anims.slice();
    this.anims = [];
    pending.forEach((a) => { try { a.resolve(); } catch (e) { /* ignore */ } });
    // Sparks and dust belong to the duel; the board never keeps them.
    if (this.fxGroup) {
      this.fxGroup.children.slice().forEach((o) => {
        if (o.material && this._sparkMats && [...this._sparkMats.values()].indexOf(o.material) >= 0) this.fxGroup.remove(o);
      });
    }
    // The map camera object never moved, so this returns to the exact shot.
    this.activeCamera = this.camera;
    [aT, dT].forEach((t) => {
      if (!t) return;
      this._setPose(t, DUEL_POSE.rest);
      this._legs(t, 0, 0);
      t.royal?.finish();
      const c = this._cav(t);
      if (c && c.horse) { c.horse.rotation.set(0, 0, 0); c.horse.position.y = 0.04; }
      t.g.rotation.z = 0;
      t.g.rotation.x = 0;
      if (t.shadow) t.shadow.visible = true;
    });
    if (dT) dT.pos = -1;
    this.duelState = 'IDLE';
    if (!this.disposed) this.layout();
    this.dirty = true;
  }

  /* One exchange of the fight, built on the beats a real sword clash has:
     anticipation (the body coils before the blade moves), a fast cut that stops
     on steel, a hit-stop of a few frames so the eye reads the contact, then a
     wide follow-through and a late reaction from the defender.
     Returns false when the scene was cancelled. */
  async _exchange(a, b, o) {
    const P = DUEL_POSE;
    const k = o.k || 1;
    const axis = o.axis;
    // 1 · anticipation: the shoulder, the torso and the horse all coil back
    await this._poseTween(a, o.from || P.ready, P.windup, 180 * k);
    if (o.stop()) return false;
    // 2 · the cut, while the defender raises a guard one beat later
    this._bladeTrail(a, 180 * k);
    this._sound('strike');
    const guard = this._poseTween(b, o.def0 || P.guard, P.block, 110 * k);
    await Promise.all([this._strike(a, P.windup, P.strike, 105 * k), guard]);
    if (o.stop()) return false;
    // 3 · contact frame: steel, spark, flash and the shove land together
    this._sparksBetween(a, b, o.sparks || 10);
    this._flash(this._midPoint(a, b), 1.05);
    this._sound('clash');
    if (axis) { this._knock(b, axis, 0.13); this._knock(a, axis, -0.04); }
    this._hoofDust(b, 1.1);
    this._shake(o.shake == null ? 0.028 : o.shake, 190);
    // 4 · hit-stop: for a few frames nothing moves, so the hit reads
    await sleep(o.hold == null ? 50 : o.hold);
    if (o.stop()) return false;
    // 5 · follow-through, with the defender's reaction a beat behind it
    await Promise.all([
      this._poseTween(a, P.strike, P.follow, 145 * k),
      (async () => {
        await sleep(45);
        await this._poseTween(b, P.block, P.recoil, 130 * k);
      })()
    ]);
    if (o.stop()) return false;
    // 6 · both settle back to a guard for the next exchange
    await Promise.all([
      this._poseTween(a, P.follow, o.from || P.ready, 210 * k),
      this._poseTween(b, P.recoil, P.guard, 210 * k)
    ]);
    return !o.stop();
  }

  async _duel(att, caps, ep) {
    const victim = caps && caps[0];
    const aT = att ? this.tokens[att.c + att.i] : null;
    const dT = victim ? this.tokens[victim.c + victim.i] : null;
    if (!att || !victim || !aT || !dT) return;
    if (this._duelOn) return;
    // One confirmed capture, one duel: a repeated event is ignored here.
    const key = [att.c, att.i, att.from, att.to, victim.c, victim.i, victim.from].join('-');
    if (this._duelSeen.has(key)) return;
    this._duelSeen.add(key);
    if (this._duelSeen.size > 64) this._duelSeen.delete(this._duelSeen.values().next().value);
    if (!this._cav(aT) || !this._cav(dT)) return;

    this._duelOn = true;
    this.duelPair = [aT, dT];
    this._duelAbort = false;
    if (this.host) this.host.classList.add('is-cinema');
    this._cues = [];
    const stop = () => this._duelAbort || !this._duelOn || this.disposed || ep !== this.epoch;
    const guard = setTimeout(() => { this._duelAbort = true; }, 12000);
    const P = DUEL_POSE;

    try {
      if (this._reduce) {
        this.onCapture?.(caps, att);
        return;
      }
      if (aT.royal && dT.royal) {
        let notified = false;
        const notify = () => {
          if (!notified && !stop()) {
            notified = true;
            this.onCapture?.(caps, att);
          }
        };
        try { await aT.royal.mountedDuel(this,aT,dT,stop,notify); }
        finally { notify(); }
        return;
      }
      // Geometry of the fight, in world space: where the two stand, the line
      // between them, and the point they will meet at.
      this.root.updateMatrixWorld(true);
      const aw = aT.g.getWorldPosition(new THREE.Vector3()); aw.y = 0;
      const dw = dT.g.getWorldPosition(new THREE.Vector3()); dw.y = 0;
      const axis = dw.clone().sub(aw);
      if (axis.lengthSq() < 1e-6) axis.set(0, 0, 1);
      axis.normalize();
      const side = new THREE.Vector3(-axis.z, 0, axis.x);
      const mid = aw.clone().add(dw).multiplyScalar(0.5); mid.y = 0.42;
      const gap = 1.05;                       // horses stop short: no interpenetration
      const aStop = mid.clone().addScaledVector(axis, -gap);
      const dStop = mid.clone().addScaledVector(axis, gap);
      const toLocal = (w) => {
        const v = this.root.worldToLocal(w.clone());
        v.y = aT.g.position.y;
        return v;
      };
/* CX_CLAMP_DUEL_BOUNDS */
const cxClampBoardPos = (v) => {
  if (!v) return v;
  const maxR = 7.35;
  const r = Math.hypot(v.x, v.z);
  if (r > maxR) {
    const k = maxR / r;
    v.x *= k;
    v.z *= k;
  }
  v.x = Math.max(-7.6, Math.min(7.6, v.x));
  v.z = Math.max(-7.6, Math.min(7.6, v.z));
  return v;
};
      const aLocal = cxClampBoardPos(toLocal(aStop)), dLocal = cxClampBoardPos(toLocal(dStop));
      const aYaw = Math.atan2(axis.x, axis.z) - this.root.rotation.y;
      const dYaw = Math.atan2(-axis.x, -axis.z) - this.root.rotation.y;
      const camAt = (s, h, ahead) => mid.clone()
        .addScaledVector(side, s)
        .addScaledVector(axis, ahead || 0)
        .setY(mid.y + h);
      const look = (h) => new THREE.Vector3(mid.x, mid.y + (h == null ? 0.6 : h), mid.z);

      // 1 · COMBAT_PREPARE — turn to face, draw steel, then salute
      this.duelState = 'COMBAT_PREPARE';
      this._cineSet(camAt(7, 5.6, 1.5), look(1));
      this._sound('draw');
      const aY0 = aT.g.rotation.y, dY0 = dT.g.rotation.y;
      await this._tween(380, (p) => {
        aT.g.rotation.y = aY0 + (aYaw - aY0) * p;
        dT.g.rotation.y = dY0 + (dYaw - dY0) * p;
        this._poseMix(aT, P.rest, P.ready, p);
        this._poseMix(dT, P.rest, P.guard, p);
      }, easeInOut);
      if (stop()) return;
      // Both horses rear a little and both riders raise the sword: a challenge
      // before the charge, the way a mounted duel opens.
      const aCavP = this._cav(aT), dCavP = this._cav(dT);
      await this._tween(300, (p) => {
        this._poseMix(aT, P.ready, P.salute, p);
        this._poseMix(dT, P.guard, P.salute, p);
        const rear = -0.17 * Math.sin(Math.PI * p);
        if (aCavP && aCavP.horse) aCavP.horse.rotation.x = rear;
        if (dCavP && dCavP.horse) dCavP.horse.rotation.x = rear * 0.85;
      }, easeInOut);
      if (stop()) return;
      this._hoofDust(aT, 1);
      this._sound('hoof');

      // 2 · APPROACH — the charge starts soft and arrives fast
      this.duelState = 'APPROACH';
      this._cineTo(camAt(6.4, 5, 0.8), look(0.95), 380);
      this._sound('gallop');
      this._cue(340, () => this._sound('gallop'));
      const aP0 = aT.g.position.clone(), dP0 = dT.g.position.clone();
      let dustA = 0, dustD = 0, beatA = 0;
      await this._tween(700, (p) => {
        // The horses build speed, so the stop at the gap reads as a brake.
        const g = p * p * (0.4 + 0.6 * p);
        aT.g.position.lerpVectors(aP0, aLocal, g); cxClampBoardPos(aT.g.position);
        dT.g.position.lerpVectors(dP0, dLocal, g); cxClampBoardPos(dT.g.position);
        this._shadowFollow(aT);
        this._shadowFollow(dT);
        const ph = g * Math.PI * 9;
        this._legs(aT, ph, 0.62);
        this._legs(dT, ph + Math.PI * 0.6, 0.55);
        // The body rises and falls with the stride instead of gliding flat.
        if (aCavP && aCavP.horse) aCavP.horse.position.y = 0.04 + Math.abs(Math.sin(ph)) * 0.045;
        if (dCavP && dCavP.horse) dCavP.horse.position.y = 0.04 + Math.abs(Math.sin(ph + Math.PI * 0.6)) * 0.04;
        this._poseMix(aT, P.salute, P.windup, g);
        this._poseMix(dT, P.salute, P.guard, g);
        // Hooves tear dust off the tiles all the way in, on both horses.
        if (dustA === 0 && g > 0.16) { dustA = 1; this._hoofDust(aT, 1.1); }
        else if (dustA === 1 && g > 0.55) { dustA = 2; this._hoofDust(aT, 1.3); }
        else if (dustA === 2 && g > 0.88) { dustA = 3; this._hoofDust(aT, 1.5); }
        if (dustD === 0 && g > 0.32) { dustD = 1; this._hoofDust(dT, 1.1); }
        else if (dustD === 1 && g > 0.72) { dustD = 2; this._hoofDust(dT, 1.35); }
        // One hoof beat per stride, so the sound follows the legs.
        if (beatA === 0 && g > 0.2) { beatA = 1; this._sound('hoof'); }
        else if (beatA === 1 && g > 0.6) { beatA = 2; this._sound('hoof'); }
      }, (x) => x);
      if (stop()) return;
      this._legs(aT, 0, 0);
      this._legs(dT, 0, 0);
      if (aCavP && aCavP.horse) aCavP.horse.position.y = 0.04;
      if (dCavP && dCavP.horse) dCavP.horse.position.y = 0.04;
      // Braking skid: the horses slide, then rear up and pull the riders back.
      this._dust(mid.clone().setY(BASE_Y), 5, 1.6);
      this._sound('hoof');
      await this._tween(200, (p) => {
        const rear = Math.sin(Math.PI * p) * 0.24;
        if (aCavP && aCavP.horse) aCavP.horse.rotation.x = -rear;
        if (dCavP && dCavP.horse) dCavP.horse.rotation.x = -rear * 0.8;
        this._poseMix(aT, P.windup, P.ready, p);
      }, easeInOut);
      if (stop()) return;

      // 3 · SWORD_CLASH — three exchanges, each one a full beat of the fight
      this.duelState = 'SWORD_CLASH';
      this._cineTo(camAt(5.7, 4.3, 0.2), look(0.95), 320);
      if (!await this._exchange(aT, dT, { stop, axis, k: 1 })) return;
      // Second cut comes from the defender: the fight goes both ways.
      this._cineTo(camAt(5.9, 4.4, -0.4), look(0.95), 280);
      if (!await this._exchange(dT, aT, { stop, axis: axis.clone().negate(), k: 0.95, from: P.guard, def0: P.ready })) return;
      // Third cut is faster and lower: the two are closing in.
      this._cineTo(camAt(5.3, 4.1, 0.3), look(0.92), 280);
      if (!await this._exchange(aT, dT, { stop, axis, k: 0.85, sparks: 12 })) return;

      // 4 · FINAL_ATTACK — a slow coil, then the decisive blow in one beat
      this.duelState = 'FINAL_ATTACK';
      this._cineTo(camAt(5.6, 3.9, 1.0), look(0.95), 460);
      await this._poseTween(aT, P.ready, P.windup, 340);
      if (stop()) return;
      const aCav = this._cav(aT);
      if (aCav && aCav.horse) {
        await this._tween(240, (p) => {
          aCav.horse.rotation.x = -0.34 * p;
          aCav.horse.position.y = 0.04 + 0.07 * p;
        }, easeInOut);
      }
      if (stop()) return;
      this._hoofDust(aT, 1.3);
      this._bladeTrail(aT, 200);
      this._sound('strike');
      await this._strike(aT, P.windup, P.strike, 110);
      if (stop()) return;
      // The decisive contact: double dust, a wide flash and a long hit-stop.
      this._sparksBetween(aT, dT, 20);
      this._flash(this._midPoint(aT, dT), 1.9);
      this._dust(mid.clone().setY(BASE_Y), 8, 2.2);
      this._hoofDust(dT, 1.5);
      this._sound('clash');
      // The killing blow lands fast, then the world drops to 40% for a heartbeat,
      // so the eye reads the hit before the fall.
      this._shake(0.06, 340);
      this._slow(0.4);
      if (aCav && aCav.horse) this._tween(300, (p) => {
        aCav.horse.rotation.x = -0.34 * (1 - p);
        aCav.horse.position.y = 0.04 + 0.07 * (1 - p);
      }, easeInOut);
      await sleep(95);
      if (stop()) return;
      if (this.onCapture) this.onCapture(caps, att);
      this._knock(dT, axis, 0.34);
      this._knock(aT, axis, -0.06);

      // 5 · HIT_REACTION — the defender takes it late and heavy
      this.duelState = 'HIT_REACTION';
      this._cineTo(camAt(5.5, 3.7, -1.0), look(0.9), 340);
      this._sound('thud', 1);
      await Promise.all([
        this._poseTween(aT, P.strike, P.follow, 280),
        this._poseTween(dT, P.guard, P.stagger, 300),
        this._tween(300, (p) => {
          dT.g.rotation.z = 0.32 * p;
          dT.g.rotation.x = -0.14 * p;
        }, easeOut)
      ]);
      if (stop()) return;
      await sleep(120);
      // Back to normal speed before the fall, so the body drops with real weight.
      this._slow(1);
      if (stop()) return;

      // 6 · FALL — the horse goes down under the rider and the pair settles
      this.duelState = 'FALL';
      this._cineTo(camAt(6.4, 4.2, 0.4), look(0.7), 380);
      this._sound('fall');
      const fallFrom = dT.g.position.clone();
      const dCav = this._cav(dT);
      await this._tween(640, (p) => {
        this._poseMix(dT, P.stagger, P.fall, p);
        dT.g.rotation.z = 0.32 + 1.02 * p;
        dT.g.rotation.x = -0.14 - 0.12 * p;
        // Gravity, not a soft curve: the body hangs, then drops fast.
        dT.g.position.set(fallFrom.x, fallFrom.y + 0.3 * (1 - p * p), fallFrom.z);
        if (dCav && dCav.horse) {
          dCav.horse.rotation.x = 0.25 * p;
          dCav.horse.rotation.z = 0.3 * p;
        }
        this._shadowFollow(dT);
      }, (x) => x);
      if (stop()) return;
      // Ground impact: a wide dust ring, grit in the air and one small bounce.
      const dustAt = dT.g.getWorldPosition(new THREE.Vector3());
      dustAt.y = BASE_Y + 0.05;
      this._dust(dustAt, 9, 2.2);
      this._hoofDust(dT, 1.5);
      this._sparks(dustAt, 6, 0xcfc2a8);
      this._flash(dustAt, 0.9, 0xd8cbb2);
      await this._tween(140, (p) => {
        dT.g.position.y = fallFrom.y + 0.05 * Math.sin(Math.PI * p);
      }, easeOut);
      if (stop()) return;

      // 7 · CLEANUP — the captured piece leaves the scene in place
      this.duelState = 'CLEANUP';
      this._cineTo(camAt(7.6, 5.4, 1.2), look(1), 380);
      const s0 = dT.g.scale.clone();
      await this._tween(240, (p) => {
        dT.g.scale.copy(s0).multiplyScalar(1 - 0.94 * p);
        dT.g.position.y = fallFrom.y + 0.05 * Math.cos(Math.PI * 0.5 * p) - 0.02 * p;
        if (dT.shadow) dT.shadow.visible = false;
      }, easeIn);
    } catch (e) {
      // A failed effect must never keep the game locked.
    } finally {
      clearTimeout(guard);
      this.duelState = 'RETURN_TO_GAME';
      this._endDuel(aT, dT);
    }
  }


  update(snap, reset) {
    const prev = this.snap;
    this.snap = JSON.parse(JSON.stringify(snap));
    const newKeys = Object.keys(this.snap).sort().join();
    const oldKeys = prev ? Object.keys(prev).sort().join() : null;
    if (reset || !prev || newKeys !== oldKeys) {
      this.build(this.snap, this.skins);
      return;
    }
    // The staged build reads this.snap when it finishes, so a state that lands
    // mid-build is never dropped and never played twice.
    if (this._building) return;

    const movers = [];
    const caps = [];
    Object.keys(this.snap).forEach((c) => {
      this.snap[c].forEach((b, i) => {
        const a = prev[c][i];
        if (a === b) return;
        if (b === -1) caps.push({ c, i, from: a });
        else movers.push({ c, i, from: a, to: b });
      });
    });
    if (!movers.length && !caps.length) return;
    this._queue(movers, caps);
  }

  /* Moves are shown one after another on a single chain. A state update that
     arrives while a pawn is still walking replaces that pawn's queued step
     instead of starting a second chain on the same piece, so nothing jumps and
     no move is played twice. */
  _queue(movers, caps) {
    const keys = new Set(movers.map((m) => m.c + m.i));
    this._pending = this._pending.filter((it) => !it.mv || !keys.has(it.mv.c + it.mv.i));
    movers.forEach((mv) => this._pending.push({ mv }));
    if (movers.length) this._lastMover = movers[movers.length - 1];
    if (caps.length) this._pending.push({ caps: caps.slice() });
    this._drain();
  }

  async _drain() {
    if (this._draining || this.disposed) return;
    this._draining = true;
    this.busy++;
    try {
      while (this._pending.length && !this.disposed) {
        const ep = this.epoch;
        const item = this._pending.shift();
        if (item.mv) {
          const mv = item.mv;
          await this._walk(mv, A().path(mv.c, mv.from, mv.to), ep);
        } else {
          await sleep(60);
          if (ep === this.epoch) await this._duel(this._lastMover, item.caps, ep);
        }
        // A rebuild cancelled the show: the new board already holds the truth.
        if (ep !== this.epoch) { this._pending = []; break; }
      }
    } catch (e) {
      // an animation error must never break the game
    } finally {
      this._draining = false;
      this.busy--;
      if (!this.busy && this.onIdle) this.onIdle();
      if (this._pending.length && !this.disposed) this._drain();
    }
  }

  /* ---------------- rotation & lifecycle ---------------- */
  setRotation(k, animate) {
    const delta = (k - this.k + 4) % 4;
    this.k = k;
    if (!delta) return;
    const from = this.root.rotation.y;
    const to = from - (delta === 3 ? -1 : delta) * Math.PI / 2;
    if (!animate) { this.root.rotation.y = to; this.dirty = true; return; }
    this._tween(620, (p) => { this.root.rotation.y = from + (to - from) * p; }, easeInOut);
  }

  /* The player plates are DOM, not meshes, so they need the home yard's pixel
     position on the canvas. This reads the live map camera and the board's own
     rotation: a resize or a turn of the table moves the plates with the board.
     It only reads; no camera, size or rule is changed here. */
  yardAnchors() {
    const out = {};
    const L = window.Ludo;
    const cam = this.camera;
    if (!L || !cam || !this.root) return out;
    const w = this.host.clientWidth || 0;
    const h = this.host.clientHeight || 0;
    if (!w || !h) return out;
    this.root.updateMatrixWorld(true);
    cam.updateMatrixWorld(true);
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    const toPixels = (p) => {
      this.root.localToWorld(p);
      p.project(cam);
      return { x: (p.x * 0.5 + 0.5) * w, y: (-p.y * 0.5 + 0.5) * h };
    };
    out.center = toPixels(new THREE.Vector3(0, BASE_Y, 0));
    L.COLORS.forEach((c) => {
      const o = L.BASE_ORIGIN[c];
      // The centre of the home yard: where its gold crest stands.
      const cx = o[0] + 3 - 7.5, cz = o[1] + 3 - 7.5;
      out[c] = toPixels(new THREE.Vector3(cx, BASE_Y + 0.09, cz));
    });
    return out;
  }

  celebrate() {
    const L = window.Ludo;
    L.COLORS.forEach((c, i) => {
      setTimeout(() => this._burst([7.5 + Math.cos(i) * 2, 7.5 + Math.sin(i) * 2], PAL[c], 8), i * 120);
    });
  }

  dispose() {
    this._plumes?.forEach(p=>{p.removeFromParent();p.material.dispose();});
    this._powder?.dispose();
    this.castle?.dispose();
    this.disposed = true;
    Object.values(this.tokens).forEach(t => t.royal?.dispose());
    cancelAnimationFrame(this._raf);
    if (this._drawQueued) cancelAnimationFrame(this._drawQueued);
    if (this._onVis) document.removeEventListener('visibilitychange', this._onVis);
    this._pending = [];
    // A disposed board must not answer a queued sound cue or keep spark assets.
    if (this._cues) { this._cues.forEach(clearTimeout); this._cues = []; }
    if (this._sparkGeo) { this._sparkGeo.dispose(); this._sparkGeo = null; }
    if (this._sparkMats) { this._sparkMats.forEach((m) => m.dispose()); this._sparkMats.clear(); }
    if (this.ro) this.ro.disconnect();
    else window.removeEventListener('resize', this._onResize);
    this.canvas.removeEventListener('pointerup', this._onPointer);
    this.canvas.removeEventListener('pointerup', this._onPointerUpCapture, true);
    this.canvas.removeEventListener('pointercancel', this._onPointerCancel);
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    this.canvas.removeEventListener('pointermove', this._onPointerMove);
    if (this._pulseTimer) { clearTimeout(this._pulseTimer); this._pulseTimer = 0; }
    this.neonBits = [];
    this.matCache.forEach((m) => m.dispose());
    if (this.tileMat) { this.tileMat.dispose(); this.tileMat = null; }
    if (this.glowMat) this.glowMat.dispose();
    if (this.surfTex) {
      Object.keys(this.surfTex).forEach((k) => {
        this.surfTex[k].map.dispose();
        this.surfTex[k].rough.dispose();
      });
      this.surfTex = null;
    }
    if (this.craftMats) {
      Object.keys(this.craftMats).forEach((k) => this.craftMats[k].dispose());
      this.craftMats = null;
    }
    if (this.craftTex) {
      Object.keys(this.craftTex).forEach((k) => this.craftTex[k].dispose());
      this.craftTex = null;
    }
    if (this.gridTex) this.gridTex.dispose();
    // The wood and felt sets hold two textures each; the shade and AO rings are
    // single ones. Disposing them keeps a map switch from leaking GPU memory.
    if (this.woodTex) { this.woodTex.map.dispose(); this.woodTex.roughness.dispose(); this.woodTex = null; }
    if (this.feltTex) { this.feltTex.map.dispose(); this.feltTex.bump.dispose(); this.feltTex = null; }
    if (this.aoRingTex) { this.aoRingTex.dispose(); this.aoRingTex = null; }
    if (this.shadeTex) { this.shadeTex.dispose(); this.shadeTex = null; }
    if (this.gridTex) this.gridTex = null;
    if (this.envRT) this.envRT.dispose();
    [this.rtScene, this.rtBright, this.rtBlurA, this.rtBlurB].forEach((rt) => { if (rt) rt.dispose(); });
    [this.brightMat, this.blurMat, this.compositeMat].forEach((m) => { if (m) m.dispose(); });
    if (this.postQuad) this.postQuad.geometry.dispose();
    this.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    if (this.canvas) {
      this.canvas.removeEventListener(
        'webglcontextlost',
        this._cxOnContextLost
      );
      this.canvas.removeEventListener(
        'webglcontextrestored',
        this._cxOnContextRestored
      );
    }
    this.renderer.dispose();
    if (this.canvas.parentNode) this.canvas.parentNode.removeChild(this.canvas);
    this.host.classList.remove('gl-board');
  }
}

export default Board3D;