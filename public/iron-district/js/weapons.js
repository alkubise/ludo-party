import * as THREE from '/vendor/three.module.js';
import { rayCylinder } from './collision.js';

/**
 * Weapon table. Everything the firing code needs lives here: ballistics,
 * recoil, handling and the HUD label. Slots 1–5 are the quick-switch order.
 */
export const WEAPONS = {
  carbine: {
    id: 'carbine',
    slot: 1,
    short: 'MK4',
    name: 'MK4 CARBINE',
    damage: 24,
    rpm: 620,
    mag: 30,
    reserve: 240,
    spread: 0.016,
    movingSpread: 0.033,
    reloadTime: 1.9,
    range: 68,
    auto: true,
    pellets: 1,
    recoilKick: 0.35,
    shake: 0.05,
    sound: 'rifle',
    tracer: 0xffcf83
  },
  smg: {
    id: 'smg',
    slot: 2,
    short: 'V9',
    name: 'V9 SUBMACHINE',
    damage: 15,
    rpm: 920,
    mag: 34,
    reserve: 272,
    spread: 0.026,
    movingSpread: 0.042,
    reloadTime: 1.6,
    range: 44,
    auto: true,
    pellets: 1,
    recoilKick: 0.2,
    shake: 0.032,
    sound: 'smg',
    tracer: 0xffd79a
  },
  shotgun: {
    id: 'shotgun',
    slot: 3,
    short: 'BR-12',
    name: 'BR-12 BREACHER',
    damage: 12,
    rpm: 76,
    mag: 7,
    reserve: 42,
    spread: 0.05,
    movingSpread: 0.07,
    reloadTime: 2.7,
    range: 26,
    auto: false,
    pellets: 8,
    pelletSpread: 0.075,
    falloff: { start: 7, end: 22, min: 0.32 },
    recoilKick: 0.9,
    shake: 0.13,
    sound: 'shotgun',
    tracer: 0xffb066
  },
  sniper: {
    id: 'sniper',
    slot: 4,
    short: 'LR-7',
    name: 'LR-7 MARKSMAN',
    damage: 96,
    rpm: 46,
    mag: 5,
    reserve: 30,
    spread: 0.0022,
    movingSpread: 0.022,
    reloadTime: 2.9,
    range: 130,
    auto: false,
    pellets: 1,
    recoilKick: 1,
    shake: 0.16,
    sound: 'sniper',
    tracer: 0xc8e8ff
  },
  heavy: {
    id: 'heavy',
    slot: 5,
    short: 'M60',
    name: 'M60 SUPPORT',
    damage: 27,
    rpm: 680,
    mag: 80,
    reserve: 240,
    spread: 0.031,
    movingSpread: 0.052,
    reloadTime: 3.5,
    range: 62,
    auto: true,
    pellets: 1,
    recoilKick: 0.4,
    shake: 0.07,
    sound: 'heavy',
    movePenalty: 0.62,
    tracer: 0xffcf83
  }
};

export const WEAPON_ORDER = ['carbine', 'smg', 'shotgun', 'sniper', 'heavy'];

function makeGlowTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,240,190,1)');
  g.addColorStop(0.25, 'rgba(255,190,90,0.85)');
  g.addColorStop(0.6, 'rgba(255,140,40,0.25)');
  g.addColorStop(1, 'rgba(255,120,20,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Pooled tracers: one draw call each, faded over a few frames. */
export class TracerPool {
  constructor(scene, count = 16) {
    this.items = [];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    for (let i = 0; i < count; i++) {
      const mat = new THREE.LineBasicMaterial({ color: 0xffd28a, transparent: true, opacity: 0, depthWrite: false });
      const line = new THREE.Line(geo.clone(), mat);
      line.frustumCulled = false;
      line.visible = false;
      scene.add(line);
      this.items.push({ line, life: 0 });
    }
    this.cursor = 0;
  }

  spawn(from, to, color = 0xffd28a) {
    const item = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.items.length;
    const pos = item.line.geometry.attributes.position;
    pos.setXYZ(0, from.x, from.y, from.z);
    pos.setXYZ(1, to.x, to.y, to.z);
    pos.needsUpdate = true;
    item.line.material.color.setHex(color);
    item.line.material.opacity = 0.95;
    item.line.visible = true;
    item.life = 0.06;
  }

  update(dt) {
    for (const item of this.items) {
      if (!item.line.visible) continue;
      item.life -= dt;
      item.line.material.opacity = Math.max(0, item.life / 0.06) * 0.95;
      if (item.life <= 0) item.line.visible = false;
    }
  }
}

/** Pooled additive muzzle flashes. */
export class MuzzleFlashes {
  constructor(scene, count = 6) {
    this.texture = makeGlowTexture();
    this.items = [];
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.texture, color: 0xffc978, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0
      });
      const sprite = new THREE.Sprite(mat);
      sprite.scale.set(1.25, 1.25, 1.25);
      sprite.visible = false;
      scene.add(sprite);
      this.items.push({ sprite, life: 0 });
    }
    this.cursor = 0;
  }

  spawn(pos, size = 0.9) {
    const item = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.items.length;
    item.sprite.position.copy(pos);
    item.sprite.scale.set(size, size, size);
    item.sprite.material.opacity = 1;
    item.sprite.visible = true;
    item.life = 0.055;
  }

  update(dt) {
    for (const item of this.items) {
      if (!item.sprite.visible) continue;
      item.life -= dt;
      item.sprite.material.opacity = Math.max(0, item.life / 0.055);
      if (item.life <= 0) item.sprite.visible = false;
    }
  }
}

