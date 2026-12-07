import { PALETTE } from './config.js';
import { addBox, addCyl, addPlane, mat } from './primitives.js';

const P = PALETTE;

/** Every piece registers its own collider so furniture can be used as cover. */
function solid(collision, level, baseY, x, z, w, d, h, tag = 'furniture') {
  collision.addBox({ x, z, w, d, h, baseY, levels: [level], tag });
}

function cube(g, x, y, z, w, h, d, color, opts = {}) {
  return addBox(g, x, y + h / 2, z, w, h, d, mat(color), opts);
}

/* ------------------------------------------------------------------ */
/* Ground floor                                                        */
/* ------------------------------------------------------------------ */

function livingRoom(g, collision, ox, oz) {
  const L = 0; // local floor level 0
  const bx = ox + 0; const bz = oz + 0;

  // Rug
  addPlane(g, ox - 4.6, 0.012, oz + 4.4, 3.6, 2.8, mat(0x6d5f50), { receiveShadow: true });

  // Sofa against the west wall, facing east into the room.
  const sx = ox - 7.3, sz = oz + 4.2;
  cube(g, sx, 0, sz, 0.95, 0.42, 2.5, P.fabricDark);
  cube(g, sx - 0.34, 0.4, sz, 0.26, 0.72, 2.5, P.fabric);
  cube(g, sx + 0.02, 0.42, sz - 1.18, 0.9, 0.55, 0.16, P.fabric);
  cube(g, sx + 0.02, 0.42, sz + 1.18, 0.9, 0.55, 0.16, P.fabric);
  // Cushions
  cube(g, sx - 0.05, 0.42, sz - 0.62, 0.72, 0.18, 0.62, 0x8a8574);
  cube(g, sx - 0.05, 0.42, sz + 0.62, 0.72, 0.18, 0.62, 0x8a8574);
  solid(collision, L, 0, sx, sz, 1.3, 2.5, 1.1);

  // Coffee table
  const tx = ox - 5.0, tz = oz + 4.2;
  cube(g, tx, 0.42, tz, 1.5, 0.08, 0.9, P.wood);
  for (const dx of [-0.62, 0.62]) for (const dz of [-0.34, 0.34]) {
    cube(g, tx + dx, 0, tz + dz, 0.08, 0.42, 0.08, P.woodDark);
  }
  cube(g, tx + 0.2, 0.5, tz - 0.1, 0.34, 0.12, 0.26, 0x9c4038);
  solid(collision, L, 0, tx, tz, 1.5, 0.9, 0.5);

  // TV unit facing the sofa
  const vx = ox - 1.55, vz = oz + 4.2;
  cube(g, vx, 0, vz, 0.5, 0.55, 1.9, P.woodDark);
  cube(g, vx - 0.16, 0.75, vz, 0.08, 0.86, 1.5, 0x1c1f21);
  cube(g, vx - 0.11, 0.79, vz, 0.03, 0.74, 1.38, 0x2b3a42);
  solid(collision, L, 0, vx, vz, 0.55, 1.9, 0.8);

  // Bookshelf
  cube(g, ox - 8.15, 0, oz + 6.5, 0.38, 1.85, 1.3, P.woodDark);
  for (let i = 0; i < 3; i++) cube(g, ox - 7.95, 0.35 + i * 0.5, oz + 6.5, 0.02, 0.34, 1.1, 0x7e6a52);
  solid(collision, L, 0, ox - 8.15, oz + 6.5, 0.45, 1.3, 1.85);

  // Plant + floor lamp
  const px = ox - 8.0, pz = oz + 1.4;
  addCyl(g, px, 0.22, pz, 0.22, 0.26, 0.44, mat(0x7d5b48), 8);
  addCyl(g, px, 0.74, pz, 0.03, 0.05, 0.62, mat(P.woodDark), 5);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    addBox(g, px + Math.cos(a) * 0.16, 1.0 + (i % 2) * 0.12, pz + Math.sin(a) * 0.2, 0.1, 0.42, 0.24, mat(P.foliage), { rotY: a });
  }
  solid(collision, L, 0, px, pz, 0.55, 0.55, 1.3);

  const lx = ox - 2.1, lz = oz + 6.6;
  addCyl(g, lx, 0.03, lz, 0.22, 0.26, 0.06, mat(P.metalDark), 10);
  addCyl(g, lx, 0.85, lz, 0.035, 0.035, 1.7, mat(P.metalDark), 6);
  addCyl(g, lx, 1.78, lz, 0.2, 0.13, 0.26, mat(0xd9cba8, { emissive: 0x6b5a32, emissiveIntensity: 0.5 }), 10);
  solid(collision, L, 0, lx, lz, 0.4, 0.4, 1.9);

  // Air conditioning unit on the wall
  cube(g, ox, 1.95, oz + 7.05, 1.4, 0.42, 0.42, 0xd9d5c8);
}

