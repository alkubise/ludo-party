import * as THREE from '/vendor/three.module.js';
import { mergeGroup } from './primitives.js';

/**
 * One readable soldier silhouette shared by the player and the AI: helmet,
 * plate carrier, backpack and a slung rifle on a layered rig. Legs swing, the
 * torso bobs, the whole body yaws toward the aim direction.
 */
export function createSoldier(opts = {}) {
  const cloth = opts.cloth ?? 0x46513f;
  const vest = opts.vest ?? 0x333d31;
  const helmet = opts.helmet ?? 0x39422f;
  const accent = opts.accent ?? 0xd8a13a;
  const visor = opts.visor ?? 0x7fd3e0;
  const skin = opts.skin ?? 0x9c7a5c;

  const mkMat = (color) => new THREE.MeshLambertMaterial({ color });
  const mats = {
    cloth: mkMat(cloth),
    vest: mkMat(vest),
    helmet: mkMat(helmet),
    accent: mkMat(accent),
    visor: new THREE.MeshLambertMaterial({ color: visor, emissive: visor, emissiveIntensity: 0.6 }),
    skin: mkMat(skin),
    metal: new THREE.MeshLambertMaterial({ color: 0x2b3033 })
  };

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const box = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = false;
    return m;
  };

  // Legs — pivots at the hips so they swing from the top.
  const legPivot = (x) => {
    const g = new THREE.Group();
    g.position.set(x, 0.88, 0);
    const thigh = box(0.2, 0.5, 0.22, mats.cloth, 0, -0.24, 0);
    const shin = box(0.18, 0.42, 0.2, mats.vest, 0, -0.64, 0.02);
    const boot = box(0.2, 0.14, 0.3, mats.metal, 0, -0.86, 0.05);
    g.add(thigh, shin, boot);
    return g;
  };
  const legL = legPivot(-0.17);
  const legR = legPivot(0.17);
  body.add(legL, legR);

  // Torso with plate carrier and belt.
  const torso = new THREE.Group();
  torso.position.y = 1.16;
  const chest = box(0.58, 0.62, 0.36, mats.cloth, 0, 0.05, 0);
  const plate = box(0.48, 0.44, 0.12, mats.vest, 0, 0.06, 0.2);
  const belt = box(0.56, 0.1, 0.34, mats.metal, 0, -0.28, 0);
  const pouch = box(0.16, 0.14, 0.1, mats.accent, -0.2, -0.14, 0.2);
  torso.add(chest, plate, belt, pouch);

  // Backpack.
  const pack = box(0.42, 0.48, 0.2, mats.vest, 0, 0.06, -0.26);
  torso.add(pack);

  // Head + helmet + visor.
  const head = new THREE.Group();
  head.position.set(0, 0.52, 0);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.1, 8), mats.skin);
  neck.position.y = -0.06;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10), mats.skin);
  skull.position.y = 0.06;
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), mats.helmet);
  helm.position.y = 0.08;
  helm.castShadow = true;
  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.12), mats.helmet);
  brim.position.set(0, 0.08, 0.16);
  const goggles = box(0.24, 0.07, 0.06, mats.visor, 0, 0.03, 0.15);
  head.add(neck, skull, helm, brim, goggles);
  // Static parts that share a material become one draw call each: the head is
  // animated as a whole, so nothing inside it needs its own transform.
  mergeGroup(head);
  torso.add(head);

  // Arms — right arm carries the rifle, left supports the handguard.
  const armPivot = (x) => {
    const g = new THREE.Group();
    g.position.set(x, 0.34, 0);
    const upper = box(0.14, 0.34, 0.15, mats.cloth, 0, -0.16, 0);
    const fore = box(0.12, 0.3, 0.14, mats.vest, 0, -0.42, 0.02);
    const glove = box(0.12, 0.1, 0.12, mats.metal, 0, -0.57, 0.04);
    g.add(upper, fore, glove);
    return g;
  };
  const armR = armPivot(0.34);
  const armL = armPivot(-0.34);
  torso.add(armR, armL);

  // Rifle held across the chest.
  const rifle = new THREE.Group();
  rifle.position.set(0.14, 1.1, 0.3);
  const receiver = box(0.06, 0.09, 0.5, mats.metal, 0, 0, 0.12);
  const barrel = box(0.035, 0.035, 0.34, mats.metal, 0, 0.01, 0.5);
  const stock = box(0.05, 0.1, 0.2, mats.vest, 0, -0.01, -0.16);
  const magazine = box(0.05, 0.18, 0.08, mats.metal, 0, -0.13, 0.1);
  const guard = box(0.03, 0.11, 0.04, mats.metal, 0, -0.07, 0.31);
  const sight = box(0.05, 0.06, 0.1, mats.metal, 0, 0.09, 0.16);
  rifle.add(receiver, barrel, stock, magazine, guard, sight);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.01, 0.68);
  rifle.add(muzzle);
  mergeGroup(rifle);
  root.add(rifle);

  body.add(torso);

  /** Procedural locomotion + aim blending. */
  function animate(dt, speedRatio, aiming) {
    const s = Math.min(1, speedRatio);
    this.phase = (this.phase || 0) + dt * (6 + s * 8);
    const swing = Math.sin(this.phase) * (0.55 + s * 0.55) * s;
    legL.rotation.x = swing;
    legR.rotation.x = -swing;
    armL.rotation.x = -swing * 0.5;
    armR.rotation.x = swing * 0.25;
    torso.position.y = 1.16 + Math.abs(Math.sin(this.phase)) * 0.035 * s;
    torso.rotation.z = Math.sin(this.phase) * 0.02 * s;
    torso.rotation.x = s * 0.07;
    head.rotation.x = -s * 0.05;
    rifle.rotation.x = aiming ? -0.04 : 0.12;
    legL.position.y = 0.88 + Math.abs(Math.cos(this.phase)) * 0.02 * s;
    legR.position.y = 0.88 + Math.abs(Math.sin(this.phase)) * 0.02 * s;
  }

  return { root, body, mats, muzzle, animate, legL, legR, torso, rifle };
}
