import * as THREE from '/vendor/three.module.js';
import { createSoldier } from './soldier.js';
import { CONFIG, clamp, rand } from './config.js';

let enemySeq = 0;
const TAU = Math.PI * 2;

/**
 * The five hostile archetypes. Every number the AI reads lives here, so a
 * balance pass means editing this table and nothing else.
 *
 * health      — effective hit points before the wave health scale
 * speed       — metres per second while manoeuvring
 * sight       — acquisition distance (also the LOS check range)
 * attackRange — maximum firing distance
 * preferMin/Max — the standoff band the archetype tries to hold
 * damage      — per bullet
 * accuracy    — chance a fired round connects
 * burst/cooldown — fire pattern and pause between bursts
 */
export const ARCHETYPES = {
  rifleman: {
    label: 'RIFLEMAN',
    health: 70, speed: 3.5,
    sight: 34, attackRange: 21, preferMin: 8, preferMax: 14,
    damage: 6, accuracy: 0.45, burst: 2, burstGap: 0.13,
    cooldown: [1.9, 2.9], spread: 0.05, strafe: 0.6,
    scale: 1, barColor: 0xd8553f,
    colors: { cloth: 0x6d4238, vest: 0x4a2b26, helmet: 0x5a332c, accent: 0xb4463a, visor: 0xff7a58 }
  },
  heavy: {
    label: 'HEAVY',
    health: 215, speed: 2.25,
    sight: 30, attackRange: 17, preferMin: 5, preferMax: 9,
    damage: 7, accuracy: 0.5, burst: 5, burstGap: 0.1,
    cooldown: [2.2, 3.2], spread: 0.065, strafe: 0.3,
    scale: 1.16, barColor: 0xe0a63a,
    colors: { cloth: 0x3b4147, vest: 0x24292d, helmet: 0x2c3237, accent: 0xc99a2e, visor: 0xffb45c }
  },
  runner: {
    label: 'RUNNER',
    health: 45, speed: 5.7,
    sight: 27, attackRange: 11, preferMin: 2, preferMax: 4,
    damage: 5, accuracy: 0.34, burst: 2, burstGap: 0.1,
    cooldown: [1.2, 1.9], spread: 0.07, strafe: 0.9,
    scale: 0.94, barColor: 0xe0705a,
    melee: { range: 2.2, damage: 9, cooldown: 1.1 },
    colors: { cloth: 0x7a5a34, vest: 0x53401f, helmet: 0x6b512c, accent: 0xe0a63a, visor: 0xffd08a }
  },
  sniper: {
    label: 'SNIPER',
    health: 55, speed: 3.1,
    sight: 56, attackRange: 48, preferMin: 24, preferMax: 38,
    damage: 26, accuracy: 0.62, burst: 1, burstGap: 0,
    cooldown: [2.6, 3.6], spread: 0.006, strafe: 0.2,
    scale: 1, barColor: 0x9fd0e0,
    repositionAfterShot: true, barrelScale: 1.35,
    colors: { cloth: 0x3e4a3a, vest: 0x2b342a, helmet: 0x33402f, accent: 0x8fa9ae, visor: 0x9fe0e8 }
  },
  elite: {
    label: 'ELITE',
    health: 165, speed: 4.2,
    sight: 42, attackRange: 27, preferMin: 9, preferMax: 16,
    damage: 8, accuracy: 0.62, burst: 3, burstGap: 0.1,
    cooldown: [1.5, 2.2], spread: 0.04, strafe: 0.95,
    scale: 1.07, barColor: 0xff8a5a,
    flank: true, repositionEvery: [2.0, 3.2],
    colors: { cloth: 0x2c2f33, vest: 0x1a1c1f, helmet: 0x22262a, accent: 0xd8622c, visor: 0xff9a5c }
  }
};

