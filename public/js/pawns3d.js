/*
 * Ludo Party — pawn-only WebGL layer.
 *
 * The SVG board in board.js stays the single source of truth for geometry,
 * highlight targets and the timing of every server-approved step. This module
 * only paints solid 3D meshes on top of that flat board: it never chooses a
 * move, never decides a capture and never sends a socket event. If WebGL is
 * unavailable the SVG pawns stay visible and the game is unchanged.
 */
import * as THREE from '/vendor/three.module.js';
import { PAL, createPawn } from '/js/board3d.js';

const STEP = 190;                 // matches board.js; never changes server timing
const BASE_Y = 0.08;
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const reducedMotion = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Pawns3D {
  static attach(board) {
    if (!board || board.p3d) return board.p3d || null;
    let p = null;
    try { p = new Pawns3D(board); } catch (e) { p = null; }
    if (!p || !p.ok) { if (p) p.dispose(); return null; }
    board.p3d = p;
    return p;
  }

  constructor(board) {
    this.board = board;
    this.svg = board.svg;
    this.tokens = {};
    this.anims = [];
    this.legalFx = [];
    this.legalMat = null;
    this.dirty = true;
    this.ok = false;
    this.disposed = false;
    this.parent = this.svg.parentNode;
    this.stage = this._wrap();

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'p3d-canvas';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.stage.appendChild(this.canvas);

    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance'
      });
    } catch (e) {
      return;
    }
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.ok = true;
    this.svg.classList.add('p3d-on');

    this.matCache = new Map();
    this._scene();
    this._loop = this._loop.bind(this);
    this._raf = requestAnimationFrame(this._loop);
    if (window.ResizeObserver) {
      this.ro = new ResizeObserver(() => this._resize());
      this.ro.observe(this.stage);
    } else {
      this._onResize = () => this._resize();
      window.addEventListener('resize', this._onResize);
    }
    this._onLost = (e) => {
      e.preventDefault();
      this.ok = false;
      this.svg.classList.remove('p3d-on'); // SVG pawns take over again
      this.canvas.style.display = 'none';
    };
    this.canvas.addEventListener('webglcontextlost', this._onLost);
    this._resize();
    this.build(board.tokens, board.angle, board.svg.style.transform);
  }

  /* The wrapper is only used to give the SVG and the canvas one identical box.
     The SVG is moved back out when the layer is disposed, so the board is never
     duplicated and no second board path survives a theme change. */
  _wrap() {
    if (this.parent && this.parent.classList && this.parent.classList.contains('p3d-stage')) return this.parent;
    const stage = document.createElement('div');
    stage.className = 'p3d-stage';
    this.parent.insertBefore(stage, this.svg);
    stage.appendChild(this.svg);
    return stage;
  }

  _scene() {
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-7.5, 7.5, 7.5, -7.5, 0.1, 80);
    camera.up.set(0, 0, -1); // board row 0 is the top of the canvas
    camera.position.set(0, 24, 0.001);
    camera.lookAt(0, 0, 0);
    scene.add(camera);
    this.scene = scene;
    this.camera = camera;

    // Court light: warm ivory key, soft amber bounce and a champagne rim so the
    // enamel keeps its true jewel hue on the pale stone board.
    scene.add(new THREE.HemisphereLight(0xfff4dc, 0x2a2118, 1.15));
    const key = new THREE.DirectionalLight(0xfff1d0, 2.35);
    key.position.set(-7, 16, 9);
    scene.add(key);
    const rim = new THREE.PointLight(0xffe4b0, 14, 40, 2);
    rim.position.set(9, 8, -9);
    scene.add(rim);
    const fill = new THREE.PointLight(0x9fb7ff, 7, 32, 2);
    fill.position.set(-9, 6, 7);
    scene.add(fill);

    this.shadowGroup = new THREE.Group();
    this.tokenGroup = new THREE.Group();
    this.fxGroup = new THREE.Group();
    scene.add(this.shadowGroup, this.tokenGroup, this.fxGroup);
  }

  _resize() {
    if (this.disposed || !this.renderer) return;
    const w = Math.max(1, this.stage.clientWidth);
    const h = Math.max(1, this.stage.clientHeight);
    this.renderer.setSize(w, h, false);
    this.dirty = true;
  }

  mat(key, color, extra) {
    const id = key + color + (extra ? JSON.stringify(extra) : '');
    if (this.matCache.has(id)) return this.matCache.get(id);
    const m = new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.58, metalness: 0.06 }, extra || { color: color }));
    if (extra && extra.color == null) m.color.setHex(color);
    this.matCache.set(id, m);
    return m;
  }

  _shadow(p, value) {
    if (p && p.shadow) p.shadow.material.opacity = p.ghost ? value * 0.46 : value;
  }

  _world(x, y) { return { x: x - 7.5, z: y - 7.5 }; }

  _remove(obj) {
    if (!obj) return;
    obj.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.userData.ownMaterial && o.material) o.material.dispose();
    });
    if (obj.parent) obj.parent.remove(obj);
    this.dirty = true;
  }

  /* ---------------- pawns ---------------- */
  build(tokens, angle, transform) {
    if (!this.ok) return;
    Object.keys(this.tokens).forEach((k) => {
      const p = this.tokens[k];
      this._remove(p.holder);
      this._remove(p.shadow);
      (p.ownMaterials || []).forEach((m) => m.dispose());
    });
    this.tokens = {};
    this.clearLegal();
    this.fxGroup.children.slice().forEach((o) => this._remove(o));

    Object.keys(tokens).forEach((k) => {
      const t = tokens[k];
      const ghost = t.g.getAttribute('data-ghost') === '1';
      const skin = {
        pawn: t.g.getAttribute('data-shape') || 'classic',
        finish: t.g.getAttribute('data-finish') || 'glossy'
      };
      const p = createPawn(THREE, t.c, t.i, skin, this.mat.bind(this), {
        pos: t.pos, finish: window.Ludo.FINISH
      });
      const holder = new THREE.Group();
      holder.add(p.g);
      this.tokenGroup.add(holder);
      p.holder = holder;
      p.body = p.g;
      p.ghost = ghost;
      p.tilt = -0.88;              // leaning sculpture keeps the family silhouette legible from above
      p.g.rotation.x = p.tilt;
      p.g.position.y = BASE_Y;
      p.baseY = BASE_Y;

      const owned = [];
      if (ghost) {
        // Echo pawns are translucent and softly glowing. Materials are cloned so
        // the shared cache (and every live human pawn) keeps its exact colour.
        const clone = (m) => {
          const c = m.clone();
          c.transparent = true;
          c.opacity = Math.min(m.opacity == null ? 1 : m.opacity, 0.55);
          c.depthWrite = false;
          if (c.emissive) { c.emissive.setHex(0x8ea9ff); c.emissiveIntensity = 0.65; }
          owned.push(c);
          return c;
        };
        p.g.traverse((o) => {
          if (!o.material) return;
          o.material = Array.isArray(o.material) ? o.material.map(clone) : clone(o.material);
          o.userData.ownMaterial = true;
        });
        const auraMat = new THREE.MeshBasicMaterial({
          color: 0xa5b4fc, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.BackSide
        });
        const aura = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), auraMat);
        aura.position.y = 0.55;
        aura.userData.ownMaterial = true;
        p.g.add(aura);
        owned.push(auraMat);
      }

      const frame = t.g.getAttribute('data-frame') || 'none';
      const hex = frame !== 'none' && window.Catalog && window.Catalog.FRAME_COLORS && window.Catalog.FRAME_COLORS[frame];
      if (hex) {
        const ringMat = new THREE.MeshBasicMaterial({ color: parseInt(hex.slice(1), 16), transparent: true, opacity: 0.92 });
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.045, 8, 24), ringMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.13;
        ring.userData.ownMaterial = true;
        p.g.add(ring);
        owned.push(ringMat);
      }

      const shadowMat = new THREE.MeshBasicMaterial({
        color: 0x0b1626, transparent: true, opacity: ghost ? 0.12 : 0.26, depthWrite: false
      });
      const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.44, 20), shadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.renderOrder = 1;
      shadow.userData.ownMaterial = true;
      this.shadowGroup.add(shadow);
      p.shadow = shadow;
      p.ownMaterials = [shadowMat].concat(owned);
      this.tokens[k] = p;
    });
    this.layout(tokens, angle, transform);
  }

  layout(tokens, angle, transform) {
    if (!this.ok) return;
    if (transform != null) {
      this.canvas.style.transformOrigin = window.getComputedStyle(this.svg).transformOrigin;
      this.canvas.style.transition = this.svg.style.transition || '';
      this.canvas.style.transform = transform === 'none' ? '' : transform;
    }
    Object.keys(tokens).forEach((k) => {
      const t = tokens[k], p = this.tokens[k];
      if (!p || p.flying) return;
      const x = t.xy[0] - 7.5 + t.dx / 10;
      const z = t.xy[1] - 7.5 + t.dy / 10;
      p.holder.position.set(x, 0, z);
      p.holder.rotation.y = -(angle || 0) * Math.PI / 180;
      p.holder.scale.setScalar(t.sc);
      p.baseY = BASE_Y + (t.pos === -1 ? 0.11 : 0);
      if (!p.hopping && !p.hitAnim) p.g.position.y = p.baseY;
      p.shadow.position.set(x, BASE_Y + 0.008, z);
      p.shadow.scale.setScalar(t.sc);
      this._shadow(p, t.pos === -1 ? 0.18 : 0.26);
    });
    this.dirty = true;
  }

  hop(t) {
    if (!this.ok) return;
    const p = this.tokens[t.c + t.i];
    if (!p || p.flying) return;
    const seq = p.hopSeq = (p.hopSeq || 0) + 1;
    const ground = p.baseY;
    p.hopping = true;
    this._tween(STEP, (q, raw) => {
      if (seq !== p.hopSeq) return;
      const lift = Math.sin(Math.PI * raw);
      p.g.position.y = ground + lift * 0.82;
      const s = 1 + lift * 0.09;
      p.g.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
      this._shadow(p, 0.26 * (1 - lift * 0.55));
    }, easeOut).then(() => {
      if (seq !== p.hopSeq) return;
      p.g.position.y = ground;
      p.g.scale.set(1, 1, 1);
      this._shadow(p, 0.26);
      p.hopping = false;
    });
  }

  hit(t) {
    if (!this.ok) return;
    const p = this.tokens[t.c + t.i];
    if (!p || p.flying) return;
    p.hitAnim = true;
    this._tween(420, (q, raw) => {
      const w = Math.sin(raw * Math.PI * 3) * (1 - raw);
      p.g.rotation.z = w * 0.34;
      p.g.scale.set(1 + w * 0.14, 1 - w * 0.18, 1 + w * 0.14);
    }, easeOut).then(() => {
      p.g.rotation.z = 0;
      p.g.scale.set(1, 1, 1);
      p.hitAnim = false;
    });
  }

  fly(cp) {
    if (!this.ok) return;
    const p = this.tokens[cp.c + cp.i];
    if (!p) return;
    const from = p.holder.position.clone();
    const toXY = window.Ludo.coord(cp.c, -1, cp.i);
    const to = new THREE.Vector3(toXY[0] - 7.5, 0, toXY[1] - 7.5);
    const ground = p.baseY;
    p.flying = true;
    p.hopping = false;
    this._tween(620, (q, raw) => {
      p.holder.position.lerpVectors(from, to, q);
      p.g.position.y = ground + Math.sin(Math.PI * raw) * 1.75;
      p.g.rotation.z = raw * Math.PI * 2.2;
      p.g.rotation.x = p.tilt + Math.sin(Math.PI * raw) * 0.45;
      p.g.scale.setScalar(1 + Math.sin(Math.PI * raw) * 0.32);
      p.shadow.position.x = p.holder.position.x;
      p.shadow.position.z = p.holder.position.z;
      this._shadow(p, 0.26 * (1 - raw));
    }, easeInOut).then(() => {
      p.flying = false;
      p.g.rotation.set(p.tilt, 0, 0);
      p.g.scale.setScalar(1);
      this._shadow(p, 0.26);
      this.layout(this.board.tokens, this.board.angle, this.svg.style.transform);
    });
  }

  /* The stick is a child of the attacker's aim, never a detached weapon.
     board.js fires onCapture and owns the timing; this only draws the hit. */
  smash(att, caps, angle) {
    if (!this.ok || !att || !caps || !caps.length) return;
    const L = window.Ludo;
    const av = L.coord(att.c, att.to == null ? att.from : att.to, att.i);
    const vic = caps[0];
    const vv = L.coord(vic.c, vic.from, vic.i);
    const a = this._world(av[0], av[1]), v = this._world(vv[0], vv[1]);
    const rad = (angle || 0) * Math.PI / 180;
    const dx = v.x - a.x, dz = v.z - a.z;
    const lx = dx * Math.cos(rad) - dz * Math.sin(rad);
    const lz = dx * Math.sin(rad) + dz * Math.cos(rad);
    const len = Math.hypot(lx, lz) || 1;
    const ux = lx / len, uz = lz / len;
    const aim = -Math.atan2(lz, lx || 0.001);

    const aimG = new THREE.Group();
    aimG.position.set(a.x, BASE_Y + 0.58, a.z);
    aimG.rotation.y = aim;
    const swing = new THREE.Group();
    aimG.add(swing);
    const wood = this.mat('stickWood', 0xa97a3c, { roughness: 0.62 });
    const gold = this.mat('stickGold', 0xf6c445, { roughness: 0.24, metalness: 0.82 });
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 1.02, 10), wood);
    handle.rotation.z = -Math.PI / 2;
    handle.position.x = 0.46;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 12), gold);
    grip.rotation.z = -Math.PI / 2;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 10), gold);
    knob.position.x = 1.02;
    swing.add(handle, grip, knob);
    swing.rotation.z = -1.12;
    aimG.scale.setScalar(0.01);
    this.fxGroup.add(aimG);

    const attacker = this.tokens[att.c + att.i];
    const base = attacker ? attacker.holder.position.clone() : null;
    let impacted = false;
    const impact = () => {
      if (impacted) return;
      impacted = true;
      this.burst([vv[0], vv[1]], vic.c, false);
      const vp = this.tokens[vic.c + vic.i];
      if (vp && !vp.flying) {
        vp.g.scale.set(1.18, 0.68, 1.18);
        setTimeout(() => { if (!vp.flying && !vp.hitAnim) vp.g.scale.set(1, 1, 1); }, 170);
      }
    };

    this._tween(180, (q) => {
      aimG.scale.setScalar(0.01 + 0.99 * q);
      swing.rotation.z = -1.12 + 0.38 * q;
    }, easeOut)
      .then(() => this._tween(150, (q) => { swing.rotation.z = -0.74 + 1.62 * q; }, easeInOut))
      .then(() => {
        impact();
        return this._tween(180, (q) => {
          swing.rotation.z = 0.88 - 0.8 * q;
          aimG.scale.setScalar(1 - 0.22 * q);
        });
      })
      .then(() => this._tween(110, (q) => { aimG.scale.setScalar(0.78 - 0.78 * q); }))
      .then(() => this._remove(aimG));

    if (attacker && base) {
      const lunge = Math.min(0.5, Math.max(0.24, len * 0.08));
      this._tween(520, (q, raw) => {
        const k = Math.sin(Math.PI * raw);
        attacker.holder.position.set(base.x + ux * lunge * k, 0, base.z + uz * lunge * k);
        attacker.g.rotation.x = attacker.tilt - 0.26 * k;
      }, easeInOut).then(() => {
        attacker.holder.position.copy(base);
        attacker.g.rotation.x = attacker.tilt;
      });
    }
  }

  burst(xy, c, gold) {
    if (!this.ok) return;
    const at = this._world(xy[0], xy[1]);
    const color = gold ? 0xffe08a : PAL[c] || 0xffffff;
    const n = gold ? 12 : 9;
    for (let k = 0; k < n; k++) {
      const mat = new THREE.MeshBasicMaterial({ color: gold ? 0xfff6c4 : (k % 2 ? 0xffffff : color), transparent: true });
      const m = new THREE.Mesh(new THREE.SphereGeometry(gold ? 0.09 : 0.075, 8, 6), mat);
      m.userData.ownMaterial = true;
      m.position.set(at.x, BASE_Y + 0.3, at.z);
      this.fxGroup.add(m);
      const ang = (Math.PI * 2 * k) / n + Math.random() * 0.35;
      const dist = gold ? 1.15 : 0.85;
      this._tween(620, (q, raw) => {
        m.position.set(at.x + Math.cos(ang) * dist * q, BASE_Y + 0.3 + Math.sin(Math.PI * raw) * 0.85, at.z + Math.sin(ang) * dist * q);
        m.scale.setScalar(1 - q * 0.7);
        mat.opacity = 1 - q;
      }, easeOut).then(() => this._remove(m));
    }
    const ringMat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.29, 28), ringMat);
    ring.userData.ownMaterial = true;
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(at.x, BASE_Y + 0.09, at.z);
    this.fxGroup.add(ring);
    this._tween(440, (q) => {
      ring.scale.setScalar(1 + q * 3.4);
      ringMat.opacity = 0.85 * (1 - q);
    }, easeOut).then(() => this._remove(ring));
  }

  /* ---------------- selection ---------------- */
  clearLegal() {
    if (!this.ok) return;
    this.legalFx.forEach((o) => this._remove(o));
    this.legalFx = [];
    if (this.legalMat) { this.legalMat.dispose(); this.legalMat = null; }
  }

  setLegal(color, list, roll, angle) {
    this.clearLegal();
    if (!this.ok || !list || !list.length) return;
    const L = window.Ludo;
    this.legalMat = new THREE.MeshBasicMaterial({
      color: PAL[color], transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false
    });
    list.forEach((ti) => {
      const t = this.board.tokens[color + ti], p = this.tokens[color + ti];
      if (!t || !p) return;
      const here = p.holder.position;
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.57, 24), this.legalMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(here.x, BASE_Y + 0.03, here.z);
      this.fxGroup.add(ring);
      this.legalFx.push(ring);

      const dest = t.pos === -1 ? 0 : t.pos + roll;
      if (dest > L.FINISH) return;
      const xy = L.coord(color, dest, ti), w = this._world(xy[0], xy[1]);
      const ghost = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.4, 24), this.legalMat);
      ghost.rotation.x = -Math.PI / 2;
      ghost.position.set(w.x, BASE_Y + 0.03, w.z);
      this.fxGroup.add(ghost);
      this.legalFx.push(ghost);
    });
    this.dirty = true;
  }

  /* A local PNG of the exact pawns currently on the flat board. It is used by
     the story card only; no pixel data leaves the device and no game state is
     read from the result. */
  snapshot() {
    if (!this.ok || this.disposed) return null;
    this.anims.slice().forEach((a) => { a.fn(1, 1); a.resolve(); });
    this.anims = [];
    this.renderer.render(this.scene, this.camera);
    try { return this.canvas.toDataURL('image/png'); } catch (e) { return null; }
  }

  /* ---------------- animation loop ---------------- */
  _tween(dur, fn, ease) {
    // Decorative 3D motion is optional. With reduced motion the final visual
    // state is applied immediately while the promise chain keeps its order.
    if (reducedMotion()) {
      fn(1, 1);
      this.dirty = true;
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.anims.push({ t0: now(), dur, fn, ease: ease || easeOut, resolve });
    });
  }

  _advance(t) {
    if (!this.anims.length) return;
    const keep = [];
    for (const a of this.anims) {
      const p = Math.min(1, (t - a.t0) / a.dur);
      a.fn(a.ease(p), p);
      if (p >= 1) a.resolve(); else keep.push(a);
    }
    this.anims = keep;
    this.dirty = true;
  }

  _loop(t) {
    if (this.disposed) return;
    this._raf = requestAnimationFrame(this._loop);
    if (!this.ok || document.visibilityState === 'hidden') return;
    this._advance(t || now());
    if (this.dirty) {
      this.renderer.render(this.scene, this.camera);
      this.dirty = false;
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (this._raf) cancelAnimationFrame(this._raf);
    if (this.ro) this.ro.disconnect();
    if (this._onResize) window.removeEventListener('resize', this._onResize);
    if (this.canvas && this._onLost) this.canvas.removeEventListener('webglcontextlost', this._onLost);
    this.clearLegal();
    Object.keys(this.tokens).forEach((k) => {
      this._remove(this.tokens[k].holder);
      this._remove(this.tokens[k].shadow);
      (this.tokens[k].ownMaterials || []).forEach((m) => m.dispose());
    });
    this.tokens = {};
    if (this.canvas && this.canvas.parentNode) this.canvas.parentNode.removeChild(this.canvas);
    this.svg.classList.remove('p3d-on');
    if (this.parent && this.stage && this.stage.parentNode === this.parent) {
      while (this.stage.firstChild) this.parent.appendChild(this.stage.firstChild);
      this.parent.removeChild(this.stage);
    }
    if (this.renderer) { this.renderer.dispose(); this.renderer = null; }
    if (this.matCache) this.matCache.forEach((m) => m.dispose());
  }
}

window.Pawns3D = Pawns3D;
