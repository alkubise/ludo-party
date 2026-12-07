import * as THREE from '/vendor/three.module.js';
import { PALETTE } from './config.js';
import { addBox, addCyl, addPlane, mat, mergeGroup } from './primitives.js';

const P = PALETTE;

const CAR_COLORS = [0x8c3b32, 0x2f4756, 0xb7b2a4, 0x3d4a3a, 0x7a6a4f, 0x4a4a52];

function group(scene, x, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  scene.add(g);
  return g;
}

export function makeCar(scene, collision, x, z, rotY = 0, colorIndex = 0) {
  const g = group(scene, x, z, rotY);
  const body = mat(CAR_COLORS[colorIndex % CAR_COLORS.length]);
  addBox(g, 0, 0.52, 0, 1.85, 0.62, 4.15, body);
  addBox(g, 0, 0.9, -0.15, 1.7, 0.5, 2.15, body);
  addBox(g, 0, 1.02, 0.9, 1.55, 0.42, 0.12, mat(0x22343c, { transparent: true, opacity: 0.85 }));
  addBox(g, 0, 1.02, -1.2, 1.55, 0.42, 0.1, mat(0x22343c, { transparent: true, opacity: 0.85 }));
  for (const sx of [-0.86, 0.86]) {
    addBox(g, sx, 1.02, -0.15, 0.06, 0.4, 1.9, mat(0x22343c, { transparent: true, opacity: 0.7 }));
    addBox(g, sx * 0.98, 0.58, 0.05, 0.06, 0.1, 2.5, mat(P.metalDark));
  }
  // Wheels
  for (const sx of [-0.92, 0.92]) {
    for (const sz of [-1.35, 1.35]) {
      const w = addCyl(g, sx, 0.34, sz, 0.34, 0.34, 0.22, mat(0x1c1f20), 10);
      w.rotation.z = Math.PI / 2;
      const hub = addCyl(g, sx * 1.02, 0.34, sz, 0.16, 0.16, 0.24, mat(0x9a9a92), 8);
      hub.rotation.z = Math.PI / 2;
    }
  }
  // Lights
  addBox(g, -0.6, 0.6, 2.08, 0.35, 0.16, 0.04, mat(0xe8d9a8, { emissive: 0x6b5f36, emissiveIntensity: 0.4 }));
  addBox(g, 0.6, 0.6, 2.08, 0.35, 0.16, 0.04, mat(0xe8d9a8, { emissive: 0x6b5f36, emissiveIntensity: 0.4 }));
  addBox(g, -0.6, 0.6, -2.08, 0.35, 0.14, 0.04, mat(0x7d2822));
  addBox(g, 0.6, 0.6, -2.08, 0.35, 0.14, 0.04, mat(0x7d2822));

  collision.addBox({ x, z, w: 4.3, d: 2.0, h: 1.45, tag: 'prop', rotY });
  return mergeGroup(g);
}

export function makeBarrier(scene, collision, x, z, rotY = 0) {
  const g = group(scene, x, z, rotY);
  addBox(g, 0, 0.2, 0, 2.4, 0.4, 0.85, mat(P.concrete));
  addBox(g, 0, 0.62, 0, 2.4, 0.44, 0.38, mat(P.concreteDark));
  for (let i = 0; i < 3; i++) {
    addBox(g, -0.8 + i * 0.8, 0.62, 0.2, 0.4, 0.44, 0.02, mat(P.hazard));
  }
  collision.addBox({ x, z, w: 2.4, d: 0.9, h: 0.86, tag: 'prop', rotY });
  return mergeGroup(g);
}

export function makeCrate(scene, collision, x, z, size = 1, y = 0, rotY = 0) {
  const g = group(scene, x, z, rotY);
  addBox(g, 0, y + size / 2, 0, size, size, size, mat(P.wood));
  addBox(g, 0, y + size / 2, 0, size + 0.02, 0.09, size + 0.02, mat(P.woodDark));
  for (const s of [-1, 1]) {
    addBox(g, s * size / 2, y + size / 2, 0, 0.05, size * 0.94, 0.12, mat(P.woodDark));
    addBox(g, 0, y + size / 2, s * size / 2, 0.12, size * 0.94, 0.05, mat(P.woodDark));
  }
  addBox(g, 0, y + size + 0.02, 0, size * 0.62, 0.04, 0.1, mat(P.hazard));
  collision.addBox({ x, z, w: size, d: size, h: size + y, tag: 'prop', rotY });
  return mergeGroup(g);
}