/** One AI soldier: navigation, standoff, suppression and death. */
export class Enemy {
  constructor(scene, collision, house, nav, x, z, opts = {}) {
    this.id = ++enemySeq;
    this.scene = scene;
    this.collision = collision;
    this.house = house;
    this.nav = nav;

    const deg = opts.type ? ARCHETYPES[opts.type] : ARCHETYPES.rifleman;
    this.deg = deg;
    this.type = opts.type || 'rifleman';
    this.label = deg.label;
    this.tough = deg.health >= 150;

    this.soldier = createSoldier(deg.colors);
    this.group = this.soldier.root;
    if (deg.barrelScale) this.soldier.rifle.scale.z = deg.barrelScale;
    this.group.scale.setScalar(deg.scale);
    scene.add(this.group);

    this.x = x; this.z = z; this.y = 0;
    this.radius = CONFIG.enemy.radius;
    this.maxHealth = Math.round(deg.health * (opts.healthScale || 1));
    this.health = this.maxHealth;
    this.baseSpeed = deg.speed * (opts.speedScale || 1);
    this.speed = this.baseSpeed * rand(0.94, 1.06);
    this.accuracy = Math.min(0.88, deg.accuracy * (opts.accuracyScale || 1));
    this.alive = true;
    this.angle = rand(0, TAU);
    this.vy = 0;
    this.state = 'advance';
    this.fireCooldown = rand(0.5, 1.6);
    this.burst = 0;
    this.burstTimer = 0;
    this.flash = 0;
    this.deadTime = 0;
    this.stuckTime = 0;
    this.stuckStage = 0;
    this.hitPulse = 0;
    this.spawnTime = 0;
    this.scaleIn = 0.01;

    // Navigation state.
    this.slotAngle = opts.slotAngle ?? rand(0, TAU);
    this.path = null;
    this.pathIndex = 0;
    this.navTimer = rand(0, 0.4);
    this.navTargetX = x;
    this.navTargetZ = z;
    this.repositionTimer = rand(0.6, 2.0);
    this.losTimer = 0;
    this.hasLOS = false;
    this.lastSeen = null;
    this.alertTime = 0;
    this.progress = 1;

    this.healthBar = this.makeHealthBar(deg.barColor);
    this.healthBar.position.set(x, 2.12, z);
    scene.add(this.healthBar);
    this.group.position.set(x, 0, z);
    this.group.scale.setScalar(0.01);
  }

