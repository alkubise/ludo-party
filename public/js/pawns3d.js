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
import { PAL, createKnightPawn } from '/js/board3d.js?v=8.13.58';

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
      if (p.shadow) this._remove(p.shadow);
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
      const p = createKnightPawn(THREE, t.c, t.i, skin, this.mat.bind(this), {
        pos: t.pos, finish: window.Ludo.FINISH
      });
      const holder = new THREE.Group();
      holder.add(p.g);
      this.tokenGroup.add(holder);
      p.holder = holder;
      p.body = p.g;
      p.ghost = ghost;
      p.tilt = 0;
      p.g.rotation.set(0, 0, 0);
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

      // No pedestal, frame ring, or circular ground plane beneath the cavalry.
      // Contact is defined by the horse hooves touching the SVG board itself.
      p.shadow = null;
      p.ownMaterials = owned;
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
      const oldX = p.holder.position.x, oldZ = p.holder.position.z;
      if (p.hasPosition && (Math.abs(x - oldX) > 0.001 || Math.abs(z - oldZ) > 0.001)) {
        p.moveFrom = new THREE.Vector3(oldX, 0, oldZ);
        p.moveTo = new THREE.Vector3(x, 0, z);
        const dx = x - oldX, dz = z - oldZ;
        p.targetYaw = Math.atan2(dx, dz);
      }
      p.holder.position.set(x, 0, z);
      if (p.targetYaw == null) p.targetYaw = -(angle || 0) * Math.PI / 180;
      // Keep the previous heading until hop() eases the turn during the step.
      if (!p.moveFrom) p.holder.rotation.y = p.targetYaw;
      p.hasPosition = true;
      p.holder.scale.setScalar(t.sc);
      p.baseY = BASE_Y + (t.pos === -1 ? 0.11 : 0);
      if (!p.hopping && !p.hitAnim) p.g.position.y = p.baseY;
      this._shadow(p, t.pos === -1 ? 0.18 : 0.26);
    });
    this.dirty = true;
  }

  hop(t) {
    if (!this.ok) return;
    const p = this.tokens[t.c + t.i];
    if (!p || p.flying) return;
    const seq = p.hopSeq = (p.hopSeq || 0) + 1;
    const cavalry = p.g.userData.cavalry;
    const from = p.moveFrom ? p.moveFrom.clone() : p.holder.position.clone();
    const to = p.moveTo ? p.moveTo.clone() : p.holder.position.clone();
    const ground = p.baseY;
    const startYaw = p.holder.rotation.y;
    const endYaw = p.targetYaw == null ? startYaw : p.targetYaw;
    p.hopping = true;
    this._tween(STEP, (q, raw) => {
      if (seq !== p.hopSeq) return;
      p.holder.position.lerpVectors(from, to, q);
      // Smoothly face the next cell; no sideways sliding around corners.
      let delta = ((endYaw - startYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      p.holder.rotation.y = startYaw + delta * q;
      const gait = raw * Math.PI * 2.15;
      if (cavalry) {
        const stride = Math.sin(gait);
        cavalry.legs.forEach((leg, index) => {
          const phase = ((index === 0 || index === 3) ? 0 : Math.PI) + (leg.front ? 0 : Math.PI * 0.28);
          leg.hip.rotation.x = Math.sin(gait + phase) * 0.42;
          leg.knee.rotation.x = Math.max(0, Math.sin(gait + phase + 0.65)) * 0.62;
        });
        cavalry.horse.position.y = 0.02 + Math.abs(Math.sin(gait * 2)) * 0.025;
        cavalry.neck.rotation.x = -0.24 + Math.sin(gait) * 0.035;
        cavalry.head.rotation.x = Math.sin(gait + 0.6) * 0.045;
        cavalry.tailPivot.rotation.x = Math.sin(gait * 0.7) * 0.13;
        cavalry.rider.rotation.x = -Math.sin(gait * 2) * 0.025;
      }
      p.g.position.y = ground;
    }, easeInOut).then(() => {
      if (seq !== p.hopSeq) return;
      p.holder.position.copy(to);
      p.holder.rotation.y = endYaw;
      p.g.position.y = ground;
      if (cavalry) {
        cavalry.legs.forEach((leg) => { leg.hip.rotation.x = 0; leg.knee.rotation.x = 0; });
        cavalry.horse.position.y = 0.02;
        cavalry.neck.rotation.x = -0.24;
        cavalry.head.rotation.set(0, 0, 0);
        cavalry.rider.rotation.set(0, 0, 0);
      }
      p.hopping = false;
      p.moveFrom = p.moveTo = null;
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
      p.g.scale.setScalar(1 + Math.sin(Math.PI * raw) * 0.32);
      this._shadow(p, 0.26 * (1 - raw));
    }, easeInOut).then(() => {
      p.flying = false;
      p.g.rotation.set(0, 0, 0);
      p.g.scale.setScalar(1);
      this._shadow(p, 0.26);
      this.layout(this.board.tokens, this.board.angle, this.svg.style.transform);
    });
  }

  /* Cavalry sword clash: decorative only; SVG/server state remains authoritative. */
  smash(att, caps, angle) {
    if (!this.ok || !att || !caps || !caps.length) return;
    const L=window.Ludo, victim=caps[0];
    const attacker=this.tokens[att.c+att.i], target=this.tokens[victim.c+victim.i];
    if(!attacker || !target) return;
    const av=L.coord(att.c,att.to==null?att.from:att.to,att.i);
    const vv=L.coord(victim.c,victim.from,victim.i);
    const a=this._world(av[0],av[1]), v=this._world(vv[0],vv[1]);
    const base=attacker.holder.position.clone(), victimBase=target.holder.position.clone();
    const cavalry=attacker.g.userData.cavalry, sword=cavalry && cavalry.swordPivot;
    const aim=-Math.atan2(v.z-a.z,v.x-a.x);
    attacker.holder.rotation.y=aim;
    const clash=()=>{
      this.burst(vv,victim.c,false);
      target.g.rotation.z=-.45;
      target.g.position.y=BASE_Y+.22;
    };
    this._tween(220,(q,raw)=>{
      const k=Math.sin(Math.PI*raw);
      attacker.holder.position.set(base.x+(v.x-a.x)*.12*k,0,base.z+(v.z-a.z)*.12*k);
      if(sword) sword.rotation.z=-.5-1.0*q;
      target.g.rotation.z=-.12*k;
    },easeInOut)
    .then(()=>this._tween(170,(q)=>{
      if(sword) sword.rotation.z=-1.5+2.45*q;
      target.g.rotation.z=-.5*q;
      this._shadow(target,.12);
    },easeInOut))
    .then(()=>{
      clash();
      return this._tween(260,(q,raw)=>{
        target.g.rotation.z=-.45-1.05*q;
        target.g.position.y=BASE_Y+.22+Math.sin(Math.PI*raw)*.18;
        if(sword) sword.rotation.z=.95*q;
      },easeInOut);
    })
    .then(()=>{
      attacker.holder.position.copy(base);
      target.holder.position.copy(victimBase);
      target.g.position.y=target.baseY;
      target.g.rotation.z=0;
      if(sword) sword.rotation.z=-.5;
      attacker.holder.rotation.y=0;
      this._shadow(target,.26);
    });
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
      if (this.tokens[k].shadow) this._remove(this.tokens[k].shadow);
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