export function makeCrateStack(scene, collision, x, z, rotY = 0) {
  makeCrate(scene, collision, x, z, 1.05, 0, rotY);
  makeCrate(scene, collision, x + 0.7, z + 0.75, 0.85, 0, rotY);
  makeCrate(scene, collision, x - 0.1, z + 0.45, 0.8, 1.05, rotY);
}

export function makeDumpster(scene, collision, x, z, rotY = 0) {
  const g = group(scene, x, z, rotY);
  addBox(g, 0, 0.72, 0, 2.1, 1.15, 1.25, mat(0x3f5a4c));
  addBox(g, 0, 1.33, 0, 2.16, 0.1, 1.3, mat(0x2f4438));
  addBox(g, 0, 1.38, -0.1, 2.02, 0.06, 1.1, mat(0x33493d));
  for (const sx of [-0.85, 0.85]) for (const sz of [-0.5, 0.5]) {
    const w = addCyl(g, sx, 0.14, sz, 0.14, 0.14, 0.1, mat(0x1e2223), 8);
    w.rotation.z = Math.PI / 2;
  }
  collision.addBox({ x, z, w: 2.15, d: 1.3, h: 1.45, tag: 'prop', rotY });
  return mergeGroup(g);
}

export function makeStreetLight(scene, collision, x, z, rotY = 0) {
  const g = group(scene, x, z, rotY);
  addBox(g, 0, 0.18, 0, 0.45, 0.36, 0.45, mat(P.metalDark));
  addCyl(g, 0, 3.0, 0, 0.1, 0.13, 5.6, mat(P.metal), 8);
  addBox(g, 0, 5.75, 0.6, 0.1, 0.1, 1.3, mat(P.metal));
  addBox(g, 0, 5.7, 1.25, 0.32, 0.16, 0.62, mat(P.metalDark));
  addBox(g, 0, 5.6, 1.25, 0.26, 0.06, 0.5, mat(0xf0dcae, { emissive: 0x8a6d2c, emissiveIntensity: 0.55 }));
  collision.addBox({ x, z, w: 0.5, d: 0.5, h: 1.0, tag: 'prop' });
  return mergeGroup(g);
}

export function makeTree(scene, collision, x, z, scale = 1) {
  const g = group(scene, x, z, Math.random() * Math.PI);
  addCyl(g, 0, 1.2 * scale, 0, 0.13 * scale, 0.2 * scale, 2.4 * scale, mat(0x5c4836), 7);
  const crown = [
    [0, 2.75, 0, 1.25],
    [0.55, 2.55, 0.35, 0.85],
    [-0.5, 2.6, -0.25, 0.9],
    [0.1, 3.35, 0.1, 0.8]
  ];
  for (const [cx, cy, cz, r] of crown) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r * scale, 0), mat(Math.random() < 0.5 ? P.foliage : P.foliageDark));
    m.position.set(cx * scale, cy * scale, cz * scale);
    m.castShadow = true;
    g.add(m);
  }
  collision.addBox({ x, z, w: 0.55 * scale, d: 0.55 * scale, h: 2.4 * scale, tag: 'prop' });
  return mergeGroup(g);
}

export function makeCone(scene, x, z) {
  const g = group(scene, x, z, 0);
  addBox(g, 0, 0.03, 0, 0.42, 0.06, 0.42, mat(0xd8792f));
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.55, 8), mat(0xd8792f));
  cone.position.y = 0.32;
  cone.castShadow = true;
  g.add(cone);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.09, 8), mat(0xe8e2d2));
  band.position.y = 0.34;
  g.add(band);
  return g;
}

