// Operation Iron District — shared configuration.
// All distances are in metres, all times in seconds.

export const PALETTE = {
  sky: 0x9db2bd,
  fog: 0xa9b7be,
  ground: 0x6d6a61,
  groundDark: 0x5d5a52,
  asphalt: 0x35383c,
  asphaltLight: 0x3d4044,
  lane: 0xc6bda6,
  curb: 0x84807a,
  sidewalk: 0x9c988e,
  sidewalkAlt: 0x928e84,
  lot: 0x7a766c,
  brick: 0x8a5344,
  brickDark: 0x6d4034,
  brickTrim: 0xa98c76,
  concrete: 0xb2aa9b,
  concreteDark: 0x8b8478,
  panel: 0x74817f,
  panelTrim: 0x5b6664,
  corrugated: 0xb6a48c,
  corrugatedDark: 0x8e7d68,
  glass: 0x2f4a55,
  glassLit: 0x8fa9ae,
  roof: 0x4a4d4f,
  roofLight: 0x5b5e60,
  metal: 0x5c6266,
  metalDark: 0x40464a,
  hazard: 0xc99a2e,
  red: 0x9c4038,
  green: 0x4f6b47,
  foliage: 0x51704a,
  foliageDark: 0x3d5a3a,
  wood: 0x8a6a49,
  woodDark: 0x6b5138,
  fabric: 0x7c7a6c,
  fabricDark: 0x5f5d52,
  white: 0xd8d5cc,
  amber: 0xe0a63a,
  navy: 0x34434d
};

export const CONFIG = {
  mapHalf: 46,
  roadHalf: 6,
  walkway: 2.6,
  player: {
    radius: 0.42,
    height: 1.82,
    walkSpeed: 5.4,
    runSpeed: 8.6,
    accel: 16,
    maxHealth: 120
  },
  enemy: {
    radius: 0.42,
    health: 60,
    speed: 3.5,
    sightRange: 34,
    attackRange: 22,
    damage: 6,
    maxAlive: 8
  },
  house: { x: 21, z: -21, w: 18, d: 15, floorHeight: 3.0 },
  camera: { height: 16.5, back: 12.5, pitchTargetY: 1.1 },
  fog: { near: 58, far: 128 }
};

export const QUALITY = {
  low: { label: 'LOW', shadows: false, pixelRatio: 1, shadowMap: 512, antialias: false, density: 0.7 },
  medium: { label: 'MEDIUM', shadows: true, pixelRatio: 1.35, shadowMap: 1024, antialias: true, density: 1 },
  high: { label: 'HIGH', shadows: true, pixelRatio: 2, shadowMap: 2048, antialias: true, density: 1.25 }
};

export function pickQuality() {
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const mem = navigator.deviceMemory || (coarse ? 4 : 8);
  if (mem <= 4) return 'medium';
  if (window.devicePixelRatio > 2.2 && !coarse) return 'high';
  return coarse ? 'medium' : 'high';
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const rand = (a, b) => a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
