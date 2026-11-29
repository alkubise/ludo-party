/*
 * Ludo Party — Three.js board renderer.
 *
 * Drop-in replacement for the SVG board (public/js/board.js): same constructor
 * shape and the same public surface — draw / build / update / setLegal /
 * setTheme / setSkins / setRotation / clearLegal / setTurn / dispose / busy and
 * onPick / onStep / onCapture / onFinish / onIdle callbacks.
 *
 * It renders ONLY what BoardAdapter describes, so the authoritative server state
 * is the single source of truth for positions, moves and captures.
 */
import * as THREE from '/vendor/three.module.js';

const A = () => window.BoardAdapter;
const CELL = 1;                    // one board cell = one world unit
const STEP = 190;                  // ms per cell, matches the SVG renderer
const BASE_Y = 0.075;              // top of a tile

export const PAL = {
  red: 0xef4444, green: 0x22c55e, yellow: 0xfbbf24, blue: 0x3b82f6
};
export const DARK = {
  red: 0x9d1717, green: 0x0f7433, yellow: 0xb3800a, blue: 0x1a47b8
};

/* One descriptor per character. makePawn builds the meshes from these flags so
   the 3D family stays in step with the 2D catalog without cloning model code. */
export const CHARACTER_MODELS = {
  king:  { body: 'robe', head: 'round', crown: true, face: true },
  cat:   { body: 'robe', head: 'round', ears: true, whiskers: true, tail: true, tailSide: -1, face: true },
  bird:  { body: 'oval', head: 'round', crest: true, beak: true, wings: true, face: true },
  car:   { body: 'car',  wheels: true },
  robot: { body: 'box',  head: 'box', antenna: true, arms: true, face: true },
  fox:   { body: 'robe', head: 'round', ears: true, snout: true, tail: true, tailSide: 1, face: true }
};

/* Table looks. Player colours never change — only the table, tiles and frame. */
const THEMES = {
  classic: { tile: 0xfff6e3, tileDark: 0xe9dcc0, felt: 0x1b2350, frame: 0x9a6a3c, edge: 0xe8b34a },
  wood: { tile: 0xfff3d8, tileDark: 0xe4c9a0, felt: 0x4a2f18, frame: 0x8a5a30, edge: 0xd8a95a },
  neon: { tile: 0x2a3272, tileDark: 0x161c46, felt: 0x090d26, frame: 0x2b2f6e, edge: 0x00e5ff },
  royal: { tile: 0x9a2440, tileDark: 0x6d1529, felt: 0x3a0712, frame: 0x6d1a2a, edge: 0xe8c25a },
  ocean: { tile: 0x16889c, tileDark: 0x0b5666, felt: 0x062f3a, frame: 0x0d5d6a, edge: 0x39c7d3 },
  desert: { tile: 0xf5cf94, tileDark: 0xd2a05f, felt: 0x8c5a24, frame: 0xb07a3a, edge: 0xf0c56a },
  cyberpunk: { tile: 0x52147c, tileDark: 0x330b52, felt: 0x12042a, frame: 0x3d0f63, edge: 0xff2f92 },
  sunset: { tile: 0xffa46c, tileDark: 0xdd5a22, felt: 0x7a2a0c, frame: 0xa8481a, edge: 0xffc46a },
  forest: { tile: 0x46996f, tileDark: 0x2b6b4c, felt: 0x123d2c, frame: 0x25604a, edge: 0x7fd8a3 },
  space: { tile: 0x2f1d68, tileDark: 0x1b1140, felt: 0x07051c, frame: 0x241452, edge: 0x8f6cf0 },
  halloween: { tile: 0x641414, tileDark: 0x3d0a0a, felt: 0x160303, frame: 0x4a0f0f, edge: 0xff7a1a },
  ice: { tile: 0x116a96, tileDark: 0x0a415c, felt: 0x062238, frame: 0x0d4d6b, edge: 0x38c6f4 }
};

const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

function lowEndDevice() {
  const c = navigator.hardwareConcurrency || 4;
  const m = navigator.deviceMemory || 4;
  return c <= 4 || m <= 2;
}

/* Shared pawn builders. The dormant full-board renderer and the pawn-only WebGL
   layer both call these, so every character keeps exactly one 3D model table. */
