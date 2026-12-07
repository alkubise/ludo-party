// Lightweight navigation grid for the AI.
//
// The map is a 96 × 96 m block, so a 1 m uniform grid is 9 216 cells: small
// enough to bake once from the collision boxes at load and cheap enough to run
// A* on per enemy, with no third-party library and no navigation mesh authoring.
//
// Cells are blocked when any solid collider overlaps them, which covers walls,
// buildings, cars, barriers, crates, trees and lamp posts in one pass — the AI
// never has to know what kind of obstacle it is routing around.

const SQRT2 = Math.SQRT2;

class MinHeap {
  constructor(capacity = 512) {
    this.nodes = new Int32Array(capacity);
    this.costs = new Float32Array(capacity);
    this.size = 0;
  }

  push(node, cost) {
    if (this.size === this.nodes.length) this.grow();
    let i = this.size++;
    this.nodes[i] = node;
    this.costs[i] = cost;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.costs[p] <= this.costs[i]) break;
      this.swap(p, i);
      i = p;
    }
  }

  pop() {
    if (this.size === 0) return -1;
    const top = this.nodes[0];
    this.size -= 1;
    if (this.size > 0) {
      this.nodes[0] = this.nodes[this.size];
      this.costs[0] = this.costs[this.size];
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < this.size && this.costs[l] < this.costs[m]) m = l;
        if (r < this.size && this.costs[r] < this.costs[m]) m = r;
        if (m === i) break;
        this.swap(m, i);
        i = m;
      }
    }
    return top;
  }

  swap(a, b) {
    const n = this.nodes[a]; this.nodes[a] = this.nodes[b]; this.nodes[b] = n;
    const c = this.costs[a]; this.costs[a] = this.costs[b]; this.costs[b] = c;
  }

  grow() {
    const nodes = new Int32Array(this.nodes.length * 2);
    const costs = new Float32Array(this.costs.length * 2);
    nodes.set(this.nodes); costs.set(this.costs);
    this.nodes = nodes; this.costs = costs;
  }
}

export class NavGrid {
  constructor(collision, opts = {}) {
    const min = opts.min ?? -48;
    const max = opts.max ?? 48;
    const cell = opts.cell ?? 1;
    this.min = min;
    this.cell = cell;
    this.cols = Math.round((max - min) / cell);
    this.rows = this.cols;
    this.count = this.cols * this.rows;
    this.blocked = new Uint8Array(this.count);
    this.buildTime = 0;
    this.boxCount = 0;
    this.build(collision);

    // A* scratch buffers, reused for every search.
    this.g = new Float32Array(this.count);
    this.parent = new Int32Array(this.count);
    this.seen = new Int32Array(this.count);
    this.closed = new Int32Array(this.count);
    this.visit = 0;
    this.heap = new MinHeap(1024);
    this.stats = { searches: 0, nodes: 0, fails: 0 };
  }

  /** Bake walkability from the collision world. */
  build(collision) {
    const t0 = performance.now();
    const boxes = collision.boxes.filter((b) =>
      b.tag !== 'decor' && b.maxY > 0.3 && b.minY < 1.75);
    this.boxCount = boxes.length;
    const r = 0.44;
    for (let iz = 0; iz < this.rows; iz++) {
      const z = this.min + (iz + 0.5) * this.cell;
      for (let ix = 0; ix < this.cols; ix++) {
        const x = this.min + (ix + 0.5) * this.cell;
        let blocked = 0;
        for (let i = 0; i < boxes.length; i++) {
          const b = boxes[i];
          if (x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r) {
            blocked = 1;
            break;
          }
        }
        this.blocked[iz * this.cols + ix] = blocked;
      }
    }
    this.buildTime = +(performance.now() - t0).toFixed(1);
  }

  /* ---------------------------------------------------------------- */
  /* cell helpers                                                     */
  /* ---------------------------------------------------------------- */

  indexAt(x, z) {
    const ix = Math.floor((x - this.min) / this.cell);
    const iz = Math.floor((z - this.min) / this.cell);
    if (ix < 0 || iz < 0 || ix >= this.cols || iz >= this.rows) return -1;
    return iz * this.cols + ix;
  }

  /** Clamp a world point to the nearest valid cell index. */
  clampIndex(x, z) {
    const ix = Math.max(0, Math.min(this.cols - 1, Math.floor((x - this.min) / this.cell)));
    const iz = Math.max(0, Math.min(this.rows - 1, Math.floor((z - this.min) / this.cell)));
    return iz * this.cols + ix;
  }

  cellCenter(index) {
    const ix = index % this.cols;
    const iz = (index - ix) / this.cols;
    return {
      x: this.min + (ix + 0.5) * this.cell,
      z: this.min + (iz + 0.5) * this.cell
    };
  }

  isBlockedWorld(x, z) {
    const i = this.indexAt(x, z);
    if (i < 0) return true;
    return this.blocked[i] === 1;
  }

  /** Nearest walkable cell to a blocked/missing index, by expanding rings. */
  nearestOpen(index, maxRing = 10) {
    if (index < 0) return -1;
    if (!this.blocked[index]) return index;
    const ix0 = index % this.cols;
    const iz0 = (index - ix0) / this.cols;
    for (let ring = 1; ring <= maxRing; ring++) {
      let best = -1;
      let bestD = Infinity;
      for (let dz = -ring; dz <= ring; dz++) {
        for (let dx = -ring; dx <= ring; dx++) {
          if (Math.abs(dx) !== ring && Math.abs(dz) !== ring) continue;
          const ix = ix0 + dx;
          const iz = iz0 + dz;
          if (ix < 0 || iz < 0 || ix >= this.cols || iz >= this.rows) continue;
          const i = iz * this.cols + ix;
          if (this.blocked[i]) continue;
          const d = dx * dx + dz * dz;
          if (d < bestD) { bestD = d; best = i; }
        }
      }
      if (best >= 0) return best;
    }
    return -1;
  }

