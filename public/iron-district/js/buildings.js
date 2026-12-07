import * as THREE from '/vendor/three.module.js';
import { CONFIG, PALETTE, clamp } from './config.js';
import { addBox, addCyl, addPlane, mat, uniqueMat, mergeGroup } from './primitives.js';
import { furnishGroundFloor, furnishUpperFloor, buildRoofClutter } from './interior.js';

const P = PALETTE;

/* ------------------------------------------------------------------ */
/* Instanced windows shared by every procedural building               */
/* ------------------------------------------------------------------ */

export class WindowBatch {
  constructor(scene) {
    this.scene = scene;
    this.panes = [];
    this.frames = [];
  }

  add(x, y, z, w, h, rotY) {
    this.panes.push({ x, y, z, w, h, rotY });
    this.frames.push({ x, y, z, w: w + 0.16, h: h + 0.16, rotY });
  }

  build() {
    const geo = new THREE.PlaneGeometry(1, 1);
    const glass = new THREE.MeshLambertMaterial({
      color: P.glass, emissive: 0x101f26, emissiveIntensity: 0.35
    });
    const frame = new THREE.MeshLambertMaterial({ color: 0x2c3234 });

    const off = (rotY) => {
      const s = 0.045;
      if (Math.abs(rotY) < 0.01) return [0, s];
      if (Math.abs(rotY - Math.PI) < 0.01) return [0, -s];
      if (rotY > 0) return [s, 0];
      return [-s, 0];
    };

    const make = (items, material, order) => {
      if (!items.length) return null;
      const mesh = new THREE.InstancedMesh(geo, material, items.length);
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const pos = new THREE.Vector3();
      const scl = new THREE.Vector3();
      const euler = new THREE.Euler();
      items.forEach((it, i) => {
        const [ox, oz] = off(it.rotY);
        euler.set(0, it.rotY, 0);
        q.setFromEuler(euler);
        pos.set(it.x + ox, it.y, it.z + oz);
        scl.set(it.w, it.h, 1);
        m.compose(pos, q, scl);
        mesh.setMatrixAt(i, m);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      this.scene.add(mesh);
      return mesh;
    };

    make(this.frames, frame, 1);
    make(this.panes, glass, 2);
  }
}

/* ------------------------------------------------------------------ */
/* Procedural facades for the seven non-enterable buildings            */
/* ------------------------------------------------------------------ */

const STYLES = {
  brick: { body: P.brick, trim: P.brickTrim, accent: P.brickDark, win: [1.05, 1.25] },
  concrete: { body: P.concrete, trim: P.concreteDark, accent: 0x9c9588, win: [1.15, 1.2] },
  panel: { body: P.panel, trim: P.panelTrim, accent: 0x8b9694, win: [1.0, 1.15] },
  glass: { body: 0x53605f, trim: 0x333c3c, accent: 0x7f8d8a, win: [1.9, 1.55] },
  corrugated: { body: P.corrugated, trim: P.corrugatedDark, accent: 0x9c8c76, win: [0.85, 0.9] },
  shop: { body: P.brick, trim: P.brickTrim, accent: 0x3c4a46, win: [1.5, 1.35] }
};

function facadeWindows(windows, x, z, w, d, floors, style, h) {
  const s = STYLES[style];
  const [ww, wh] = s.win;
  for (let f = 0; f < floors; f++) {
    const y = 1.75 + f * 3.1;
    if (y + wh / 2 > h - 0.4) continue;
    const spacing = style === 'glass' ? 2.35 : 2.9;
    const nx = Math.max(1, Math.floor((w - 1.8) / spacing));
    const nz = Math.max(1, Math.floor((d - 1.8) / spacing));
    for (let i = 0; i < nx; i++) {
      const px = x - w / 2 + 1.1 + (i + 0.5) * ((w - 2.2) / nx);
      windows.add(px, y, z + d / 2, ww, wh, 0);
      windows.add(px, y, z - d / 2, ww, wh, Math.PI);
    }
    for (let i = 0; i < nz; i++) {
      const pz = z - d / 2 + 1.1 + (i + 0.5) * ((d - 2.2) / nz);
      windows.add(x + w / 2, y, pz, ww, wh, Math.PI / 2);
      windows.add(x - w / 2, y, pz, ww, wh, -Math.PI / 2);
    }
  }
}

export function makeBuilding(scene, collision, windows, opts) {
  const { x, z, w, d, h, style = 'brick' } = opts;
  const s = STYLES[style] || STYLES.brick;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);

  addBox(g, 0, h / 2, 0, w, h, d, mat(s.body));
  collision.addBox({ x, z, w, d, h, tag: 'wall' });

  // Plinth + parapet + roof slab give every mass a believable base and top.
  addBox(g, 0, 0.24, 0, w + 0.18, 0.48, d + 0.18, mat(P.concreteDark));
  addBox(g, 0, h - 0.18, 0, w + 0.3, 0.36, d + 0.3, mat(s.trim));
  addBox(g, 0, h + 0.04, 0, w - 0.15, 0.12, d - 0.15, mat(P.roof));
  const parapet = 0.42;
  addBox(g, 0, h + parapet / 2, d / 2 - 0.15, w, parapet, 0.3, mat(P.roofLight));
  addBox(g, 0, h + parapet / 2, -d / 2 + 0.15, w, parapet, 0.3, mat(P.roofLight));
  addBox(g, w / 2 - 0.15, h + parapet / 2, 0, 0.3, parapet, d, mat(P.roofLight));
  addBox(g, -w / 2 + 0.15, h + parapet / 2, 0, 0.3, parapet, d, mat(P.roofLight));

  const floors = Math.max(1, Math.round(h / 3.1));
  facadeWindows(windows, x, z, w, d, floors, style, h);

  // Style-specific architecture.
  if (style === 'brick') {
    for (let f = 1; f < floors; f++) {
      addBox(g, 0, f * 3.1, 0, w + 0.1, 0.12, d + 0.1, mat(P.brickDark));
    }
    // Stair tower silhouette.
    const tw = 3.4, th = h + 2.2;
    addBox(g, w / 2 - tw / 2 + 0.4, th / 2, -d / 2 + tw / 2 - 0.3, tw, th, tw, mat(P.brickDark));
    addBox(g, w / 2 - tw / 2 + 0.4, th + 0.1, -d / 2 + tw / 2 - 0.3, tw + 0.3, 0.22, tw + 0.3, mat(P.roof));
    windows.add(x + w / 2 - tw / 2 + 0.4, th - 1.6, z - d / 2 + tw / 2 - 0.3 + tw / 2, 0.8, 1.1, 0);
    // Entrance canopy + door.
    const dz = d / 2 + 0.02;
    addBox(g, 0, 2.45, dz, 3.2, 0.22, 1.1, mat(s.trim));
    addBox(g, 0, 1.12, dz + 0.04, 1.5, 2.24, 0.12, mat(0x2c3335));
  } else if (style === 'concrete') {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      addBox(g, sx * (w / 2 - 0.25), h / 2, sz * (d / 2 - 0.25), 0.6, h, 0.6, mat(P.concreteDark));
    }
    for (let f = 1; f < floors; f++) addBox(g, 0, f * 3.1, 0, w + 0.08, 0.1, d + 0.08, mat(P.concreteDark));
  } else if (style === 'panel') {
    for (let i = 0; i < 4; i++) {
      addBox(g, -w / 2 + 1.4 + i * ((w - 2.8) / 3), h / 2, d / 2 + 0.05, 0.55, h, 0.1, mat(s.accent));
    }
    // Balconies.
    for (let f = 1; f < Math.min(floors, 4); f++) {
      const y = f * 3.1;
      addBox(g, -w / 4, y, d / 2 + 0.55, 3.2, 0.16, 1.1, mat(P.concreteDark));
      addBox(g, -w / 4, y + 0.52, d / 2 + 1.05, 3.2, 1.0, 0.08, mat(0x59646a, { transparent: true, opacity: 0.55 }));
    }
  } else if (style === 'glass') {
    for (let f = 1; f < floors; f++) addBox(g, 0, f * 3.1 + 0.6, 0, w + 0.16, 0.55, d + 0.16, mat(s.trim));
    for (const sx of [-1, 1]) {
      addBox(g, sx * (w / 2 + 0.02), h / 2, 0, 0.16, h, 0.5, mat(s.accent));
    }
    addBox(g, 0, h + 0.5, 0, w * 0.5, 1.0, d * 0.5, mat(P.panelTrim));
  } else if (style === 'corrugated') {
    for (let i = 0; i < 9; i++) {
      const px = -w / 2 + 1.0 + i * ((w - 2) / 8);
      addBox(g, px, h / 2, d / 2 + 0.05, 0.16, h - 0.5, 0.1, mat(s.accent));
    }
    // Roll-up loading door.
    addBox(g, w / 4, 2.1, d / 2 + 0.08, 4.2, 4.2, 0.14, mat(0x6e6a60));
    for (let i = 0; i < 6; i++) addBox(g, w / 4, 0.4 + i * 0.72, d / 2 + 0.17, 4.0, 0.08, 0.04, mat(0x514e46));
    // Roof monitor for a longer industrial profile.
    addBox(g, 0, h + 0.9, -d / 6, w * 0.55, 1.4, d * 0.5, mat(s.accent));
    addBox(g, 0, h + 1.65, -d / 6, w * 0.58, 0.18, d * 0.55, mat(P.roof));
  } else if (style === 'shop') {
    // Storefront glazing.
    addBox(g, 0, 1.4, d / 2 + 0.03, w - 1.6, 2.4, 0.08, mat(0x2c414a, { transparent: true, opacity: 0.75 }));
    for (let i = 0; i < 3; i++) addBox(g, -w / 2 + 1.5 + i * ((w - 3) / 2), 1.4, d / 2 + 0.1, 0.1, 2.4, 0.1, mat(P.metalDark));
    // Striped awning.
    const aw = w - 0.8;
    addBox(g, 0, 3.05, d / 2 + 0.65, aw, 0.12, 1.3, mat(0xb2473c), { rotX: 0.12 });
    for (let i = 0; i < 5; i++) {
      addBox(g, -aw / 2 + 0.4 + i * (aw / 5), 3.09, d / 2 + 0.65, aw / 10, 0.13, 1.31, mat(0xe0d6c2), { rotX: 0.12 });
    }
    addBox(g, 0, 3.75, d / 2 + 0.15, 4.4, 0.9, 0.18, mat(0x2f3b3d));
    addBox(g, 0, 3.75, d / 2 + 0.26, 3.8, 0.5, 0.06, mat(0xd8a94a));
  }

