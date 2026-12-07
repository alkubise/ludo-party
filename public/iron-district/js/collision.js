// Axis-aligned collision world shared by the player, the AI, bullets and the
// building stacker. Boxes carry a vertical span and the floors they belong to,
// so a ground-floor wall can never push a soldier walking on the upper storey.

const AXES = ['x', 'y', 'z'];

export class CollisionWorld {
  constructor() {
    this.boxes = [];
    this.stats = { boxes: 0 };
  }

  /** Add a box from its centre and size. `levels` is null (all floors) or [0,1,2]. */
  addBox({ x, z, w, d, h = 3, baseY = 0, levels = null, tag = 'solid', rotY = 0 }) {
    // Rotated boxes are approximated by their axis-aligned bounds: every
    // collider in this map is axis aligned, props included, so this is exact
    // enough for the tiny 90° car rotations the layout uses.
    const c = Math.abs(Math.cos(rotY)), s = Math.abs(Math.sin(rotY));
    const hw = (w * c + d * s) / 2;
    const hd = (w * s + d * c) / 2;
    this.boxes.push({
      minX: x - hw, maxX: x + hw,
      minZ: z - hd, maxZ: z + hd,
      minY: baseY, maxY: baseY + h,
      levels, tag
    });
    this.stats.boxes = this.boxes.length;
    return this.boxes[this.boxes.length - 1];
  }

  /** Push a circle out of every solid box it overlaps on the given floor. */
  resolveCircle(x, z, radius, level, bodyMin, bodyMax) {
    const boxes = this.boxes;
    let px = x, pz = z;
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (b.levels && b.levels.indexOf(level) === -1) continue;
      if (b.maxY <= bodyMin + 0.02 || b.minY >= bodyMax) continue;
      const cx = px < b.minX ? b.minX : px > b.maxX ? b.maxX : px;
      const cz = pz < b.minZ ? b.minZ : pz > b.maxZ ? b.maxZ : pz;
      let dx = px - cx, dz = pz - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= radius * radius) continue;
      if (d2 > 1e-7) {
        const d = Math.sqrt(d2);
        const push = radius - d;
        px += (dx / d) * push;
        pz += (dz / d) * push;
      } else {
        // Centre is inside the box: escape through the shallowest face.
        const left = px - (b.minX - radius);
        const right = (b.maxX + radius) - px;
        const up = pz - (b.minZ - radius);
        const down = (b.maxZ + radius) - pz;
        const m = Math.min(left, right, up, down);
        if (m === left) px = b.minX - radius;
        else if (m === right) px = b.maxX + radius;
        else if (m === up) pz = b.minZ - radius;
        else pz = b.maxZ + radius;
      }
    }
    return { x: px, z: pz };
  }

  /** Nearest blocking box along a ray. Returns distance or Infinity. */
  raycast(origin, dir, maxDist = 200) {
    let best = maxDist;
    const boxes = this.boxes;
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (b.tag === 'decor') continue;
      const t = rayBox(origin, dir, b, best);
      if (t < best) best = t;
    }
    return best;
  }

  /** True when nothing solid stands between a and b. */
  clearLine(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.001) return true;
    const d = { x: dx / len, y: dy / len, z: dz / len };
    return this.raycast(a, d, len - 0.15) >= len - 0.15;
  }
}

/** Slab test; returns entry distance (0 when the origin is inside). */
export function rayBox(o, d, b, maxT) {
  let tmin = 0, tmax = maxT;
  for (let i = 0; i < 3; i++) {
    const axis = AXES[i];
    const oi = o[axis], di = d[axis];
    const lo = i === 0 ? b.minX : i === 1 ? b.minY : b.minZ;
    const hi = i === 0 ? b.maxX : i === 1 ? b.maxY : b.maxZ;
    if (Math.abs(di) < 1e-8) {
      if (oi < lo || oi > hi) return Infinity;
    } else {
      let t1 = (lo - oi) / di, t2 = (hi - oi) / di;
      if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return Infinity;
    }
  }
  return tmin;
}

/** Ray against a vertical capsule-ish cylinder standing on `base`. */
export function rayCylinder(origin, dir, base, height, radius) {
  const ox = origin.x - base.x, oz = origin.z - base.z;
  const a = dir.x * dir.x + dir.z * dir.z;
  if (a < 1e-8) return null;
  const b = 2 * (ox * dir.x + oz * dir.z);
  const c = ox * ox + oz * oz - radius * radius;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  const t1 = (-b - sq) / (2 * a);
  const t2 = (-b + sq) / (2 * a);
  const candidates = t1 > 0 ? [t1, t2] : [t2];
  for (let i = 0; i < candidates.length; i++) {
    const t = candidates[i];
    if (t <= 0) continue;
    const y = origin.y + dir.y * t;
    if (y >= base.y - 0.05 && y <= base.y + height) return t;
  }
  return null;
}
