import * as THREE from '/vendor/three.module.js';
import { createSoldier } from './soldier.js';
import { CONFIG, clamp, damp } from './config.js';
import { Weapon, WEAPONS, WEAPON_ORDER } from './weapons.js';

const TWO_PI = Math.PI * 2;

function angleLerp(a, b, t) {
  let d = ((b - a + Math.PI) % TWO_PI + TWO_PI) % TWO_PI - Math.PI;
  return a + d * t;
}

/**
 * The soldier the player controls. Movement is accelerated and stopped fast
 * (≈120 ms), collision is swept through the shared collider world, and the
 * floor level follows the building's stair sampler.
 */
export class Player {
  constructor(scene, collision, terrain) {
    this.collision = collision;
    this.terrain = terrain;
    this.soldier = createSoldier({
      cloth: 0x4a5541, vest: 0x323c2f, helmet: 0x3c4736,
      accent: 0xd9a23c, visor: 0x8fe3ea
    });
    this.group = this.soldier.root;
    scene.add(this.group);

    this.radius = CONFIG.player.radius;
    this.maxHealth = CONFIG.player.maxHealth;
    this.health = this.maxHealth;

    // Weapon inventory: the active weapon is the plain `weapon` field so the
    // firing code never has to ask which slot the player is holding.
    this.weapons = new Map();
    this.weapon = null;
    this.weaponId = null;
    this.grenades = 3;
    this.maxGrenades = 4;
    this.throwQueued = false;
    this.x = 18; this.z = -8; this.y = 0;
    this.level = 0;
    this.vx = 0; this.vz = 0;
    this.angle = Math.PI;
    this.alive = true;
    this.speedRatio = 0;
    this.aimDirection = new THREE.Vector3(0, 0, -1);
    this.stepDistance = 0;
    this.hurtTimer = 0;

    this.group.position.set(this.x, 0, this.z);
    this.soldier.root.rotation.y = this.angle;
  }

  get position() { return this.group.position; }

  /* ---------------------------------------------------------------- */
  /* inventory                                                        */
  /* ---------------------------------------------------------------- */

  resetLoadout() {
    this.weapons.clear();
    this.weapon = null;
    this.weaponId = null;
    this.grenades = 3;
    this.giveWeapon('carbine', { select: true });
  }

  giveWeapon(id, opts = {}) {
    if (!WEAPONS[id]) return null;
    let w = this.weapons.get(id);
    if (!w) {
      w = new Weapon(WEAPONS[id]);
      this.weapons.set(id, w);
    }
    if (opts.select || !this.weapon) this.selectWeapon(id);
    return w;
  }

  ownsWeapon(id) { return this.weapons.has(id); }
  getWeapon(id) { return this.weapons.get(id); }

  selectWeapon(id) {
    const w = this.weapons.get(id);
    if (!w) return false;
    if (this.weapon === w) return false;
    this.weapon = w;
    this.weaponId = id;
    // Cancelling a reload on swap keeps the handling predictable.
    w.reloadTimer = 0;
    w.cooldown = Math.max(w.cooldown, 0.16);
    return true;
  }

  selectSlot(slot) {
    for (const [id, w] of this.weapons) {
      if (w.def.slot === slot) return this.selectWeapon(id);
    }
    return false;
  }

  cycleWeapon(dir = 1) {
    const owned = WEAPON_ORDER.filter((id) => this.weapons.has(id));
    if (owned.length < 2) return false;
    const current = this.weaponId;
    let idx = owned.indexOf(current);
    idx = (idx + dir + owned.length) % owned.length;
    return this.selectWeapon(owned[idx]);
  }

  /** Weapons the run owns, in slot order: used by the HUD strip. */
  get loadout() {
    return WEAPON_ORDER.filter((id) => this.weapons.has(id)).map((id) => this.weapons.get(id));
  }

  muzzleWorld(target = new THREE.Vector3()) {
    return this.soldier.muzzle.getWorldPosition(target);
  }

  respawn(x = 18, z = -8) {
    this.health = this.maxHealth;
    this.alive = true;
    this.grenades = 3;
    this.throwQueued = false;
    this.x = x; this.z = z; this.level = 0; this.y = 0;
    this.vx = this.vz = 0;
    this.angle = Math.PI;
    this.hurtTimer = 0;
    this.group.visible = true;
    this.group.position.set(x, 0, z);
    this.group.rotation.set(0, this.angle, 0);
  }

  update(dt, input, aimDir, camShake) {
    if (!this.alive) return;

    const ix = input.x, iz = input.z;
    const len = Math.hypot(ix, iz);
    let dx = 0, dz = 0;
    if (len > 0.001) { dx = ix / Math.max(1, len); dz = iz / Math.max(1, len); }
    const sprinting = input.sprint && len > 0.1;
    const speed = sprinting ? CONFIG.player.runSpeed : CONFIG.player.walkSpeed;

    // Accelerate toward the desired velocity, then bleed off instantly when
    // the stick is released so the soldier stops on a coin.
    const targetVx = dx * speed;
    const targetVz = dz * speed;
    this.vx = damp(this.vx, targetVx, 15, dt);
    this.vz = damp(this.vz, targetVz, 15, dt);

    const nx = this.x + this.vx * dt;
    const nz = this.z + this.vz * dt;
    const resolved = this.collision.resolveCircle(nx, nz, this.radius, this.level, this.y + 0.15, this.y + 1.75);
    this.x = clamp(resolved.x, -CONFIG.mapHalf + 1, CONFIG.mapHalf - 1);
    this.z = clamp(resolved.z, -CONFIG.mapHalf + 1, CONFIG.mapHalf - 1);

    const ground = this.terrain.sampleGround(this.x, this.z, this.level);
    this.level = ground.level;
    this.y = ground.y;

    this.group.position.set(this.x, this.y, this.z);

    // Face the aim vector, never the movement vector: strafing keeps the
    // torso toward the target.
    if (aimDir && aimDir.lengthSq() > 0.001) {
      this.aimDirection.copy(aimDir).setY(0).normalize();
      const targetAngle = Math.atan2(this.aimDirection.x, this.aimDirection.z);
      this.angle = angleLerp(this.angle, targetAngle, 1 - Math.exp(-22 * dt));
    }
    this.group.rotation.y = this.angle;

    const planarSpeed = Math.hypot(this.vx, this.vz);
    this.speedRatio = damp(this.speedRatio, Math.min(1, planarSpeed / CONFIG.player.runSpeed), 10, dt);
    this.soldier.animate(dt, this.speedRatio, true);

    this.stepDistance += planarSpeed * dt;
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.soldier.mats.cloth.emissive.setHex(this.hurtTimer > 0 ? 0x66201a : 0x000000);
    return { step: this.stepDistance > 1.9, sprinting };
  }
}
