/* Royal UI Engine — loading screen WebGL layer "The Void and the Die".
 * Adds a real Three.js ruby die with gold pips, a procedural environment,
 * warm key light and additive gold sparks to the boot screen. The CSS 3D die
 * and CSS sparks stay as the fallback; they are hidden only after WebGL starts.
 * Uses the project's own three.module.js. No game logic is touched. */
import * as THREE from '/vendor/three.module.js';

(function () {
  'use strict';
  var boot = document.getElementById('boot');
  var stage = boot && boot.querySelector('.bc-stage');
  if (!boot || !stage) return;
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    return; // keep CSS fallback
  }

  var GOLD = 0xf5d47c;
  var GOLD_HI = 0xfff3c6;
  var canvas = renderer.domElement;
  canvas.className = 'bc-gl-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  stage.appendChild(canvas);
  stage.classList.add('bc-gl');

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  var DIE = 2.1;
  var HALF = DIE / 2;
  var FOV_TAN = Math.tan((32 * Math.PI / 180) / 2);

  /* ---- environment: soft gold spot over deep burgundy ---- */
  function makeEnv() {
    var c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    var x = c.getContext('2d');
    var base = x.createLinearGradient(0, 0, 0, 128);
    base.addColorStop(0, '#8a5a2c');
    base.addColorStop(0.32, '#4a1420');
    base.addColorStop(0.7, '#2a0810');
    base.addColorStop(1, '#120409');
    x.fillStyle = base;
    x.fillRect(0, 0, 256, 128);
    var key = x.createRadialGradient(82, 34, 0, 82, 34, 62);
    key.addColorStop(0, 'rgba(255, 240, 205, .8)');
    key.addColorStop(0.4, 'rgba(245, 212, 124, .5)');
    key.addColorStop(1, 'rgba(183, 122, 36, 0)');
    x.fillStyle = key;
    x.fillRect(0, 0, 256, 128);
    var rim = x.createRadialGradient(196, 62, 0, 196, 62, 46);
    rim.addColorStop(0, 'rgba(200, 40, 66, .75)');
    rim.addColorStop(1, 'rgba(200, 40, 66, 0)');
    x.fillStyle = rim;
    x.fillRect(0, 0, 256, 128);
    var tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    var pmrem = new THREE.PMREMGenerator(renderer);
    var env = pmrem.fromEquirectangular(tex).texture;
    tex.dispose();
    pmrem.dispose();
    return env;
  }
  scene.environment = makeEnv();

  /* ---- lights ---- */
  var keyLight = new THREE.DirectionalLight(0xffe0b0, 1.4);
  keyLight.position.set(-3.6, 5.4, 5.2);
  scene.add(keyLight);
  var rimLight = new THREE.PointLight(0xff4455, 22, 18, 2);
  rimLight.position.set(3, -1.4, -3);
  scene.add(rimLight);
  var fillLight = new THREE.PointLight(0xffc06a, 5, 16, 2);
  fillLight.position.set(2.6, 2.2, 4);
  scene.add(fillLight);
  scene.add(new THREE.AmbientLight(0x4a1820, .9));

  /* ---- rounded cube ---- */
  function roundedBox(size, radius, seg) {
    var g = new THREE.BoxGeometry(size, size, size, seg, seg, seg);
    var pos = g.attributes.position;
    var inner = size / 2 - radius;
    var v = new THREE.Vector3(), n = new THREE.Vector3();
    for (var i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      n.set(
        v.x - Math.max(-inner, Math.min(inner, v.x)),
        v.y - Math.max(-inner, Math.min(inner, v.y)),
        v.z - Math.max(-inner, Math.min(inner, v.z))
      );
      if (n.lengthSq() > 1e-8) {
        n.normalize().multiplyScalar(radius);
        pos.setXYZ(i, n.x + Math.max(-inner, Math.min(inner, v.x)),
          n.y + Math.max(-inner, Math.min(inner, v.y)),
          n.z + Math.max(-inner, Math.min(inner, v.z)));
      }
    }
    g.computeVertexNormals();
    return g;
  }

  var S = 0.84; // visual scale: reference die is ~0.8 of the previous size
  var die = new THREE.Group();
  var rubyMat = new THREE.MeshPhysicalMaterial({
    color: 0x820e22,
    metalness: 0.12,
    roughness: 0.22,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    emissive: 0x2a040c,
    emissiveIntensity: 0.35,
    envMapIntensity: 0.9
  });
  var body = new THREE.Mesh(roundedBox(DIE, DIE * 0.2, 12), rubyMat);
  die.add(body);

  var goldMat = new THREE.MeshStandardMaterial({
    color: 0xffe9a8,
    metalness: 0.5,
    roughness: 0.24,
    emissive: 0xf5d47c,
    emissiveIntensity: 0.7,
    envMapIntensity: 1.1
  });
  var rimMat = new THREE.MeshStandardMaterial({
    color: GOLD,
    metalness: 1,
    roughness: 0.28,
    emissive: 0xb77a24,
    emissiveIntensity: 0.3,
    envMapIntensity: 1
  });
  /* Reference pips are flush gold discs with a thin bezel, not protruding spheres.
     Keep them inside the flat face: rounded corners start at HALF - radius. */
  var pipGeo = new THREE.CylinderGeometry(DIE * 0.062, DIE * 0.062, DIE * 0.02, 24);
  var ringGeo = new THREE.TorusGeometry(DIE * 0.066, DIE * 0.005, 8, 24);
  var P = DIE * 0.19;
  var layouts = {
    1: [[0, 0]],
    2: [[-1, -1], [1, 1]],
    3: [[-1, -1], [0, 0], [1, 1]],
    4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
    5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
    6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]]
  };
  var faces = [
    { n: 1, axis: 'z', sign: 1, count: 1 },
    { n: 2, axis: 'z', sign: -1, count: 6 },
    { n: 3, axis: 'x', sign: 1, count: 3 },
    { n: 4, axis: 'x', sign: -1, count: 4 },
    { n: 5, axis: 'y', sign: 1, count: 5 },
    { n: 6, axis: 'y', sign: -1, count: 2 }
  ];
  faces.forEach(function (f) {
    layouts[f.count].forEach(function (p) {
      var disc = new THREE.Mesh(pipGeo, goldMat);
      var ring = new THREE.Mesh(ringGeo, rimMat);
      /* Disc sits just proud of the flat face so it stays visible. */
      var d = f.sign * (HALF + DIE * 0.002);
      var rd = d + f.sign * DIE * 0.012;
      if (f.axis === 'z') {
        disc.rotation.x = Math.PI / 2;
        disc.position.set(p[0] * P, p[1] * P, d);
        ring.position.set(p[0] * P, p[1] * P, rd);
      } else if (f.axis === 'x') {
        disc.rotation.z = Math.PI / 2;
        disc.position.set(d, p[1] * P, p[0] * P);
        ring.rotation.y = Math.PI / 2;
        ring.position.set(rd, p[1] * P, p[0] * P);
      } else {
        disc.position.set(p[0] * P, d, p[1] * P);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(p[0] * P, rd, p[1] * P);
      }
      die.add(disc);
      die.add(ring);
    });
  });
  die.scale.setScalar(S);
  var diePivot = new THREE.Group();
  diePivot.add(die);
  scene.add(diePivot);

  /* ---- gold sparks: two additive point clouds (embers + 4-point stars) ---- */
  function spriteTexture(star) {
    var c = document.createElement('canvas');
    c.width = c.height = 64;
    var x = c.getContext('2d');
    if (!star) {
      var g = x.createRadialGradient(32, 32, 0, 32, 32, 30);
      g.addColorStop(0, 'rgba(255, 248, 224, 1)');
      g.addColorStop(0.35, 'rgba(245, 212, 124, .9)');
      g.addColorStop(1, 'rgba(183, 122, 36, 0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 64, 64);
    } else {
      x.translate(32, 32);
      var rg = x.createRadialGradient(0, 0, 0, 0, 0, 26);
      rg.addColorStop(0, 'rgba(255, 250, 230, 1)');
      rg.addColorStop(0.45, 'rgba(245, 212, 124, .95)');
      rg.addColorStop(1, 'rgba(183, 122, 36, 0)');
      x.fillStyle = rg;
      x.beginPath();
      for (var i = 0; i < 8; i++) {
        var a = (i * Math.PI) / 4 - Math.PI / 2;
        var r = i % 2 === 0 ? 30 : 5.2;
        if (i === 0) x.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else x.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      x.closePath();
      x.fill();
    }
    var t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  var emberTex = spriteTexture(false);
  var starTex = spriteTexture(true);
  var SPRITE = { ember: emberTex, star: starTex };

  function makeCloud(count, kind) {
    var pos = new Float32Array(count * 3);
    var col = new Float32Array(count * 3);
    var data = [];
    for (var i = 0; i < count; i++) {
      data.push({
        angle: Math.random() * Math.PI * 2,
        phase: Math.random(),
        speed: 0.2 + Math.random() * 0.16,
        reach: 0.68 + Math.random() * 0.46,
        lift: (Math.random() - 0.45) * 0.5,
        wob: Math.random() * Math.PI * 2
      });
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    var m = new THREE.PointsMaterial({
      size: kind === 'star' ? 0.46 : 0.28,
      map: SPRITE[kind],
      vertexColors: true,
      transparent: true,
      opacity: 1,
      /* add light only: never touch the destination alpha, otherwise faded
         particles turn the transparent canvas into dark dots */
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
      depthWrite: false,
      sizeAttenuation: true,
      toneMapped: false
    });
    var pts = new THREE.Points(g, m);
    pts.frustumCulled = false;
    scene.add(pts);
    return { pts: pts, g: g, data: data, count: count };
  }

  var embers = makeCloud(74, 'ember');
  var stars = makeCloud(30, 'star');
  var GOLD_C = new THREE.Color(GOLD_HI);
  var GOLD_W = new THREE.Color(0xffd27a);

  /* Thin radial streaks, like the reference: gold rays that breathe in rhythm. */
  var RAYS = 16;
  var rayGeo = new THREE.BufferGeometry();
  var rayPos = new Float32Array(RAYS * 6);
  var rayCol = new Float32Array(RAYS * 6);
  var rayData = [];
  for (var ri = 0; ri < RAYS; ri++) {
    rayData.push({
      a: (ri / RAYS) * Math.PI * 2 + (Math.random() - .5) * .24,
      len: 0.85 + Math.random() * 0.75,
      z: (Math.random() - .5) * .9,
      phase: Math.random()
    });
  }
  rayGeo.setAttribute('position', new THREE.BufferAttribute(rayPos, 3));
  rayGeo.setAttribute('color', new THREE.BufferAttribute(rayCol, 3));
  var rays = new THREE.LineSegments(rayGeo, new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, opacity: .22,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
  }));
  rays.frustumCulled = false;
  scene.add(rays);

  function updateRays(t) {
    var p = rayGeo.attributes.position.array;
    var c = rayGeo.attributes.color.array;
    for (var i = 0; i < RAYS; i++) {
      var d = rayData[i];
      var pulse = .35 + .65 * Math.pow(Math.sin(Math.PI * ((t * .28 + d.phase) % 1)), 1.4);
      var r0 = HALF * S * 1.05;
      var r1 = r0 + d.len;
      var co = Math.cos(d.a), si = Math.sin(d.a);
      p[i * 6] = co * r0; p[i * 6 + 1] = si * r0 * .9; p[i * 6 + 2] = d.z;
      p[i * 6 + 3] = co * r1; p[i * 6 + 4] = si * r1 * .9; p[i * 6 + 5] = d.z;
      c[i * 6] = 0; c[i * 6 + 1] = 0; c[i * 6 + 2] = 0;
      c[i * 6 + 3] = GOLD_W.r * pulse; c[i * 6 + 4] = GOLD_W.g * pulse; c[i * 6 + 5] = GOLD_W.b * pulse;
    }
    rayGeo.attributes.position.needsUpdate = true;
    rayGeo.attributes.color.needsUpdate = true;
  }

  function updateCloud(cloud, t, star) {
    var pos = cloud.g.attributes.position.array;
    var col = cloud.g.attributes.color.array;
    var baseR = HALF * 0.95 * S;
    for (var i = 0; i < cloud.count; i++) {
      var p = cloud.data[i];
      var life = (t * p.speed + p.phase) % 1;
      var r = baseR + life * HALF * 1.95 * S * p.reach;
      var a = p.angle + life * 0.35;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = Math.sin(a) * r * 0.9 + life * p.lift + Math.sin(life * 9 + p.wob) * 0.05;
      pos[i * 3 + 2] = (i % 3 - 1) * 0.6 * life;
      var fade = Math.pow(Math.sin(Math.PI * Math.min(1, life * 1.05)), 1.15);
      if (star) fade *= 0.85 + 0.15 * Math.sin(t * 7 + p.wob);
      var c = star ? GOLD_C : GOLD_W;
      col[i * 3] = c.r * fade;
      col[i * 3 + 1] = c.g * fade;
      col[i * 3 + 2] = c.b * fade;
    }
    cloud.g.attributes.position.needsUpdate = true;
    cloud.g.attributes.color.needsUpdate = true;
  }

  /* ---- layout: fit the die to the same fraction as the CSS fallback ---- */
  function resize() {
    var w = stage.clientWidth || window.innerWidth;
    var h = stage.clientHeight || window.innerHeight;
    var aspect = w / h;
    renderer.setSize(w, h, false);
    camera.aspect = aspect;
    var halfW = HALF / 0.35;
    var halfH = HALF / 0.32;
    var visibleHalfH = Math.max(halfH, halfW / aspect);
    var dist = visibleHalfH / FOV_TAN;
    camera.position.set(0, dist * 0.46, dist);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }
  resize();

  /* reduced motion: one clean static frame, no loop and no sparks */
  if (reduce) {
    diePivot.rotation.set(0, 0.42, 0);
    diePivot.position.y = 0.12;
    die.rotation.set(-0.22, 0, -0.1);
    updateRays(0);
    renderer.render(scene, camera);
    window.addEventListener('resize', function () {
      resize();
      renderer.render(scene, camera);
    });
    return;
  }

  window.addEventListener('resize', resize);

  /* ---- animation ---- */
  var start = (window.performance && performance.now ? performance.now() : Date.now());
  var rafId = 0;
  var stopped = false;

  function frame(now) {
    if (stopped) return;
    if (!boot.isConnected) { stop(); return; }
    var t = (now - start) / 1000;
    /* slow, cinematic turn: 0.35 -> 1.5 rad/s instead of a blur. */
    var V_MAX = 0.6, V_MIN = 0.15, TAU = 2.6;
    var yaw = V_MAX * t - (V_MAX - V_MIN) * TAU * (1 - Math.exp(-t / TAU));
    diePivot.rotation.set(0, yaw, 0);
    die.rotation.set(-0.22 + Math.sin(t * 0.7) * 0.04, 0, -0.1 + Math.cos(t * 0.6) * 0.03);
    diePivot.position.y = 0.12 + Math.sin(t * 0.9) * 0.04;
    updateCloud(embers, t, false);
    updateCloud(stars, t, true);
    updateRays(t);
    renderer.render(scene, camera);
    rafId = requestAnimationFrame(frame);
  }

  function stop() {
    stopped = true;
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', resize);
    try { renderer.dispose(); } catch (e) {}
  }

  rafId = requestAnimationFrame(frame);
})();