  /* ---------------------------------------------------------------- */
  /* pathfinding                                                      */
  /* ---------------------------------------------------------------- */

  /**
   * A* from world point to world point. Returns an array of world waypoints
   * (already string-pulled) or null when the target is unreachable.
   */
  findPath(sx, sz, tx, tz, maxIterations = 2600) {
    const start = this.clampIndex(sx, sz);
    let goal = this.clampIndex(tx, tz);
    if (this.blocked[start]) {
      const open = this.nearestOpen(start, 4);
      if (open < 0) return null;
      // Start from where the agent actually is; if it is inside a prop it
      // will slide out on the first collision resolve.
      if (open !== start && this.blocked[start]) { /* keep start */ }
    }
    if (this.blocked[goal]) {
      goal = this.nearestOpen(goal, 8);
      if (goal < 0) return null;
    }
    if (start === goal) return [];

    this.visit += 1;
    const stamp = this.visit;
    const cols = this.cols;
    const colsRows = this.count;
    const heap = this.heap;
    heap.size = 0;

    const gx = goal % cols;
    const gz = (goal - gx) / cols;

    const heur = (i) => {
      const ix = i % cols;
      const iz = (i - ix) / cols;
      const dx = Math.abs(ix - gx);
      const dz = Math.abs(iz - gz);
      return (dx + dz) + (SQRT2 - 2) * Math.min(dx, dz);
    };

    this.g[start] = 0;
    this.parent[start] = -1;
    this.seen[start] = stamp;
    heap.push(start, heur(start));

    let iterations = 0;
    let best = start;
    let bestH = heur(start);
    let found = false;

    while (heap.size > 0 && iterations < maxIterations) {
      iterations += 1;
      const current = heap.pop();
      if (this.closed[current] === stamp) continue;
      this.closed[current] = stamp;
      if (current === goal) { found = true; break; }

      const h = heur(current);
      if (h < bestH) { bestH = h; best = current; }

      const cx = current % cols;
      const cz = (current - cx) / cols;

      for (let d = 0; d < 8; d++) {
        const dx = d < 4 ? [1, -1, 0, 0][d] : [1, 1, -1, -1][d - 4];
        const dz = d < 4 ? [0, 0, 1, -1][d] : [1, -1, 1, -1][d - 4];
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= cols || nz >= this.rows) continue;
        const ni = nz * cols + nx;
        if (this.blocked[ni]) continue;
        // No corner cutting through diagonal walls.
        if (dx !== 0 && dz !== 0) {
          if (this.blocked[cz * cols + nx] || this.blocked[nz * cols + cx]) continue;
        }
        if (this.closed[ni] === stamp) continue;
        const step = (dx !== 0 && dz !== 0) ? SQRT2 : 1;
        const tentative = this.g[current] + step;
        if (this.seen[ni] !== stamp || tentative < this.g[ni]) {
          this.seen[ni] = stamp;
          this.g[ni] = tentative;
          this.parent[ni] = current;
          heap.push(ni, tentative + heur(ni));
        }
      }
    }

    this.stats.searches += 1;
    this.stats.nodes += iterations;

    const end = found ? goal : best;
    if (!found) this.stats.fails += 1;
    if (end === start) return [];

    // Walk the parents back to the start.
    const cells = [];
    let node = end;
    let guard = 0;
    while (node !== -1 && node !== start && guard++ < colsRows) {
      cells.push(node);
      node = this.parent[node];
    }
    cells.reverse();
    if (cells.length === 0) return [];

    const points = cells.map((i) => this.cellCenter(i));
    return this.smooth(sx, sz, points);
  }

  /** Drop waypoints that the agent can walk straight past. */
  smooth(sx, sz, points) {
    if (points.length <= 1) return points;
    const out = [];
    let ax = sx, az = sz;
    let i = 0;
    while (i < points.length) {
      let far = i;
      for (let j = points.length - 1; j > i; j--) {
        if (this.walkableLine(ax, az, points[j].x, points[j].z)) { far = j; break; }
      }
      out.push(points[far]);
      ax = points[far].x;
      az = points[far].z;
      i = far + 1;
    }
    return out;
  }

  /** Straight-line walkability test sampled along the segment. */
  walkableLine(ax, az, bx, bz) {
    const dx = bx - ax;
    const dz = bz - az;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.001) return true;
    const steps = Math.ceil(dist / 0.4);
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      if (this.isBlockedWorld(ax + dx * t, az + dz * t)) return false;
    }
    return true;
  }

  /** Debug image of the baked grid, for the smoke tests. */
  debugCoverage() {
    let open = 0;
    for (let i = 0; i < this.count; i++) if (!this.blocked[i]) open += 1;
    return {
      cols: this.cols,
      cells: this.count,
      open,
      blocked: this.count - open,
      openRatio: +(open / this.count).toFixed(3),
      buildTime: this.buildTime,
      boxCount: this.boxCount,
      stats: this.stats
    };
  }
}