function kitchen(g, collision, ox, oz) {
  const L = 0;
  const kx = ox + 8.25; // east wall run

  // Counter run with cabinets
  cube(g, kx, 0, oz + 4.6, 0.72, 0.82, 4.4, 0x6e7b74);
  cube(g, kx - 0.02, 0.82, oz + 4.6, 0.78, 0.08, 4.5, P.concreteDark);
  // Cabinet doors
  for (let i = 0; i < 4; i++) {
    cube(g, kx - 0.37, 0.1, oz + 2.85 + i * 1.08, 0.03, 0.62, 0.92, 0x5d6a64);
    cube(g, kx - 0.4, 0.45, oz + 2.4 + i * 1.08, 0.04, 0.05, 0.18, P.metal);
  }
  // Sink
  cube(g, kx - 0.05, 0.86, oz + 3.2, 0.5, 0.06, 0.72, P.metal);
  cube(g, kx - 0.05, 0.9, oz + 3.2, 0.36, 0.04, 0.56, 0x3b4144);
  addCyl(g, kx - 0.24, 1.0, oz + 3.2, 0.025, 0.025, 0.3, mat(P.metal), 6);
  addBox(g, kx - 0.3, 1.14, oz + 3.2, 0.16, 0.04, 0.04, mat(P.metal));
  // Hob
  cube(g, kx - 0.05, 0.87, oz + 5.5, 0.5, 0.04, 0.62, 0x23272a);
  for (const dz of [-0.16, 0.16]) for (const dx of [-0.11, 0.11]) {
    addCyl(g, kx - 0.05 + dx, 0.9, oz + 5.5 + dz, 0.08, 0.08, 0.02, mat(0x3a3f42), 8);
  }
  solid(collision, L, 0, kx - 0.05, oz + 4.6, 0.85, 4.5, 0.95);

  // Upper cabinets
  cube(g, kx + 0.1, 1.62, oz + 4.6, 0.42, 0.78, 4.2, 0x7b8780);
  cube(g, kx - 0.12, 1.62, oz + 4.6, 0.02, 0.7, 4.0, 0x6a766f);

  // Fridge
  const fx = ox + 8.1, fz = oz + 6.4;
  cube(g, fx, 0, fz, 0.95, 1.95, 1.0, 0xc9c6ba);
  cube(g, fx - 0.48, 0.98, fz, 0.04, 1.9, 0.9, 0xb5b2a7);
  cube(g, fx - 0.51, 1.35, fz - 0.36, 0.05, 0.34, 0.05, P.metal);
  solid(collision, L, 0, fx, fz, 1.0, 1.0, 1.95);

  // Island
  const ix = ox + 5.2, iz = oz + 4.2;
  cube(g, ix, 0, iz, 1.5, 0.86, 0.9, 0x7a6a58);
  cube(g, ix, 0.86, iz, 1.62, 0.07, 1.0, 0xcfc9ba);
  solid(collision, L, 0, ix, iz, 1.62, 1.0, 0.93);
  addBox(g, ix, 1.08, iz, 0.5, 0.12, 0.36, mat(0xcfc9ba)); // chopping board

  // Small table + chairs by the window
  const ttx = ox + 4.4, ttz = oz + 6.3;
  addCyl(g, ttx, 0.72, ttz, 0.45, 0.45, 0.06, mat(P.wood), 12);
  addCyl(g, ttx, 0.36, ttz, 0.06, 0.06, 0.72, mat(P.metal), 6);
  addCyl(g, ttx, 0.03, ttz, 0.28, 0.32, 0.06, mat(P.metalDark), 10);
  solid(collision, L, 0, ttx, ttz, 0.9, 0.9, 0.78);
  for (const dz of [-0.72, 0.72]) {
    cube(g, ttx, 0.44, ttz + dz, 0.42, 0.06, 0.42, P.woodDark);
    cube(g, ttx, 0.0, ttz + dz, 0.06, 0.44, 0.06, P.metal);
  }
}