  makeHealthBar(color) {
    const g = new THREE.Group();
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.11),
      new THREE.MeshBasicMaterial({ color: 0x141210, transparent: true, opacity: 0.75, depthWrite: false })
    );
    const fill = new THREE.Mesh(
      new THREE.PlaneGeometry(0.88, 0.07),
      new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false })
    );
    fill.position.z = 0.002;
    g.add(bg, fill);
    g.position.y = 2.12 * this.deg.scale;
    this.barFill = fill;
    return g;
  }

  hurt(amount, from) {
    if (!this.alive) return false;
    this.health -= amount;
    this.hitPulse = 0.09;
    this.soldier.mats.cloth.emissive.setHex(0xff4020);
    this.soldier.mats.vest.emissive.setHex(0xff3020);
    if (from) {
      // Getting shot from an unseen angle makes the AI turn and re-acquire.
      this.lastSeen = { x: from.x, z: from.z };
      this.alertTime = 5;
      if (!this.hasLOS) {
        this.angle = Math.atan2(from.x - this.x, from.z - this.z);
        this.path = null;
        this.navTimer = 0;
        this.stuckStage = 0;
      }
    }
    if (this.health <= 0) {
      this.health = 0;
      this.die();
      return true;
    }
    return false;
  }

  die() {
    this.alive = false;
    this.deadTime = 0;
    this.group.rotation.z = 0;
    this.healthBar.visible = false;
    this.path = null;
  }

  dispose() {
    this.scene.remove(this.group);
    this.scene.remove(this.healthBar);
    this.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    this.healthBar.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  }

  /* ---------------------------------------------------------------- */
  /* per-frame AI                                                     */
  /* ---------------------------------------------------------------- */

  update(dt, player, camera, onShoot) {
    if (!this.alive) {
      this.deadTime += dt;
      const t = Math.min(1, this.deadTime / 0.55);
      this.group.rotation.z = -t * Math.PI * 0.48;
      if (this.deadTime > 1.7) this.group.position.y -= dt * 1.4;
      return this.deadTime > 3.4 ? false : true;
    }

    if (this.scaleIn < 1) {
      this.scaleIn = Math.min(1, this.scaleIn + dt * 2.4);
      this.group.scale.setScalar(Math.max(0.01, this.scaleIn) * this.deg.scale);
    }
    if (this.hitPulse > 0) {
      this.hitPulse -= dt;
      if (this.hitPulse <= 0) {
        this.soldier.mats.cloth.emissive.setHex(0x000000);
        this.soldier.mats.vest.emissive.setHex(0x000000);
      }
    }
    this.alertTime = Math.max(0, this.alertTime - dt);

    const dx = player.x - this.x;
    const dz = player.z - this.z;
    const dist = Math.hypot(dx, dz);
    const dirX = dist > 0.001 ? dx / dist : 0;
    const dirZ = dist > 0.001 ? dz / dist : 0;

    // Line of sight is the most expensive test here, so it runs at ~12 Hz and
    // the result is interpolated by the fire/movement logic in between.
    this.losTimer -= dt;
    if (this.losTimer <= 0) {
      this.losTimer = 0.085;
      this.hasLOS = dist < this.deg.sight && this.scaleIn > 0.7 &&
        this.collision.clearLine(
          { x: this.x, y: 1.45, z: this.z },
          { x: player.x, y: player.y + 1.05, z: player.z }
        );
      if (this.hasLOS) {
        this.lastSeen = { x: player.x, z: player.z };
        this.alertTime = 6;
      }
    }
    const los = this.hasLOS;

    this.updateFire(dt, player, dist, los, dirX, dirZ, onShoot);
    this.updateMovement(dt, player, dist, los, dirX, dirZ);

    if (los || this.alertTime > 0.2) {
      this.angle = Math.atan2(dx, dz);
    } else if (this.moveAngle !== undefined && this.progress > 0.25) {
      this.angle = this.moveAngle;
    }
    this.soldier.root.rotation.y = this.angle;
    this.group.position.set(this.x, 0, this.z);
    this.soldier.animate(dt, this.state === 'advance' || this.state === 'reposition' ? 0.85 : 0.12, true);

    if (this.barFill) {
      const ratio = this.health / this.maxHealth;
      this.barFill.scale.x = Math.max(0.001, ratio);
      this.barFill.position.x = -(1 - ratio) * 0.44;
    }
    this.healthBar.position.set(this.x, 2.12 * this.deg.scale, this.z);
    this.healthBar.visible = this.scaleIn > 0.55;
    if (camera) this.healthBar.quaternion.copy(camera.quaternion);
    return true;
  }

  updateFire(dt, player, dist, los, dirX, dirZ, onShoot) {
    const deg = this.deg;
    this.fireCooldown -= dt;

    if (this.burst > 0) {
      this.burstTimer -= dt;
      if (this.burstTimer <= 0) {
        this.burst -= 1;
        this.burstTimer = deg.burstGap;
        if (los && player.alive && onShoot) onShoot(this, player);
      }
      return;
    }

    if (los && this.fireCooldown <= 0 && dist <= deg.attackRange) {
      this.burst = deg.burst;
      this.burstTimer = 0;
      this.fireCooldown = rand(deg.cooldown[0], deg.cooldown[1]);
      if (deg.repositionAfterShot) {
        this.repositionTimer = 0;
        this.path = null;
        this.navTimer = 0;
      }
      return;
    }

    // Melee lunge for the runner when it is already on top of the player.
    const mel = deg.melee;
    if (mel && los && dist < mel.range && player.alive) {
      if (!this.meleeTimer) this.meleeTimer = 0;
      this.meleeTimer -= dt;
      if (this.meleeTimer <= 0) {
        this.meleeTimer = mel.cooldown;
        this.onMelee && this.onMelee(this, mel.damage);
      }
    }
  }

  updateMovement(dt, player, dist, los, dirX, dirZ) {
    const deg = this.deg;
    let moveX = 0;
    let moveZ = 0;
    let speedScale = 1;

    this.repositionTimer -= dt;

    if (deg.repositionEvery && this.repositionTimer <= 0 && los) {
      this.repositionTimer = rand(deg.repositionEvery[0], deg.repositionEvery[1]);
      this.slotAngle += rand(-1.25, 1.25);
      this.path = null;
      this.navTimer = 0;
    }

    // Direct pursuit is only trusted at close range with a clear line; past
    // that the grid path decides, which is what keeps the AI off walls.
    const direct = los && dist < deg.attackRange * 0.85;

    if (direct) {
      if (dist > deg.preferMax) {
        moveX = dirX; moveZ = dirZ;
        this.state = 'advance';
      } else if (dist < deg.preferMin) {
        moveX = -dirX; moveZ = -dirZ;
        this.state = 'backoff';
        speedScale = 0.8;
      } else {
        // Hold the standoff band with a lateral shuffle.
        const strafe = Math.sin(performance.now() * 0.0011 + this.id * 1.7) * deg.strafe;
        moveX = -dirZ * strafe;
        moveZ = dirX * strafe;
        this.state = 'engage';
        speedScale = 0.85;
      }
    } else {
      const target = this.pickNavTarget(player, dist, los);
      const step = this.followPath(dt, target.x, target.z);
      if (step) {
        moveX = step.x; moveZ = step.z;
        this.state = 'advance';
      } else if (los) {
        const strafe = Math.sin(performance.now() * 0.0011 + this.id) * deg.strafe * 0.5;
        moveX = -dirZ * strafe; moveZ = dirX * strafe;
        this.state = 'engage';
      } else {
        this.state = 'search';
      }
    }

    // Tactical flanking pressure: drift the assigned bearing so a squad never
    // stacks on one approach.
    if (!direct && this.state === 'advance' && deg.flank && dist < 26) {
      this.slotAngle += dt * 0.5;
    }

    if (moveX || moveZ) {
      this.moveAngle = Math.atan2(moveX, moveZ);
      this.progress = this.applyMove(dt, moveX, moveZ, this.speed * speedScale);
      if (this.progress < 0.3) {
        this.stuckTime += dt;
        if (this.stuckTime > 0.45) {
          this.stuckStage += 1;
          this.stuckTime = 0;
          this.path = null;
          this.navTimer = 0;
          this.slotAngle += rand(-0.9, 0.9);
          if (this.stuckStage >= 3) {
            // Genuinely boxed in: give the steering a wide berth next time.
            this.navTimer = 0.2;
            this.slotAngle += Math.PI * 0.5;
            this.stuckStage = 0;
          }
        }
      } else {
        this.stuckTime = Math.max(0, this.stuckTime - dt * 1.5);
        if (this.progress > 0.7) this.stuckStage = 0;
      }
    } else {
      this.progress = 1;
      this.stuckTime = 0;
    }
  }

  /** Where the AI wants to be next: a slot on the ring around the player. */
  pickNavTarget(player, dist, los) {
    if (!los) {
      const last = this.lastSeen || { x: player.x, z: player.z };
      return { x: last.x, z: last.z };
    }
    const deg = this.deg;
    const want = clamp(dist, deg.preferMin, deg.preferMax);
    return {
      x: player.x + Math.sin(this.slotAngle) * want,
      z: player.z + Math.cos(this.slotAngle) * want
    };
  }

  /** Re-plan on a timer or when the destination has moved; returns a unit step. */
  followPath(dt, tx, tz) {
    this.navTimer -= dt;
    const moved = Math.hypot(tx - this.navTargetX, tz - this.navTargetZ);
    if (this.navTimer <= 0 || !this.path || this.path.length === 0 || moved > 2.4) {
      this.navTimer = rand(0.55, 0.95);
      this.navTargetX = tx;
      this.navTargetZ = tz;
      this.path = this.nav ? this.nav.findPath(this.x, this.z, tx, tz) : null;
      this.pathIndex = 0;
    }
    if (!this.path || this.path.length === 0) return null;

    while (this.pathIndex < this.path.length) {
      const p = this.path[this.pathIndex];
      if (Math.hypot(p.x - this.x, p.z - this.z) < 0.7) this.pathIndex++;
      else break;
    }
    if (this.pathIndex >= this.path.length) return null;

    const p = this.path[this.pathIndex];
    const dx = p.x - this.x;
    const dz = p.z - this.z;
    const len = Math.hypot(dx, dz) || 1;
    return { x: dx / len, z: dz / len };
  }

  /**
   * Move with collision resolution. Returns the fraction of the requested step
   * that actually happened, which is the stuck signal.
   */
  applyMove(dt, mx, mz, speed) {
    const len = Math.hypot(mx, mz) || 1;
    const step = speed * dt;
    const wantedX = (mx / len) * step;
    const wantedZ = (mz / len) * step;
    const res = this.collision.resolveCircle(
      this.x + wantedX, this.z + wantedZ, this.radius, 0, 0.15, 1.75
    );
    let px = clamp(res.x, -42, 42);
    let pz = clamp(res.z, -42, 42);
    // Interiors stay a player advantage: hostiles never step inside the house.
    if (this.house && this.house.contains(px, pz, 0.6)) { px = this.x; pz = this.z; }
    const moved = Math.hypot(px - this.x, pz - this.z);
    this.x = px;
    this.z = pz;
    return moved / Math.max(0.0001, step);
  }

  /** Nudge away from a squad mate so bodies never fuse together. */
  separateFrom(other, dt) {
    const dx = this.x - other.x;
    const dz = this.z - other.z;
    const d2 = dx * dx + dz * dz;
    const min = 1.05;
    if (d2 > min * min || d2 < 1e-6) return;
    const d = Math.sqrt(d2);
    const push = (min - d) * 1.6 * dt;
    const nx = this.x + (dx / d) * push;
    const nz = this.z + (dz / d) * push;
    const res = this.collision.resolveCircle(nx, nz, this.radius, 0, 0.15, 1.75);
    if (!this.house || !this.house.contains(res.x, res.z, 0.6)) {
      this.x = clamp(res.x, -42, 42);
      this.z = clamp(res.z, -42, 42);
    }
  }
}

