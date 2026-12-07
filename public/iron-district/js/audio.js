// Procedural combat audio. No files: every sound is synthesised on demand, which
// keeps the payload tiny and the offline shell self-contained.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = false;
    this.lastStep = 0;
  }

  init() {
    if (this.enabled) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.enabled = true;
      this.noise = this.makeNoise(1.2);
    } catch (e) {
      this.enabled = false;
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  makeNoise(seconds) {
    const rate = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, Math.floor(rate * seconds), rate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  now() { return this.ctx ? this.ctx.currentTime : 0; }

  tone(freq, endFreq, dur, type = 'sine', gain = 0.2, delay = 0) {
    if (!this.enabled) return;
    const t = this.now() + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  burst(dur = 0.12, gain = 0.3, lowpass = 2600, delay = 0) {
    if (!this.enabled) return;
    const t = this.now() + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 1;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(lowpass, t);
    filter.frequency.exponentialRampToValueAtTime(300, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t, Math.random() * 0.4, dur + 0.02);
  }

  shot(kind = 'rifle') {
    if (kind === 'shotgun') {
      this.burst(0.2, 0.4, 2200);
      this.tone(110, 38, 0.22, 'square', 0.2);
      return;
    }
    if (kind === 'sniper') {
      this.burst(0.22, 0.36, 4200);
      this.tone(190, 44, 0.26, 'sawtooth', 0.16);
      return;
    }
    if (kind === 'smg') {
      this.burst(0.06, 0.24, 3200);
      this.tone(180, 60, 0.07, 'square', 0.12);
      return;
    }
    if (kind === 'heavy') {
      this.burst(0.1, 0.34, 2800);
      this.tone(120, 44, 0.12, 'square', 0.17);
      return;
    }
    this.burst(0.09, 0.32, 3600);
    this.tone(150, 48, 0.1, 'square', 0.16);
  }

  weapon() {
    this.tone(320, 520, 0.07, 'square', 0.1);
    this.tone(520, 780, 0.09, 'triangle', 0.09, 0.06);
  }

  grenadeThrow() {
    this.tone(300, 180, 0.12, 'triangle', 0.07);
  }

  explosion() {
    this.burst(0.55, 0.42, 1200);
    this.tone(90, 28, 0.5, 'sawtooth', 0.22);
    this.burst(0.25, 0.18, 380, 0.05);
  }

  enemyShot() {
    this.burst(0.07, 0.12, 2200);
    this.tone(96, 40, 0.09, 'sawtooth', 0.07);
  }

  hit() {
    this.tone(1250, 900, 0.05, 'triangle', 0.11);
  }

  hurt() {
    this.tone(180, 60, 0.22, 'sawtooth', 0.18);
    this.burst(0.16, 0.1, 900);
  }

  reload() {
    this.tone(520, 380, 0.045, 'square', 0.05);
    this.tone(360, 260, 0.05, 'square', 0.05, 0.13);
    this.burst(0.05, 0.08, 1400, 0.42);
  }

  empty() {
    this.tone(220, 180, 0.04, 'square', 0.05);
  }

  pickup() {
    this.tone(520, 760, 0.09, 'sine', 0.12);
    this.tone(780, 1040, 0.1, 'sine', 0.09, 0.07);
  }

  step() {
    const t = this.now();
    if (t - this.lastStep < 0.24) return;
    this.lastStep = t;
    this.burst(0.05, 0.045, 700);
  }

  wave() {
    this.tone(180, 320, 0.35, 'sine', 0.1);
    this.tone(320, 480, 0.4, 'sine', 0.07, 0.12);
  }

  death() {
    this.tone(240, 40, 0.7, 'sawtooth', 0.16);
    this.burst(0.5, 0.12, 600);
  }
}
