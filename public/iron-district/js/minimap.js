// Tactical minimap. The street plan and every building are baked once into an
// offscreen canvas; each frame only blits that and draws the live dots. At 96 m
// across and ~110 px wide the whole district reads at a glance, and the cost is
// a handful of arcs, so it never shows up in the frame budget.

const WORLD = 48;          // map half-size in metres
const COLORS = {
  bg: '#0b1114',
  road: '#2c3437',
  walk: '#39423f',
  lot: '#20282a',
  building: '#4d575a',
  buildingEdge: '#69757a',
  house: '#c99a3e',
  houseFill: '#3a3730',
  player: '#f0bf62',
  enemy: '#df6a52',
  elite: '#ff9a5c',
  ammo: '#d9b64a',
  medkit: '#d76a58',
  grenade: '#93b77c',
  weapon: '#cfd6da'
};

export class Minimap {
  constructor(canvas, city) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true });
    this.city = city;
    this.size = 0;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.static = document.createElement('canvas');
    this.acc = 0;
    this.visible = true;
    this.resize();
    this.bake();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const size = Math.max(64, Math.round(rect.width || this.canvas.clientWidth || 112));
    if (size === this.size) return;
    this.size = size;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(size * this.dpr);
    this.canvas.height = Math.round(size * this.dpr);
    this.static.width = this.canvas.width;
    this.static.height = this.canvas.height;
    this.bake();
  }

  /** World metres → canvas pixels. */
  px(x) { return ((x + WORLD) / (WORLD * 2)) * this.canvas.width; }
  pz(z) { return ((z + WORLD) / (WORLD * 2)) * this.canvas.height; }
  scale() { return this.canvas.width / (WORLD * 2); }

  bake() {
    const ctx = this.static.getContext('2d');
    const w = this.static.width;
    const h = this.static.height;
    const s = this.scale();
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, w, h);

    // Blocks are lots between the streets; paint them first, then the road.
    ctx.fillStyle = COLORS.lot;
    ctx.fillRect(0, 0, w, h);

    // Sidewalk bands.
    ctx.fillStyle = COLORS.walk;
    ctx.fillRect(0, this.pz(-9.6), w, 3.6 * s);
    ctx.fillRect(0, this.pz(6), w, 3.6 * s);
    ctx.fillRect(this.px(-9.6), 0, 3.6 * s, h);
    ctx.fillRect(this.px(6), 0, 3.6 * s, h);

    // Streets: the horizontal and vertical boulevards.
    ctx.fillStyle = COLORS.road;
    ctx.fillRect(0, this.pz(-6), w, 12 * s);
    ctx.fillRect(this.px(-6), 0, 12 * s, h);

    // Centre lines.
    ctx.strokeStyle = 'rgba(214,205,180,0.28)';
    ctx.lineWidth = Math.max(1, s * 0.12);
    ctx.setLineDash([s * 1.6, s * 1.6]);
    ctx.beginPath();
    ctx.moveTo(0, this.pz(0));
    ctx.lineTo(w, this.pz(0));
    ctx.moveTo(this.px(0), 0);
    ctx.lineTo(this.px(0), h);
    ctx.stroke();
    ctx.setLineDash([]);

    // Buildings.
    for (const b of this.city.layout.buildings) {
      ctx.fillStyle = COLORS.building;
      ctx.strokeStyle = COLORS.buildingEdge;
      ctx.lineWidth = Math.max(1, s * 0.1);
      const x = this.px(b.x - b.w / 2);
      const y = this.pz(b.z - b.d / 2);
      const bw = b.w * s;
      const bh = b.d * s;
      ctx.fillRect(x, y, bw, bh);
      ctx.strokeRect(x, y, bw, bh);
    }

    // The enterable house gets its own treatment: it is the landmark.
    const hb = this.city.house;
    ctx.fillStyle = COLORS.houseFill;
    ctx.strokeStyle = COLORS.house;
    ctx.lineWidth = Math.max(1.5, s * 0.16);
    ctx.fillRect(this.px(hb.x - hb.w / 2), this.pz(hb.z - hb.d / 2), hb.w * s, hb.d * s);
    ctx.strokeRect(this.px(hb.x - hb.w / 2), this.pz(hb.z - hb.d / 2), hb.w * s, hb.d * s);

    // Border ticks.
    ctx.strokeStyle = 'rgba(228,216,188,0.22)';
    ctx.lineWidth = Math.max(1, s * 0.08);
    ctx.strokeRect(1, 1, w - 2, h - 2);
  }

  update(dt, player, enemies, loot) {
    this.acc += dt;
    if (this.acc < 0.06) return;     // ~16 Hz is plenty for dots
    this.acc = 0;
    if (!this.size) this.resize();

    const ctx = this.ctx;
    const w = this.canvas.width;
    ctx.clearRect(0, 0, w, w);
    ctx.drawImage(this.static, 0, 0);

    const s = this.scale();
    const dot = Math.max(1.6, s * 0.42);

    // Loot.
    if (loot) {
      for (const p of loot.items) {
        if (p.taken) continue;
        if (p.dynamic && p.expire < 4 && Math.sin(p.expire * 12) < -0.4) continue;
        ctx.fillStyle = COLORS[p.kind] || COLORS.weapon;
        const x = this.px(p.x);
        const y = this.pz(p.z);
        ctx.fillRect(x - dot * 0.8, y - dot * 0.8, dot * 1.6, dot * 1.6);
      }
    }

    // Hostiles.
    for (const e of enemies) {
      if (!e.alive) continue;
      const x = this.px(e.x);
      const y = this.pz(e.z);
      const r = e.type === 'elite' ? dot * 1.35 : e.type === 'heavy' ? dot * 1.2 : dot;
      ctx.fillStyle = e.type === 'elite' ? COLORS.elite : COLORS.enemy;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player: a facing wedge plus a dot, so the arrow reads at 100 px.
    const px = this.px(player.x);
    const py = this.pz(player.z);
    const a = Math.atan2(Math.sin(player.angle), Math.cos(player.angle));
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-a + Math.PI);
    ctx.beginPath();
    ctx.moveTo(0, -dot * 2.5);
    ctx.lineTo(dot * 1.7, dot * 1.7);
    ctx.lineTo(0, dot * 0.75);
    ctx.lineTo(-dot * 1.7, dot * 1.7);
    ctx.closePath();
    ctx.fillStyle = COLORS.player;
    ctx.fill();
    ctx.restore();

    // North tick.
    ctx.fillStyle = 'rgba(228,216,188,0.7)';
    ctx.font = `${Math.round(s * 2.4)}px "Roboto Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('N', w / 2, s * 3.1);
  }
}