  if (style !== 'shop') {
    // A recessed doorway for every other facade type.
    addBox(g, 0, 1.1, d / 2 + 0.03, 1.4, 2.2, 0.08, mat(0x2a3032));
  }

  // Roof plant: AC boxes, vents and a tank on the taller roofs.
  const roofY = h + 0.1;
  for (let i = 0; i < 2; i++) {
    const ax = (i === 0 ? -1 : 1) * (w * 0.22);
    const az = (i === 0 ? 1 : -1) * (d * 0.2);
    addBox(g, ax, roofY + 0.55, az, 1.5, 1.1, 1.3, mat(0xbdb9ae));
    addBox(g, ax, roofY + 1.12, az, 1.56, 0.06, 1.36, mat(P.metal));
    addCyl(g, ax, roofY + 1.18, az, 0.34, 0.34, 0.03, mat(0x555b5e), 12);
  }
  addCyl(g, w * 0.3, roofY + 0.7, -d * 0.3, 0.09, 0.09, 1.4, mat(P.metal), 8);
  addCyl(g, w * 0.3, roofY + 1.43, -d * 0.3, 0.22, 0.22, 0.07, mat(P.metalDark), 10);
  if (h > 9) {
    addCyl(g, -w * 0.25, roofY + 0.55, -d * 0.3, 0.8, 0.8, 1.1, mat(0x8f9a9c), 14);
    for (const dx of [-0.5, 0.5]) for (const dz of [-0.5, 0.5]) {
      addCyl(g, -w * 0.25 + dx, roofY + 0.25, -d * 0.3 + dz, 0.05, 0.05, 0.5, mat(P.metalDark), 6);
    }
  }

