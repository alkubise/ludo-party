/*
 * Ludo Party – Battle Arena audio (WebAudio synth fallback).
 *
 * Pure client-side helper. No server, no assets (CC0 sounds can replace
 * these later). Exposes window.BattleAudio with small synth helpers.
 * Safe to load even when AudioContext is unavailable (all calls no-op).
 */
(function (root) {
  'use strict';

  let ctx = null;
  let resumePending = null;

  function canActivate() {
    return !!(root.navigator &&
      root.navigator.userActivation &&
      root.navigator.userActivation.isActive);
  }

  function resumeContext(c) {
    if (!c || c.state === 'running' ||
        c.state === 'closed' ||
        resumePending || !canActivate()) return;

    try {
      resumePending = Promise.resolve(c.resume())
        .then(() => { resumePending = null; },
              () => { resumePending = null; });
    } catch (e) {
      resumePending = null;
    }
  }
  function getCtx() {
    if (ctx) return ctx;
    if (!canActivate()) return null;
    const C = root.AudioContext || root.webkitAudioContext;
    if (!C) return null;
    try { ctx = new C(); } catch (e) { ctx = null; }
    return ctx;
  }

  function tone(freq, dur, type, gain, when) {
    const c = getCtx();
    if (!c) return;
    resumeContext(c);
    if (c.state !== 'running') return;
    const t = (when != null ? when : c.currentTime);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type || 'square';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain != null ? gain : 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(c.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  const BattleAudio = {
    beep: function (freq, dur) { tone(freq || 440, dur || 0.08, 'square', 0.12); },
    hit: function () { tone(220, 0.06, 'sawtooth', 0.18); tone(110, 0.12, 'sawtooth', 0.12, (getCtx()||{}).currentTime + 0.05); },
    capture: function () { tone(660, 0.08, 'square', 0.14); tone(880, 0.1, 'square', 0.12, (getCtx()||{}).currentTime + 0.09); },
    victory: function () { [523,659,784].forEach(function(f,i){ tone(f, 0.12, 'triangle', 0.14, (getCtx()||{}).currentTime + i*0.11); }); },
    defeat: function () { [392,330,262].forEach(function(f,i){ tone(f, 0.14, 'sawtooth', 0.12, (getCtx()||{}).currentTime + i*0.12); }); },
    resume: function () { resumeContext(getCtx()); }
  };

  root.BattleAudio = BattleAudio;
  if (typeof module === 'object' && module.exports) module.exports = BattleAudio;
})(typeof self !== 'undefined' ? self : this);