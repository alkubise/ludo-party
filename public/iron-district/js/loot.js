import { WEAPONS, WEAPON_ORDER } from './weapons.js';

const KINDS = {
  ammo: { color: 0x4f5b3f, glow: 0xd9b64a, label: 'AMMO' },
  medkit: { color: 0xd8d5c8, glow: 0xd76a58, label: 'MEDKIT' },
  grenade: { color: 0x4a5340, glow: 0x93b77c, label: 'FRAG' },
  weapon: { color: 0x3d4a52, glow: 0xcfd6da, label: 'WEAPON' }
};

/**
 * Loot layer: one list holding the map's fixed supply crates and the drops that
 * hostiles leave behind. Collection, expiry and feedback all live here so the
 * combat code only has to resolve damage.
 */
export class Loot {
  constructor(game) {
    this.game = game;
    this.items = [];
    this.staticCount = 0;
    this.seq = 0;
  }

  /** Adopt the pickups the city placed at load, then arm the drop table. */
  adopt(cityPickups) {
    for (const p of cityPickups) this.items.push(p);
    this.staticCount = this.items.length;
  }

  reset() {
    // Clear dynamic drops, restore the fixed spawn points.
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      if (p.dynamic) { this.remove(p); continue; }
      p.taken = false;
      p.respawnTimer = 0;
      p.fullTimer = 0;
      p.spawnPulse = 0;
      p.group.visible = true;
      p.group.position.y = p.baseY;
    }
  }

  remove(p) {
    const i = this.items.indexOf(p);
    if (i >= 0) this.items.splice(i, 1);
    this.game.scene.remove(p.group);
    p.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  }

  /** Replace a static pickup with a different kind (used by tests). */
  retarget(p, kind, meta = {}) {
    p.kind = kind;
    p.meta = meta;
    return p;
  }

  /* ---------------------------------------------------------------- */
  /* spawning                                                         */
  /* ---------------------------------------------------------------- */

  /** Roll a drop from a dead hostile. */
  dropFrom(enemy) {
    const roll = Math.random();
    const unowned = WEAPON_ORDER.filter((id) => !this.game.player.ownsWeapon(id));
    let kind = null;
    let meta = {};
    if (roll < 0.30) {
      kind = 'ammo';
    } else if (roll < 0.44) {
      kind = 'grenade';
    } else if (roll < 0.55) {
      kind = 'medkit';
    } else if (roll < 0.62 && unowned.length > 0) {
      kind = 'weapon';
      meta = { weapon: unowned[Math.floor(Math.random() * unowned.length)] };
    }
    if (!kind) return null;
    return this.spawn(enemy.x, enemy.z, kind, 0, meta, true);
  }

  /** Create a pickup at a world position. */
  spawn(x, z, kind, level = 0, meta = {}, dynamic = false) {
    const pick = this.game.makePickup(x, z, kind, level, meta);
    if (!pick) return null;
    pick.dynamic = dynamic;
    pick.id = ++this.seq;
    pick.expire = dynamic ? 42 : 0;
    pick.spawnPulse = 0.6;
    this.items.push(pick);
    return pick;
  }

  /* ---------------------------------------------------------------- */
  /* per frame                                                        */
  /* ---------------------------------------------------------------- */

  update(dt) {
    const loc = this.game.player;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      if (p.dynamic) {
        p.expire -= dt;
        if (p.expire <= 0 && !p.taken) { this.remove(p); continue; }
      }
      if (p.taken) {
        if (p.dynamic) { this.remove(p); continue; }
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          p.taken = false;
          p.group.visible = true;
        }
        continue;
      }
      p.group.rotation.y += dt * 1.1;
      p.group.position.y = p.baseY + Math.sin(this.game.time * 2.2 + p.x) * 0.09;
      if (p.spawnPulse > 0) p.spawnPulse -= dt;
      // Fade the last seconds of a dropped item so it does not blink out.
      if (p.dynamic && p.expire < 4) p.group.visible = Math.sin(p.expire * 12) > -0.4;
      else if (p.group.visible === false) p.group.visible = true;
      if (p.fullTimer > 0) p.fullTimer -= dt;
    }
  }

  /** Walk-over collection. Returns the item taken, for feedback. */
  collect(player) {
    for (let i = 0; i < this.items.length; i++) {
      const p = this.items[i];
      if (p.taken) continue;
      if (p.fullTimer > 0) continue;
      if (Math.hypot(p.x - player.x, p.z - player.z) > 1.25) continue;
      if (Math.abs(p.y - 0.3 - player.y) > 1.5) continue;
      const result = this.take(p, player);
      if (result) return result;
    }
    return null;
  }

  take(p, player) {
    const meta = p.meta || {};
    let text = '';
    let audio = 'pickup';

    if (p.kind === 'ammo') {
      const w = player.weapon;
      const added = w.addAmmo(Math.round(w.def.mag * 2.2));
      if (added === 0) { p.fullTimer = 2.5; return null; }
      text = `+${added} ${w.def.short} ROUNDS`;
    } else if (p.kind === 'medkit') {
      const before = player.health;
      player.health = Math.min(player.maxHealth, player.health + 40);
      if (player.health === before) { p.fullTimer = 2.5; return null; }
      text = `+${Math.round(player.health - before)} HEALTH`;
    } else if (p.kind === 'grenade') {
      const before = player.grenades;
      player.grenades = Math.min(player.maxGrenades, player.grenades + 1);
      if (player.grenades === before) { p.fullTimer = 2.5; return null; }
      text = `+1 FRAG (${player.grenades})`;
    } else if (p.kind === 'weapon') {
      const id = meta.weapon || 'smg';
      const def = WEAPONS[id];
      if (!def) return null;
      if (player.ownsWeapon(id)) {
        const w = player.getWeapon(id);
        const added = w.addAmmo(Math.round(def.mag * 2));
        if (added === 0) { p.fullTimer = 2.5; return null; }
        text = `+${added} ${def.short} ROUNDS`;
      } else {
        player.giveWeapon(id, { select: true });
        text = `${def.name} ACQUIRED`;
        audio = 'weapon';
      }
    }

    p.taken = true;
    if (p.dynamic) this.remove(p);
    else {
      p.group.visible = false;
      p.respawnTimer = 26;
    }
    this.game.ui.toast(text);
    this.game.ui.pickupFlash(p.kind);
    this.game.audio[audio] ? this.game.audio[audio]() : this.game.audio.pickup();
    if (p.kind === 'weapon') this.game.ui.refreshWeapons(this.game.player);
    return { kind: p.kind, text };
  }

  /** Nearest item of a kind, for the debug surface and the minimap blink. */
  nearest(x, z, kind) {
    let best = null;
    let bestD = Infinity;
    for (const p of this.items) {
      if (p.taken) continue;
      if (kind && p.kind !== kind) continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }
}

export { KINDS as LOOT_KINDS };
