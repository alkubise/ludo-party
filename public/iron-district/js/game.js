import * as THREE from '/vendor/three.module.js';
import { CONFIG, QUALITY, clamp } from './config.js';
import { CollisionWorld } from './collision.js';
import { createRenderer, createScene, createLights, followSun, resize } from './renderer.js';
import { CameraRig } from './camera.js';
import { City } from './city.js';
import { Player } from './player.js';
import { Squad } from './enemy.js';
import { Combat } from './combat.js';
import { WEAPONS, TracerPool, MuzzleFlashes } from './weapons.js';
import { Input, TouchControls } from './controls.js';
import { AudioEngine } from './audio.js';
import { NavGrid } from './nav.js';
import { planWave, waveBanner, RECOVERY_TIME } from './waves.js';
import { GrenadeSystem } from './grenades.js';
import { Loot } from './loot.js';
import { Minimap } from './minimap.js';
import { makePickup } from './props.js';

export class Game {
  constructor({ canvas, qualityKey = 'medium', touchMode = false, ui }) {
    this.canvas = canvas;
    this.ui = ui;
    this.touchMode = touchMode;
    this.state = 'menu';
    this.time = 0;
    this.wave = 0;
    this.kills = 0;
    this.nextWaveTimer = 0;
    this.plan = null;
    this.driveInput = null;
    this.driveTime = 0;
    this.fps = 60;
    this._fpsAcc = 0;
    this._fpsFrames = 0;
    this._firePrev = false;

    const built = createRenderer(canvas, qualityKey);
    this.renderer = built.renderer;
    this.quality = built.quality;
    this.scene = createScene(qualityKey);
    this.lights = createLights(this.scene, qualityKey);

    this.camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.4, 220);
    this.rig = new CameraRig(this.camera);

    this.collision = new CollisionWorld();
    this.city = new City(this.scene, this.collision, qualityKey);

    // The grid bakes from the collision world, so it must exist after the city.
    this.nav = new NavGrid(this.collision);

    this.player = new Player(this.scene, this.collision, this.city.house);
    this.player.resetLoadout();
    this.squad = new Squad({
      scene: this.scene,
      collision: this.collision,
      house: this.city.house,
      nav: this.nav
    });
    // Runner melee lands through the same damage path as gunfire.
    this.squad.onMelee = (enemy, dmg) => {
      if (this.state === 'playing') this.combat.damagePlayer(dmg, enemy);
    };

    this.tracers = new TracerPool(this.scene);
    this.muzzle = new MuzzleFlashes(this.scene);
    this.combat = new Combat(this);
    this.audio = new AudioEngine();

    this.loot = new Loot(this);
    this.loot.adopt(this.city.pickups);
    this.grenades = new GrenadeSystem(this);

    const mapEl = document.getElementById('minimap');
    this.minimap = mapEl ? new Minimap(mapEl, this.city) : null;

    this.aimDir = new THREE.Vector3(0, 0, -1);
    this.aimPoint = new THREE.Vector3();
    this.aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.raycaster = new THREE.Raycaster();
    this.mouseNdc = new THREE.Vector2();

    this.input = new Input(canvas);
    this.touch = new TouchControls(document.getElementById('touch-controls'));

    // Direct slot selection from the HUD strip (mouse and touch alike).
    if (this.ui.onWeaponSlot) {
      this.ui.onWeaponSlot((slot) => this.selectSlot(slot));
    }

    this.rig.setTarget(this.player.x, this.player.y, this.player.z);
    this.city.house.updateCutaway(this.player, this.camera);

    this._mag = -1; this._res = -1; this._rel = null;
    this._hp = -1; this._hostiles = -1;
    this._gren = -1; this._wpn = null; this._loadoutLen = -1;
    this._wavePlan = null;