  return g;
}

/* ------------------------------------------------------------------ */
/* The enterable house                                                 */
/* ------------------------------------------------------------------ */

const HX = CONFIG.house.x;
const HZ = CONFIG.house.z;
const HX0 = HX - 9, HX1 = HX + 9;
const HZ0 = HZ - 7.5, HZ1 = HZ + 7.5;
const FH = 3;

function buildWall({
  parent, collision, level, axis, at, from, to, baseY, height,
  thickness = 0.3, material, glassMaterial, frameMaterial,
  openings = [], fade = null, tag = 'wall'
}) {
  const put = (a, b, y0, y1, collide = true) => {
    if (b - a < 0.03 || y1 - y0 < 0.03) return null;
    const mid = (a + b) / 2;
    const x = axis === 'x' ? mid : at;
    const z = axis === 'x' ? at : mid;
    const w = axis === 'x' ? b - a : thickness;
    const d = axis === 'x' ? thickness : b - a;
    const mesh = addBox(parent, x, (y0 + y1) / 2, z, w, y1 - y0, d, material);
    if (fade) fade.materials.add(material);
    if (collide) collision.addBox({ x, z, w, d, h: y1 - y0, baseY: y0, levels: [level], tag });
    return mesh;
  };

  const glass = (a, b, y0, y1) => {
    const mid = (a + b) / 2;
    const x = axis === 'x' ? mid : at;
    const z = axis === 'x' ? at : mid;
    const w = axis === 'x' ? Math.max(0.1, b - a - 0.1) : 0.06;
    const d = axis === 'x' ? 0.06 : Math.max(0.1, b - a - 0.1);
    addBox(parent, x, (y0 + y1) / 2, z, w, y1 - y0 - 0.1, d, glassMaterial, { castShadow: false });
    if (fade) fade.materials.add(glassMaterial);

    // Frame: jambs, head and a centre mullion.
    const bar = (aa, bb, yy0, yy1) => {
      const mm = (aa + bb) / 2;
      const bx = axis === 'x' ? mm : at;
      const bz = axis === 'x' ? at : mm;
      const bw = axis === 'x' ? Math.max(0.05, bb - aa) : thickness * 0.55;
      const bd = axis === 'x' ? thickness * 0.55 : Math.max(0.05, bb - aa);
      const m = addBox(parent, bx, (yy0 + yy1) / 2, bz, bw, yy1 - yy0, bd, frameMaterial, { castShadow: false });
      if (fade) fade.materials.add(frameMaterial);
      return m;
    };
    bar(a, a + 0.07, y0, y1);
    bar(b - 0.07, b, y0, y1);
    bar(a, b, y1 - 0.06, y1);
    bar(a, b, y0, y0 + 0.06);
    const midBar = (a + b) / 2;
    bar(midBar - 0.035, midBar + 0.035, y0, y1);

    // A window is an opening you can see through, never one you can walk through.
    const cx = axis === 'x' ? mid : at;
    const cz = axis === 'x' ? at : mid;
    collision.addBox({
      x: cx, z: cz,
      w: axis === 'x' ? b - a : thickness,
      d: axis === 'x' ? thickness : b - a,
      h: height, baseY, levels: [level], tag: 'window'
    });
  };

  // Openings must be processed left-to-right or a later segment walls over an
  // earlier door. Sort a copy so callers can declare them in any order.
  const ordered = openings.slice().sort((a, b) => a.from - b.from);
  let cursor = from;
  for (const op of ordered) {
    if (op.from > cursor) put(cursor, op.from, baseY, baseY + height);
    const sill = op.sill ?? 0;
    const top = op.top ?? height;
    if (sill > 0) {
      put(op.from, op.to, baseY, baseY + sill, false);
      if (top < height) put(op.from, op.to, baseY + top, baseY + height, false);
      glass(op.from, op.to, baseY + sill, baseY + top);
    } else if (top < height) {
      put(op.from, op.to, baseY + top, baseY + height);
    }
    cursor = op.to;
  }
  if (cursor < to) put(cursor, to, baseY, baseY + height);
}

