import { clamp } from './config.js';

/** Desktop input: WASD / arrows, mouse aim, hold to fire, R to reload, Shift to sprint. */
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.fireHeld = false;
    this.mouseX = window.innerWidth * 0.5;
    this.mouseY = window.innerHeight * 0.5;
    this.reloadQueued = false;
    this.grenadeQueued = false;
    this.cycleQueued = 0;
    this.slotQueued = null;
    this.enabled = true;
    this.isTouch = false;

    this.onKeyDown = (e) => {
      if (!this.enabled) return;
      this.keys.add(e.code);
      if (e.code === 'KeyR') this.reloadQueued = true;
      if (e.code === 'KeyG') this.grenadeQueued = true;
      if (e.code === 'KeyQ') this.cycleQueued += 1;
      if (/^Digit[1-5]$/.test(e.code)) this.slotQueued = Number(e.code.slice(5));
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    };
    this.onWheel = (e) => {
      if (!this.enabled) return;
      this.cycleQueued += e.deltaY > 0 ? 1 : -1;
      e.preventDefault();
    };
    this.onKeyUp = (e) => this.keys.delete(e.code);
    this.onBlur = () => { this.keys.clear(); this.fireHeld = false; };
    this.onMouseMove = (e) => { this.mouseX = e.clientX; this.mouseY = e.clientY; };
    this.onMouseDown = (e) => {
      if (!this.enabled) return;
      if (e.button === 0) this.fireHeld = true;
    };
    this.onMouseUp = (e) => { if (e.button === 0) this.fireHeld = false; };
    this.onContext = (e) => e.preventDefault();

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    canvas.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    canvas.addEventListener('contextmenu', this.onContext);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });

    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) this.isTouch = true;
  }

  get x() {
    return (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
  }

  get z() {
    return (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) -
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0);
  }

  get sprint() { return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'); }

  consumeReload() {
    if (!this.reloadQueued) return false;
    this.reloadQueued = false;
    return true;
  }

  consumeGrenade() {
    if (!this.grenadeQueued) return false;
    this.grenadeQueued = false;
    return true;
  }

  consumeCycle() {
    if (!this.cycleQueued) return 0;
    const dir = this.cycleQueued > 0 ? 1 : -1;
    this.cycleQueued = 0;
    return dir;
  }

  consumeSlot() {
    const s = this.slotQueued;
    this.slotQueued = null;
    return s;
  }

  cancelFire() { this.fireHeld = false; }
}

/**
 * Touch layout: left thumb drives a relative joystick, right thumb aims and
 * fires as soon as it leaves the deadzone, with dedicated reload and sprint.
 */
export class TouchControls {
  constructor(root) {
    this.root = root;
    this.moveVec = { x: 0, z: 0 };
    this.aimVec = { x: 0, z: 0 };
    this.aiming = false;
    this.sprintHeld = false;
    this.reloadQueued = false;
    this.grenadeQueued = false;
    this.cycleQueued = 0;
    this.enabled = true;

    this.movePad = root.querySelector('#stick-move');
    this.moveKnob = root.querySelector('#stick-move .knob');
    this.aimPad = root.querySelector('#stick-aim');
    this.aimKnob = root.querySelector('#stick-aim .knob');
    this.reloadBtn = root.querySelector('#btn-reload');
    this.sprintBtn = root.querySelector('#btn-sprint');
    this.grenadeBtn = root.querySelector('#btn-grenade');
    this.swapBtn = root.querySelector('#btn-swap');

    this.bindPad(this.movePad, this.moveKnob, (vec) => {
      this.moveVec.x = vec.x;
      this.moveVec.z = vec.y;
    }, () => { this.moveVec.x = 0; this.moveVec.z = 0; });

    this.bindPad(this.aimPad, this.aimKnob, (vec) => {
      const len = Math.hypot(vec.x, vec.y);
      this.aiming = len > 0.32;
      if (this.aiming) {
        const inv = 1 / Math.max(len, 0.001);
        this.aimVec.x = vec.x * inv;
        this.aimVec.z = vec.y * inv;
      }
    }, () => { this.aiming = false; });

    this.bindHold(this.sprintBtn, (on) => { this.sprintHeld = on; });
    if (this.reloadBtn) {
      this.reloadBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.reloadQueued = true;
        this.reloadBtn.classList.add('pressed');
        setTimeout(() => this.reloadBtn.classList.remove('pressed'), 120);
      });
    }
    if (this.grenadeBtn) {
      this.grenadeBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.grenadeQueued = true;
        this.grenadeBtn.classList.add('pressed');
        setTimeout(() => this.grenadeBtn.classList.remove('pressed'), 130);
      });
    }
    if (this.swapBtn) {
      this.swapBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.cycleQueued += 1;
        this.swapBtn.classList.add('pressed');
        setTimeout(() => this.swapBtn.classList.remove('pressed'), 130);
      });
    }
  }

  bindPad(pad, knob, onMove, onEnd) {
    if (!pad) return;
    let activeId = null;
    let cx = 0, cy = 0;
    const radius = 52;

    const compute = (e) => {
      let dx = e.clientX - cx;
      let dy = e.clientY - cy;
      const len = Math.hypot(dx, dy);
      if (len > radius) { dx = (dx / len) * radius; dy = (dy / len) * radius; }
      knob.style.transform = `translate(-50%, -50%) translate(${dx}px, ${dy}px)`;
      onMove({ x: dx / radius, y: dy / radius });
    };

    pad.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      const rect = pad.getBoundingClientRect();
      cx = rect.left + rect.width / 2;
      cy = rect.top + rect.height / 2;
      activeId = e.pointerId;
      try { pad.setPointerCapture(e.pointerId); } catch (err) { /* unsupported pointer */ }
      pad.classList.add('active');
      compute(e);
    });
    pad.addEventListener('pointermove', (e) => {
      if (e.pointerId !== activeId) return;
      e.preventDefault();
      compute(e);
    });
    const end = (e) => {
      if (e.pointerId !== activeId) return;
      activeId = null;
      pad.classList.remove('active');
      knob.style.transform = 'translate(-50%, -50%)';
      onEnd();
    };
    pad.addEventListener('pointerup', end);
    pad.addEventListener('pointercancel', end);
    pad.addEventListener('lostpointercapture', end);
  }

  bindHold(el, setter) {
    if (!el) return;
    const down = (e) => {
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* unsupported pointer */ }
      el.classList.add('pressed');
      setter(true);
    };
    const up = (e) => {
      el.classList.remove('pressed');
      setter(false);
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', up);
  }

  get x() { return clamp(this.moveVec.x * 1.15, -1, 1); }
  get z() { return clamp(this.moveVec.z * 1.15, -1, 1); }
  get sprint() { return this.sprintHeld; }
  get fireHeld() { return this.aiming; }
  get aimDirection() {
    return this.aiming ? { x: this.aimVec.x, z: this.aimVec.z } : null;
  }

  consumeReload() {
    if (!this.reloadQueued) return false;
    this.reloadQueued = false;
    return true;
  }

  consumeGrenade() {
    if (!this.grenadeQueued) return false;
    this.grenadeQueued = false;
    return true;
  }

  consumeCycle() {
    if (!this.cycleQueued) return 0;
    const dir = this.cycleQueued > 0 ? 1 : -1;
    this.cycleQueued = 0;
    return dir;
  }

  cancelFire() { this.aiming = false; }
}
