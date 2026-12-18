/* Battle Arena Cinematic effects (Slice D) - new file */
(function (global) {
  'use strict';
  const reduced = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lowFx = false;

  function isReduced() { return reduced || lowFx; }

  function setLowFx(v) { lowFx = !!v; }

  function ensureFlash() {
    let el = document.querySelector('.ba-flash');
    if (!el) {
      el = document.createElement('div');
      el.className = 'ba-flash';
      document.body.appendChild(el);
    }
    return el;
  }

  function flash() {
    if (isReduced()) return;
    const el = ensureFlash();
    el.classList.add('ba-show');
    setTimeout(() => el.classList.remove('ba-show'), 120);
  }

  function shake(intensity) {
    if (isReduced()) return;
    const target = document.body;
    target.classList.remove('ba-shake');
    void target.offsetWidth;
    target.classList.add('ba-shake');
    setTimeout(() => target.classList.remove('ba-shake'), 340);
  }

  function slowMo(ms) {
    if (isReduced()) return;
    document.body.classList.add('ba-slowmo');
    setTimeout(() => document.body.classList.remove('ba-slowmo'), ms || 400);
  }

  function shieldPop() {
    if (isReduced()) return;
    document.body.classList.add('ba-shield-pop');
    setTimeout(() => document.body.classList.remove('ba-shield-pop'), 420);
  }

  function onVisibility() {
    if (document.hidden) {
      // stop effects
      document.body.classList.remove('ba-shake','ba-slowmo','ba-shield-pop');
      const f = document.querySelector('.ba-flash');
      if (f) f.classList.remove('ba-show');
    }
  }
  document.addEventListener('visibilitychange', onVisibility);

  function bombExplode() { if (isReduced()) return; shake(3); flash(); slowMo(400); }
  function magnetPull() { if (isReduced()) return; flash(); }
  function freezeFx() { if (isReduced()) return; flash(); }
  function swapFx() { if (isReduced()) return; flash(); }
  function lightningFx() { if (isReduced()) return; flash(); }
  function powerupCollect() { if (isReduced()) return; flash(); }
  global.BattleCine = { flash, shake, slowMo, shieldPop, bombExplode, magnetPull, freezeFx, swapFx, lightningFx, powerupCollect, setLowFx, isReduced };
})(typeof window !== 'undefined' ? window : global);
