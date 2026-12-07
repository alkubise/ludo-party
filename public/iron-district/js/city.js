import * as THREE from '/vendor/three.module.js';
import { CONFIG, PALETTE, QUALITY } from './config.js';
import { addBox, addCyl, addPlane, mat, mergeGroup } from './primitives.js';
import { makeBuilding, House, WindowBatch } from './buildings.js';
import {
  makeCar, makeBarrier, makeCrateStack, makeDumpster, makeStreetLight,
  makeTree, makeCone, makePlanter, makeHydrant, makePickup
} from './props.js';

const P = PALETTE;

const BUILDINGS = [
  { x: -24, z: -24, w: 16, d: 14, h: 11.5, style: 'brick' },
  { x: 38, z: -26, w: 12, d: 12, h: 15, style: 'glass' },
  { x: -27, z: 24, w: 20, d: 14, h: 7, style: 'corrugated' },
  { x: 24, z: 24, w: 16, d: 13, h: 10.5, style: 'panel' },
  { x: -40, z: 12, w: 10, d: 8, h: 5.5, style: 'shop' },
  { x: -20, z: 38, w: 14, d: 10, h: 8, style: 'concrete' },
  { x: 38, z: 38, w: 12, d: 10, h: 8.5, style: 'brick' }
];

const CARS = [
  { x: -30, z: -4.2, rot: 0, color: 0 },
  { x: 12, z: 4.2, rot: Math.PI, color: 1 },
  { x: 30, z: -4.2, rot: 0, color: 2 },
  { x: -8, z: 4.2, rot: Math.PI, color: 3 },
  { x: -4.2, z: 16, rot: Math.PI / 2, color: 4 },
  { x: 4.2, z: -18, rot: -Math.PI / 2, color: 5 },
  { x: -4.2, z: -32, rot: Math.PI / 2, color: 1 }
];

const BARRIERS = [
  [9, -7.6, 0], [7.6, 9, Math.PI / 2], [-9, 7.6, 0], [-7.6, -9, Math.PI / 2],
  [14.2, -11.2, 0], [-14, 9.2, 0], [17, 10.5, Math.PI / 2], [-19, -12, Math.PI / 2]
];

const CRATE_STACKS = [
  [31, -18, 0.2], [-17.5, -16.5, 0.5], [33, 14, 0], [-33, 32, 0.9],
  [12.5, -11.5, 0.3], [-15.5, 12.5, 0]
];

/** Fixed supply points. Weapons sit at landmarks so the map is worth crossing. */
const PICKUPS = [
  { x: 10, z: -10, kind: 'ammo' },
  { x: 27, z: 7, kind: 'medkit' },
  { x: -12, z: 3, kind: 'ammo' },
  { x: 14, z: 14, kind: 'medkit' },
  { x: 26.5, z: -11, kind: 'ammo' },
  { x: 18, z: -19.5, kind: 'ammo', level: 0 },
  { x: 16.5, z: -25, kind: 'medkit', level: 1 },
  { x: -33, z: 5, kind: 'weapon', meta: { weapon: 'smg' } },
  { x: -22, z: 15.4, kind: 'weapon', meta: { weapon: 'shotgun' } },
  { x: 30, z: -17, kind: 'weapon', meta: { weapon: 'heavy' } },
  { x: 16.5, z: -26.5, kind: 'weapon', level: 2, meta: { weapon: 'sniper' } },
  { x: 10, z: -12.5, kind: 'grenade' },
  { x: -12, z: 9.5, kind: 'grenade' },
  { x: 26, z: 6.5, kind: 'grenade' },
  { x: 4, z: 22, kind: 'grenade' }
];

export class City {
  constructor(scene, collision, qualityKey = 'medium') {
    this.scene = scene;
    this.collision = collision;
    this.windows = new WindowBatch(scene);
    this.pickups = [];
    this.quality = QUALITY[qualityKey] || QUALITY.medium;
    // Consumed by the minimap for its baked street plan.
    this.layout = { buildings: BUILDINGS };
    this.staticRoot = new THREE.Group();
    scene.add(this.staticRoot);
    this.build();
  }