export function addCharacter(THREE, g, m, material, trim, mat) {
  const ink = mat('chInk', 0x1a1030, { roughness: 0.5 });
  const gold = mat('chGold', 0xf6c445, { roughness: 0.32, metalness: 0.45 });
  const cream = mat('chCream', 0xfff6e3, { roughness: 0.5 });
  const cyan = mat('chCyan', 0x7df9ff, { roughness: 0.25, emissive: 0x0a2b33 });
  const tyre = mat('chTyre', 0x141226, { roughness: 0.9 });
  const add = (mesh, x, y, z) => {
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    g.add(mesh);
    return mesh;
  };
  let primary;

  if (m.body === 'car') {
    primary = add(new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.34, 0.62), material), 0, 0.35, 0);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.56), material), 0, 0.62, 0);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.02), cyan), 0, 0.64, 0.29);
    [-0.44, 0.44].forEach((x) => [-0.28, 0.28].forEach((z) => {
      const wheel = add(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.09, 14), tyre), x, 0.22, z);
      wheel.rotation.z = Math.PI / 2;
    }));
    [-0.3, 0.3].forEach((x) => add(new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), gold), x, 0.38, 0.33));
    return primary;
  }

  if (m.body === 'box') primary = add(new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.64, 0.52), material), 0, 0.5, 0);
  else if (m.body === 'oval') {
    primary = add(new THREE.Mesh(new THREE.SphereGeometry(0.44, 18, 14), material), 0, 0.53, 0);
    primary.scale.set(1, 1.12, 1);
  } else primary = add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.4, 0.62, 18), material), 0, 0.47, 0);

  const headY = m.head === 'box' ? 1.12 : 1;
  let head = null;
  if (m.head === 'box') head = add(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.5, 0.46), material), 0, headY, 0);
  else if (m.head === 'round') head = add(new THREE.Mesh(new THREE.SphereGeometry(0.31, 18, 14), material), 0, headY, 0);

  if (m.ears) [-1, 1].forEach((side) => {
    const ear = add(new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 4), material), side * 0.24, headY + 0.33, -0.02);
    ear.rotation.z = side * -0.22;
  });
  if (m.crown) {
    add(new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.3, 6), gold), 0, headY + 0.39, 0);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), gold), 0, headY + 0.57, 0);
  }
  if (m.crest) add(new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 6), gold), 0, headY + 0.4, 0);
  if (m.beak) {
    const beak = add(new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 8), gold), 0, headY - 0.02, 0.31);
    beak.rotation.x = Math.PI / 2;
  }
  if (m.snout) {
    const snout = add(new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.32, 8), cream), 0, headY - 0.12, 0.31);
    snout.rotation.x = Math.PI / 2;
  }
  if (m.tail) {
    const side = m.tailSide || -1;
    const tail = add(new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.62, 10), trim), side * 0.52, 0.48, -0.08);
    tail.rotation.z = side === 1 ? -1.05 : 1.15;
  }
  if (m.wings) [-1, 1].forEach((side) => {
    const wing = add(new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), material), side * 0.44, 0.62, 0.04);
    wing.scale.set(0.55, 1, 0.8);
    wing.rotation.z = side * 0.35;
  });
  if (m.arms) [-1, 1].forEach((side) => add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.36, 0.2), trim), side * 0.52, 0.5, 0));
  if (m.antenna) {
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 8), trim), 0, headY + 0.48, 0);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), gold), 0, headY + 0.7, 0);
  }
  if (m.face) {
    const eyeMat = m.head === 'box' ? cyan : ink;
    [-1, 1].forEach((side) => {
      if (m.head === 'box') add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.02), eyeMat), side * 0.14, headY + 0.06, 0.24);
      else add(new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), eyeMat), side * 0.12, headY + 0.06, 0.28);
    });
  }
  if (m.whiskers) [-1, 1].forEach((side) => {
    [-0.06, 0.06].forEach((dy) => {
      const whisker = add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.012, 0.012), cream), side * 0.3, headY - 0.07 + dy, 0.27);
      whisker.rotation.z = side * dy * 3;
    });
  });
  return head || primary;
}

export function createPawn(THREE, c, i, skin, mat, opts) {
  const shape = (skin && skin.pawn) || 'classic';
  const finish = (skin && skin.finish) || 'glossy';
  const material = mat('pawn' + c + finish, PAL[c], {
    roughness: finish === 'matte' ? 0.85 : finish === 'chrome' ? 0.18 : 0.32,
    metalness: finish === 'chrome' ? 0.9 : finish === 'gold' ? 0.7 : 0.06,
    emissive: finish === 'neon' ? PAL[c] : 0x000000,
    emissiveIntensity: finish === 'neon' ? 0.35 : 0
  });
  const trim = mat('pawnTrim' + c, DARK[c], { roughness: 0.5 });

  const g = new THREE.Group();
  g.userData.ludo = { c, i };

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.16, 20), trim);
  base.position.y = 0.08;
  base.castShadow = true;
  g.add(base);

  let head;
  const model = CHARACTER_MODELS[shape];
  if (model) {
    head = opts.addCharacter
      ? opts.addCharacter(g, model, material, trim)
      : addCharacter(THREE, g, model, material, trim, mat);
  } else {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.34, 0.62, 18), material);
    body.position.y = 0.47;
    body.castShadow = true;
    g.add(body);

    if (shape === 'gem') head = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), material);
    else if (shape === 'rook') head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.4, 0.44), material);
    else if (shape === 'orb') head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 14), material);
    else if (shape === 'crown') head = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.38, 6), material);
    else head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 16), material);
    head.position.y = shape === 'crown' ? 0.98 : 0.94;
    head.castShadow = true;
    g.add(head);

    if (shape === 'classic' || shape === 'orb') {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.05, 8, 20), trim);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.76;
      g.add(collar);
    }
  }

  return { c, i, pos: opts.pos, g, head, scale: opts.pos === opts.finish ? 0.72 : 1 };
}

