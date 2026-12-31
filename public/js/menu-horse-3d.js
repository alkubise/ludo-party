import * as THREE from '/vendor/three.module.js';
import { acquireMount } from './stable-models.js?stable=2';

const stage = document.getElementById('cx-menu-horse-stage');
const menuEl = document.getElementById('screen-menu');

if (stage && menuEl) {
  let renderer, scene, camera, pivot, shadowMesh, asset = null, rafId = 0;
  let running = false;
  let lastTime = performance.now();

  const IDLE_SPEED = 0.72;
  const MOVE_SPEED = 0.54;
  const INTERVAL_SEC = 5.0;
  const specialMoves = ['Idle_Playful', 'Rear', 'Walk'];

  let state = 'idle'; // 'idle' | 'move'
  let idleElapsed = 0;
  let waitTimer = 0;
  let activeMove = 'Walk';
  let moveElapsed = 0;
  let moveIndex = 0;

  // إزاحة المشي القصير للأمام (على محور نظر الحصان) والعودة
  let basePivotPos = new THREE.Vector3(0, 0, 0);
  let walkMaxDist = 0.42;

  // تدوير باللمس والماوس
  let currentRotY = -0.68;
  let targetRotY = -0.68;
  let velY = 0;
  let dragging = false;
  let activePointerId = null;
  let startX = 0, startY = 0, lastX = 0, downTime = 0, totalDrag = 0;

  function safeDuration(name) {
    try {
      const d = asset?.duration?.(name);
      return Number.isFinite(d) && d > 0.05 ? d : 2.0;
    } catch {
      return 2.0;
    }
  }

  function smoothstep01(t) {
    const x = Math.max(0, Math.min(1, t));
    return x * x * (3 - 2 * x);
  }

  function triggerNextMove() {
    if (!asset) return;
    activeMove = specialMoves[moveIndex % specialMoves.length];
    moveIndex++;
    state = 'move';
    moveElapsed = 0;
    waitTimer = 0;
  }

  function bindPointerControls() {
    stage.style.touchAction = 'none';

    stage.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
      dragging = true;
      activePointerId = e.pointerId;
      startX = lastX = e.clientX;
      startY = e.clientY;
      downTime = performance.now();
      totalDrag = 0;
      velY = 0;
      stage.classList.add('is-dragging');
      try { stage.setPointerCapture(e.pointerId); } catch {}
    });

    stage.addEventListener('pointermove', (e) => {
      if (!dragging || e.pointerId !== activePointerId) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      totalDrag = Math.max(totalDrag, Math.hypot(e.clientX - startX, e.clientY - startY));
      const deltaRot = dx * 0.011;
      targetRotY += deltaRot;
      velY = deltaRot;
    });

    const endDrag = (e) => {
      if (!dragging || (activePointerId !== null && e.pointerId !== activePointerId)) return;
      dragging = false;
      activePointerId = null;
      stage.classList.remove('is-dragging');
      try { stage.releasePointerCapture(e.pointerId); } catch {}

      const heldMs = performance.now() - downTime;
      if (totalDrag < 10 && heldMs < 380) {
        triggerNextMove();
      }
    };

    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);
  }

  async function init() {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    stage.replaceChildren(renderer.domElement);

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(32, 1, 0.05, 40);
    camera.position.set(0, 1.05, 3.3);
    camera.lookAt(0, 0.56, 0);

    scene.add(new THREE.HemisphereLight(0xfff6df, 0x455873, 1.45));
    const key = new THREE.DirectionalLight(0xffe5b0, 2.3);
    key.position.set(-2.8, 4.8, 3.2);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, far: 12 });
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x8fd9ff, 0.9);
    rim.position.set(3.0, 2.2, -2.5);
    scene.add(rim);

    shadowMesh = new THREE.Mesh(
      new THREE.CircleGeometry(0.95, 32),
      new THREE.MeshBasicMaterial({ color: 0x16120d, transparent: true, opacity: 0.28, depthWrite: false })
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.set(0, -0.002, 0);
    scene.add(shadowMesh);

    pivot = new THREE.Group();
    pivot.rotation.y = currentRotY;
    scene.add(pivot);

    let frameHorse;
    const resize = () => {
      const w = Math.max(stage.clientWidth, 1);
      const h = Math.max(stage.clientHeight, 1);
      camera.aspect = w / h;
      frameHorse?.();
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    resize();
    if (window.ResizeObserver) new ResizeObserver(resize).observe(stage);
    else window.addEventListener('resize', resize);

    bindPointerControls();

    try {
      asset = await acquireMount('dragon-realm');
      if (asset && asset.model) {
        pivot.add(asset.model);
        pivot.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(asset.model, true);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());

        // تكبير الحصان مع إبقاء هامش أمان لرفع القوائم
        frameHorse = () => {
          const fit = Math.max(size.y, size.x / camera.aspect, 0.1);
          const dist = fit * 0.57 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) + size.z * 0.2;
          const targetY = center.y + size.y * 0.035;
          camera.position.set(center.x, targetY + size.y * 0.14, center.z + dist);
          camera.lookAt(center.x, targetY, center.z);
        };
        frameHorse();

        walkMaxDist = Math.max(size.z, size.x) * 0.34;
        basePivotPos.set(0, 0, 0);
        shadowMesh.position.set(0, box.min.y - 0.002, 0);
        shadowMesh.scale.setScalar(Math.max(size.x, size.z) * 0.72);

        if (typeof asset.sample === 'function') {
          asset.sample('Idle', 0, 1);
        }
      }
    } catch (err) {
      console.warn('Menu Dragon Realm mount load failed:', err);
    }

    syncState();
  }

  function loop(now) {
    if (!running) return;
    rafId = requestAnimationFrame(loop);
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    let forwardOffset = 0;

    if (asset && typeof asset.sample === 'function') {
      if (state === 'idle') {
        const dur = safeDuration('Idle');
        idleElapsed += dt * IDLE_SPEED;
        const frac = (idleElapsed / dur) % 1;
        asset.sample('Idle', frac, 1);

        waitTimer += dt;
        if (waitTimer >= INTERVAL_SEC) {
          triggerNextMove();
        }
      } else {
        const clipName = asset.duration ? (() => {
          try { asset.duration(activeMove); return activeMove; } catch { return 'Idle_Playful'; }
        })() : 'Idle_Playful';
        const dur = safeDuration(clipName);
        moveElapsed += dt * MOVE_SPEED;
        const frac = moveElapsed / dur;

        if (frac >= 1) {
          state = 'idle';
          idleElapsed = 0;
          waitTimer = 0;
          asset.sample('Idle', 0, 1);
        } else {
          let weight = 1;
          if (frac < 0.16) weight = smoothstep01(frac / 0.16);
          else if (frac > 0.82) weight = smoothstep01((1 - frac) / 0.18);
          asset.sample(clipName, frac, weight);

          // أثناء المشي (Walk): تقدّم قصير للأمام ثم عودة ناعمة للمكان الأصلي
          if (clipName === 'Walk') {
            const arc = Math.sin(Math.PI * frac);
            forwardOffset = arc * walkMaxDist;
          }
        }
      }
    }

    if (!dragging && Math.abs(velY) > 0.0001) {
      targetRotY += velY;
      velY *= 0.92;
    } else if (!dragging) {
      velY = 0;
    }
    currentRotY += (targetRotY - currentRotY) * Math.min(1, dt * 14);

    if (pivot) {
      pivot.rotation.y = currentRotY;
      const forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), currentRotY);
      pivot.position.copy(basePivotPos).addScaledVector(forward, forwardOffset);
      if (shadowMesh) {
        shadowMesh.position.x = pivot.position.x * 0.65;
        shadowMesh.position.z = pivot.position.z * 0.65;
      }
    }

    renderer.render(scene, camera);
  }

  function syncState() {
    const active = document.body.dataset.screen === 'menu' || menuEl.classList.contains('active');
    if (active && !running) {
      running = true;
      lastTime = performance.now();
      rafId = requestAnimationFrame(loop);
    } else if (!active && running) {
      running = false;
      cancelAnimationFrame(rafId);
    }
  }

  new MutationObserver(syncState).observe(menuEl, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(syncState).observe(document.body, { attributes: true, attributeFilter: ['data-screen'] });
  init();
}