/**
 * Owns the hostile squad: spawning from a wave plan, per-frame updates, squad
 * separation and shared slot angles so the group encircles instead of queueing.
 */
export class Squad {
  constructor({ scene, collision, house, nav }) {
    this.scene = scene;
    this.collision = collision;
    this.house = house;
    this.nav = nav;
    this.enemies = [];
    this.slotSeed = 0;
    this.spawnPoints = [
      { x: 0, z: -32 }, { x: -30, z: -2 }, { x: 32, z: 2 },
      { x: -4, z: 30 }, { x: 14, z: 12 }, { x: -14, z: -14 },
      { x: 34, z: -14 }, { x: -34, z: 12 }, { x: 0, z: 40 }, { x: 40, z: -4 }
    ];
  }

  get alive() {
    return this.enemies.filter((e) => e.alive);
  }

  /** Spawn one wave. Returns the number of hostiles created. */
  spawn(plan, playerPos) {
    const roster = [];
    for (const g of plan.groups) {
      for (let i = 0; i < g.count; i++) roster.push(g.type);
    }
    // Elites last so they walk in behind the screen.
    roster.sort((a, b) => (a === 'elite' ? 1 : 0) - (b === 'elite' ? 1 : 0));

    const used = [];
    const count = roster.length;
    this.slotSeed += 0.7;

    for (let i = 0; i < count; i++) {
      const point = this.pickSpawn(playerPos, used);
      used.push(point);
      const slotAngle = this.slotSeed + (i / count) * TAU;
      const enemy = new Enemy(
        this.scene, this.collision, this.house, this.nav,
        point.x, point.z,
        {
          type: roster[i],
          healthScale: plan.healthScale,
          accuracyScale: plan.accuracyScale,
          speedScale: plan.speedScale,
          slotAngle
        }
      );
      this.enemies.push(enemy);
    }
    return count;
  }