export class Board3D {
  constructor(host, skins, opts) {
    this.host = host;
    this.skins = skins || {};
    this.theme = (opts && opts.theme) || 'classic';
    this.opts = opts || {};
    this.tokens = {};
    this.snap = null;
    this.epoch = 0;
    this.busy = 0;
    this.k = 0;
    this.angle = 0;
    this.legal = null;
    this.turnColor = null;
    this.anims = [];
    this.disposed = false;
    this._dragged = false;
    this.low = lowEndDevice();

    this.onPick = this.onStep = this.onCapture = this.onFinish = this.onIdle = null;

    this._createRenderer();
    this._createScene();
    this.draw();
    this._observeSize();
    this._bindPointer();
    this._loop = this._loop.bind(this);
    this._raf = requestAnimationFrame(this._loop);
  }

  /* ---------------- setup ---------------- */
  _createRenderer() {
    const canvas = document.createElement('canvas');
    canvas.className = 'board-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    this.host.classList.add('gl-board');
    this.host.appendChild(canvas);
    this.canvas = canvas;

    const renderer = new THREE.WebGLRenderer({
      canvas, antialias: !this.low, alpha: true, powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(this.low ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    if (!this.low) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
    }
    this.renderer = renderer;
  }

  _createScene() {
    const scene = new THREE.Scene();
    const w = this.host.clientWidth || 600;
    const h = this.host.clientHeight || 600;
    const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 200);
    scene.add(camera);
    this.scene = scene;
    this.camera = camera;
    // Showcase-style orbit: one camera, driven by a small spherical state.
    this.camDist = Math.hypot(23, 21.5);
    this.camElev = Math.atan2(23, 21.5);
    this.camAngle = 0;
    this._setCamera();

    scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x1a2340, 0.85));

    const key = new THREE.DirectionalLight(0xfff1d0, 2.1);
    key.position.set(9, 18, 11);
    key.castShadow = !this.low;
    if (key.castShadow) {
      key.shadow.mapSize.set(1024, 1024);
      const cam = key.shadow.camera;
      cam.left = -13; cam.right = 13; cam.top = 13; cam.bottom = -13;
      cam.near = 1; cam.far = 60;
      key.shadow.bias = -0.0007;
      key.shadow.normalBias = 0.02;
    }
    scene.add(key);

    const rim = new THREE.PointLight(0x7aa2ff, 26, 40, 2);
    rim.position.set(-10, 9, -9);
    scene.add(rim);
    this.rim = rim;

    this.root = new THREE.Group();          // rotates so the local player sits bottom-left
    scene.add(this.root);

    this.staticGroup = new THREE.Group();
    this.root.add(this.staticGroup);
    this.tokenGroup = new THREE.Group();
    this.root.add(this.tokenGroup);
    this.fxGroup = new THREE.Group();
    this.root.add(this.fxGroup);