// CX_MENU_ALL_BUTTONS_V14
(() => {
  const menu = document.getElementById('screen-menu');
  if (!menu) return;

  const clickSound = () => { try { window.Sound?.click?.(); } catch {} };

  const openTarget = (selectors) => {
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el && el !== document.activeElement) {
        if (typeof el.showModal === 'function' && !el.open) {
          el.showModal();
          return true;
        }
        if (el.tagName === 'BUTTON' || el.tagName === 'A') {
          el.click();
          return true;
        }
        if (el.classList.contains('modal') || el.id.startsWith('modal-')) {
          el.classList.add('open', 'active');
          el.hidden = false;
          el.style.display = '';
          return true;
        }
      }
    }
    return false;
  };

  // 1. زر الإسطبل [data-open-stable]
  const stableBtn = menu.querySelector('[data-open-stable]');
  if (stableBtn && !stableBtn.dataset.cxBound) {
    stableBtn.dataset.cxBound = '1';
    stableBtn.addEventListener('click', () => {
      clickSound();
      if (typeof window.openStable === 'function') { window.openStable(); return; }
      const dlg = document.querySelector('dialog.stable, dialog#stable, dialog[data-stable]');
      if (dlg && typeof dlg.showModal === 'function' && !dlg.open) { dlg.showModal(); return; }
      const fallback = document.querySelector('#k-home [data-open-stable], #king [data-open-stable]');
      if (fallback && fallback !== stableBtn) fallback.click();
    });
  }

  // 2. الأزرار الدائرية الثلاثة أسفل اليسار (الغرف، الصوت، المساعدة)
  const toolBtns = menu.querySelectorAll('.cx-mini-tools button');
  if (toolBtns[0] && !toolBtns[0].dataset.cxBound) {
    toolBtns[0].dataset.cxBound = '1';
    toolBtns[0].addEventListener('click', () => {
      clickSound();
      if (!toolBtns[0].id || toolBtns[0].id !== 'btn-join') {
        openTarget(['#btn-join', '#hall-join', '#screen-join']);
      }
    });
  }
  if (toolBtns[1] && !toolBtns[1].dataset.cxBound) {
    toolBtns[1].dataset.cxBound = '1';
    toolBtns[1].addEventListener('click', () => {
      let muted = false;
      if (window.Sound && typeof window.Sound.toggle === 'function') {
        muted = !window.Sound.toggle();
      } else if (window.Sound && typeof window.Sound.setMuted === 'function') {
        muted = !window.Sound.muted;
        window.Sound.setMuted(muted);
      } else {
        const nativeMute = document.querySelector('#btn-sound, #btn-mute, #set-sound');
        if (nativeMute && nativeMute !== toolBtns[1]) nativeMute.click();
        muted = !toolBtns[1].classList.contains('is-muted');
      }
      toolBtns[1].classList.toggle('is-muted', muted);
    });
  }
  if (toolBtns[2] && !toolBtns[2].dataset.cxBound) {
    toolBtns[2].dataset.cxBound = '1';
    toolBtns[2].addEventListener('click', () => {
      clickSound();
      openTarget(['#btn-help', '#btn-guide', '#modal-help', '#modal-rules', 'dialog#guide', '#btn-settings']);
    });
  }

  // 3. بطاقتا الذهب والجواهر (فتح المتجر / المظهر)
  menu.querySelectorAll('.cx-pill--gold, .cx-pill--gems').forEach((pill) => {
    if (pill.dataset.cxBound) return;
    pill.dataset.cxBound = '1';
    pill.addEventListener('click', () => {
      clickSound();
      openTarget(['#btn-style', '#btn-shop', '#k-home [data-open="style"]', '#screen-style']);
    });
  });

  // 4. بطاقة اللاعب (فتح الملف الشخصي / الإحصائيات)
  const profileCard = menu.querySelector('.cx-profile-card, .cx-player-card, #menu-player-card');
  if (profileCard && !profileCard.dataset.cxBound) {
    profileCard.dataset.cxBound = '1';
    profileCard.addEventListener('click', () => {
      clickSound();
      openTarget(['#btn-profile', '#btn-stats', '#k-home [data-panel="stats"]', '#btn-settings']);
    });
  }
})();

