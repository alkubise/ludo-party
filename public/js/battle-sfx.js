/* Battle Arena SFX manager (Slice D) - new file */
(function (global) {
  'use strict';
  let ctx = null;
  let resumePending = null;

  function canActivate() {
    return !!(global.navigator &&
      global.navigator.userActivation &&
      global.navigator.userActivation.isActive);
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
  let masterGain = null;
  let volume = 0.6;
  let muted = false;

  function ensureCtx() {
    if (ctx) return ctx;
    if (!canActivate()) return null;
    try {
      const C = global.AudioContext || global.webkitAudioContext;
      if (!C) return null;
      ctx = new C();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : volume;
      masterGain.connect(ctx.destination);
    } catch (e) { ctx = null; }
    return ctx;
  }

  function setVolume(v) { volume = Math.max(0, Math.min(1, v)); if (masterGain && !muted) masterGain.gain.value = volume; }
  function setMuted(m) { muted = !!m; if (masterGain) masterGain.gain.value = muted ? 0 : volume; }
  function getVolume() { return volume; }
  function isMuted() { return muted; }

  function beep(freq, dur, type, gain) {
    const c = ensureCtx();
    if (!c) return;
    resumeContext(c);
    if (c.state !== 'running') return;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'square';
    o.frequency.value = freq || 440;
    g.gain.value = (gain != null ? gain : 0.15);
    o.connect(g); g.connect(masterGain);
    const t = c.currentTime;
    g.gain.setValueAtTime(g.gain.value, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 0.12));
    o.start(t); o.stop(t + (dur || 0.12) + 0.02);
  }

  const presets = {
    battleStart: () => { beep(330,0.12,'triangle',0.18); setTimeout(()=>beep(494,0.12,'triangle',0.18),130); setTimeout(()=>beep(659,0.18,'triangle',0.2),260); },
    dice: () => { beep(880,0.06,'square',0.12); },
    enterBattle: () => { beep(523,0.1,'sawtooth',0.14); },
    metal: () => { beep(988,0.08,'square',0.12); },
    energy: () => { beep(1318,0.08,'sine',0.12); },
    crate: () => { beep(440,0.1,'triangle',0.16); setTimeout(()=>beep(660,0.1,'triangle',0.16),110); },
    craft: () => { beep(392,0.1,'square',0.14); setTimeout(()=>beep(587,0.1,'square',0.14),110); },
    shield: () => { beep(784,0.14,'sine',0.16); },
    sword: () => { beep(220,0.1,'sawtooth',0.2); setTimeout(()=>beep(110,0.12,'sawtooth',0.18),90); },
    barrierHit: () => { beep(300,0.08,'square',0.14); },
    barrierDestroyed: () => { beep(180,0.18,'sawtooth',0.2); },
    shieldProtect: () => { beep(1046,0.12,'sine',0.18); },
    nearWin: () => { beep(659,0.1,'triangle',0.16); setTimeout(()=>beep(784,0.1,'triangle',0.16),120); },
    victory: () => { [523,659,784,1046].forEach((f,i)=>setTimeout(()=>beep(f,0.18,'triangle',0.2),i*140)); },
    capture: () => { beep(440,0.08,'square',0.14); },
    powerupCollect: () => { beep(660,0.08,'triangle',0.14); setTimeout(()=>beep(880,0.1,'triangle',0.16),90); },
    shield: () => { beep(784,0.14,'sine',0.16); },
    freeze: () => { beep(1046,0.12,'sine',0.14); setTimeout(()=>beep(523,0.12,'sine',0.12),130); },
    swap: () => { beep(392,0.08,'square',0.14); setTimeout(()=>beep(587,0.08,'square',0.14),90); setTimeout(()=>beep(392,0.08,'square',0.14),180); },
    lightning: () => { beep(1318,0.06,'sawtooth',0.16); setTimeout(()=>beep(1760,0.1,'sawtooth',0.18),70); },
    bombPlace: () => { beep(220,0.1,'sawtooth',0.18); setTimeout(()=>beep(165,0.12,'sawtooth',0.16),110); },
    bombExplode: () => { beep(150,0.18,'sawtooth',0.22); setTimeout(()=>beep(90,0.2,'sawtooth',0.2),160); },
    magnet: () => { beep(523,0.08,'triangle',0.14); setTimeout(()=>beep(392,0.1,'triangle',0.14),100); }
  };

  function play(name) {
    if (muted) return;
    if (presets[name]) presets[name]();
  }

  global.BattleSfx = { ensureCtx, setVolume, setMuted, getVolume, isMuted, play, beep };
})(typeof window !== 'undefined' ? window : global);
