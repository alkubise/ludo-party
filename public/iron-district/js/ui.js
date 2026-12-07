import { QUALITY } from './config.js';
import { WEAPON_ORDER, WEAPONS } from './weapons.js';

const $ = (id) => document.getElementById(id);

/** HUD, banners and overlays. Pure DOM: it reads state, never owns it. */
export class UI {
  constructor() {
    this.healthFill = $('health-fill');
    this.healthValue = $('health-value');
    this.ammoMag = $('ammo-mag');
    this.ammoReserve = $('ammo-reserve');
    this.weaponName = $('weapon-name');
    this.grenadeCount = $('grenade-count');
    this.waveValue = $('wave-value');
    this.hostilesValue = $('hostiles-value');
    this.killsValue = $('kills-value');
    this.waveNameEl = $('wave-name');
    this.waveBanner = $('wave-banner');
    this.waveBannerTitle = $('wave-banner-title');
    this.waveBannerSub = $('wave-banner-sub');
    this.hitmarkerEl = $('hitmarker');
    this.crosshairEl = $('crosshair');
    this.aimX = window.innerWidth * 0.5;
    this.aimY = window.innerHeight * 0.45;
    this.damageEl = $('damage');
    this.toastEl = $('toast');
    this.startScreen = $('start-screen');
    this.gameoverScreen = $('gameover-screen');
    this.deployBtn = $('btn-deploy');
    this.restartBtn = $('btn-restart');
    this.reloadBtn = $('btn-reload');
    this.grenadeBtn = $('btn-grenade');
    this.startStats = $('start-stats');
    this.deathStats = $('death-stats');
    this.qualityButtons = Array.from(document.querySelectorAll('[data-quality]'));
    this.slotButtons = Array.from(document.querySelectorAll('.wslot'));
    this.toastTimer = 0;
    this.bannerTimer = 0;
    this.flashTimer = 0;
    this._slotHandler = null;
  }

  setQuality(key) {
    this.qualityButtons.forEach((b) => b.classList.toggle('active', b.dataset.quality === key));
  }

  onDeploy(fn) { this.deployBtn.addEventListener('click', fn); }
  onRestart(fn) { this.restartBtn.addEventListener('click', fn); }
  onQuality(fn) {
    this.qualityButtons.forEach((b) => b.addEventListener('click', () => {
      this.setQuality(b.dataset.quality);
      fn(b.dataset.quality);
    }));
  }

  /** Weapon strip taps: mouse and touch both hit these buttons. */
  onWeaponSlot(fn) {
    this._slotHandler = fn;
    for (const btn of this.slotButtons) {
      const activate = (e) => {
        e.preventDefault();
        e.stopPropagation();
        fn(Number(btn.dataset.slot));
      };
      btn.addEventListener('click', activate);
    }
  }

  hideStart() {
    this.startScreen.classList.add('hidden');
    document.body.classList.add('playing');
  }

  showStart(stats) {
    this.startScreen.classList.remove('hidden');
    if (stats && this.startStats) this.startStats.textContent = stats;
  }

  showGameOver(stats) {
    this.gameoverScreen.classList.remove('hidden');
    if (this.deathStats) this.deathStats.textContent = stats;
  }

  hideGameOver() { this.gameoverScreen.classList.add('hidden'); }

  setHealth(ratio, value) {
    this.healthFill.style.width = `${Math.max(0, Math.min(1, ratio)) * 100}%`;
    this.healthFill.classList.toggle('low', ratio < 0.34);
    this.healthValue.textContent = Math.max(0, Math.round(value));
  }

  setAmmo(mag, reserve, reloading, name) {
    this.ammoMag.textContent = mag;
    this.ammoReserve.textContent = reserve;
    this.ammoMag.classList.toggle('empty', mag === 0);
    this.weaponName.textContent = name;
    if (this.reloadBtn) this.reloadBtn.classList.toggle('reloading', !!reloading);
  }

  setGrenades(count) {
    if (!this.grenadeCount) return;
    this.grenadeCount.textContent = count;
    this.grenadeCount.classList.toggle('empty', count === 0);
    if (this.grenadeBtn) this.grenadeBtn.classList.toggle('empty', count === 0);
  }

  /** Rebuild the slot strip from the player's inventory. */
  refreshWeapons(player) {
    if (!this.slotButtons.length) return;
    const active = player.weapon ? player.weapon.def.slot : -1;
    for (const btn of this.slotButtons) {
      const slot = Number(btn.dataset.slot);
      const id = WEAPON_ORDER[slot - 1];
      const def = WEAPONS[id];
      const owned = !!(def && player.ownsWeapon(id));
      const nameEl = btn.querySelector('.ws-name');
      if (nameEl) nameEl.textContent = owned ? def.short : '—';
      btn.classList.toggle('locked', !owned);
      btn.classList.toggle('active', owned && slot === active);
      btn.disabled = !owned;
    }
  }

  setWeaponActive(slot) {
    for (const btn of this.slotButtons) {
      btn.classList.toggle('active', Number(btn.dataset.slot) === slot && !btn.classList.contains('locked'));
    }
  }

  setWaveInfo(plan) {
    if (this.waveNameEl) this.waveNameEl.textContent = plan ? plan.name : '';
  }

  setSquad(wave, hostiles, kills) {
    this.waveValue.textContent = String(wave).padStart(2, '0');
    this.hostilesValue.textContent = hostiles;
    this.killsValue.textContent = kills;
  }

  /** Park the reticle (and the hit marker) on the pointer. */
  aimAt(x, y) {
    this.aimX = x;
    this.aimY = y;
    if (this.crosshairEl) this.crosshairEl.style.transform = `translate(${x}px, ${y}px)`;
  }

  hitmarker(kill) {
    const touch = document.body.classList.contains('touch');
    this.hitmarkerEl.style.left = `${touch ? window.innerWidth / 2 : this.aimX}px`;
    this.hitmarkerEl.style.top = `${touch ? window.innerHeight * 0.45 : this.aimY}px`;
    this.hitmarkerEl.classList.remove('show', 'kill');
    void this.hitmarkerEl.offsetWidth;
    this.hitmarkerEl.classList.add('show');
    if (kill) this.hitmarkerEl.classList.add('kill');
    clearTimeout(this._hm);
    this._hm = setTimeout(() => this.hitmarkerEl.classList.remove('show', 'kill'), 130);
  }

  damageFlash(strength) {
    this.flashTimer = Math.max(this.flashTimer, 0.28);
    this.damageEl.style.opacity = String(Math.min(0.9, 0.25 + strength));
  }

  pickupFlash(kind) {
    document.body.dataset.pickup = kind;
    clearTimeout(this._pf);
    this._pf = setTimeout(() => { delete document.body.dataset.pickup; }, 240);
  }

  toast(text) {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('show');
    clearTimeout(this._toast);
    this._toast = setTimeout(() => this.toastEl.classList.remove('show'), 1100);
  }

  banner(title, sub, duration = 2.2) {
    this.waveBannerTitle.textContent = title;
    this.waveBannerSub.textContent = sub || '';
    this.waveBanner.classList.remove('show');
    void this.waveBanner.offsetWidth;
    this.waveBanner.classList.add('show');
    clearTimeout(this._banner);
    this._banner = setTimeout(() => this.waveBanner.classList.remove('show'), duration * 1000);
  }

  update(dt) {
    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) this.damageEl.style.opacity = '0';
    }
  }
}

export function qualityLabel(key) {
  return QUALITY[key] ? QUALITY[key].label : key;
}
