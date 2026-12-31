/* Ludo Party — shared UI layer: boot/loading screen + screen transitions.
 * Loaded before app.js so the loading screen exists while the game scripts parse.
 */
(function () {
  'use strict';

  var VERSION = '8.17.62';
  var DESIGNER = 'ليث الكبيسي';

  /* ---------------- loading screen ----------------
   * Four steps (shell → assets → network → table), each a real milestone.
   * Progress is monotonic and eased between milestones, the ring of dots and
   * the % label follow it, and the bar exposes aria-valuenow; completion
   * messages are announced through #boot-live. Layout classes on #boot are
   * never touched: only `boot--done` is added, so the stylesheet owns layout.
   */
  var boot = document.getElementById('boot');
  var fill = document.getElementById('boot-fill');
  var statusEl = document.getElementById('boot-status');
  var pctEl = document.getElementById('boot-pct');
  var barEl = document.getElementById('boot-progress');
  var liveEl = document.getElementById('boot-live');
  var verEl = document.getElementById('boot-version');
  var stepEls = document.querySelectorAll('.boot-step');
  var stepLabels = document.querySelectorAll('.boot-step__label');
  var hold = /[?&]boot=1\b/.test(location.search); // ?boot=1 pins the screen for design review
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  // milestone floor per step: the bar never stalls inside a step it has entered
  var STEP_AT = [14, 38, 62, 88];
  var progress = STEP_AT[0];
  var closed = false;
  var INTRO = 'loadingBootShell'; // the message shown while the shell is parsed

  function T(key, params) {
    return window.I18N && window.I18N.t ? window.I18N.t(key, params) : key;
  }

  function say(key) {
    INTRO = key;
    if (statusEl) statusEl.textContent = T(key);
  }

  function paint() {
    var v = Math.round(progress);
    if (fill) fill.style.width = progress + '%';
    if (pctEl) pctEl.textContent = v + '%';
    if (barEl) barEl.setAttribute('aria-valuenow', String(v));
    for (var i = 0; i < stepEls.length; i++) {
      var state = progress >= STEP_AT[i] + 10 ? 'done' : (i > 0 && progress >= STEP_AT[i - 1] ? 'active' : '');
      if (stepEls[i].getAttribute('data-state') === state) continue;
      stepEls[i].setAttribute('data-state', state);
      stepEls[i].classList.toggle('done', state === 'done');
      stepEls[i].classList.toggle('active', state === 'active');
    }
  }

  function setBoot(p, key) {
    progress = Math.max(progress, Math.min(100, p));
    if (key) say(key);
    paint();
  }

  // ease towards `target` so the bar reads as loading, not as a step function
  var creepTimer = 0;
  function creep(target) {
    clearTimeout(creepTimer);
    if (reduce || closed || progress >= target) return;
    setBoot(progress + Math.max(0.4, (target - progress) * 0.12));
    creepTimer = setTimeout(function () { creep(target); }, 60);
  }

  // app.js calls this once the game is painted; ?boot=1 keeps the screen up
  // for design review and the 9s safety net covers a failed boot.
  // Exit: the die has been accelerating, hold a beat, fade to black, then
  // lift the black curtain to reveal the menu.
  var BOOT_START = Date.now();
  var BOOT_MIN = 0;  // minimum time on screen, measured from boot start
  var BOOT_RUSH = 900;  // fast-spin beat before the cut
  var BLACK_IN = 480;   // black curtain fades in over the loader
  var BLACK_HOLD = 300; // short black hold
  var BLACK_OUT = 700;  // black curtain fades out over the menu

  function closeBoot() {
    if (closed || hold || !boot) return;
    closed = true;
    clearTimeout(creepTimer);
    setBoot(100, 'bootReady');
    if (liveEl) liveEl.textContent = T('loadingDone');
    if (stepEls.length) {
      for (var i = 0; i < stepEls.length; i++) {
        stepEls[i].setAttribute('data-state', 'done');
        stepEls[i].classList.add('done');
        stepEls[i].classList.remove('active');
      }
    }
    var wait = Math.max(0, BOOT_MIN - (Date.now() - BOOT_START));
    setTimeout(function () {
      setTimeout(function () {
        var black = document.createElement('div');
        black.id = 'fx-black';
        black.setAttribute('aria-hidden', 'true');
        document.body.appendChild(black);
        void black.offsetWidth;
        black.classList.add('in');
        setTimeout(function () {
          boot.classList.add('boot--done');
          document.documentElement.classList.add('booted');
          if (liveEl) liveEl.textContent = '';
          setTimeout(function () {
            black.classList.add('out');
            setTimeout(function () {
              if (boot.parentNode) boot.parentNode.removeChild(boot);
              if (black.parentNode) black.parentNode.removeChild(black);
            }, BLACK_OUT);
          }, BLACK_HOLD);
        }, BLACK_IN);
      }, BOOT_RUSH);
    }, wait);
  }

  // the markup ships Arabic fallbacks; re-label when another language loads
  function labelSteps() {
    for (var s = 0; s < stepLabels.length; s++) stepLabels[s].textContent = T('step' + stepLabels[s].getAttribute('data-step'));
    if (statusEl) statusEl.textContent = T(INTRO);
  }
  document.addEventListener('ludo:lang', labelSteps);

  // ?boot=0, battle arena, missing #boot, or native White Horse loader skip the legacy boot screen & #fx-black curtain.
  var skipBoot = !boot || document.documentElement.classList.contains('cx-native-menu') || /[?&]boot=0\b/.test(location.search) || /\/battle\.html$/i.test(location.pathname);
  if (skipBoot) {
    closed = true;
    if (boot && boot.parentNode) boot.parentNode.removeChild(boot);
    document.documentElement.classList.add('booted');
  } else {
    if (verEl) verEl.textContent = VERSION;
    labelSteps();
    setBoot(STEP_AT[0]);
    creep(STEP_AT[1] - 6);
  }

  if (!skipBoot) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { setBoot(STEP_AT[1], 'loadingAssets'); });
    } else {
      setBoot(STEP_AT[1], 'loadingAssets');
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        setBoot(STEP_AT[2], 'loadingNetwork');
      });
    }
  }

  // Webfonts are a progressive enhancement: they are requested after the shell is
  // parsed and never block startup or the loading screen. CSP-safe (no inline script).
  (function loadFonts() {
    var href = document.getElementById('cx-cartoon-font') ? 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap' : 'https://fonts.googleapis.com/css2?family=Baloo+Bhaijaan+2:wght@500;600;700;800&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Cinzel:wght@600;700&display=swap';
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.crossOrigin = 'anonymous';
    link.addEventListener('error', function () { /* system stack stays in place */ });
    document.head.appendChild(link);
  })();

  if (!skipBoot) {
    window.addEventListener('load', function () {
      setBoot(STEP_AT[3], 'loadingTable');
      closeBoot();
    });

    // safety net: never trap the player behind the loader
    setTimeout(closeBoot, 9000);
  }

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
        if (t && t.classList && t.classList.contains('screen')) { flashScreen(); return; }
      }
    }).observe(appRoot, { subtree: true, attributes: true, attributeFilter: ['class'] });
  }
  lastScreen = activeScreen();

  /* ---------------- installable app (PWA) ---------------- */
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).then(function (reg) {
        if (!reg) return;
        function showUpdateBar() {
          if (document.getElementById('sw-update-bar')) return;
          var bar = document.createElement('div');
          bar.id = 'sw-update-bar';
          bar.style.cssText = 'position:fixed;bottom:12px;left:50%;transform:translateX(-50%);z-index:9999;background:#1f2937;color:#fff;padding:10px 16px;border-radius:10px;font:14px/1.4 system-ui;display:flex;gap:12px;align-items:center;box-shadow:0 4px 12px rgba(0,0,0,.3)';
          bar.setAttribute('role', 'status');
          bar.innerHTML = '<span>تحديث متاح</span><button type="button" style="background:#f59e0b;color:#201806;border:none;border-radius:6px;min-height:44px;padding:10px 16px;cursor:pointer;font-weight:800">تحديث</button>';
          bar.querySelector('button').addEventListener('click', function () { if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' }); window.location.reload(); });
          document.body.appendChild(bar);
        }
        if (reg.waiting) showUpdateBar();
        reg.addEventListener('updatefound', function () {
          var nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', function () { if (nw.state === 'installed' && navigator.serviceWorker.controller) showUpdateBar(); });
        });
      }).catch(function () { /* offline shell is optional */ });
    });
  }

  window.UI = {
    version: VERSION,
    designer: DESIGNER,
    setBoot: setBoot,
    bootDone: closeBoot,
    flashScreen: flashScreen
  };
})();