    this._tmpVec = new THREE.Vector3();
    this.loop = this.loop.bind(this);
    this.lastT = performance.now();
    this.running = false;
  }

  /* ---------------------------------------------------------------- */
  /* lifecycle                                                        */
  /* ---------------------------------------------------------------- */

  start() {
    this.state = 'playing';
    this.time = 0;
    this.wave = 0;
    this.kills = 0;
    this.nextWaveTimer = 0;
    this.plan = null;
    this.squad.clear();
    this.grenades.clear();
    this.player.respawn(18, -8);
    this.player.resetLoadout();
    this.loot.reset();
    this.rig.setTarget(this.player.x, this.player.y, this.player.z);
    this.ui.hideStart();
    this.ui.hideGameOver();
    this.ui.setHealth(1, this.player.health);
    this.ui.refreshWeapons(this.player);
    this.audio.init();
    this.audio.resume();
    this.spawnWave();
  }

  spawnWave() {
    this.wave += 1;
    this.plan = planWave(this.wave);
    const count = this.squad.spawn(this.plan, this.player);
    const banner = waveBanner(this.plan);
    this.ui.banner(banner.title, banner.sub, 2.8);
    this.ui.setSquad(this.wave, count, this.kills);
    this.ui.setWaveInfo(this.plan);
    this.audio.wave();
  }

  beginRecovery() {
    this.nextWaveTimer = RECOVERY_TIME;
    this.ui.banner('SECTOR CLEAR', `NEXT WAVE IN ${Math.round(RECOVERY_TIME)}s`, 2.4);
    this.ui.toast('MOVE UP — RESUPPLY NOW');
    this.audio.wave();
  }

  onEnemyKilled(enemy) {
    this.kills += 1;
    const label = enemy && enemy.label ? `${enemy.label} DOWN` : 'HOSTILE DOWN';
    this.ui.toast(label);
    if (enemy) this.loot.dropFrom(enemy);
    this.ui.setSquad(this.wave, this.squad.alive.length, this.kills);
    if (this.squad.alive.length === 0 && this.nextWaveTimer <= 0) this.beginRecovery();
  }

  onPlayerDeath() {
    this.state = 'over';
    this.input.cancelFire();
    this.touch.cancelFire();
    const stats = `WAVE ${this.wave} · ${this.kills} ELIMINATIONS · ${Math.round(this.time)}s`;
    this.ui.showGameOver(stats);
  }

  /* ---------------------------------------------------------------- */
  /* weapons                                                          */
  /* ---------------------------------------------------------------- */

  selectSlot(slot) {
    if (this.state !== 'playing') return false;
    const changed = this.player.selectSlot(slot);
    if (changed) {
      this.audio.weapon();
      this.ui.refreshWeapons(this.player);
      this.ui.toast(this.player.weapon.def.name);
    }
    return changed;
  }

  cycleWeapon(dir = 1) {
    if (this.state !== 'playing') return false;
    const changed = this.player.cycleWeapon(dir);
    if (changed) {
      this.audio.weapon();
      this.ui.refreshWeapons(this.player);
      this.ui.toast(this.player.weapon.def.name);
    }
    return changed;
  }

  throwGrenade() {
    if (this.state !== 'playing' || !this.player.alive) return false;
    if (this.player.grenades <= 0) {
      this.audio.empty();
      this.ui.toast('NO FRAGS');
      return false;
    }
    const ok = this.grenades.throw(this.player, this.aimDir);
    if (ok) {
      this.ui.toast('FRAG OUT');
      this.ui.setGrenades(this.player.grenades, this.player.maxGrenades);
    }
    return ok;
  }

  /* ---------------------------------------------------------------- */
  /* input                                                            */
  /* ---------------------------------------------------------------- */

  sampleInput() {
    if (this.driveTime > 0) {
      const d = this.driveInput || {};
      return {
        x: d.x || 0, z: d.z || 0, sprint: !!d.sprint,
        fire: !!d.fire, reload: false, grenade: false, cycle: 0, slot: null
      };
    }
    if (this.touchMode) {
      return {
        x: this.touch.x, z: this.touch.z, sprint: this.touch.sprint,
        fire: this.touch.fireHeld, reload: this.touch.consumeReload(),
        grenade: this.touch.consumeGrenade(),
        cycle: this.touch.consumeCycle(),
        slot: null
      };
    }
    return {
      x: this.input.x, z: this.input.z, sprint: this.input.sprint,
      fire: this.input.fireHeld, reload: this.input.consumeReload(),
      grenade: this.input.consumeGrenade(),
      cycle: this.input.consumeCycle(),
      slot: this.input.consumeSlot()
    };
  }

  updateAim() {
    if (this.touchMode) {
      const d = this.touch.aimDirection;
      if (d) this.aimDir.set(d.x, 0, d.z).normalize();
      this.aimPoint.copy(this.player.position).addScaledVector(this.aimDir, 16);
      this.aimPoint.y = this.player.y + 1.1;
      return;
    }
    this.mouseNdc.x = (this.input.mouseX / window.innerWidth) * 2 - 1;
    this.mouseNdc.y = -(this.input.mouseY / window.innerHeight) * 2 + 1;
    this.raycaster.setFromCamera(this.mouseNdc, this.camera);
    this.aimPlane.constant = -(this.player.y + 1.05);
    const hit = this.raycaster.ray.intersectPlane(this.aimPlane, this._tmpVec);
    if (hit) {
      const dx = hit.x - this.player.x;
      const dz = hit.z - this.player.z;
      if (Math.hypot(dx, dz) > 0.4) {
        this.aimDir.set(dx, 0, dz).normalize();
        this.aimPoint.copy(hit);
      } else {
        this.aimPoint.copy(this.player.position).addScaledVector(this.aimDir, 16);
      }
    }
  }

  /* ---------------------------------------------------------------- */
  /* loop                                                             */
  /* ---------------------------------------------------------------- */

  loop() {
    if (!this.running) {
      this.running = true;
      this.lastT = performance.now();
      requestAnimationFrame(this.loop);
      return;
    }
    const now = performance.now();
    let dt = (now - this.lastT) / 1000;
    this.lastT = now;
    if (!Number.isFinite(dt) || dt < 0) dt = 0;
    dt = Math.min(dt, 0.05);

    this._fpsAcc += dt;
    this._fpsFrames += 1;
    if (this._fpsAcc > 0.5) {
      this.fps = Math.round(this._fpsFrames / this._fpsAcc);
      this._fpsAcc = 0;
      this._fpsFrames = 0;
    }

    // A frame error must never stop the simulation.
    try {
      this.updateFrame(dt);
      this.renderer.render(this.scene, this.camera);
    } catch (err) {
      console.error('[IRON] frame error', err);
    }
    requestAnimationFrame(this.loop);
  }

  updateFrame(dt) {
    this.time += dt;
    this.updateAim();

    if (this.state === 'playing') {
      if (this.driveTime > 0) this.driveTime -= dt;
      const input = this.sampleInput();
      const result = this.player.update(dt, input, this.aimDir);
      if (result && result.step) {
        this.player.stepDistance = 0;
        this.audio.step();
      }

      this.updateWeapon(dt, input);

      if (this.nextWaveTimer > 0) {
        this.nextWaveTimer -= dt;
        if (this.nextWaveTimer <= 0) this.spawnWave();
      }
    } else if (this.state === 'menu') {
      this.player.update(dt, { x: 0, z: 0, sprint: false }, this.aimDir);
    }

    this.city.house.updateCutaway(this.player, this.camera);

    const inside = this.city.house.inside;
    this.rig.update(dt, this.player.position, this._tmpVec.copy(this.aimDir).multiplyScalar(2.6), inside);

    this.squad.update(dt, this.player, this.camera, (e, p) => this.combat.enemyFire(e, p));
    this.combat.update(dt);
    this.grenades.update(dt);
    this.tracers.update(dt);
    this.muzzle.update(dt);
    this.loot.update(dt);
    if (this.state === 'playing') this.combat.collectPickups(this.player);

    // Keep the wave loop alive even if a kill happened outside a shot.
    if (this.state === 'playing' && this.wave > 0 && this.squad.alive.length === 0 && this.nextWaveTimer <= 0) {
      this.beginRecovery();
    }

    followSun(this.lights.sun, this.player.x, this.player.z);
    this.syncHud();
    if (this.minimap) this.minimap.update(dt, this.player, this.squad.alive, this.loot);
    if (!this.touchMode && this.state === 'playing') {
      this.ui.aimAt(this.input.mouseX, this.input.mouseY);
    }
  }

  updateWeapon(dt, input) {
    const w = this.player.weapon;
    const reloaded = w.update(dt);
    if (reloaded === 'reloaded') this.ui.toast('MAG READY');

    if (input.slot !== null && input.slot !== undefined) this.selectSlot(input.slot);
    if (input.cycle) this.cycleWeapon(input.cycle);
    if (input.grenade) this.throwGrenade();

    if (input.reload) {
      if (w.startReload()) this.audio.reload();
    }

    const pressed = input.fire && !this._firePrev;
    this._firePrev = input.fire;
    const wantsFire = w.def.auto ? input.fire : pressed;

    if (wantsFire && this.player.alive) {
      if (w.canFire) {
        w.fire();
        this.combat.playerFire(w, this.player, this.squad.alive);
      } else if (w.mag === 0 && !w.reloading) {
        this.audio.empty();
        if (w.startReload()) this.audio.reload();
      }
    }
  }

  /* ---------------------------------------------------------------- */
  /* HUD                                                              */
  /* ---------------------------------------------------------------- */

  syncHud() {
    const p = this.player;
    const w = p.weapon;
    if (this._hp !== p.health) {
      this._hp = p.health;
      this.ui.setHealth(p.health / p.maxHealth, p.health);
    }
    if (this._mag !== w.mag || this._res !== w.reserve || this._rel !== w.reloading || this._wpn !== w.def.id) {
      this._mag = w.mag; this._res = w.reserve; this._rel = w.reloading; this._wpn = w.def.id;
      this.ui.setAmmo(w.mag, w.reserve, w.reloading, w.def.name);
      this.ui.setWeaponActive(w.def.slot);
    }
    if (this._gren !== p.grenades) {
      this._gren = p.grenades;
      this.ui.setGrenades(p.grenades, p.maxGrenades);
    }
    if (this._loadoutLen !== p.weapons.size) {
      this._loadoutLen = p.weapons.size;
      this.ui.refreshWeapons(p);
    }
    const hostiles = this.squad.alive.length;
    if (this._hostiles !== hostiles) {
      this._hostiles = hostiles;
      this.ui.setSquad(this.wave, hostiles, this.kills);
    }
    this.ui.update(1 / 60);
  }

  resize() {
    resize(this.renderer, this.camera);
    if (this.minimap) this.minimap.resize();
  }

  /* ---------------------------------------------------------------- */
  /* loot plumbing (Loot calls back here)                             */
  /* ---------------------------------------------------------------- */

  makePickup(x, z, kind, level = 0, meta = {}) {
    return makePickup(this.scene, x, z, kind, level, meta);
  }

  /* ---------------------------------------------------------------- */
  /* debug / test surface                                             */
  /* ---------------------------------------------------------------- */

  snapshot() {
    const h = this.city.house;
    const p = this.player;
    return {
      state: this.state,
      wave: this.wave,
      waveName: this.plan ? this.plan.name : null,
      kills: this.kills,
      fps: this.fps,
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      nextWaveIn: +Math.max(0, this.nextWaveTimer).toFixed(1),
      player: {
        x: +p.x.toFixed(2),
        y: +p.y.toFixed(2),
        z: +p.z.toFixed(2),
        level: p.level,
        health: p.health,
        alive: p.alive,
        angle: +p.angle.toFixed(2),
        mag: p.weapon.mag,
        reserve: p.weapon.reserve,
        reloading: p.weapon.reloading,
        weapon: p.weaponId,
        weapons: Array.from(p.weapons.keys()),
        grenades: p.grenades
      },
      enemies: this.squad.enemies.filter((e) => e.alive).map((e) => ({
        id: e.id, type: e.type, x: +e.x.toFixed(2), z: +e.z.toFixed(2),
        health: e.health, maxHealth: e.maxHealth, state: e.state,
        dist: +Math.hypot(e.x - p.x, e.z - p.z).toFixed(2),
        path: e.path ? e.path.length : 0
      })),
      camera: {
        x: +this.camera.position.x.toFixed(2),
        y: +this.camera.position.y.toFixed(2),
        z: +this.camera.position.z.toFixed(2)
      },
      house: {
        inside: h.inside,
        upperVisible: h.l1.visible,
        roofVisible: h.roof.visible,
        fade: h.fades.map((f) => +f.current.toFixed(2))
      },
      nav: this.nav.debugCoverage(),
      loot: {
        total: this.loot.items.length,
        static: this.loot.staticCount,
        dynamic: this.loot.items.filter((i) => i.dynamic && !i.taken).length
      },
      grenadeProjectiles: this.grenades.live.length,
      minimap: this.minimap ? { size: this.minimap.size, dpr: this.minimap.dpr } : null
    };
  }

  teleport(x, z, level = 0) {
    this.player.x = x;
    this.player.z = z;
    this.player.level = level;
    this.player.y = level * 3;
    this.player.group.position.set(x, this.player.y, z);
    this.rig.setTarget(x, this.player.y, z);
  }

  drive(input, seconds = 1) {
    this.driveInput = input;
    this.driveTime = seconds;
  }

  shootOnce() {
    const w = this.player.weapon;
    if (!w.canFire) return false;
    w.fire();
    this.combat.playerFire(w, this.player, this.squad.alive);
    return true;
  }

  /* Extra hooks used by the automated checks. */

  arm(id) {
    this.player.giveWeapon(id, { select: true });
    this.ui.refreshWeapons(this.player);
    return this.player.weaponId;
  }

  spawnType(type, x, z) {
    const px = x ?? this.player.x + 8;
    const pz = z ?? this.player.z;
    const plan = { groups: [{ type, count: 1 }], healthScale: 1, accuracyScale: 1, speedScale: 1 };
    const before = this.squad.enemies.length;
    this.squad.spawn(plan, { x: px, z: pz });
    return this.squad.enemies[before] || null;
  }

  dropAt(x, z, kind, meta = {}) {
    return this.loot.spawn(x, z, kind, 0, meta, true);
  }
}