export function makePlanter(scene, collision, x, z) {
  const g = group(scene, x, z, 0);
  addBox(g, 0, 0.28, 0, 1.4, 0.56, 1.4, mat(P.concreteDark));
  addBox(g, 0, 0.54, 0, 1.2, 0.08, 1.2, mat(0x4a4136));
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 0), mat(i % 2 ? P.foliage : P.foliageDark));
    m.position.set((Math.random() - 0.5) * 0.7, 0.72, (Math.random() - 0.5) * 0.7);
    m.castShadow = true;
    g.add(m);
  }
  collision.addBox({ x, z, w: 1.45, d: 1.45, h: 0.65, tag: 'prop' });
  return mergeGroup(g);
}

export function makeHydrant(scene, collision, x, z) {
  const g = group(scene, x, z, 0);
  addCyl(g, 0, 0.2, 0, 0.16, 0.19, 0.4, mat(0xa8452f), 10);
  addCyl(g, 0, 0.46, 0, 0.12, 0.16, 0.16, mat(0xa8452f), 10);
  addCyl(g, 0, 0.55, 0, 0.07, 0.07, 0.12, mat(0x8f3a26), 8);
  addBox(g, 0, 0.3, 0, 0.46, 0.08, 0.08, mat(0x8f3a26));
  collision.addBox({ x, z, w: 0.4, d: 0.4, h: 0.6, tag: 'prop' });
  return mergeGroup(g);
}

const PICKUP_STYLE = {
  ammo: { body: 0x4f5b3f, glow: 0x2b3a1c, ring: 0xd9b64a },
  medkit: { body: 0xd8d5c8, glow: 0x3b3730, ring: 0xd76a58 },
  grenade: { body: 0x4a5340, glow: 0x1f2b1c, ring: 0x93b77c },
  weapon: { body: 0x3d4a52, glow: 0x1d262b, ring: 0xcfd6da }
};

/**
 * A supply crate on the ground. Four kinds share one silhouette language:
 * a lit body, a coloured band and a pulsing ground ring.
 */
export function makePickup(scene, x, z, kind, level = 0, meta = {}) {
  const style = PICKUP_STYLE[kind] || PICKUP_STYLE.ammo;
  const g = new THREE.Group();
  g.position.set(x, level * 3 + 0.3, z);
  scene.add(g);

  const core = new THREE.Mesh(
    new THREE.BoxGeometry(kind === 'weapon' ? 0.86 : 0.56, 0.36, kind === 'weapon' ? 0.2 : 0.4),
    mat(style.body, { emissive: style.glow, emissiveIntensity: 0.6 })
  );
  core.castShadow = true;
  g.add(core);

  if (kind === 'ammo') {
    addBox(g, 0, 0.02, 0, 0.58, 0.08, 0.42, mat(P.hazard));
    addBox(g, 0, 0.02, 0, 0.58, 0.02, 0.08, mat(0x2f3a24));
  } else if (kind === 'medkit') {
    addBox(g, 0, 0.0, 0, 0.14, 0.22, 0.42, mat(0xa83a30));
    addBox(g, 0, 0.0, 0, 0.4, 0.22, 0.12, mat(0xa83a30));
  } else if (kind === 'grenade') {
    addBox(g, 0, 0.02, 0, 0.58, 0.07, 0.42, mat(0x93b77c));
    addBox(g, 0, 0.06, 0, 0.16, 0.16, 0.16, mat(0x2b3033));
  } else {
    // Weapon crate: a rifle lying on a dark tray.
    addBox(g, 0, -0.02, 0, 0.92, 0.05, 0.28, mat(0x232a2e));
    addBox(g, 0, 0.16, 0, 0.5, 0.06, 0.09, mat(0x6d757a));
    addBox(g, 0, 0.14, 0.3, 0.26, 0.12, 0.13, mat(0x2b3033));
    addBox(g, 0, 0.03, 0, 0.92, 0.03, 0.06, mat(style.ring));
  }

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.5, 0.025, 5, 20),
    new THREE.MeshBasicMaterial({ color: style.ring, transparent: true, opacity: 0.75 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -0.22;
  g.add(ring);
  g.userData.noMerge = false;
  mergeGroup(g);

  return {
    group: g, x, z, y: level * 3 + 0.3, kind, level, meta,
    taken: false, respawnTimer: 0, fullTimer: 0, ring, baseY: level * 3 + 0.3
  };
}
