/* Ludo Party — shared UI layer: boot/loading screen + landscape gate.
 * Loaded before app.js so the loading screen exists while the game scripts parse.
 */
(function () {
  'use strict';

  var VERSION = '7.1.0';
  var DESIGNER = 'ليث الكبيسي';

  /* ---------------- loading screen ---------------- */
  var boot = document.getElementById('boot');
  var fill = document.getElementById('boot-fill');
  var statusEl = document.getElementById('boot-status');
  var verEl = document.getElementById('boot-version');
  var hold = /[?&]boot=1\b/.test(location.search); // ?boot=1 pins the screen for design review
  var progress = 0;
  var closed = false;

  function setBoot(p, label) {
    progress = Math.max(progress, Math.min(100, p));
    if (fill) fill.style.width = progress + '%';
    if (label && statusEl) statusEl.textContent = label;
  }

  function closeBoot() {
    if (closed || hold || !boot) return;
    closed = true;
    setBoot(100, 'جاهز');
    setTimeout(function () {
      boot.classList.add('boot--done');
      document.documentElement.classList.add('booted');
      setTimeout(function () {
        if (boot.parentNode) boot.parentNode.removeChild(boot);
      }, 700);
    }, 300);
  }

  if (verEl) verEl.textContent = VERSION;
  setBoot(14, 'تحميل الواجهة…');

  // ?boot=0 skips the loader (design review / automated screenshots)
  if (/[?&]boot=0\b/.test(location.search)) {
    closed = true;
    if (boot && boot.parentNode) boot.parentNode.removeChild(boot);
    document.documentElement.classList.add('booted');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setBoot(38, 'تحميل الخطوط…'); });
  } else {
    setBoot(38, 'تحميل الخطوط…');
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { setBoot(62, 'تحميل الرسومات…'); });
  }

  // Webfonts are a progressive enhancement: they are requested after the shell is
  // parsed and never block startup or the loading screen. CSP-safe (no inline script).
  (function loadFonts() {
    var href = 'https://fonts.googleapis.com/css2?family=Baloo+Bhaijaan+2:wght@500;600;700;800&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap';
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.crossOrigin = 'anonymous';
    link.addEventListener('error', function () { /* system stack stays in place */ });
    document.head.appendChild(link);
  })();

  window.addEventListener('load', function () {
    setBoot(88, 'تجهيز الطاولة…');
    closeBoot();
  });

  // safety net: never trap the player behind the loader
  setTimeout(closeBoot, 9000);

  /* ---------------- landscape gate ---------------- */
  /* Presentation only: the game is playable in portrait, so this is a suggestion
     shown over live gameplay. Nothing is locked or made fullscreen automatically. */
  var gate = document.getElementById('rotate-gate');
  var gateBtn = document.getElementById('rg-try');
  var gateSkip = document.getElementById('rg-skip');
  var gateHint = document.getElementById('rg-hint');

  function isPortraitPhone() {
    return window.matchMedia('(orientation: portrait) and (max-width: 1180px)').matches;
  }

  function hint(text) {
    if (gateHint) gateHint.textContent = text;
  }

  function tryLock() {
    var root = document.documentElement;
    var chain = Promise.resolve();

    if (root.requestFullscreen) {
      chain = root.requestFullscreen().catch(function () { /* user or browser refused */ });
    }

    chain.then(function () {
      if (screen.orientation && screen.orientation.lock) {
        return screen.orientation.lock('landscape');
      }
      throw new Error('no-orientation-lock');
    }).then(function () {
      hint('تم تثبيت الوضع الأفقي');
    }).catch(function () {
      hint('جهازك لا يسمح بالقفل التلقائي — أدر الجهاز يدوياً.');
    });
  }

  if (gateBtn) gateBtn.addEventListener('click', tryLock);

  if (gateSkip) {
    gateSkip.addEventListener('click', function () {
      document.body.setAttribute('data-gate', 'off');
      syncGate();
    });
  }

  // The gate only covers live gameplay, never the menus, and can be dismissed.
  function syncGate() {
    if (!gate) return;
    var live = document.body.getAttribute('data-screen') === 'game';
    var dismissed = document.body.getAttribute('data-gate') === 'off';
    var show = live && !dismissed && isPortraitPhone();
    gate.setAttribute('aria-hidden', show ? 'false' : 'true');
  }
  window.addEventListener('orientationchange', syncGate);
  window.addEventListener('resize', syncGate);
  syncGate();

  /* ---------------- cinematic screen transition ---------------- */
  var wipe = null;
  var lastScreen = null;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function activeScreen() {
    var a = document.querySelector('.screen.active');
    return a ? a.id : null;
  }

  function flashScreen() {
    var id = activeScreen();
    if (!id || id === lastScreen) return;
    lastScreen = id;
    if (reduceMotion) return;
    if (!wipe) {
      wipe = document.createElement('div');
      wipe.id = 'fx-wipe';
      wipe.setAttribute('aria-hidden', 'true');
      document.body.appendChild(wipe);
    }
    wipe.classList.remove('play');
    void wipe.offsetWidth; // restart the animation
    wipe.classList.add('play');
  }

  var appRoot = document.getElementById('app');
  if (appRoot && window.MutationObserver) {
    new MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        var t = records[i].target;
        if (t && t.classList && t.classList.contains('screen')) { flashScreen(); syncGate(); return; }
      }
    }).observe(appRoot, { subtree: true, attributes: true, attributeFilter: ['class'] });
  }
  lastScreen = activeScreen();

  /* ---------------- installable app (PWA) ---------------- */
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').catch(function () { /* offline shell is optional */ });
    });
  }

  window.UI = {
    version: VERSION,
    designer: DESIGNER,
    setBoot: setBoot,
    bootDone: closeBoot,
    isPortraitPhone: isPortraitPhone,
    syncGate: syncGate,
    flashScreen: flashScreen
  };
})();