function bedroom(g, collision, ox, oz) {
  const L = 0;
  const bx = ox - 7.2, bz = oz - 3.4;
  // Frame + mattress + headboard
  cube(g, bx, 0, bz, 2.05, 0.32, 1.72, P.woodDark);
  cube(g, bx, 0.32, bz, 2.0, 0.24, 1.66, 0xd8d4c6);
  cube(g, bx + 0.08, 0.56, bz, 1.72, 0.08, 1.5, 0x8e9a90);
  cube(g, bx - 1.05, 0.0, bz, 0.14, 1.02, 1.8, P.wood);
  // Pillows
  cube(g, bx - 0.62, 0.56, bz - 0.42, 0.5, 0.16, 0.62, 0xe6e1d4);
  cube(g, bx - 0.62, 0.56, bz + 0.42, 0.5, 0.16, 0.62, 0xe6e1d4);
  solid(collision, L, 0, bx, bz, 2.15, 1.8, 0.62, 'bed');

  // Nightstands + lamps
  for (const dz of [-1.28, 1.28]) {
    const nz = bz + dz;
    cube(g, bx - 0.9, 0, nz, 0.5, 0.52, 0.5, P.woodDark);
    addCyl(g, bx - 0.9, 0.62, nz, 0.1, 0.14, 0.2, mat(0xd9cba8, { emissive: 0x5c4b28, emissiveIntensity: 0.4 }), 8);
    solid(collision, L, 0, bx - 0.9, nz, 0.55, 0.55, 0.7);
  }

  // Wardrobe
  const wx = ox - 2.2, wz = oz - 6.55;
  cube(g, wx, 0, wz, 2.0, 2.15, 0.62, P.wood);
  cube(g, wx, 1.05, wz + 0.32, 1.9, 0.03, 0.02, P.woodDark);
  for (const dx of [-0.5, 0.5]) {
    cube(g, wx + dx, 1.1, wz + 0.33, 0.04, 0.24, 0.04, P.metal);
  }
  solid(collision, L, 0, wx, wz, 2.0, 0.62, 2.15);

  // Desk under the window
  const dx2 = ox - 1.9, dz2 = oz - 1.6;
  cube(g, dx2, 0.74, dz2, 1.3, 0.07, 0.6, P.wood);
  cube(g, dx2 - 0.58, 0, dz2, 0.07, 0.74, 0.55, P.metalDark);
  cube(g, dx2 + 0.58, 0, dz2, 0.07, 0.74, 0.55, P.metalDark);
  cube(g, dx2, 0.81, dz2, 0.42, 0.02, 0.3, 0x2b3a42);
  solid(collision, L, 0, dx2, dz2, 1.3, 0.65, 0.8);
  cube(g, dx2, 0, dz2 + 0.72, 0.44, 0.46, 0.44, 0x5c5245);
  cube(g, dx2, 0.46, dz2 + 0.63, 0.44, 0.5, 0.06, 0x6b6152);

  // Rug
  addPlane(g, ox - 4.9, 0.012, oz - 3.2, 2.8, 3.4, mat(0x5e544a));
}

