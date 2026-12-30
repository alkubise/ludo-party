"use strict";
(() => {
  if (!document.documentElement.classList.contains("cx-native-menu")) return;
  const $ = (id) => document.getElementById(id);
  const king = $("king"),
        loader = $("cx-loading"),
        old = $("k-load"),
        board = $("cx-loading-board"),
        veil = $("cx-loading-veil");
  if (!king || !loader || !old || !board || !veil) return;

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const TOTAL_MS = 5000;
  const EXIT_MS  = 450;
  const RUN_MS   = TOTAL_MS - EXIT_MS;

  let active = false, completed = false, wasVisible = false;
  let shownAt = performance.now();
  let revealTimer, finishTask;
  let exiting = false, glintTriggered = false, subTriggered = false, veilTriggered = false, resizeHandler = null;

  // إنشاء العناصر السينمائية
  let stageEl = $("cx-loading-horse-stage");
  if (!stageEl) {
    stageEl = document.createElement("div");
    stageEl.id = "cx-loading-horse-stage";
    board.appendChild(stageEl);
  }
  let brandEl = $("cx-loading-brand");
  if (!brandEl) {
    brandEl = document.createElement("div");
    brandEl.id = "cx-loading-brand";
    brandEl.textContent = "CROWNIX";
    board.appendChild(brandEl);
  }
  brandEl.style.setProperty("--cx-reveal", "100%");

  let subEl = $("cx-loading-subtitle");
  if (!subEl) {
    subEl = document.createElement("div");
    subEl.id = "cx-loading-subtitle";
    board.appendChild(subEl);
  }
  let flashEl = $("cx-loading-flash");
  if (!flashEl) {
    flashEl = document.createElement("div");
    flashEl.id = "cx-loading-flash";
    board.appendChild(flashEl);
  }
  if (!board.querySelector(".cx-cine-bar--top")) {
    const topBar = document.createElement("div");
    topBar.className = "cx-cine-bar cx-cine-bar--top";
    const botBar = document.createElement("div");
    botBar.className = "cx-cine-bar cx-cine-bar--bottom";
    board.appendChild(topBar);
    board.appendChild(botBar);
  }

  function refreshSubtitle() {
    let pref;
    try { pref = JSON.parse(localStorage.getItem("ludo.prefs") || "{}").lang; } catch {}
    const en = (pref || document.documentElement.lang) === "en";
    subEl.textContent = en ? "ROYAL MEMORY" : "الذاكرة الملكية";
    subEl.dir = en ? "ltr" : "rtl";
  }
  refreshSubtitle();

  let renderer = null, scene = null, camera = null, pivot = null, shadowMesh = null;
  let asset = null, rafId = 0, sceneStarted = false, disposed = false;
  let lastTime = performance.now(), animElapsed = 0, dustAcc = 0, windAcc = 0;
  let runClip = "Gallop";
  let fxGroup = null, dustPool = [], windPool = [], dustMatTex = null;
  let THREE_REF = null;

  function safeDuration(name) {
    try {
      const d = asset?.duration?.(name);
      return Number.isFinite(d) && d > 0.05 ? d : 0.95;
    } catch { return 0.95; }
  }

  function createSoftDiscTexture(THREE, stops) {
    const c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    for (const [offset, color] of stops) g.addColorStop(offset, color);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  function spawnDust(x) {
    if (!fxGroup || !THREE_REF || !dustMatTex) return;
    const THREE = THREE_REF;
    const isGold = Math.random() < 0.34;
    const mat = new THREE.MeshBasicMaterial({
      map: dustMatTex,
      color: isGold ? 0xeab308 : 0xb89f82,
      transparent: true,
      opacity: isGold ? 0.56 : 0.42,
      depthWrite: false
    });
    const size = isGold ? (0.12 + Math.random() * 0.14) : (0.28 + Math.random() * 0.34);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
    mesh.position.set(
      x + 0.38 + Math.random() * 0.38,
      0.05 + Math.random() * 0.12,
      (Math.random() - 0.5) * 0.42
    );
    fxGroup.add(mesh);
    dustPool.push({
      mesh,
      vx: 0.85 + Math.random() * 1.1,
      vy: 0.32 + Math.random() * 0.52,
      age: 0,
      life: 0.5 + Math.random() * 0.35,
      baseOp: mat.opacity
    });
  }

  function spawnWind(x) {
    if (!fxGroup || !THREE_REF) return;
    const THREE = THREE_REF;
    const len = 0.75 + Math.random() * 0.9;
    const mat = new THREE.MeshBasicMaterial({
      color: 0xd4a024,
      transparent: true,
      opacity: 0.18,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.018), mat);
    mesh.position.set(
      x + 0.5 + Math.random() * 0.6,
      0.38 + Math.random() * 0.85,
      (Math.random() - 0.5) * 0.35
    );
    fxGroup.add(mesh);
    windPool.push({
      mesh,
      vx: 2.2 + Math.random() * 1.4,
      age: 0,
      life: 0.38 + Math.random() * 0.22,
      baseOp: mat.opacity
    });
  }

  function updateFx(dt) {
    for (let i = dustPool.length - 1; i >= 0; i--) {
      const p = dustPool[i];
      p.age += dt;
      if (p.age >= p.life) {
        fxGroup.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        dustPool.splice(i, 1);
        continue;
      }
      const k = p.age / p.life;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt * (1 - k * 0.5);
      p.mesh.scale.setScalar(1 + k * 1.7);
      p.mesh.material.opacity = p.baseOp * (1 - k);
    }
    for (let i = windPool.length - 1; i >= 0; i--) {
      const w = windPool[i];
      w.age += dt;
      if (w.age >= w.life) {
        fxGroup.remove(w.mesh);
        w.mesh.geometry.dispose();
        w.mesh.material.dispose();
        windPool.splice(i, 1);
        continue;
      }
      const k = w.age / w.life;
      w.mesh.position.x += w.vx * dt;
      w.mesh.material.opacity = w.baseOp * Math.sin(k * Math.PI);
    }
  }

  function getHalfWidthAtZero() {
    if (!camera) return 3.6;
    const vFov = (camera.fov * Math.PI) / 180;
    const halfH = Math.tan(vFov / 2) * camera.position.z;
    return halfH * camera.aspect;
  }

  async function initHorseScene() {
    if (sceneStarted || disposed || reduced.matches) return;
    sceneStarted = true;
    try {
      const [THREE, stableMod] = await Promise.all([
        import("/vendor/three.module.js"),
        import("./stable-models.js?stable=2")
      ]);
      if (disposed) return;
      THREE_REF = THREE;

      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
      renderer.setClearColor(0xffffff, 0);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      stageEl.replaceChildren(renderer.domElement);

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.05, 50);
      camera.position.set(0.3, 0.88, 5.55);
      camera.lookAt(0, 0.68, 0);

      scene.add(new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.75));
      const key = new THREE.DirectionalLight(0xfff4d6, 2.35);
      key.position.set(3.5, 6.0, 4.5);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0xffe099, 1.2);
      rim.position.set(-4.0, 3.0, -3.0);
      scene.add(rim);

      const shTex = createSoftDiscTexture(THREE, [
        [0, "rgba(15, 23, 42, 0.24)"],
        [0.55, "rgba(15, 23, 42, 0.09)"],
        [1, "rgba(15, 23, 42, 0)"]
      ]);
      shadowMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(2.2, 1.25),
        new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false })
      );
      shadowMesh.rotation.x = -Math.PI / 2;
      shadowMesh.position.set(10, 0.002, 0);
      scene.add(shadowMesh);

      dustMatTex = createSoftDiscTexture(THREE, [
        [0, "rgba(255, 255, 255, 0.9)"],
        [0.45, "rgba(255, 255, 255, 0.45)"],
        [1, "rgba(255, 255, 255, 0)"]
      ]);
      fxGroup = new THREE.Group();
      scene.add(fxGroup);

      pivot = new THREE.Group();
      pivot.rotation.y = -Math.PI / 2;
      scene.add(pivot);

      const resize = () => {
        if (!renderer || !camera) return;
        const w = Math.max(stageEl.clientWidth || window.innerWidth, 1);
        const h = Math.max(stageEl.clientHeight || window.innerHeight, 1);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      };
      resize();
      resizeHandler = resize; window.addEventListener("resize", resizeHandler);

      asset = await stableMod.acquireMount("dragon-realm");
      if (disposed || !asset?.model) { brandEl?.style.setProperty("--cx-reveal", "0%"); subEl?.classList.add("is-shown");
        try { asset?.dispose?.(); } catch {}
        return;
      }

      pivot.add(asset.model);
      asset.model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(asset.model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z, 0.1);
      const scale = 1.62 / maxDim;
      asset.model.scale.setScalar(scale);
      asset.model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

      for (const candidate of ["Gallop", "Rear_To_Gallop", "Walk"]) {
        try {
          if (asset.duration(candidate) > 0.05) { runClip = candidate; break; }
        } catch {}
      }

      const startX = getHalfWidthAtZero() + 1.65;
      pivot.position.x = startX;
      shadowMesh.position.x = startX;

      shownAt = performance.now();
      lastTime = shownAt;
      rafId = requestAnimationFrame(loop);
    } catch (err) {
      brandEl?.style.setProperty("--cx-reveal", "0%"); subEl?.classList.add("is-shown"); console.warn("CROWNIX loading horse skipped:", err);
    }
  }

  function loop(now) {
    if (disposed || !renderer || !scene || !camera) return;
    rafId = requestAnimationFrame(loop);
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    const elapsed = Math.max(0, now - shownAt);
    const tRaw = Math.min(1, elapsed / RUN_MS);
    const t = tRaw < 0.5
      ? 2 * tRaw * tRaw
      : 1 - Math.pow(-2 * tRaw + 2, 2) / 2;

    let hoofBeat = 0;
    if (asset && typeof asset.sample === "function") {
      const dur = safeDuration(runClip);
      animElapsed += dt * (exiting ? 0.70 : 0.54);
      const frac = (animElapsed / dur) % 1;
      asset.sample(runClip, frac, 1);
      // نبضة اهتزاز خفيفة جداً متزامنة مع ضربات الحوافر
      hoofBeat = Math.pow(Math.max(0, Math.sin(frac * Math.PI * 2)), 6);
    }

    if (pivot) {
      const halfW = getHalfWidthAtZero();
      const startX = halfW + 1.65;
      const endX   = -(halfW + 1.65);
      const x = startX + (endX - startX) * t;
      pivot.position.x = x;
      if (shadowMesh) shadowMesh.position.x = x;

      if (Math.abs(x) < halfW + 0.8) {
        dustAcc += dt;
        while (dustAcc >= 0.036) {
          dustAcc -= 0.036;
          spawnDust(x);
        }
        windAcc += dt;
        while (windAcc >= 0.14) {
          windAcc -= 0.14;
          spawnWind(x);
        }
      }
      updateFx(dt);

      // كشف شعار CROWNIX خلف الحصان + تشغيل اللمعة والعنوان الفرعي عند اكتماله
      if (brandEl && THREE_REF) {
        const proj = new THREE_REF.Vector3(x + 0.35, 0.65, 0).project(camera);
        const screenX = (proj.x * 0.5 + 0.5) * window.innerWidth;
        const rect = brandEl.getBoundingClientRect();
        if (rect.width > 0) {
          const pct = Math.max(0, Math.min(100, ((screenX - rect.left) / rect.width) * 100));
          brandEl.style.setProperty("--cx-reveal", pct.toFixed(2) + "%");
          if (pct <= 12 && !subTriggered) {
            subTriggered = true;
            subEl?.classList.add("is-shown");
          }
          if (pct <= 2 && !glintTriggered) {
            glintTriggered = true;
            brandEl.classList.add("is-glinting");
          }
        }
      }

      // حركة كاميرا سينمائية (Hero Angle -> Dolly-in خفيف + اهتزاز حوافر خفيف)
      const inFrame = Math.max(0, 1 - Math.abs(x) / (halfW + 1.2));
      const shakeY = hoofBeat * 0.014 * inFrame;
      const targetY = 0.88 + t * 0.22 + shakeY;
      const targetZ = 5.55 - t * 0.35;
      camera.position.x += (x * 0.09 - camera.position.x) * Math.min(1, dt * 3.0);
      camera.position.y += (targetY - camera.position.y) * Math.min(1, dt * 4.5);
      camera.position.z += (targetZ - camera.position.z) * Math.min(1, dt * 2.5);
      camera.lookAt(x * 0.06, 0.68, 0);
    }

    renderer.render(scene, camera);
  }

  function disposeHorseScene() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(rafId); if (resizeHandler) { window.removeEventListener("resize", resizeHandler); resizeHandler = null; }
    for (const p of dustPool) { try { p.mesh.geometry.dispose(); p.mesh.material.dispose(); } catch {} }
    for (const w of windPool) { try { w.mesh.geometry.dispose(); w.mesh.material.dispose(); } catch {} }
    dustPool = []; windPool = [];
    try { dustMatTex?.dispose?.(); } catch {}
    try { asset?.dispose?.(); } catch {}
    try { renderer?.dispose?.(); } catch {}
    stageEl.replaceChildren();
    asset = null; renderer = null; scene = null; camera = null;
  }

  function finish() {
    if (finishTask) return finishTask;
    if (!active || completed || !king.open || reduced.matches || document.hidden) {
      disposeHorseScene();
      return Promise.resolve();
    }
    const remainingRun = Math.max(0, RUN_MS - (performance.now() - shownAt));
    finishTask = new Promise((resolve) => {
      setTimeout(() => {
        exiting = true;
        if (brandEl) brandEl.style.setProperty("--cx-reveal", "0%");
        subEl?.classList.add("is-shown");
        flashEl?.classList.add("is-on");
        loader.dataset.exit = "true";
        if (!veilTriggered) { veilTriggered = true; veil.dataset.reveal = "true"; }
        setTimeout(() => {
          disposeHorseScene();
          resolve();
        }, EXIT_MS);
      }, remainingRun);
    });
    return finishTask;
  }

  function hideVeil() {
    clearTimeout(revealTimer);
    veil.dataset.reveal = "false";
  }

  function update() {
    const atLoad = king.dataset.page === "load";
    const show = atLoad && king.open && document.body.dataset.screen === "menu" && !completed;
    if (reduced.matches) { brandEl?.style.setProperty("--cx-reveal", "0%"); subEl?.classList.add("is-shown"); }
    if (show && !active) {
      wasVisible = true;
      shownAt = performance.now();
      refreshSubtitle();
      initHorseScene();
    }
    active = show;
    loader.dataset.active = String(active);
    loader.setAttribute("aria-hidden", String(!active));
    if (wasVisible && !atLoad && !completed) {
      completed = true;
      disposeHorseScene();
      if (king.open && !reduced.matches && !veilTriggered) { veilTriggered = true;
        hideVeil();
        veil.dataset.reveal = "true";
        revealTimer = setTimeout(hideVeil, 680);
      }
    }
    if (!king.open) hideVeil();
  }

  const observer = new MutationObserver(() => update());
  observer.observe(king, { attributes: true, attributeFilter: ["open", "data-page"] });
  observer.observe(document.body, { attributes: true, attributeFilter: ["data-screen"] });
  old.setAttribute("aria-hidden", "true");

  document.addEventListener("visibilitychange", () => { loader.dataset.paused = String(document.hidden); });
  reduced.addEventListener("change", () => { if (reduced.matches) hideVeil(); });
  window.addEventListener("pagehide", () => { observer.disconnect(); hideVeil(); disposeHorseScene(); }, { once: true });

  const version = $("cx-loading-version"), meta = document.querySelector('meta[name="ludo-version"]');
  if (version && meta?.content) version.textContent = "v " + meta.content;

  update();
  window.CrownixLoading = Object.freeze({
    finish,
    inspect: () => ({ active, completed, visible: getComputedStyle(loader).display !== "none" })
  });
})();