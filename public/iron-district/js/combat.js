import * as THREE from '/vendor/three.module.js';
import { fireHitscan, applySpread } from './weapons.js';
import { clamp, lerp, rand } from './config.js';

const IMPACT_COUNT = 24;

/**
 * Damage resolution and feedback: hit markers, impact sparks, the red damage
 * vignette, deaths, grenade blasts and pickups. Rendering is limited to the
 * pooled additive impact sprites, so combat adds almost nothing to the frame.
 */
export class Combat {
  constructor(game) {
    this.game = game;
    this.impacts = [];
    const geo = new THREE.SphereGeometry(0.09, 6, 5);
    for (let i = 0; i < IMPACT_COUNT; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffb45c, transparent: true, opacity: 0, depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      game.scene.add(mesh);
      this.impacts.push({ mesh, life: 0, vx: 0, vy: 0, vz: 0 });
    }
    this.cursor = 0;
  }

  spawnImpact(point, normalDir) {
    for (let i = 0; i < 3; i++) {
      const item = this.impacts[this.cursor];
      this.cursor = (this.cursor + 1) % this.impacts.length;
      item.mesh.position.copy(point);
      item.mesh.material.opacity = 0.9;
      item.mesh.visible = true;
      item.life = 0.22;
      item.vx = rand(-2.4, 2.4) - (normalDir ? normalDir.x : 0) * 1.5;
      item.vy = rand(0.6, 3.0);
      item.vz = rand(-2.4, 2.4) - (normalDir ? normalDir.z : 0) * 1.5;
    }
  }

  update(dt) {
    for (const item of this.impacts) {
      if (!item.mesh.visible) continue;
      item.life -= dt;
      item.vy -= 9 * dt;
      item.mesh.position.x += item.vx * dt;
      item.mesh.position.y += item.vy * dt;
      item.mesh.position.z += item.vz * dt;
      item.mesh.material.opacity = Math.max(0, item.life / 0.22);
      if (item.life <= 0) item.mesh.visible = false;
    }
  }

  /* ---------------------------------------------------------------- */
  /* player fire                                                      */
  /* ---------------------------------------------------------------- */

  /**
   * Resolve one trigger pull for whatever weapon is held: pellets, spread,
   * falloff, tracers and feedback all come from the weapon table.
   */
  playerFire(weapon, player, enemies) {
    const def = weapon.def;
    const origin = player.muzzleWorld(new THREE.Vector3());
    const moving = player.speedRatio > 0.25;
    const baseSpread = (moving ? def.movingSpread : def.spread) +
      weapon.recoil * (def.recoilKick ?? 0.35) * 0.02;
    const pellets = def.pellets || 1;
    const dir = new THREE.Vector3();
    let anyHit = false;

    for (let p = 0; p < pellets; p++) {
      // Buckshot fans out: the first pellet flies straight, the rest fill a cone.
      const spread = p === 0 && pellets > 1
        ? baseSpread
        : baseSpread + (def.pelletSpread || 0);
      dir.copy(player.aimDirection).setY(0).normalize();
      const shotDir = applySpread(dir, spread);
      const shot = fireHitscan(origin, shotDir, {
        range: def.range, enemies, collision: this.game.collision
      });
      this.game.tracers.spawn(origin, shot.point, def.tracer);

      if (shot.target) {
        anyHit = true;
        let damage = def.damage;
        if (def.falloff) {
          const f = def.falloff;
          const t = clamp((shot.distance - f.start) / Math.max(0.001, f.end - f.start), 0, 1);
          damage *= lerp(1, f.min, t);
        }
        const killed = shot.target.hurt(Math.round(damage), player);
        this.spawnImpact(shot.point, shotDir);
        this.game.audio.hit();
        this.game.ui.hitmarker(killed);
        if (killed) this.game.onEnemyKilled(shot.target);
      } else if (shot.blocked) {
        this.spawnImpact(shot.point, shotDir);
      }
    }

    this.game.muzzle.spawn(origin, def.id === 'shotgun' ? 1.15 : def.id === 'sniper' ? 1.05 : 0.85);
    this.game.audio.shot(def.sound || 'rifle');
    this.game.rig.addShake(def.shake ?? 0.05);
    player.hurtTimer = 0;
    return anyHit;
  }

