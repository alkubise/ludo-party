/*
 * Royal UI Engine — layout helpers.
 * Only reports viewport/safe-area facts. The board keeps its own aspect ratio
 * and its own layout code.
 */
(function () {
  'use strict';

  function safeArea() {
    var s = { top: 0, right: 0, bottom: 0, left: 0 };
    if (window.getComputedStyle) {
      var cs = window.getComputedStyle(document.documentElement);
      ['top', 'right', 'bottom', 'left'].forEach(function (side) {
        var v = cs.getPropertyValue('--ru-safe-' + side);
        if (v) s[side] = parseFloat(v) || 0;
      });
    }
    return s;
  }

  function compact() {
    return window.innerWidth <= 480;
  }

  function landscape() {
    return window.innerWidth > window.innerHeight;
  }

  function onResize(fn) {
    if (typeof fn !== 'function') return function () {};
    var handler = function () { fn({ width: window.innerWidth, height: window.innerHeight, compact: compact(), landscape: landscape() }); };
    window.addEventListener('resize', handler, { passive: true });
    return function () { window.removeEventListener('resize', handler); };
  }

  window.RoyalLayout = {
    safeArea: safeArea,
    compact: compact,
    landscape: landscape,
    onResize: onResize
  };
}());