function slabPiece(group, x0, x1, z0, z1, topY, thickness, material) {
  if (x1 - x0 < 0.02 || z1 - z0 < 0.02) return;
  addBox(group, (x0 + x1) / 2, topY - thickness / 2, (z0 + z1) / 2,
    x1 - x0, thickness, z1 - z0, material);
}

export class House {
  constructor(scene, collision) {
    this.scene = scene;
    this.collision = collision;
    this.x = HX;
    this.z = HZ;
    this.w = 18;
    this.d = 15;
    this.floorHeight = FH;
    this.fades = [];
    this.inside = false;

    this.root = new THREE.Group();
    scene.add(this.root);
    this.l0 = new THREE.Group();
    this.l1 = new THREE.Group();
    this.roof = new THREE.Group();
    this.root.add(this.l0, this.l1, this.roof);

    this.buildGroundFloor();
    this.buildUpperFloor();
    this.buildRoof();

    mergeGroup(this.l0);
    mergeGroup(this.l1);
    mergeGroup(this.roof);
  }

  contains(x, z, pad = 0) {
    return Math.abs(x - HX) < 9 + pad && Math.abs(z - HZ) < 7.5 + pad;
  }

  /** Stair-aware ground sampler. Level only changes while on a staircase. */
  sampleGround(x, z, level) {
    const lx = x - HX, lz = z - HZ;
    if (lx > -1.2 && lx < 2.6 && lz > -5.9 && lz < -1.4) {
      const t = clamp((-1.4 - lz) / 4.5, 0, 1);
      return { y: t * FH, level: t > 0.6 ? 1 : 0 };
    }
    if (lx > 3.9 && lx < 8.5 && lz > 1.0 && lz < 3.0) {
      const t = clamp((8.5 - lx) / 4.6, 0, 1);
      return { y: FH + t * FH, level: t > 0.6 ? 2 : 1 };
    }
    return { y: level * FH, level };
  }