  /* ---------------------------------------------------------------- */
  /* hostile fire                                                     */
  /* ---------------------------------------------------------------- */

  /** One hostile round. Tracers always show; damage is accuracy-gated. */
  enemyFire(enemy, player) {
    const deg = enemy.deg;
    const eyeY = 1.5 * (deg.scale || 1);
    const origin = new THREE.Vector3(enemy.x, eyeY, enemy.z);
    const dir = new THREE.Vector3(
      player.x - enemy.x, player.y + 1.0 - eyeY, player.z - enemy.z
    ).normalize();
    const spread = deg.spread + (player.speedRatio > 0.4 ? 0.02 : 0);
    const shot = fireHitscan(origin, applySpread(dir, spread), {
      range: deg.attackRange + 6, enemies: [], collision: this.game.collision
    });

    const tracerColor = enemy.type === 'sniper' ? 0xc8e8ff
      : enemy.type === 'elite' ? 0xffa06a : 0xff7a4a;
    this.game.tracers.spawn(origin, shot.point, tracerColor);
    this.game.muzzle.spawn(origin, enemy.type === 'sniper' ? 1.1 : 0.7 * (deg.scale || 1));
    this.game.audio.enemyShot();

    if (Math.random() < enemy.accuracy) {
      this.damagePlayer(Math.round(deg.damage * rand(0.85, 1.15)), enemy);
    }
    return true;
  }

  /* ---------------------------------------------------------------- */
  /* area damage (grenades)                                           */
  /* ---------------------------------------------------------------- */

  /**
   * Radial damage with cover: anything behind a wall from the blast point takes
   * nothing. Falloff is quadratic so the edge of the radius is a graze.
   */
  damageArea(center, radius, maxDamage, opts = {}) {
    let hits = 0;
    for (const e of this.game.squad.alive) {
      const d = Math.hypot(e.x - center.x, e.z - center.z);
      if (d > radius) continue;
      if (!this.game.collision.clearLine(center, { x: e.x, y: 1.0, z: e.z })) continue;
      const t = 1 - d / radius;
      const dmg = Math.max(8, Math.round(maxDamage * (0.3 + 0.7 * t * t)));
      const killed = e.hurt(dmg, { x: center.x, z: center.z });
      hits += 1;
      if (killed) this.game.onEnemyKilled(e);
    }

    const player = this.game.player;
    if (player.alive) {
      const pd = Math.hypot(player.x - center.x, player.z - center.z);
      if (pd < radius) {
        const t = 1 - pd / radius;
        const dmg = Math.round(maxDamage * (opts.self ?? 0.5) * (0.3 + 0.7 * t * t));
        if (dmg > 0) this.damagePlayer(dmg, null);
      }
    }
    return hits;
  }

  /* ---------------------------------------------------------------- */
  /* player damage                                                    */
  /* ---------------------------------------------------------------- */

  damagePlayer(amount, source) {
    const player = this.game.player;
    if (!player.alive) return;
    player.health = Math.max(0, player.health - amount);
    player.hurtTimer = 0.18;
    this.game.ui.damageFlash(Math.min(0.85, amount / 22));
    this.game.rig.addShake(0.16);
    this.game.audio.hurt();
    if (player.health <= 0) {
      player.alive = false;
      player.group.rotation.x = -Math.PI * 0.45;
      this.game.audio.death();
      this.game.onPlayerDeath();
    }
  }

  /** Walk-over collectibles, delegated to the loot layer. */
  collectPickups(player) {
    return this.game.loot.collect(player);
  }
}