// CX_UNLOCK_KING_MODAL_V2
(() => {
  const king = document.getElementById('king');
  if (!king) return;

  const releaseKingIfHome = () => {
    const isMenu = document.body.dataset.screen === 'menu' ||
                   document.getElementById('screen-menu')?.classList.contains('active');
    if (isMenu && king.open && king.dataset.page === 'home') {
      try { king.close(); } catch {}
    }
  };

  const obs = new MutationObserver(() => {
    queueMicrotask(releaseKingIfHome);
    requestAnimationFrame(releaseKingIfHome);
  });
  obs.observe(king, { attributes: true, attributeFilter: ['open', 'data-page'] });
  obs.observe(document.body, { attributes: true, attributeFilter: ['data-screen'] });

  releaseKingIfHome();
  setTimeout(releaseKingIfHome, 120);
  setTimeout(releaseKingIfHome, 450);
  window.addEventListener('load', releaseKingIfHome);
})();

// CX_HUD_FORMAT_AND_BAR_V15
(() => {
  const menu = document.getElementById('screen-menu');
  if (!menu) return;

  // تحويل الأرقام إلى نظام الألف المختصر (1K, 1.5K, 1.2M)
  const formatCompact = (val) => {
    const n = Number(String(val).replace(/[^\d.-]/g, ''));
    if (!Number.isFinite(n)) return String(val);
    if (n >= 1_000_000) return (n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1).replace(/\.0$/, '') + 'M';
    if (n >= 1_000)     return (n / 1_000).toFixed(n % 1_000 === 0 ? 0 : 1).replace(/\.0$/, '') + 'K';
    return String(Math.floor(n));
  };

  const applyPillFormat = (pill) => {
    const numEl = pill.querySelector('span:not(.cx-pill-ico), b, strong') || pill;
    if (!numEl || numEl.dataset.cxFormatting) return;
    const txt = (numEl.textContent || '').trim();
    if (!/^\d[\d,.\s]*$/.test(txt)) return;
    const formatted = formatCompact(txt);
    if (formatted !== txt) {
      numEl.dataset.cxFormatting = '1';
      numEl.dataset.raw = txt;
      pill.title = txt;
      numEl.textContent = formatted;
      delete numEl.dataset.cxFormatting;
    }
  };

  const pills = menu.querySelectorAll('.cx-pill--gold, .cx-pill--gems');
  pills.forEach((pill) => {
    applyPillFormat(pill);
    new MutationObserver(() => applyPillFormat(pill)).observe(pill, {
      childList: true, characterData: true, subtree: true
    });
  });

  // تنظيم بطاقة اللاعب: الاسم بالأعلى + شريط مستوى XP تحته
  const card = menu.querySelector('.cx-profile-card, .cx-player-card, #menu-player-card');
  if (false /* CX_DISABLE_DUP_META */ && card && !card.querySelector('.cx-profile-meta')) {
    const avaEl = card.querySelector('.cx-avatar, [class*="ava"]');
    const rawText = (card.textContent || '').trim();
    const xpMatch = rawText.match(/XP\s*[:\-]?\s*(\d[\d,]*)/i);
    const xpNum = xpMatch ? parseInt(xpMatch[1].replace(/,/g, ''), 10) : 0;
    const cleanName = rawText.replace(/XP\s*[:\-]?\s*\d[\d,]*/i, '').replace(/[^\p{L}\p{N}\s_-]/gu, '').trim() || 'اللاعب';

    // إخفاء النصوص المبعثرة القديمة داخل البطاقة مع الإبقاء على الأفاتار
    [...card.children].forEach((ch) => {
      if (ch !== avaEl) ch.style.display = 'none';
    });

    const level = Math.floor(xpNum / 100) + 1;
    const pct = Math.max(4, Math.min(100, xpNum % 100));

    const meta = document.createElement('div');
    meta.className = 'cx-profile-meta';
    meta.innerHTML = `
      <div class="cx-p-name">${cleanName}</div>
      <div class="cx-xp-wrap">
        <div class="cx-xp-track"><div class="cx-xp-fill" style="width:${pct}%"></div></div>
        <div class="cx-xp-label"><span>LV.${level}</span><span>XP ${formatCompact(xpNum)}</span></div>
      </div>
    `;
    card.appendChild(meta);
  }
})();