  addExteriorWall(level, group, axis, at, from, to, baseY, openings, normal) {
    const wallMat = uniqueMat(P.brick);
    const glassMat = uniqueMat(P.glass, { transparent: true, opacity: 0.55 });
    glassMat.userData.baseOpacity = 0.55;
    const frameMat = uniqueMat(0xd2cec1);
    const fade = { level, nx: normal[0], nz: normal[1], materials: new Set([wallMat, glassMat, frameMat]), current: 1 };
    this.fades.push(fade);
    buildWall({
      parent: group, collision: this.collision, level, axis, at, from, to,
      baseY, height: FH, thickness: 0.4, material: wallMat,
      glassMaterial: glassMat, frameMaterial: frameMat, openings, fade
    });
  }

  buildGroundFloor() {
    const g = this.l0;

    // Floor finish.
    addPlane(g, HX, 0.022, HZ, 17.4, 14.4, mat(0x8b7358));
    addPlane(g, HX + 4.0, 0.028, HZ - 2.0, 5.4, 3.4, mat(0x8f9188));   // bathroom tiles
    addPlane(g, HX + 6.3, 0.028, HZ + 4.6, 3.6, 4.6, mat(0x8e8d80));   // kitchen tiles

    this.addExteriorWall(0, g, 'x', HZ1, HX0, HX1, 0, [
      { from: HX - 0.9, to: HX + 1.1, sill: 0, top: 2.25 },
      { from: HX - 7.8, to: HX - 5.6, sill: 0.95, top: 2.2 },
      { from: HX + 4.2, to: HX + 6.4, sill: 0.95, top: 2.2 }
    ], [0, 1]);

    this.addExteriorWall(0, g, 'x', HZ0, HX0, HX1, 0, [
      { from: HX - 7.6, to: HX - 5.4, sill: 0.95, top: 2.2 },
      { from: HX + 4.0, to: HX + 6.0, sill: 0.95, top: 2.2 }
    ], [0, -1]);

    this.addExteriorWall(0, g, 'z', HX0, HZ0, HZ1, 0, [
      { from: HZ - 5.4, to: HZ - 3.4, sill: 0.95, top: 2.2 },
      { from: HZ + 2.0, to: HZ + 4.0, sill: 0.95, top: 2.2 }
    ], [-1, 0]);

    this.addExteriorWall(0, g, 'z', HX1, HZ0, HZ1, 0, [
      { from: HZ - 4.6, to: HZ - 2.8, sill: 0.95, top: 2.2 },
      { from: HZ + 2.2, to: HZ + 4.2, sill: 0.95, top: 2.2 }
    ], [1, 0]);

    // Interior partitions. Doorways are real gaps; the header above stays.
    const inner = uniqueMat(0xa8a296);
    const trim = uniqueMat(0xd6d0c2);

    // Corridor / bedroom + living divider.
    buildWall({
      parent: g, collision: this.collision, level: 0, axis: 'z', at: HX - 1.2,
      from: HZ0 + 0.2, to: HZ1 - 0.2, baseY: 0, height: FH, thickness: 0.22,
      material: inner, glassMaterial: inner, frameMaterial: trim,
      openings: [
        { from: HZ - 1.2, to: HZ + 0.1, sill: 0, top: 2.1 },
        { from: HZ + 2.6, to: HZ + 4.6, sill: 0, top: 2.4 }
      ]
    });

    // Corridor / kitchen + bathroom divider.
    buildWall({
      parent: g, collision: this.collision, level: 0, axis: 'z', at: HX + 2.6,
      from: HZ0 + 0.2, to: HZ1 - 0.2, baseY: 0, height: FH, thickness: 0.22,
      material: inner, glassMaterial: inner, frameMaterial: trim,
      openings: [
        { from: HZ - 0.8, to: HZ + 0.7, sill: 0, top: 2.1 },
        { from: HZ + 4.2, to: HZ + 6.2, sill: 0, top: 2.4 }
      ]
    });

    // Living / bedroom divider.
    buildWall({
      parent: g, collision: this.collision, level: 0, axis: 'x', at: HZ + 0.6,
      from: HX0 + 0.2, to: HX - 1.3, baseY: 0, height: FH, thickness: 0.22,
      material: inner, glassMaterial: inner, frameMaterial: trim
    });

    // Kitchen / bathroom divider.
    buildWall({
      parent: g, collision: this.collision, level: 0, axis: 'x', at: HZ + 1.4,
      from: HX + 2.7, to: HX1 - 0.2, baseY: 0, height: FH, thickness: 0.22,
      material: inner, glassMaterial: inner, frameMaterial: trim
    });

    // Bathroom / storage divider.
    buildWall({
      parent: g, collision: this.collision, level: 0, axis: 'x', at: HZ - 2.2,
      from: HX + 2.7, to: HX1 - 0.2, baseY: 0, height: FH, thickness: 0.22,
      material: inner, glassMaterial: inner, frameMaterial: trim,
      openings: [{ from: HX + 6.2, to: HX + 7.2, sill: 0, top: 2.0 }]
    });

    this.buildStairsFloor0(g);
    furnishGroundFloor(g, this.collision, HX, HZ);

    // Exterior plinth + stoop.
    addBox(g, HX, 0.16, HZ1 + 0.28, 18.6, 0.32, 1.2, mat(P.concreteDark));
    addBox(g, HX + 0.1, 0.07, HZ1 + 1.0, 2.6, 0.14, 1.2, mat(P.concrete));
    this.collision.addBox({ x: HX + 0.1, z: HZ1 + 1.0, w: 2.6, d: 1.2, h: 0.14, tag: 'decor' });
  }