  build() {
    const S = this.staticRoot;
    this.buildGround(S);
    this.buildRoads(S);
    this.buildBoundary(S);

    for (const b of BUILDINGS) {
      makeBuilding(S, this.collision, this.windows, b);
      addPlane(S, b.x, 0.014, b.z, b.w + 3.4, b.d + 3.4, mat(P.lot));
    }

    this.house = new House(this.scene, this.collision);
    addPlane(S, this.house.x, 0.016, this.house.z, 21, 18, mat(0x87827a));

    this.windows.build();

    for (const c of CARS) makeCar(S, this.collision, c.x, c.z, c.rot, c.color);
    for (const [x, z, rot] of BARRIERS) makeBarrier(S, this.collision, x, z, rot);
    for (const [x, z, rot] of CRATE_STACKS) makeCrateStack(S, this.collision, x, z, rot);

    makeDumpster(S, this.collision, -35, -17, 0.2);
    makeDumpster(S, this.collision, 34, 19, Math.PI * 0.8);

    const lamps = [[-8, 20], [8, -20], [20, 8], [-20, -8], [8, 32], [-8, -32], [34, 6], [-34, -6]];
    for (const [x, z] of lamps) makeStreetLight(S, this.collision, x, z, Math.atan2(-x, -z));

    const trees = [[-12, -12], [12, 12], [-31, 7], [31, -8], [12, 33], [-9, 28], [33, 9], [-12, 33]];
    for (const [x, z] of trees) makeTree(S, this.collision, x, z, 0.9 + Math.random() * 0.3);

    makePlanter(S, this.collision, 9.5, -12.5);
    makePlanter(S, this.collision, -10.5, 12);
    makeHydrant(S, this.collision, 8.2, 2.4);
    makeHydrant(S, this.collision, -8.2, -2.4);

    for (const [x, z] of [[10.4, -7.4], [9.1, -6.5], [8.6, 10.4], [-9.2, 8.6], [15.6, -12.8]]) {
      makeCone(S, x, z);
    }

    for (const p of PICKUPS) {
      const pick = makePickup(this.scene, p.x, p.z, p.kind, p.level || 0, p.meta || {});
      this.pickups.push(pick);
    }

    this.buildBollards();
    mergeGroup(S);
  }

  buildGround(S) {
    const ground = addPlane(S, 0, 0, 0, 110, 110, mat(P.ground));
    ground.receiveShadow = true;
    // Scattered darker patches break up the big plane.
    for (let i = 0; i < 14; i++) {
      const x = (Math.random() - 0.5) * 88;
      const z = (Math.random() - 0.5) * 88;
      if (Math.abs(x) < 10 || Math.abs(z) < 10) continue;
      addPlane(S, x, 0.008, z, 3 + Math.random() * 5, 3 + Math.random() * 5, mat(P.groundDark));
    }
  }

  buildRoads(S) {
    const roadMat = mat(P.asphalt);
    addPlane(S, 0, 0.02, 0, 100, 12, roadMat);
    addPlane(S, 0, 0.021, 0, 12, 100, mat(P.asphaltLight));

    // Lane dashes, instanced.
    const dashGeo = new THREE.PlaneGeometry(2.4, 0.16);
    dashGeo.rotateX(-Math.PI / 2);
    const dashes = [];
    for (let x = -46; x <= 46; x += 5) {
      if (Math.abs(x) < 8) continue;
      dashes.push({ x, z: 0, rot: 0 });
    }
    for (let z = -46; z <= 46; z += 5) {
      if (Math.abs(z) < 8) continue;
      dashes.push({ x: 0, z, rot: Math.PI / 2 });
    }
    const dashMesh = new THREE.InstancedMesh(dashGeo, mat(P.lane), dashes.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3(1, 1, 1);
    dashes.forEach((d, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), d.rot);
      m.compose(new THREE.Vector3(d.x, 0.032, d.z), q, s);
      dashMesh.setMatrixAt(i, m);
    });
    dashMesh.instanceMatrix.needsUpdate = true;
    dashMesh.receiveShadow = true;
    this.scene.add(dashMesh);