// CX_AVATAR_ONLY_PICKER_V16
(() => {
  const menu = document.getElementById('screen-menu');
  if (!menu) return;

  const card = menu.querySelector('.cx-profile-card, .cx-player-card, #menu-player-card');
  if (!card) return;

  const STORAGE_KEY = 'cx.customAvatar';
  const avaEl = card.querySelector('.cx-avatar, [class*="ava"]');

  const applyAvatar = (dataUrl) => {
    if (!avaEl || !dataUrl) return;
    let img = avaEl.querySelector('img.cx-custom-ava-img');
    if (!img) {
      avaEl.textContent = '';
      img = document.createElement('img');
      img.className = 'cx-custom-ava-img';
      img.alt = 'Avatar';
      img.draggable = false;
      avaEl.appendChild(img);
    }
    img.src = dataUrl;
  };

  // استرجاع الصورة المحفوظة إن وُجدت
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) applyAvatar(saved);
  } catch {}

  // إنشاء منتقي ملفات مخفي متوافق مع CSP
  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = 'image/*';
  fileInput.style.display = 'none';
  document.body.appendChild(fileInput);

  fileInput.addEventListener('change', () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const out = canvas.toDataURL('image/webp', 0.9);
        applyAvatar(out);
        try { localStorage.setItem(STORAGE_KEY, out); } catch {}
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    fileInput.value = '';
  });

  // اعتراض النقر في مرحلة capture لمنع فتح الإعدادات أو أي نافذة أخرى
  card.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    try { window.Sound?.click?.(); } catch {}
    fileInput.click();
  }, true);
})();