  buildStairsFloor0(group) {
    const steps = 20;
    const run = 4.5, rise = FH;
    for (let i = 0; i < steps; i++) {
      const h = ((i + 1) / steps) * rise;
      const z = HZ - 1.4 - (i + 0.5) * (run / steps);
      addBox(group, HX + 0.7, h / 2, z, 3.8, h, run / steps + 0.02, mat(0x8f8779));
      addBox(group, HX + 0.7, h + 0.01, z - run / steps / 2 + 0.02, 3.8, 0.02, 0.05, mat(0xd6cfbf), { castShadow: false });
    }
    // Handrail on the wall side.
    addBox(group, HX - 1.15, FH / 2 + 0.95, HZ - 3.65, 0.06, 0.06, 5.5,
      mat(P.metalDark), { rotX: Math.atan2(rise, run) });
    for (let i = 0; i < 5; i++) {
      const z = HZ - 1.7 - i * 1.05;
      const y = ((z - (HZ - 1.4)) / -run) * rise;
      addBox(group, HX - 1.15, y + 0.45, z, 0.05, 0.9, 0.05, mat(P.metalDark));
    }
  }

  buildUpperFloor() {
    const g = this.l1;

    // Slab with the stairwell hole cut through it.
    const holeX0 = HX - 1.35, holeX1 = HX + 2.75;
    const holeZ0 = HZ - 5.95, holeZ1 = HZ - 1.35;
    slabPiece(g, HX0, HX1, holeZ1, HZ1, FH, 0.26, mat(0x7d6a51));
    slabPiece(g, HX0, HX1, HZ0, holeZ0, FH, 0.26, mat(0x7d6a51));
    slabPiece(g, HX0, holeX0, holeZ0, holeZ1, FH, 0.26, mat(0x7d6a51));
    slabPiece(g, holeX1, HX1, holeZ0, holeZ1, FH, 0.26, mat(0x7d6a51));

    // Upper exterior walls.
    this.addExteriorWall(1, g, 'x', HZ1, HX0, HX1, FH, [
      { from: HX - 7.6, to: HX - 5.4, sill: 0.95, top: 2.2 },
      { from: HX - 2.4, to: HX - 0.2, sill: 0.95, top: 2.2 },
      { from: HX + 4.4, to: HX + 6.6, sill: 0.95, top: 2.2 }
    ], [0, 1]);

    this.addExteriorWall(1, g, 'x', HZ0, HX0, HX1, FH, [
      { from: HX - 7.4, to: HX - 5.2, sill: 0.95, top: 2.2 },
      { from: HX + 1.2, to: HX + 3.4, sill: 0.95, top: 2.2 },
      { from: HX + 5.2, to: HX + 7.0, sill: 0.95, top: 2.2 }
    ], [0, -1]);

    this.addExteriorWall(1, g, 'z', HX0, HZ0, HZ1, FH, [
      { from: HZ - 5.2, to: HZ - 3.2, sill: 0.95, top: 2.2 },
      { from: HZ + 2.4, to: HZ + 4.6, sill: 0.95, top: 2.2 }
    ], [-1, 0]);

    this.addExteriorWall(1, g, 'z', HX1, HZ0, HZ1, FH, [
      { from: HZ - 5.0, to: HZ - 3.0, sill: 0.95, top: 2.2 },
      { from: HZ + 0.2, to: HZ + 2.2, sill: 0.95, top: 2.2 }
    ], [1, 0]);

    // Loft partition making a sleeping corner.
    buildWall({
      parent: g, collision: this.collision, level: 1, axis: 'x', at: HZ + 4.0,
      from: HX0 + 0.2, to: HX - 4.0, baseY: FH, height: FH, thickness: 0.2,
      material: uniqueMat(0xa8a296), glassMaterial: mat(0xa8a296), frameMaterial: mat(0xd6d0c2)
    });

    // Stair head opening trim.
    addBox(g, HX + 0.7, FH + 0.02, HZ - 1.4, 3.9, 0.05, 0.12, mat(P.metalDark), { castShadow: false });
    addBox(g, HX + 0.7, FH + 0.02, HZ - 5.9, 3.9, 0.05, 0.12, mat(P.metalDark), { castShadow: false });

    this.buildStairsFloor1(g);
    furnishUpperFloor(g, this.collision, HX, HZ);
  }

