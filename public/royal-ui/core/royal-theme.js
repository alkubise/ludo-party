/*
 * Royal UI Engine — theme helpers.
 * Reads the --ru-* token layer. Does not restyle the board or change themes
 * owned by the game engine.
 */
(function () {
  'use strict';

  var reducedQuery = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)')) || null;

  function token(name) {
    if (!window.getComputedStyle) return '';
    return window.getComputedStyle(document.documentElement).getPropertyValue('--ru-' + name).trim();
  }

  function reducedMotion() {
    return !!(reducedQuery && reducedQuery.matches);
  }

  function palette() {
    return {
      burgundy: token('burgundy'),
      goldAntique: token('gold-antique'),
      goldPolished: token('gold-polished'),
      ruby: token('ruby'),
      velvetDark: token('velvet-dark'),
      champagne: token('champagne')
    };
  }

  window.RoyalTheme = {
    token: token,
    palette: palette,
    reducedMotion: reducedMotion
  };
}());
