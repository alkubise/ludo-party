import * as THREE from '/vendor/three.module.js';

const GRAVITY = -19.5;
const FUSE = 1.65;
const RADIUS = 5.6;
const MAX_DAMAGE = 108;

/**
 * Frag grenades: a thrown body with a real arc, a fuse, an area blast and the
 * feedback to sell it. The projectile is simulated and pooled, the explosion is
 * one flash sprite plus a shock ring, and every damaging query is resolved by
 * Combat so cover rules stay in one place.
 */
export class GrenadeSystem {
  constructor(game) {
    this.game = game;
    this.live = [];
    this.fx = [];
    this.pool = [];

    const geo = new THREE.SphereGeometry(0.1, 8, 6);
    const body = new THREE.MeshLambertMaterial({ color: 0x4a5340 });
    const band = new THREE.MeshLambertMaterial({ color: 0x2b3033 });
    for (let i = 0; i < 8; i++) {
      const mesh = new THREE.Mesh(geo, body);
      mesh.castShadow = true;
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.03, 8), band);
      mesh.add(ring);
      mesh.visible = false;
      game.scene.add(mesh);
      this.pool.push({ mesh, live: false });
    }

    // Explosion FX pool: additive flash + expanding shock ring.
    this.glow = makeGlowTexture();
    for (let i = 0; i < 5; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glow, color: 0xffd08a, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0
      }));
      sprite.visible = false;
      sprite.scale.setScalar(2);
      game.scene.add(sprite);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.55, 0.72, 28),
        new THREE.MeshBasicMaterial({
          color: 0xffc07a, transparent: true, opacity: 0,
          side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.visible = false;
      game.scene.add(ring);
      this.fx.push({ sprite, ring, life: 0 });
    }
    this.cursor = 0;
  }

  /** Throw from the player's chest toward the aim direction. */
  throw(player, dir) {
    if (player.grenades <= 0) return false;
    const slot = this.pool.find((p) => !p.live) || this.pool[0];
    player.grenades -= 1;

    const origin = new THREE.Vector3(
      player.x + dir.x * 0.55,
      player.y + 1.35,
      player.z + dir.z * 0.55
    );
    const speed = 15.5;
    slot.live = true;
    slot.mesh.visible = true;
    slot.mesh.position.copy(origin);
    slot.mesh.scale.setScalar(1);
    this.live.push({
      mesh: slot.mesh,
      slot,
      vx: dir.x * speed,
      vy: 4.4,
      vz: dir.z * speed,
      fuse: FUSE,
      spin: new THREE.Vector3(7, 5, 9),
      bounces: 0
    });

    this.game.audio.grenadeThrow();
    this.game.rig.addShake(0.05);
    return true;
  }

  update(dt) {
    const nav = this.game.nav;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const g = this.live[i];
      g.fuse -= dt;
      g.vy += GRAVITY * dt;
      const nx = g.mesh.position.x + g.vx * dt;
      const nz = g.mesh.position.z + g.vz * dt;

      // Bounce off walls using the navigation grid as a cheap occupancy test.
      let bx = nx;
      let bz = nz;
      if (nav && nav.isBlockedWorld(nx, g.mesh.position.z)) {
        g.vx *= -0.34;
        bx = g.mesh.position.x + g.vx * dt;
      }
      if (nav && nav.isBlockedWorld(bx, nz)) {
        g.vz *= -0.34;
        bz = g.mesh.position.z + g.vz * dt;
      }

      g.mesh.position.x = bx;
      g.mesh.position.z = bz;
      g.mesh.position.y += g.vy * dt;
      g.mesh.rotation.x += g.spin.x * dt;
      g.mesh.rotation.y += g.spin.y * dt;
      g.mesh.rotation.z += g.spin.z * dt;

      if (g.mesh.position.y < 0.1) {
        g.mesh.position.y = 0.1;
        if (g.vy < -1.2) {
          g.vy *= -0.32;
          g.vx *= 0.62;
          g.vz *= 0.62;
          g.bounces += 1;
          if (g.bounces > 3) { g.vx *= 0.6; g.vz *= 0.6; }
        } else {
          g.vy = 0;
          g.vx *= 0.86;
          g.vz *= 0.86;
        }
      }

      if (g.fuse <= 0) {
        this.detonate(g.mesh.position);
        g.slot.live = false;
        g.slot.mesh.visible = false;
        this.live.splice(i, 1);
      }
    }

    for (const f of this.fx) {
      if (f.life <= 0) continue;
      f.life -= dt;
      const t = 1 - Math.max(0, f.life) / 0.45;
      f.sprite.material.opacity = Math.max(0, 1 - t * 1.5);
      f.sprite.scale.setScalar(1.6 + t * 4.2);
      f.ring.scale.setScalar(1 + t * 2.6);
      f.ring.material.opacity = Math.max(0, 0.8 * (1 - t));
      if (f.life <= 0) {
        f.sprite.visible = false;
        f.ring.visible = false;
      }
    }
  }

  detonate(pos) {
    const combat = this.game.combat;
    const center = new THREE.Vector3(pos.x, Math.max(0.25, pos.y), pos.z);
    combat.damageArea(center, RADIUS, MAX_DAMAGE, { self: 0.55, source: 'grenade' });

    const item = this.fx[this.cursor];
    this.cursor = (this.cursor + 1) % this.fx.length;
    item.sprite.position.copy(center).setY(center.y + 0.5);
    item.sprite.visible = true;
    item.sprite.material.opacity = 1;
    item.sprite.scale.setScalar(1.6);
    item.ring.position.copy(center).setY(0.16);
    item.ring.visible = true;
    item.ring.material.opacity = 0.85;
    item.life = 0.45;

    for (let i = 0; i < 5; i++) {
      combat.spawnImpact(
        new THREE.Vector3(
          center.x + (Math.random() - 0.5) * 1.6,
          center.y + Math.random() * 0.8,
          center.z + (Math.random() - 0.5) * 1.6
        ),
        null
      );
    }

    const d = Math.hypot(this.game.player.x - center.x, this.game.player.z - center.z);
    this.game.rig.addShake(Math.max(0.05, 0.55 * (1 - d / 16)));
    this.game.audio.explosion();
    this.game.ui.damageFlash(d < RADIUS ? 0.35 : 0.08);
  }

  clear() {
    for (const g of this.live) {
      g.slot.live = false;
      g.slot.mesh.visible = false;
    }
    this.live.length = 0;
    for (const f of this.fx) {
      f.life = 0;
      f.sprite.visible = false;
      f.ring.visible = false;
    }
  }
}

function makeGlowTexture() {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,248,220,1)');
  g.addColorStop(0.3, 'rgba(255,206,130,0.9)');
  g.addColorStop(0.62, 'rgba(255,150,60,0.34)');
  g.addColorStop(1, 'rgba(255,120,30,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