function bathroom(g, collision, ox, oz) {
  const L = 0;
  // Tiled floor patch
  addPlane(g, ox + 6.2, 0.013, oz - 3.2, 5.6, 3.4, mat(0x9aa4a2));

  // Toilet
  const tx = ox + 7.7, tz = oz - 4.5;
  cube(g, tx, 0, tz, 0.42, 0.42, 0.62, 0xe4e2da);
  cube(g, tx + 0.12, 0.42, tz, 0.28, 0.5, 0.68, 0xe4e2da);
  addCyl(g, tx, 0.42, tz + 0.28, 0.25, 0.28, 0.1, mat(0xe9e7df), 12);
  solid(collision, L, 0, tx, tz, 0.6, 0.75, 0.95);

  // Vanity + mirror
  const vx = ox + 7.65, vz = oz - 2.1;
  cube(g, vx, 0, vz, 0.62, 0.84, 1.1, 0xd7d4c9);
  cube(g, vx - 0.06, 0.86, vz, 0.5, 0.06, 0.95, 0xe9e7df);
  addCyl(g, vx - 0.06, 0.97, vz, 0.2, 0.24, 0.05, mat(0xdad7cc), 12);
  addCyl(g, vx + 0.16, 1.02, vz, 0.02, 0.02, 0.22, mat(P.metal), 6);
  cube(g, vx + 0.24, 1.15, vz, 0.03, 0.05, 0.06, P.metal);
  cube(g, vx + 0.27, 1.25, vz, 0.03, 0.8, 0.9, 0x8fb4be);
  solid(collision, L, 0, vx, vz, 0.65, 1.1, 0.9);

  // Bath + shower screen
  const bx = ox + 4.4, bz = oz - 6.1;
  cube(g, bx, 0, bz, 1.75, 0.56, 0.82, 0xe4e2da);
  cube(g, bx, 0.5, bz, 1.6, 0.08, 0.68, 0xcfe0e2);
  cube(g, bx - 0.85, 0.56, bz, 0.06, 1.0, 0.8, 0xa9c6cc, { castShadow: false });
  addCyl(g, bx + 0.75, 1.05, bz, 0.02, 0.02, 0.3, mat(P.metal), 6);
  solid(collision, L, 0, bx, bz, 1.85, 0.9, 1.6);

  // Storage room next door: shelves + washing machine
  const sx = ox + 8.1, sz = oz - 6.2;
  cube(g, sx, 0, sz, 0.5, 1.8, 2.4, P.metal);
  for (let i = 0; i < 3; i++) cube(g, sx - 0.28, 0.4 + i * 0.5, sz, 0.05, 0.04, 2.3, 0x787f82);
  solid(collision, L, 0, sx, sz, 0.55, 2.4, 1.8);
  const wm = ox + 6.2, wz = oz - 6.3;
  cube(g, wm, 0, wz, 0.62, 0.86, 0.62, 0xe0ded6);
  addCyl(g, wm - 0.32, 0.45, wz, 0.2, 0.2, 0.03, mat(0x4a5459), 12);
  solid(collision, L, 0, wm, wz, 0.66, 0.66, 0.9);
}

function hallway(g, collision, ox, oz) {
  const L = 0;
  // Runner rug
  addPlane(g, ox + 0.7, 0.012, oz + 4.2, 1.5, 4.6, mat(0x53483f));
  // Console table
  const cx = ox + 2.25, cz = oz + 5.8;
  cube(g, cx, 0, cz, 0.32, 0.8, 1.2, P.woodDark);
  cube(g, cx, 0.8, cz, 0.42, 0.05, 1.3, P.wood);
  addCyl(g, cx, 0.9, cz + 0.4, 0.1, 0.13, 0.2, mat(0xcfc4a8), 8);
  solid(collision, L, 0, cx, cz, 0.42, 1.3, 0.85);
  // Coat hooks
  cube(g, ox - 1.05, 1.6, oz + 6.4, 0.06, 0.5, 0.6, P.woodDark);
  // Wall art
  cube(g, ox - 1.15, 1.45, oz + 3.4, 0.04, 0.7, 1.0, 0x35504f);
  cube(g, ox - 1.12, 1.45, oz + 3.4, 0.03, 0.54, 0.84, 0x9c7a4a);
}