  pickSpawn(playerPos, used) {
    let best = this.spawnPoints[0];
    let bestScore = -Infinity;
    for (const p of this.spawnPoints) {
      const d = Math.hypot(p.x - playerPos.x, p.z - playerPos.z);
      const crowded = used.some((u) => Math.hypot(u.x - p.x, u.z - p.z) < 6) ? 14 : 0;
      const score = d + Math.random() * 7 - crowded;
      if (score > bestScore) { bestScore = score; best = p; }
    }
    // Keep the point out of a collider, otherwise the AI starts inside a wall.
    let x = best.x;
    let z = best.z;
    if (this.nav && this.nav.isBlockedWorld(x, z)) {
      const open = this.nav.nearestOpen(this.nav.clampIndex(x, z), 8);
      if (open >= 0) { const c = this.nav.cellCenter(open); x = c.x; z = c.z; }
    }
    return { x: x + rand(-1.4, 1.4), z: z + rand(-1.4, 1.4) };
  }

  update(dt, player, camera, onShoot) {
    const list = this.enemies;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e.onMelee) e.onMelee = (enemy, dmg) => this.onMelee && this.onMelee(enemy, dmg);
      if (!e.update(dt, player, camera, onShoot)) {
        e.dispose();
        list.splice(i, 1);
        i--;
      }
    }

    // Pairwise separation, kept O(n²) because n never exceeds nine.
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (!b.alive) continue;
        a.separateFrom(b, dt);
        b.separateFrom(a, dt);
      }
    }

    return list;
  }

  clear() {
    for (const e of this.enemies) e.dispose();
    this.enemies = [];
  }
}