export class Weapon {
  constructor(def, opts = {}) {
    this.def = def;
    this.mag = opts.mag ?? def.mag;
    this.reserve = opts.reserve ?? def.reserve;
    this.cooldown = 0;
    this.reloadTimer = 0;
    this.recoil = 0;
    this.owned = true;
  }

  get label() { return this.def.short; }

  get reloading() { return this.reloadTimer > 0; }

  get canFire() {
    return this.mag > 0 && this.cooldown <= 0 && this.reloadTimer <= 0;
  }

  update(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.recoil = Math.max(0, this.recoil - dt * 3.5);
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const need = this.def.mag - this.mag;
        const take = Math.min(need, this.reserve);
        this.mag += take;
        this.reserve -= take;
        this.reloadTimer = 0;
        return 'reloaded';
      }
    }
    return null;
  }

  fire() {
    this.mag -= 1;
    this.cooldown = 60 / this.def.rpm;
    this.recoil = Math.min(1, this.recoil + (this.def.recoilKick ?? 0.35));
    return true;
  }

  startReload() {
    if (this.reloading || this.mag >= this.def.mag || this.reserve <= 0) return false;
    this.reloadTimer = this.def.reloadTime;
    return true;
  }

  addAmmo(n) {
    const before = this.reserve;
    this.reserve = Math.min(this.def.reserve, this.reserve + n);
    return this.reserve - before;
  }

  refill(n) {
    const before = this.reserve;
    this.reserve = Math.min(this.def.reserve, this.reserve + n);
    if (this.mag === 0) {
      const take = Math.min(this.def.mag, this.reserve);
      this.mag += take;
      this.reserve -= take;
    }
    return this.reserve - before;
  }
}

const up = new THREE.Vector3(0, 1, 0);
const right = new THREE.Vector3();
const lift = new THREE.Vector3();

/** Cone spread around a normalised direction. */
export function applySpread(dir, spread) {
  if (spread <= 0) return dir.clone();
  const a = Math.random() * Math.PI * 2;
  const r = Math.sqrt(Math.random()) * spread;
  right.set(-dir.z, 0, dir.x);
  if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
  right.normalize();
  lift.copy(dir).cross(right).normalize();
  const out = dir.clone()
    .addScaledVector(right, Math.cos(a) * r)
    .addScaledVector(lift, Math.sin(a) * r);
  return out.normalize();
}

/**
 * Hitscan: the nearest live enemy along the ray, unless a wall is closer.
 * Returns the resolved point so the caller can draw a tracer and impact.
 */
export function fireHitscan(origin, dir, { range = 70, enemies = [], collision }) {
  const wallT = collision.raycast(origin, dir, range);
  let best = wallT;
  let target = null;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.alive) continue;
    const t = rayCylinder(origin, dir, { x: e.x, y: e.y, z: e.z }, 1.8, 0.52);
    if (t !== null && t < best) { best = t; target = e; }
  }
  const clamped = Math.min(best, range);
  const point = new THREE.Vector3().copy(origin).addScaledVector(dir, clamped);
  return { target, point, distance: clamped, blocked: !target && wallT <= range };
}