export function furnishGroundFloor(group, collision, ox, oz) {
  livingRoom(group, collision, ox, oz);
  kitchen(group, collision, ox, oz);
  bedroom(group, collision, ox, oz);
  bathroom(group, collision, ox, oz);
  hallway(group, collision, ox, oz);
}

/* ------------------------------------------------------------------ */
/* Upper floor                                                         */
/* ------------------------------------------------------------------ */

export function furnishUpperFloor(group, collision, ox, oz) {
  const L = 1;
  const baseY = 3;

  // Rugs
  addPlane(group, ox - 2.2, baseY + 0.012, oz + 3.0, 4.4, 3.2, mat(0x5a5047));
  addPlane(group, ox + 5.6, baseY + 0.012, oz - 3.6, 3.6, 2.6, mat(0x585048));

  // Bed in the south-east corner
  const bx = ox + 5.8, bz = oz + 5.6;
  cube(group, bx, baseY, bz, 2.0, 0.34, 1.7, P.woodDark);
  cube(group, bx, baseY + 0.34, bz, 1.94, 0.24, 1.62, 0xd8d4c6);
  cube(group, bx, baseY + 0.58, bz - 0.1, 1.7, 0.08, 1.3, 0x7f8b82);
  cube(group, bx + 0.92, baseY, bz, 0.12, 1.0, 1.76, P.wood);
  cube(group, bx + 0.5, baseY + 0.58, bz - 0.4, 0.48, 0.16, 0.58, 0xe6e1d4);
  solid(collision, L, baseY, bx, bz, 2.1, 1.78, 0.62, 'bed');

  // Desk against the west wall
  const dx = ox - 7.6, dz = oz + 2.4;
  cube(group, dx, baseY + 0.74, dz, 0.62, 0.07, 1.5, P.wood);
  cube(group, dx, baseY, dz - 0.66, 0.55, 0.74, 0.07, P.metalDark);
  cube(group, dx, baseY, dz + 0.66, 0.55, 0.74, 0.07, P.metalDark);
  cube(group, dx, baseY + 0.8, dz, 0.3, 0.02, 0.42, 0x2b3a42);
  solid(collision, L, baseY, dx, dz, 0.66, 1.55, 0.82);
  cube(group, dx - 0.1, baseY, dz - 1.15, 0.44, 0.46, 0.44, 0x5c5245);

  // Sofa facing the stair landing
  const sx = ox - 4.4, sz = oz + 5.9;
  cube(group, sx, baseY, sz, 2.2, 0.42, 0.9, P.fabricDark);
  cube(group, sx, baseY + 0.38, sz + 0.34, 2.2, 0.66, 0.22, P.fabric);
  cube(group, sx - 1.02, baseY + 0.38, sz, 0.16, 0.55, 0.9, P.fabric);
  cube(group, sx + 1.02, baseY + 0.38, sz, 0.16, 0.55, 0.9, P.fabric);
  solid(collision, L, baseY, sx, sz, 2.3, 1.0, 1.1);

  // Low bookshelf splitter wall
  cube(group, ox - 8.1, baseY, oz - 4.4, 0.45, 1.5, 2.6, P.woodDark);
  for (let i = 0; i < 3; i++) cube(group, ox - 7.86, baseY + 0.3 + i * 0.4, oz - 4.4, 0.02, 0.28, 2.4, 0x826b52);
  solid(collision, L, baseY, ox - 8.1, oz - 4.4, 0.5, 2.6, 1.5);

  // A/C + ceiling fan hint
  cube(group, ox, baseY + 2.55, oz + 1.0, 1.2, 0.35, 0.35, 0xd9d5c8);

  // Stair railing alongside the roof stair
  const railZ = [oz + 1.0, oz + 2.95];
  for (const rz of railZ) {
    for (let i = 0; i < 4; i++) {
      cube(group, ox + 6.2 + i * 0.75, baseY, rz, 0.06, 0.95, 0.06, P.metalDark);
    }
    cube(group, ox + 7.33, baseY + 0.95, rz, 2.4, 0.06, 0.08, P.metal);
    collision.addBox({ x: ox + 7.33, z: rz, w: 2.4, d: 0.1, h: 1.0, baseY, levels: [L], tag: 'rail' });
  }
}