    // Sidewalk bands framing each block.
    addPlane(S, 0, 0.026, 7.8, 100, 3.6, mat(P.sidewalk));
    addPlane(S, 0, 0.026, -7.8, 100, 3.6, mat(P.sidewalkAlt));
    addPlane(S, 7.8, 0.027, 0, 3.6, 100, mat(P.sidewalk));
    addPlane(S, -7.8, 0.027, 0, 3.6, 100, mat(P.sidewalkAlt));

    // Curbs.
    for (const z of [6, -6]) addBox(S, 0, 0.07, z, 100, 0.14, 0.24, mat(P.curb), { castShadow: false });
    for (const x of [6, -6]) addBox(S, x, 0.07, 0, 0.24, 0.14, 100, mat(P.curb), { castShadow: false });

    // Crosswalks at the intersection.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        addPlane(S, -5.2 + i * 1.45, 0.034, side * 7.5, 0.75, 2.6, mat(0xd9d3c2));
      }
      for (let i = 0; i < 8; i++) {
        addPlane(S, side * 7.5, 0.034, -5.2 + i * 1.45, 2.6, 0.75, mat(0xd9d3c2));
      }
    }

    // Manhole covers + tyre marks.
    for (const [x, z] of [[-3, 2.6], [4, -3.2], [18, 2.5], [-22, -2.4]]) {
      const mh = addCyl(S, x, 0.036, z, 0.42, 0.42, 0.02, mat(0x2b2e30), 14);
      mh.castShadow = false;
    }
    for (let i = 0; i < 5; i++) {
      addPlane(S, -14 + i * 7, 0.03, 3.4 + (i % 2) * 1.2, 3.2, 0.14, mat(0x2c2f32));
    }
  }

  buildBoundary(S) {
    const h = 1.15;
    const arm = (x, z, w, d) => {
      addBox(S, x, h / 2, z, w, h, d, mat(P.concreteDark));
      addBox(S, x, h + 0.05, z, w + 0.1, 0.1, d + 0.1, mat(P.concrete));
      this.collision.addBox({ x, z, w, d, h: h + 0.1, tag: 'wall' });
    };
    const H = CONFIG.mapHalf - 0.5;
    arm(0, -H, 96, 0.8);
    arm(0, H, 96, 0.8);
    arm(-H, 0, 0.8, 96);
    arm(H, 0, 0.8, 96);
    for (let i = -40; i <= 40; i += 8) {
      addBox(S, i, 0.68, -H, 0.5, 0.22, 0.9, mat(P.hazard), { castShadow: false });
      addBox(S, i, 0.68, H, 0.5, 0.22, 0.9, mat(P.hazard), { castShadow: false });
      addBox(S, -H, 0.68, i, 0.9, 0.22, 0.5, mat(P.hazard), { castShadow: false });
      addBox(S, H, 0.68, i, 0.9, 0.22, 0.5, mat(P.hazard), { castShadow: false });
    }
  }

  buildBollards() {
    const positions = [];
    for (let i = 0; i < 6; i++) positions.push([9.4, 18 + i * 3.2]);
    for (let i = 0; i < 6; i++) positions.push([-9.4, -18 - i * 3.2]);
    const geo = new THREE.CylinderGeometry(0.13, 0.15, 0.78, 8);
    const mesh = new THREE.InstancedMesh(geo, mat(P.metalDark), positions.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3(1, 1, 1);
    positions.forEach(([x, z], i) => {
      m.compose(new THREE.Vector3(x, 0.39, z), q, s);
      mesh.setMatrixAt(i, m);
      this.collision.addBox({ x, z, w: 0.3, d: 0.3, h: 0.8, tag: 'prop' });
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    this.scene.add(mesh);
    // Caps pick up a little light.
    const caps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 8), mat(P.metal), positions.length);
    positions.forEach(([x, z], i) => {
      m.compose(new THREE.Vector3(x, 0.79, z), q, s);
      caps.setMatrixAt(i, m);
    });
    caps.instanceMatrix.needsUpdate = true;
    this.scene.add(caps);
  }
}
