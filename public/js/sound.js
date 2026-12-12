/* Ludo Party – sound effects & music.
   Real CC0 samples (Kenney.nl, StarNinjas) with a WebAudio synth fallback, so
   the game keeps a sound even when a file cannot be fetched. */
(function () {
  'use strict';
  var BASE = '/assets/audio/';
  var ctx = null, master = null, sfxGain = null, musicGain = null, musicTimer = null, step = 0;
  var sfxOn = true, musicOn = false;

  // Sample files, grouped by use. Every file is CC0 (see docs/AUDIO-CREDITS.md).
  var FILES = {
    click: ['ui/click.ogg'],
    soft: ['ui/click-soft.ogg'],
    select: ['ui/select.ogg'],
    confirm: ['ui/confirm.ogg'],
    error: ['ui/error.ogg'],
    tick: ['ui/tick.ogg'],
    shake: ['dice/shake-1.ogg', 'dice/shake-2.ogg'],
    throw: ['dice/throw-1.ogg', 'dice/throw-2.ogg', 'dice/throw-3.ogg'],
    lay: ['piece/lay-1.ogg', 'piece/lay-2.ogg', 'piece/lay-3.ogg'],
    clash: ['steel/clash-1.ogg', 'steel/clash-2.ogg', 'steel/clash-3.ogg', 'steel/clash-4.ogg'],
    strike: ['steel/strike-1.ogg', 'steel/strike-2.ogg', 'steel/strike-3.ogg', 'steel/strike-4.ogg']
  };
  var MUSIC_URL = BASE + 'music/bards-tale.mp3';
  var buffers = Object.create(null);
  var loading = Object.create(null);
  var musicEl = null, musicFailed = false;

  function ensure() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
      sfxGain = ctx.createGain(); sfxGain.gain.value = 1; sfxGain.connect(master);
      musicGain = ctx.createGain(); musicGain.gain.value = 0.5; musicGain.connect(master);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }

  function decode(path, data) {
    return new Promise(function (res, rej) {
      // Callback form works on older Safari too.
      var p = ctx.decodeAudioData(data, res, rej);
      if (p && p.then) p.then(res, rej);
    });
  }

  function load(path) {
    if (buffers[path] || loading[path]) return;
    if (!ctx) return;
    loading[path] = true;
    fetch(BASE + path, { cache: 'force-cache' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.arrayBuffer(); })
      .then(function (b) { return decode(path, b); })
      .then(function (buf) { buffers[path] = buf; })
      .catch(function () { /* the synth fallback covers a missing file */ })
      .then(function () { loading[path] = false; });
  }

  function loadGroup(name) {
    var list = FILES[name];
    if (!list) return;
    for (var i = 0; i < list.length; i++) load(list[i]);
  }

  function preload() {
    if (!ensure()) return;
    for (var k in FILES) loadGroup(k);
  }

  // Play a random loaded sample from a group. Returns false when none is ready.
  function sample(name, o) {
    var list = FILES[name];
    if (!list || !ctx) return false;
    o = o || {};
    var ready = [];
    for (var i = 0; i < list.length; i++) if (buffers[list[i]]) ready.push(list[i]);
    if (!ready.length) { loadGroup(name); return false; }
    var src = ctx.createBufferSource();
    src.buffer = buffers[ready[Math.floor(Math.random() * ready.length)]];
    if (o.rate) src.playbackRate.value = o.rate;
    var g = ctx.createGain();
    g.gain.value = o.gain == null ? 1 : o.gain;
    src.connect(g); g.connect(sfxGain);
    src.start(ctx.currentTime + (o.when || 0));
    return true;
  }

  function sampleOr(name, synth, o) {
    if (!sfxOn) return;
    try { if (ensure() && sample(name, o)) return; } catch (e) { /* fall through */ }
    try { if (ensure()) synth(); } catch (e) { /* audio is optional */ }
  }

  // ---- synth fallback (used only when a sample is missing) ----
  function tone(f, dur, o) {
    o = o || {};
    var t0 = ctx.currentTime + (o.when || 0);
    var osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(f, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
    var v = o.gain == null ? 0.2 : o.gain;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(o.dest || master);
    osc.start(t0); osc.stop(t0 + dur + 0.03);
  }
  function noise(dur, v, freq, when) {
    var t0 = ctx.currentTime + (when || 0);
    var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    var buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource(); src.buffer = buf;
    var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 1800;
    var g = ctx.createGain(); g.gain.value = v;
    src.connect(f); f.connect(g); g.connect(master); src.start(t0);
  }
  function play(fn) { if (!sfxOn) return; try { if (ensure()) fn(); } catch (e) { /* audio is optional */ } }

  var synth = {
    click: function () { play(function () { tone(660, 0.06, { type: 'triangle', gain: 0.12 }); }); },
    dice: function () { play(function () { for (var i = 0; i < 7; i++) noise(0.05, 0.5, 1400 + Math.random() * 1600, i * 0.075 + i * i * 0.004); tone(220, 0.1, { when: 0.55, type: 'triangle', gain: 0.1 }); }); },
    step: function () { play(function () { tone(520 + Math.random() * 60, 0.07, { type: 'triangle', gain: 0.12 }); }); },
    hoof: function () { play(function () { noise(0.045, 0.1, 780 + Math.random() * 320); tone(118, 0.06, { type: 'sine', to: 62, gain: 0.06 }); }); },
    gallop: function () {
      play(function () {
        for (var i = 0; i < 4; i++) {
          noise(0.05, 0.12, 640 + i * 70, i * 0.1);
          tone(112 - i * 6, 0.08, { type: 'sine', to: 62, gain: 0.07, when: i * 0.1 });
        }
      });
    },
    draw: function () { play(function () { noise(0.16, 0.14, 3200); tone(1700, 0.2, { type: 'triangle', to: 3200, gain: 0.045 }); }); },
    clash: function () {
      play(function () {
        tone(2400, 0.12, { type: 'square', to: 1200, gain: 0.09 });
        tone(3150, 0.16, { type: 'triangle', gain: 0.06 });
        noise(0.12, 0.28, 4200);
      });
    },
    block: function () { play(function () { tone(1600, 0.1, { type: 'square', to: 900, gain: 0.07 }); noise(0.1, 0.2, 2600); }); },
    strike: function () { play(function () { tone(900, 0.2, { type: 'sawtooth', to: 180, gain: 0.14 }); noise(0.18, 0.32, 1500); }); },
    fall: function () { play(function () { tone(120, 0.35, { type: 'sine', to: 45, gain: 0.22 }); noise(0.3, 0.28, 380); }); },
    capture: function () { play(function () { tone(420, 0.35, { type: 'sawtooth', to: 80, gain: 0.16 }); noise(0.25, 0.5, 700); }); },
    home: function () { play(function () { [659, 784, 988].forEach(function (f, i) { tone(f, 0.18, { when: i * 0.09, type: 'triangle', gain: 0.16 }); }); }); },
    turn: function () { play(function () { tone(784, 0.12, { type: 'sine', gain: 0.14 }); tone(1047, 0.18, { when: 0.1, type: 'sine', gain: 0.14 }); }); },
    pop: function () { play(function () { tone(500, 0.12, { type: 'sine', to: 900, gain: 0.14 }); }); },
    win: function () { play(function () { [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (f, i) { tone(f, 0.28, { when: i * 0.13, type: 'triangle', gain: 0.18 }); }); }); },
    rattle: function () { play(function () { for (var i = 0; i < 6; i++) noise(0.04, 0.45, 1500 + Math.random() * 1800, i * 0.06); }); },
    thud: function (n) { play(function () { n = n | 0; var v = [0.3, 0.2, 0.12, 0.08][n] || 0.06; tone(150 - n * 18, 0.13, { type: 'sine', to: 55, gain: v }); noise(0.05, v * 1.3, 500); }); },
    tick: function () { play(function () { tone(1200, 0.04, { type: 'square', gain: 0.06 }); }); },
    error: function () { play(function () { tone(200, 0.15, { type: 'square', gain: 0.07 }); }); }
  };

  var S = {
    click: function () { sampleOr('click', synth.click, { gain: 0.7 }); },
    dice: function () {
      if (!sfxOn) return;
      try {
        if (ensure() && sample('shake', { gain: 0.8 })) {
          sample('throw', { gain: 0.9, when: 0.32 });
          sample('throw', { gain: 0.55, when: 0.58, rate: 1.08 });
          return;
        }
      } catch (e) { /* fall through */ }
      sampleOr('throw', synth.dice, { gain: 0.9 });
    },
    step: function () { sampleOr('lay', synth.step, { gain: 0.5, rate: 0.96 + Math.random() * 0.1 }); },
    hoof: function () { sampleOr('lay', synth.hoof, { gain: 0.32, rate: 0.72 + Math.random() * 0.06 }); },
    gallop: function () {
      if (!sfxOn) return;
      try {
        if (ensure() && sample('lay', { gain: 0.4, rate: 0.7 })) {
          sample('lay', { gain: 0.34, rate: 0.74, when: 0.1 });
          sample('lay', { gain: 0.3, rate: 0.78, when: 0.2 });
          sample('lay', { gain: 0.26, rate: 0.82, when: 0.3 });
          return;
        }
      } catch (e) { /* fall through */ }
      sampleOr('lay', synth.gallop, { gain: 0.3 });
    },
    draw: function () { sampleOr('strike', synth.draw, { gain: 0.55, rate: 1.25 }); },
    clash: function () { sampleOr('clash', synth.clash, { gain: 0.9, rate: 0.96 + Math.random() * 0.1 }); },
    block: function () { sampleOr('clash', synth.block, { gain: 0.6, rate: 0.82 }); },
    strike: function () { sampleOr('strike', synth.strike, { gain: 1, rate: 1 }); },
    fall: function () { sampleOr('lay', synth.fall, { gain: 0.7, rate: 0.62 }); },
    capture: function () {
      if (!sfxOn) return;
      try {
        if (ensure() && sample('clash', { gain: 0.9 })) { sample('lay', { gain: 0.75, rate: 0.6, when: 0.22 }); return; }
      } catch (e) { /* fall through */ }
      sampleOr('clash', synth.capture, { gain: 0.8 });
    },
    home: function () { sampleOr('confirm', synth.home, { gain: 0.8 }); },
    turn: function () { sampleOr('select', synth.turn, { gain: 0.7 }); },
    pop: function () { sampleOr('soft', synth.pop, { gain: 0.6 }); },
    win: function () { sampleOr('confirm', synth.win, { gain: 0.9 }); },
    // A character grunt: the same samples on a different playback rate, so every
    // character sounds like its own person. Falls back to a pitched synth.
    character: function (pitch, kind) {
      if (!sfxOn) return;
      var p = pitch > 0 ? pitch : 1;
      var group = kind === 'hurt' ? 'error' : kind === 'win' ? 'confirm' : 'select';
      try {
        if (ensure() && sample(group, { gain: 0.55, rate: p * (kind === 'hurt' ? 0.68 : 1) })) {
          sample('soft', { gain: 0.22, rate: p * 0.5, when: 0.06 });
          return;
        }
      } catch (e) { /* fall through */ }
      play(function () {
        var base = kind === 'hurt' ? 260 : kind === 'win' ? 540 : 420;
        tone(base * p, 0.16, { type: 'triangle', to: base * p * (kind === 'hurt' ? 0.55 : 1.6), gain: 0.13 });
        tone(base * p * 1.5, 0.1, { type: 'square', when: 0.06, gain: 0.05 });
      });
    },
    rattle: function () { sampleOr('shake', synth.rattle, { gain: 0.7 }); },
    thud: function (n) { sampleOr('lay', function () { synth.thud(n); }, { gain: 0.6, rate: 0.85 }); },
    tick: function () { sampleOr('tick', synth.tick, { gain: 0.5 }); },
    error: function () { sampleOr('error', synth.error, { gain: 0.7 }); }
  };

  // ---- music: one CC0 loop, streamed by an audio element so the whole file
  // is never decoded into memory. The synth loop covers a failed load. ----
  function startMusic() {
    if (musicFailed) { synthMusic(); return; }
    if (!musicEl) {
      musicEl = new Audio();
      musicEl.src = MUSIC_URL;
      musicEl.loop = true;
      musicEl.preload = 'auto';
      musicEl.volume = 0.45;
      musicEl.addEventListener('error', function () { musicFailed = true; if (musicOn) synthMusic(); });
    }
    var p = musicEl.play();
    if (p && p.catch) p.catch(function () { /* needs a user gesture; retried on unlock */ });
    stopSynthMusic();
  }
  function stopMusic() {
    if (musicEl) { try { musicEl.pause(); } catch (e) { /* optional */ } }
    stopSynthMusic();
  }
  function synthMusic() {
    if (musicTimer) return;
    try { if (!ensure()) return; } catch (e) { return; }
    musicTimer = setInterval(musicTick, 420);
  }
  function stopSynthMusic() { clearInterval(musicTimer); musicTimer = null; }

  var NOTES = [262, 294, 330, 392, 440, 523, 440, 392]; // gentle C-major pentatonic loop
  function musicTick() {
    if (!ctx || !musicOn || ctx.state !== 'running') return;
    var n = NOTES[step % NOTES.length];
    tone(n / 2, 0.5, { type: 'triangle', gain: 0.05, dest: musicGain });
    if (step % 4 === 0) tone(n / 4, 0.9, { type: 'sine', gain: 0.06, dest: musicGain });
    step++;
  }
  function applyMusic() {
    if (musicOn) { preload(); startMusic(); }
    else stopMusic();
  }

  window.Sound = Object.assign(S, {
    setSfx: function (v) { sfxOn = !!v; if (sfxOn) preload(); },
    setMusic: function (v) { musicOn = !!v; applyMusic(); },
    // Lower the music while a duel plays, then bring it back.
    duck: function (on) {
      if (musicEl) { try { musicEl.volume = on ? 0.16 : 0.45; } catch (e) { /* optional */ } }
      try { if (musicGain) musicGain.gain.value = on ? 0.16 : 0.5; } catch (e) { /* optional */ }
    },
    unlock: function () { try { ensure(); preload(); if (musicOn) startMusic(); } catch (e) { /* optional */ } }
  });
})();