  buildStairsFloor1(group) {
    const steps = 20;
    const run = 4.6, rise = FH;
    const z0 = HZ + 1.0, z1 = HZ + 3.0;
    for (let i = 0; i < steps; i++) {
      const h = ((i + 1) / steps) * rise;
      const x = HX + 8.5 - (i + 0.5) * (run / steps);
      addBox(group, x, FH + h / 2, HZ + 2.0, run / steps + 0.02, h, 2.0, mat(0x8f8779));
      addBox(group, x, FH + h + 0.01, HZ + 2.0, 0.05, 0.02, 2.0, mat(0xd6cfbf), { castShadow: false });
    }
    addBox(group, HX + 6.2, FH + FH / 2 + 0.95, z0 + 0.02, 5.4, 0.06, 0.06,
      mat(P.metalDark), { rotZ: -Math.atan2(rise, run) });
    addBox(group, HX + 6.2, FH + FH / 2 + 0.95, z1 - 0.02, 5.4, 0.06, 0.06,
      mat(P.metalDark), { rotZ: -Math.atan2(rise, run) });
  }

  buildRoof() {
    const g = this.roof;
    const top = FH * 2;

    // Roof slab with the stair access hole.
    const holeX0 = HX + 3.7, holeX1 = HX + 8.7;
    const holeZ0 = HZ + 0.95, holeZ1 = HZ + 3.05;
    slabPiece(g, HX0, HX1, HZ0, holeZ0, top, 0.3, mat(0x595c5e));
    slabPiece(g, HX0, holeX0, holeZ0, holeZ1, top, 0.3, mat(0x595c5e));
    slabPiece(g, holeX1, HX1, holeZ0, holeZ1, top, 0.3, mat(0x595c5e));
    slabPiece(g, HX0, HX1, holeZ1, HZ1, top, 0.3, mat(0x595c5e));

    // Parapet — a walkable roof needs an edge you cannot fall over.
    const ph = 0.5, pt = 0.3;
    const addParapet = (x, z, w, d) => {
      addBox(g, x, top + ph / 2, z, w, ph, d, mat(0x9a9488));
      addBox(g, x, top + ph + 0.03, z, w + 0.1, 0.07, d + 0.1, mat(P.concrete));
      this.collision.addBox({ x, z, w, d, h: ph + 0.1, baseY: top, levels: [2], tag: 'parapet' });
    };
    addParapet(HX, HZ1 - 0.15, 18.2, pt);
    addParapet(HX, HZ0 + 0.15, 18.2, pt);
    addParapet(HX0 + 0.15, HZ, pt, 15);
    addParapet(HX1 - 0.15, HZ, pt, 15);

    // Roof access curb around the stair head (east side only, so the stair
    // remains walkable from the loft side).
    addBox(g, holeX1, top + 0.12, (holeZ0 + holeZ1) / 2, 0.18, 0.24, holeZ1 - holeZ0, mat(P.metalDark));
    addBox(g, (holeX0 + holeX1) / 2, top + 0.12, holeZ0, holeX1 - holeX0, 0.24, 0.18, mat(P.metalDark));
    addBox(g, (holeX0 + holeX1) / 2, top + 0.12, holeZ1, holeX1 - holeX0, 0.24, 0.18, mat(P.metalDark));

    // Rooftop door hood + light.
    addBox(g, HX + 0.7, top + 1.0, HZ - 2.6, 1.6, 0.12, 1.2, mat(P.metalDark));
    addCyl(g, HX + 0.7, top + 0.4, HZ - 3.0, 0.06, 0.06, 0.8, mat(P.metalDark), 6);

    buildRoofClutter(g, this.collision, HX, HZ);
  }

  /**
   * The cutaway. Inside the footprint, every storey above the player is hidden
   * in one frame; exterior walls that stand between the camera and the active
   * floor fade instead of vanishing, so the shell still reads as a building.
   */
  updateCutaway(player, camera) {
    const inside = this.contains(player.x, player.z, 0.2);
    this.inside = inside;
    const lvl = player.level;

    this.l1.visible = !inside || lvl >= 1;
    this.roof.visible = !inside || lvl >= 2;

    const camDx = camera.position.x - player.x;
    const camDz = camera.position.z - player.z;
    for (const fade of this.fades) {
      const active = inside && lvl === fade.level;
      const facing = camDx * fade.nx + camDz * fade.nz > 0;
      const target = active && facing ? 0.16 : 1;
      if (Math.abs(fade.current - target) < 0.01) continue;
      fade.current = target;
      const hidden = target < 1;
      for (const m of fade.materials) {
        const base = m.userData.baseOpacity ?? 1;
        m.transparent = hidden || base < 1;
        m.opacity = base * target;
        m.depthWrite = !hidden;
        m.needsUpdate = true;
      }
    }
  }
}