/* ------------------------------------------------------------------ */
/* Roof                                                                */
/* ------------------------------------------------------------------ */

export function buildRoofClutter(group, collision, ox, oz) {
  const y = 6;

  // AC condenser
  const ax = ox + 6.0, az = oz + 5.8;
  cube(group, ax, y, az, 1.5, 1.15, 1.5, 0xc9c6bb);
  cube(group, ax, y + 1.15, az, 1.55, 0.06, 1.55, P.metal);
  addCyl(group, ax - 0.2, y + 1.21, az, 0.42, 0.42, 0.03, mat(0x5c6265), 14);
  for (let i = 0; i < 5; i++) {
    addBox(group, ax + 0.5, y + 0.2 + i * 0.16, az, 0.4, 0.03, 1.3, mat(0x8d8a7f));
  }
  collision.addBox({ x: ax, z: az, w: 1.6, d: 1.6, h: 1.2, baseY: y, levels: [2], tag: 'prop' });

  // Water tank on legs
  const tx = ox - 6.2, tz = oz + 5.0;
  for (const dx of [-0.75, 0.75]) for (const dz of [-0.75, 0.75]) {
    addCyl(group, tx + dx, y + 0.55, tz + dz, 0.07, 0.07, 1.1, mat(P.metalDark), 6);
  }
  addCyl(group, tx, y + 1.1, tz, 1.0, 1.0, 1.7, mat(0x8f9a9c), 16);
  addCyl(group, tx, y + 2.0, tz, 0.9, 1.0, 0.16, mat(0x767f81), 16);
  addCyl(group, tx, y + 2.12, tz, 0.22, 0.3, 0.14, mat(P.metal), 10);
  collision.addBox({ x: tx, z: tz, w: 2.1, d: 2.1, h: 2.2, baseY: y, levels: [2], tag: 'prop' });

  // Skylight
  cube(group, ox + 4.4, y, oz - 5.6, 1.8, 0.22, 1.4, P.metalDark);
  addBox(group, ox + 4.4, y + 0.24, oz - 5.6, 1.5, 0.05, 1.15, mat(0x8fb4be, { transparent: true, opacity: 0.75 }), { castShadow: false });

  // Vent stacks + antenna
  for (const [vx, vz, r] of [[ox - 2.0, oz + 6.4, 0.22], [ox + 1.0, oz + 6.2, 0.16], [ox - 3.0, oz + 4.9, 0.18]]) {
    addCyl(group, vx, y + 0.35, vz, r, r, 0.7, mat(P.metal), 10);
    addCyl(group, vx, y + 0.72, vz, r + 0.09, r + 0.09, 0.08, mat(P.metalDark), 10);
    collision.addBox({ x: vx, z: vz, w: r * 2.2, d: r * 2.2, h: 0.8, baseY: y, levels: [2], tag: 'prop' });
  }
  addCyl(group, ox - 1.5, y + 1.3, oz - 6.2, 0.03, 0.05, 2.6, mat(P.metalDark), 6);
  for (let i = 0; i < 3; i++) {
    addBox(group, ox - 1.5, y + 1.9 + i * 0.35, oz - 6.2, 1.0 - i * 0.24, 0.04, 0.04, mat(P.metal));
  }

  // Crate + tarp bundle
  cube(group, ox - 4.8, y, oz + 3.0, 1.1, 0.9, 0.9, P.wood);
  collision.addBox({ x: ox - 4.8, z: oz + 3.0, w: 1.15, d: 0.95, h: 0.95, baseY: y, levels: [2], tag: 'prop' });
  cube(group, ox + 2.4, y, oz + 5.9, 1.6, 0.4, 1.2, 0x4c5754);
  collision.addBox({ x: ox + 2.4, z: oz + 5.9, w: 1.65, d: 1.25, h: 0.45, baseY: y, levels: [2], tag: 'prop' });
}