    this.matCache = new Map();
    this.glowMat = null;
    this._resize();
  }

  // One camera placement path: gameplay shake and user drag both use it.
  _setCamera(dx, dy) {
    const h = Math.cos(this.camElev) * this.camDist;
    this.camera.position.set(
      Math.sin(this.camAngle) * h + (dx || 0),
      Math.sin(this.camElev) * this.camDist + (dy || 0),
      Math.cos(this.camAngle) * h
    );
    this.camera.lookAt(0, 0.6, 0);
  }

  _observeSize() {
    this._onResize = () => this._resize();
    if (window.ResizeObserver) {
      this.ro = new ResizeObserver(this._onResize);
      this.ro.observe(this.host);
    } else {
      window.addEventListener('resize', this._onResize);
    }
  }

  _resize() {
    if (this.disposed) return;
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  _bindPointer() {
    let drag = null;
    const pick = (ev) => {
      if (!this.onPick) return;
      const r = this.canvas.getBoundingClientRect();
      const p = new THREE.Vector2(
        ((ev.clientX - r.left) / r.width) * 2 - 1,
        -((ev.clientY - r.top) / r.height) * 2 + 1
      );
      const ray = new THREE.Raycaster();
      ray.setFromCamera(p, this.camera);
      const hits = ray.intersectObjects(this.tokenGroup.children, true);
      for (const hit of hits) {
        let o = hit.object;
        while (o && !o.userData.ludo) o = o.parent;
        if (o && o.userData.ludo) {
          const { c, i } = o.userData.ludo;
          if (this._isLegal(c, i)) this.onPick(c, i);
          return;
        }
      }
      const rings = ray.intersectObjects(this.fxGroup.children, true);
      for (const hit of rings) {
        let o = hit.object;
        while (o && !o.userData.dest) o = o.parent;
        if (o && o.userData.dest) { this.onPick(o.userData.dest.c, o.userData.dest.i); return; }
      }
    };
    // Drag orbits the showcase camera; a tap still picks a token.
    this._onPointerDown = (ev) => {
      if (ev.isPrimary === false) return;
      drag = { x: ev.clientX, y: ev.clientY, a: this.camAngle, e: this.camElev, moved: false };
      if (this.canvas.setPointerCapture) this.canvas.setPointerCapture(ev.pointerId);
    };
    this._onPointerMove = (ev) => {
      if (!drag) return;
      const dx = ev.clientX - drag.x;
      const dy = ev.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 6) return;
      drag.moved = true;
      this.camAngle = Math.max(-0.6, Math.min(0.6, drag.a - dx * 0.004));
      this.camElev = Math.max(0.62, Math.min(1.05, drag.e + dy * 0.003));
      this._setCamera();
      this.dirty = true;
    };
    // Capture phase marks a drag before the bubble-phase tap handler runs.
    this._onPointerUpCapture = () => {
      if (!drag) return;
      this._dragged = drag.moved;
      drag = null;
    };
    this._onPointerCancel = () => { drag = null; };
    this.canvas.addEventListener('pointerup', this._onPointerUpCapture, true);
    this.canvas.addEventListener('pointercancel', this._onPointerCancel);
    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    this.canvas.addEventListener('pointermove', this._onPointerMove);
    this._onPointer = (ev) => {
      if (ev.isPrimary === false) return;
      if (this._dragged) { this._dragged = false; return; }
      pick(ev);
    };
    this.canvas.addEventListener('pointerup', this._onPointer);
  }

  /* ---------------- materials ---------------- */
  mat(key, color, extra) {
    const id = key + color + (extra ? JSON.stringify(extra) : '');
    if (this.matCache.has(id)) return this.matCache.get(id);
    const m = new THREE.MeshStandardMaterial(Object.assign({
      color, roughness: 0.62, metalness: 0.05
    }, extra || {}));
    this.matCache.set(id, m);
    return m;
  }

  themeOf(id) { return THEMES[id] || THEMES.classic; }

  /* Bevelled tile: one geometry reused by every instanced cell. */
  _tileGeometry() {
    const s = 0.47, r = 0.07;
    const shape = new THREE.Shape();
    shape.moveTo(-s + r, -s);
    shape.lineTo(s - r, -s);
    shape.quadraticCurveTo(s, -s, s, -s + r);
    shape.lineTo(s, s - r);
    shape.quadraticCurveTo(s, s, s - r, s);
    shape.lineTo(-s + r, s);
    shape.quadraticCurveTo(-s, s, -s, s - r);
    shape.lineTo(-s, -s + r);
    shape.quadraticCurveTo(-s, -s, -s + r, -s);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.08, bevelEnabled: true, bevelThickness: 0.02,
      bevelSize: 0.02, bevelSegments: 2, curveSegments: 4
    });
    geo.rotateX(-Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  }

  /* Procedural emissive outline: a glowing rim on every tile, no image assets. */
  _gridTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    x.clearRect(0, 0, 128, 128);
    x.shadowColor = '#fff';
    x.shadowBlur = 12;
    x.strokeStyle = 'rgba(255,255,255,.95)';
    x.lineWidth = 7;
    x.beginPath();
    x.roundRect(12, 12, 104, 104, 16);
    x.stroke();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  _glowTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  _sprite(color, size, x, y, z, opacity) {
    if (!this.glowMat) {
      this.glowMat = new THREE.SpriteMaterial({
        map: this._glowTexture(), color: color, transparent: true,
        opacity: opacity, blending: THREE.AdditiveBlending, depthWrite: false
      });
    }
    const s = new THREE.Sprite(this.glowMat);
    s.scale.set(size, size, 1);
    s.position.set(x, y, z);
    this.staticGroup.add(s);
    return s;
  }

  /* ---------------- static board ---------------- */
  draw() {
    if (this.glowMat) { this.glowMat.dispose(); this.glowMat = null; }
    while (this.staticGroup.children.length) {
      const c = this.staticGroup.children.pop();
      this._kill(c);
    }
    const th = this.themeOf(this.theme);
    const L = window.Ludo;
    const add = (mesh) => { this.staticGroup.add(mesh); return mesh; };
    // Neon showcase finish: the table rim and safe stars catch the theme colour.
    const neon = this.theme === 'neon' || this.theme === 'cyberpunk' || this.theme === 'space';
    this.rim.color.setHex(th.edge);
    this.rim.intensity = neon ? 34 : 26;

    // table
    const table = new THREE.Mesh(
      new THREE.BoxGeometry(18.4, 0.7, 18.4),
      this.mat('table', th.frame, { roughness: 0.85 })
    );
    table.position.y = -0.42;
    table.receiveShadow = true;
    add(table);

    const felt = new THREE.Mesh(
      new THREE.BoxGeometry(16.2, 0.22, 16.2),
      this.mat('felt', th.felt, { roughness: 0.95 })
    );
    felt.position.y = -0.13;
    felt.receiveShadow = true;
    add(felt);

    // playing surface
    const paper = new THREE.Mesh(
      new THREE.BoxGeometry(15, 0.12, 15),
      this.mat('paper', th.tile, { roughness: 0.7 })
    );
    paper.position.y = -0.02;
    paper.receiveShadow = true;
    add(paper);

    const tileGeo = this._tileGeometry();
    const grid = this.gridTex = this._gridTexture();
    const glow = neon ? 0.55 : 0.08;
    const ivory = this.mat('tile' + this.theme, th.tile, {
      roughness: 0.55, metalness: 0.02,
      emissive: th.edge, emissiveMap: grid, emissiveIntensity: glow
    });

    // Tiles are batched per material into InstancedMesh: one draw call per colour
    // instead of one per cell (the board is mostly tiles).
    const batches = new Map();
    const cellMesh = (cx, cy, material, key) => {
      if (!batches.has(key)) batches.set(key, { material, spots: [] });
      batches.get(key).spots.push([cx - 7.5, cy - 7.5]);
    };
    const flushTiles = () => {
      const m4 = new THREE.Matrix4();
      for (const b of batches.values()) {
        const inst = new THREE.InstancedMesh(tileGeo, b.material, b.spots.length);
        b.spots.forEach((p, idx) => {
          m4.makeTranslation(p[0], BASE_Y - 0.10, p[1]);
          inst.setMatrixAt(idx, m4);
        });
        inst.instanceMatrix.needsUpdate = true;
        inst.receiveShadow = true;
        add(inst);
      }
      batches.clear();
    };

    // home bases
    L.COLORS.forEach((c) => {
      const o = L.BASE_ORIGIN[c];
      const baseMat = this.mat('base' + c, PAL[c], { roughness: 0.55, metalness: 0.08 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(6, 0.14, 6), baseMat);
      base.position.set(o[0] + 3 - 7.5, 0.0, o[1] + 3 - 7.5);
      base.receiveShadow = true;
      add(base);

      // ivory inner plate keeps the coloured corner readable but not a flat block
      const plate = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.07, 4.5), ivory);
      plate.position.set(o[0] + 3 - 7.5, 0.1, o[1] + 3 - 7.5);
      plate.receiveShadow = true;
      add(plate);

      const padMat = this.mat('pad' + c, DARK[c], { roughness: 0.4, metalness: 0.15 });
      const padGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.1, 24);
      L.BASE_SPOTS.forEach((s) => {
        const pad = new THREE.Mesh(padGeo, padMat);
        pad.position.set(o[0] + s[0] - 7.5, 0.17, o[1] + s[1] - 7.5);
        pad.receiveShadow = true;
        add(pad);
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.5, 0.045, 8, 28),
          this.mat('padRing' + c, 0xffffff, { roughness: 0.3, metalness: 0.1 })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(o[0] + s[0] - 7.5, 0.23, o[1] + s[1] - 7.5);
        add(ring);
      });
    });

    // track
    const startOf = {};
    L.COLORS.forEach((c) => { startOf[L.START[c]] = c; });
    const chevronMat = this.mat('chev', 0xffffff, { roughness: 0.5, transparent: true, opacity: 0.9 });
    const safeMat = this.mat('safe' + this.theme, th.edge, {
      roughness: 0.3, metalness: 0.75,
      emissive: th.edge, emissiveIntensity: neon ? 0.5 : 0.12
    });
    L.TRACK.forEach((cell, i) => {
      const owner = startOf[i];
      cellMesh(cell[0] + 0.5, cell[1] + 0.5,
        owner ? this.mat('cell' + this.theme + owner, PAL[owner], {
          roughness: 0.5, emissive: th.edge, emissiveMap: grid, emissiveIntensity: glow
        }) : ivory,
        owner ? 'cell' + owner : 'track');
      if (owner) {
        const nx = L.TRACK[(i + 1) % L.TRACK_LEN];
        const ang = Math.atan2(-(nx[1] - cell[1]), nx[0] - cell[0]);
        const ch = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 3), chevronMat);
        ch.rotation.z = -Math.PI / 2;
        ch.rotation.y = ang;
        ch.position.set(cell[0] + 0.5 - 7.5, BASE_Y + 0.06, cell[1] + 0.5 - 7.5);
        add(ch);
      } else if (L.SAFE.has(i)) {
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), safeMat);
        star.position.set(cell[0] + 0.5 - 7.5, BASE_Y + 0.1, cell[1] + 0.5 - 7.5);
        star.rotation.y = Math.PI / 4;
        add(star);
        if (neon) this._sprite(th.edge, 1.6, star.position.x, star.position.y + 0.1, star.position.z, 0.45);
      }
    });

    // home lanes
    L.COLORS.forEach((c) => {
      L.LANES[c].forEach((cell) => {
        cellMesh(cell[0] + 0.5, cell[1] + 0.5, this.mat('lane' + this.theme + c, PAL[c], {
          roughness: 0.45, emissive: th.edge, emissiveMap: grid, emissiveIntensity: glow
        }), 'lane' + c);
      });
    });
    flushTiles();

    // centre: four triangles + gold medal
    const tri = (pts, color) => {
      const shape = new THREE.Shape();
      shape.moveTo(pts[0][0], pts[0][1]);
      shape.lineTo(pts[1][0], pts[1][1]);
      shape.lineTo(pts[2][0], pts[2][1]);
      const g = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false });
      const m = new THREE.Mesh(g, this.mat('ctr' + color, PAL[color], { roughness: 0.45 }));
      m.rotation.x = Math.PI / 2;
      m.position.set(0, BASE_Y + 0.02, 0);
      add(m);
    };
    tri([[-1.5, -1.5], [-1.5, 1.5], [0, 0]], 'red');
    tri([[-1.5, -1.5], [1.5, -1.5], [0, 0]], 'green');
    tri([[1.5, -1.5], [1.5, 1.5], [0, 0]], 'yellow');
    tri([[-1.5, 1.5], [1.5, 1.5], [0, 0]], 'blue');

    const medal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, 0.12, 28),
      this.mat('gold', th.edge, { roughness: 0.22, metalness: 0.9 })
    );
    medal.position.set(0, BASE_Y + 0.1, 0);
    add(medal);
    if (neon) this._sprite(th.edge, 3.1, 0, BASE_Y + 0.32, 0, 0.45);

    // frame: four bars + gold trim
    const frameMat = this.mat('frame', th.frame, { roughness: 0.7 });
    const trimMat = this.mat('trim', th.edge, {
      roughness: 0.24, metalness: 0.85,
      emissive: th.edge, emissiveIntensity: neon ? 0.45 : 0.1
    });
    const bar = (w, d, x, z) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.62, d), frameMat);
      b.position.set(x, 0.08, z);
      b.castShadow = true;
      b.receiveShadow = true;
      add(b);
      const t = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.09, d + 0.04), trimMat);
      t.position.set(x, 0.44, z);
      add(t);
    };
    bar(16.6, 1.0, 0, -7.8);
    bar(16.6, 1.0, 0, 7.8);
    bar(1.0, 16.6, -7.8, 0);
    bar(1.0, 16.6, 7.8, 0);

    this.dirty = true;
  }

  _kill(obj) {
    obj.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
    if (obj.parent) obj.parent.remove(obj);
  }

  /* ---------------- pawns ---------------- */
  _addCharacter(g, m, material, trim) {
    return addCharacter(THREE, g, m, material, trim, this.mat.bind(this));
  }

  makePawn(c, i, pos, skin) {
    const p = createPawn(THREE, c, i, skin, this.mat.bind(this), {
      pos, finish: window.Ludo.FINISH, addCharacter: this._addCharacter.bind(this)
    });
    this.tokenGroup.add(p.g);
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.46, 20),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.26, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = BASE_Y + 0.005;
    shadow.renderOrder = 1;
    this.root.add(shadow);
    p.shadow = shadow;
    p.g.position.y = BASE_Y;
    return p;
  }

  layout() {
    const L = window.Ludo;
    Object.keys(this.tokens).forEach((key) => {
      const t = this.tokens[key];
      const xy = A().coord(t.c, t.pos, t.i);
      this._placeAt(t, xy[0], xy[1], 0);
      t.scale = t.pos === L.FINISH ? 0.72 : 1;
      t.g.scale.setScalar(t.scale);
    });
    this.dirty = true;
  }

  _placeAt(t, cellX, cellY, lift) {
    const x = cellX - 7.5;
    const z = cellY - 7.5;
    // a pawn in its base stands on the raised pad, not on the tile
    const ground = BASE_Y + (t.pos === -1 ? 0.11 : 0);
    t.g.position.set(x, ground + lift, z);
    t.shadow.position.set(x, BASE_Y + 0.006, z);
    t.shadow.scale.setScalar(Math.max(0.4, 1 - lift * 0.6));
  }

  build(snap, skins) {
    this.epoch++;
    Object.keys(this.tokens).forEach((k) => {
      const t = this.tokens[k];
      this._kill(t.g);
      this._kill(t.shadow);
    });
    this.tokens = {};
    this.skins = skins || {};
    Object.keys(snap).forEach((c) => {
      const skin = this.skins[c] || null;
      for (let i = 0; i < 4; i++) this.tokens[c + i] = this.makePawn(c, i, snap[c][i], skin);
    });
    this.layout();
  }

  setSkins(skins) {
    this.skins = skins || {};
    if (this.snap) this.build(this.snap, this.skins);
  }

  setTheme(id) {
    id = THEMES[id] ? id : 'classic';
    if (id === this.theme) return;
    this.theme = id;
    this.draw();
    // keep the current position while only the table changes
    if (this.snap) this.build(this.snap, this.skins);
  }

  /* ---------------- selection ---------------- */
  _isLegal(c, i) {
    const lg = this.legal;
    return !!(lg && lg.color === c && lg.list.indexOf(i) >= 0);
  }

  clearLegal() {
    this.legal = null;
    // only the selection rings are cleared: a mallet swing or a burst that is
    // already playing must never be cut off by the next render pass
    this.fxGroup.children.slice().forEach((o) => {
      if (!o.userData.dest) return;
      if (o.material && o.material.dispose) o.material.dispose();
      this._kill(o);
    });
    const L = window.Ludo;
    Object.keys(this.tokens).forEach((k) => {
      const t = this.tokens[k];
      t.scale = t.pos === L.FINISH ? 0.72 : 1;
      t.g.scale.setScalar(t.scale);
    });
    this.dirty = true;
  }

  setLegal(color, list, roll) {
    this.clearLegal();
    this.legal = { color, list: list.slice(), roll };
    const L = window.Ludo;
    const mat = new THREE.MeshBasicMaterial({ color: PAL[color], transparent: true, opacity: 0.55, side: THREE.DoubleSide });
    list.forEach((ti) => {
      const t = this.tokens[color + ti];
      if (!t) return;
      const dest = t.pos === -1 ? 0 : t.pos + roll;
      if (dest > L.FINISH) return;
      const xy = A().coord(color, dest, ti);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.42, 24), mat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(xy[0] - 7.5, BASE_Y + 0.03, xy[1] - 7.5);
      ring.userData.dest = { c: color, i: ti };
      this.fxGroup.add(ring);
      // the pawn itself is also a click target and lifts slightly when choosable
      const spot = A().coord(color, t.pos, ti);
      const halo = new THREE.Mesh(new THREE.RingGeometry(0.44, 0.56, 24), mat);
      halo.rotation.x = -Math.PI / 2;
      halo.position.set(spot[0] - 7.5, BASE_Y + 0.03, spot[1] - 7.5);
      halo.userData.dest = { c: color, i: ti };
      this.fxGroup.add(halo);
      t.g.scale.setScalar(t.scale * 1.12);
    });
    this.dirty = true;
  }

  setTurn(color) {
    this.turnColor = color;
    this.dirty = true;
  }

  /* ---------------- tweening ---------------- */
  _tween(dur, fn, ease) {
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
    if (document.visibilityState === 'hidden') return;
    this._advance(t || now());
    if (this._shake > 0) {
      this._shake = Math.max(0, this._shake - 0.012);
      const s = this._shake;
      this._setCamera((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
      this._shaking = true;
      this.dirty = true;
    } else if (this._shaking) {
      this._shaking = false;
      this._setCamera();
      this.dirty = true;
    }
    if (this.dirty || this.anims.length) {
      this.dirty = false;
      this.renderer.render(this.scene, this.camera);
    }
  }

  /* ---------------- movement ---------------- */
  async _walk(mv, steps, ep) {
    const t = this.tokens[mv.c + mv.i];
    if (!t) return;
    this.tokenGroup.add(t.g);   // draw on top of the others
    for (const step of steps) {
      if (ep !== this.epoch) return;
      const from = t.pos;
      const a = A().coord(mv.c, from, mv.i);
      const b = A().coord(mv.c, step, mv.i);
      t.pos = step;
      await this._tween(STEP, (p) => {
        const x = a[0] + (b[0] - a[0]) * p;
        const z = a[1] + (b[1] - a[1]) * p;
        this._placeAt(t, x, z, Math.sin(Math.PI * p) * 0.38);
        t.g.rotation.y = Math.sin(Math.PI * p) * 0.5;
      }, easeInOut);
      if (ep !== this.epoch) return;
      this._placeAt(t, b[0], b[1], 0);
      t.g.rotation.y = 0;
      if (this.onStep) this.onStep(mv, step);
    }
    if (mv.to === window.Ludo.FINISH) {
      const home = A().coord(mv.c, window.Ludo.FINISH, mv.i);
      this._burst(home, 0xffe9a6, 10);
      this._shockwave(home, 0x00e5ff);
      if (this.onFinish) this.onFinish(mv);
    }
  }

  _burst(xy, color, n) {
    const geo = new THREE.OctahedronGeometry(0.1, 0);
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let k = 0; k < n; k++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(xy[0] - 7.5, BASE_Y + 0.4, xy[1] - 7.5);
      this.fxGroup.add(m);
      const ang = (Math.PI * 2 * k) / n + Math.random() * 0.4;
      const dist = 0.8 + Math.random() * 1.2;
      this._tween(520, (p) => {
        m.position.set(
          xy[0] - 7.5 + Math.cos(ang) * dist * p,
          BASE_Y + 0.4 + Math.sin(Math.PI * p) * 1.1,
          xy[1] - 7.5 + Math.sin(ang) * dist * p
        );
        m.rotation.y = p * 6;
        m.scale.setScalar(1 - p * 0.6);
      }).then(() => this._kill(m));
    }
  }

  _shockwave(xy, color) {
    const mat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.85, side: THREE.DoubleSide,
      depthWrite: false, blending: THREE.AdditiveBlending
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.34, 32), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(xy[0] - 7.5, BASE_Y + 0.14, xy[1] - 7.5);
    this.fxGroup.add(ring);
    this._tween(420, (p) => {
      ring.scale.setScalar(1 + p * 4);
      mat.opacity = 0.85 * (1 - p);
    }).then(() => { this._kill(ring); mat.dispose(); });
  }

  /* Cartoon mallet: anticipation, swing, impact squash, victim sent home. */
  async _smash(att, caps, ep) {
    if (!att) return;
    const t = this.tokens[att.c + att.i];
    if (!t) return;
    const av = A().coord(att.c, att.to == null ? att.from : att.to, att.i);
    const victim = caps[0];
    const vv = A().coord(victim.c, victim.from, victim.i);
    const aim = Math.atan2(-(vv[1] - av[1]), vv[0] - av[0]);

    const pivot = new THREE.Group();
    pivot.position.set(av[0] - 7.5, BASE_Y + 0.9, av[1] - 7.5);
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 1.15, 10),
      this.mat('handle', 0xa97a3c, { roughness: 0.6 })
    );
    handle.position.y = 0.5;
    const head = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.42, 16),
      this.mat('mallet', 0xe8b34a, { roughness: 0.25, metalness: 0.85 })
    );
    head.position.y = 1.05;
    head.rotation.x = Math.PI / 2;
    pivot.add(handle, head);
    pivot.rotation.y = aim;
    pivot.rotation.z = -1.9;
    pivot.scale.setScalar(0.01);
    this.fxGroup.add(pivot);

    await this._tween(180, (p) => {
      pivot.scale.setScalar(0.01 + 0.99 * p);
      pivot.rotation.z = -1.9 + 0.35 * p;
    }, easeOut);
    await sleep(90);
    await this._tween(150, (p) => { pivot.rotation.z = -1.55 + 1.7 * p; }, easeInOut);
    if (ep !== this.epoch) { this._kill(pivot); return; }

    if (this.onCapture) this.onCapture(caps, att);
    this._burst(vv, 0xfff2a8, 12);
    this._shockwave(vv, PAL[att.c] || 0x00e5ff);
    this._shake = 0.18;
    await this._tween(160, (p) => { pivot.rotation.z = 0.15 - 0.1 * p; pivot.scale.setScalar(1 - 0.25 * p); });
    await sleep(60);
    await this._tween(120, (p) => { pivot.scale.setScalar(0.75 - 0.75 * p); }).then(() => this._kill(pivot));

    caps.forEach((cp) => {
      const t2 = this.tokens[cp.c + cp.i];
      if (!t2) return;
      t2.g.scale.set(1.15, 0.7, 1.15); // squash on impact
    });
    await sleep(240);
    if (ep !== this.epoch) return;
    await Promise.all(caps.map((cp) => {
      const t2 = this.tokens[cp.c + cp.i];
      if (!t2) return Promise.resolve();
      const from = A().coord(cp.c, cp.from, cp.i);
      const to = A().coord(cp.c, -1, cp.i);
      t2.pos = -1;
      return this._tween(620, (p) => {
        const x = from[0] + (to[0] - from[0]) * p;
        const z = from[1] + (to[1] - from[1]) * p;
        const lift = Math.sin(Math.PI * p) * 1.6;
        this._placeAt(t2, x, z, lift);
        t2.g.rotation.z = p * Math.PI * 2;
        if (p > 0.9) t2.g.scale.setScalar(1 + (1 - p) * 2);
      }, easeInOut).then(() => {
        t2.g.rotation.z = 0;
        t2.g.scale.setScalar(1);
        this._placeAt(t2, to[0], to[1], 0);
      });
    }));
    if (ep === this.epoch) this.layout();
  }

  update(snap, reset) {
    const newKeys = Object.keys(snap).sort().join();
    const oldKeys = this.snap ? Object.keys(this.snap).sort().join() : null;
    if (reset || !this.snap || newKeys !== oldKeys) {
      this.snap = JSON.parse(JSON.stringify(snap));
      this.build(snap, this.skins);
      return;
    }

    const prev = this.snap;
    const movers = [];
    const caps = [];
    this.snap = JSON.parse(JSON.stringify(snap));
    Object.keys(snap).forEach((c) => {
      snap[c].forEach((b, i) => {
        const a = prev[c][i];
        if (a === b) return;
        if (b === -1) caps.push({ c, i, from: a });
        else movers.push({ c, i, from: a, to: b });
      });
    });
    if (!movers.length && !caps.length) return;

    const ep = this.epoch;
    this.busy++;
    (async () => {
      for (const mv of movers) {
        if (ep !== this.epoch) return;
        const steps = A().path(mv.c, mv.from, mv.to);
        await this._walk(mv, steps, ep);
      }
      if (caps.length && ep === this.epoch) {
        await sleep(60);
        if (ep !== this.epoch) return;
        await this._smash(movers[movers.length - 1], caps, ep);
      }
    })().catch(() => { /* an animation error must never break the game */ })
      .then(() => {
        this.busy--;
        if (!this.busy && this.onIdle) this.onIdle();
      });
  }

  /* ---------------- rotation & lifecycle ---------------- */
  setRotation(k, animate) {
    const delta = (k - this.k + 4) % 4;
    this.k = k;
    if (!delta) return;
    const from = this.root.rotation.y;
    const to = from - (delta === 3 ? -1 : delta) * Math.PI / 2;
    if (!animate) { this.root.rotation.y = to; this.dirty = true; return; }
    this._tween(620, (p) => { this.root.rotation.y = from + (to - from) * p; }, easeInOut);
  }

  celebrate() {
    const L = window.Ludo;
    L.COLORS.forEach((c, i) => {
      setTimeout(() => this._burst([7.5 + Math.cos(i) * 2, 7.5 + Math.sin(i) * 2], PAL[c], 8), i * 120);
    });
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this._raf);
    if (this.ro) this.ro.disconnect();
    else window.removeEventListener('resize', this._onResize);
    this.canvas.removeEventListener('pointerup', this._onPointer);
    this.canvas.removeEventListener('pointerup', this._onPointerUpCapture, true);
    this.canvas.removeEventListener('pointercancel', this._onPointerCancel);
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    this.canvas.removeEventListener('pointermove', this._onPointerMove);
    this.matCache.forEach((m) => m.dispose());
    if (this.glowMat) this.glowMat.dispose();
    if (this.gridTex) this.gridTex.dispose();
    this.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    this.renderer.dispose();
    if (this.canvas.parentNode) this.canvas.parentNode.removeChild(this.canvas);
    this.host.classList.remove('gl-board');
  }
}

export default Board3D;
