// The ground under a pedestrian and the walls that stop him: src/city_gl.cpp ground() and src/city_walls.h, made small.
// City units: 1024 to a block, 434 to a metre, y up, z north.
const S = 1024, CELL = 4096, WATER = -2560, STEP = 190, HEAD = 760;
export const EYE = 720, BODY = 118;

export class Walk {
  constructor({a}, core) {
    this.h = a.h; this.s = a.s; this.pl = a.pl; this.size = 512;
    this.side = this.size * S / CELL;
    // South of the town the country round the house: a height every block, squares numbered on after the town's.
    this.home = core.head.home && a.eh ? core.head.home : null; this.eh = a.eh;
    this.south = this.home ? -this.home[1] * S / CELL : 0;
    const cells = this.side * (this.side + this.south);
    // Walls as lines: x0 z0 x1 z1 half low high.
    const seg = [], since = [];
    let at = 0;
    for (let i = 0; i < a.pr.length; ++i) {
      const n = a.pr[i];
      for (let k = 0; k < n; ++k) {
        const p = at + k, q = at + (k + 1) % n;
        seg.push(a.ring[2 * p], a.ring[2 * p + 1], a.ring[2 * q], a.ring[2 * q + 1], 0, a.ph[2 * i], a.ph[2 * i + 1]);
        since.push(a.ry[i]);
      }
      at += n;
    }
    this.rings = a.ring; this.ringN = a.pr; this.ringH = a.ph;
    if (this.home) for (let i = 0, at = 0; i < a.en.length; at += a.en[i++]) for (let k = 0, n = a.en[i]; k < n; ++k) {
      const p = at + k, q = at + (k + 1) % n;
      seg.push(a.er[2 * p], a.er[2 * p + 1], a.er[2 * q], a.er[2 * q + 1], 0, a.et[2 * i], a.et[2 * i + 1]);
      since.push(0);
    }
    for (let i = 0; i < a.wa.length; ++i) seg.push(a.wa[i]);
    this.seg = Float32Array.from(seg); this.since = since; this.now = 255;
    this.segCell = Array.from({length: cells}, () => null);
    const put = (list, k, x0, z0, x1, z1) => {
      const c = v => Math.max(0, Math.min(this.side - 1, Math.floor(v / CELL))), d = v => Math.max(0, Math.min(this.side + this.south - 1, Math.floor(v / CELL) + this.south));
      for (let i = c(x0); i <= c(x1); ++i) for (let j = d(z0); j <= d(z1); ++j) (list[i * (this.side + this.south) + j] ||= []).push(k);
    };
    for (let i = 0; i < this.seg.length / 7; ++i) {
      const [x0, z0, x1, z1, half] = this.seg.subarray(7 * i, 7 * i + 5), m = half + BODY + 20;
      put(this.segCell, i, Math.min(x0, x1) - m, Math.min(z0, z1) - m, Math.max(x0, x1) + m, Math.max(z0, z1) + m);
    }
    // Things by square; their bodies are laid out when somebody comes near.
    this.core = core; this.bodies = a; this.thingCell = Array.from({length: cells}, () => null); this.made = new Map();
    const c = core.a, first = core.head.prop;
    for (let i = 0; i < c.tm.length; ++i) {
      const m = c.tm[i] - first, kind = a.bk[2 * m];
      if (!kind || kind === 2 && a.bm[m] < 40 || !a.bk[2 * m + 1]) continue;
      const r = Math.min(c.mc[c.tm[i] * 6 + 3] * 1.6, 9000), x = c.tp[3 * i], z = c.tp[3 * i + 2];
      put(this.thingCell, i, x - r, z - r, x + r, z + r);
    }
    this.plCell = Array.from({length: cells}, () => null);
    for (let i = 0; i < this.pl.length / 8; ++i) {
      const [ax, , az, bx, , bz, half] = this.pl.subarray(8 * i, 8 * i + 7);
      put(this.plCell, i, Math.min(ax, bx) - half, Math.min(az, bz) - half, Math.max(ax, bx) + half, Math.max(az, bz) + half);
    }
  }
  out(x, z) { const h = this.home; return h && z < 0 && x >= h[0] * S && x <= h[2] * S && z >= h[1] * S; }
  height(x, z) {
    if (this.out(x, z)) {
      const h = this.home, n = h[2] - h[0] + 1, u = Math.min(x / S - h[0], n - 1.001), v = Math.min(z / S - h[1], h[3] - h[1] - .001), i = u | 0, j = v | 0, f = u - i, g = v - j, e = this.eh;
      return (e[j * n + i] * (1 - f) + e[j * n + i + 1] * f) * (1 - g) + (e[(j + 1) * n + i] * (1 - f) + e[(j + 1) * n + i + 1] * f) * g;
    }
    const n = 1025, u = Math.min(Math.max(x / 512, 0), 1023.999), v = Math.min(Math.max(z / 512, 0), 1023.999), i = u | 0, j = v | 0, f = u - i, g = v - j, h = this.h;
    return (h[j * n + i] * (1 - f) + h[j * n + i + 1] * f) * (1 - g) + (h[(j + 1) * n + i] * (1 - f) + h[(j + 1) * n + i + 1] * f) * g;
  }
  lies(x, z) {
    if (this.out(x, z)) return this.height(x, z) < WATER + 60 ? 6 : 1;
    const i = Math.floor(x / 256), j = Math.floor(z / 256);
    return i < 0 || j < 0 || i > 2047 || j > 2047 ? -1 : this.s[i * 2048 + j];
  }
  cell(x, z) {
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL) + this.south, n = this.side + this.south;
    return i < 0 || j < 0 || i >= this.side || j >= n ? -1 : i * n + j;
  }
  // What one stands on at a point, coming from height y; null where there is only water.
  ground(x, z, y) {
    const s = this.lies(x, z);
    let top = null;
    if (s >= 0) {
      const wet = (s & 7) === 6 || s & 32 && y < -420;
      if (!wet) top = this.height(x, z) - (s & 8 ? 48 : 0);
    }
    const c = this.cell(x, z), p = this.pl;
    for (const i of c < 0 ? [] : this.plCell[c] || []) {
      const b = i * 8, dx = p[b + 3] - p[b], dz = p[b + 5] - p[b + 2], l2 = dx * dx + dz * dz || 1, rx = x - p[b], rz = z - p[b + 2], t = (rx * dx + rz * dz) / l2;
      if (t < 0 || t > 1) continue;
      const side = rx * dz - rz * dx;
      if (side * side > p[b + 6] * p[b + 6] * l2) continue;
      const h = p[b + 1] + (p[b + 4] - p[b + 1]) * t;
      if (h <= y + 260 && (top === null || h > top)) top = h;
    }
    return top;
  }
  shape(i) {                                        // a thing's boxes and posts as they stand
    let out = this.made.get(i);
    if (out) return out;
    out = [];
    const c = this.core.a, a = this.bodies, m = c.tm[i] - this.core.head.prop, from = a.bf[m], yaw = c.ty[2 * i] * Math.PI / 32768, s = c.ty[2 * i + 1] / 4096;
    const cs = Math.cos(yaw), sn = Math.sin(yaw), x = c.tp[3 * i], y = c.tp[3 * i + 1], z = c.tp[3 * i + 2];
    const world = (gx, gz) => [x + (cs * gx + sn * gz) * s, z + (sn * gx - cs * gz) * s];
    for (let k = from; k < from + a.bk[2 * m + 1]; ++k) {
      const [hx, hy, hz, mx, my, mz] = a.qh.subarray(6 * k, 6 * k + 6), low = y + (my - hy) * s, high = y + (my + hy) * s;
      if (a.qs[2 * k] === 1) { out.push({p: [world(mx, mz)], r: hx * s, low, high}); continue; }
      const t = a.qs[2 * k + 1] * Math.PI / 32768, ct = Math.cos(t), st = Math.sin(t);
      out.push({p: [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([u, v]) => world(mx + u * ct + v * st, mz + v * ct - u * st)), r: 0, low, high});
    }
    if (this.made.size > 900) this.made.clear();
    this.made.set(i, out);
    return out;
  }
  // A step of a round body: slides along whatever is in the way.
  step(p, dx, dz) {
    const far = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(far / 60));
    let hit = false;
    for (let k = 0; k < n; ++k) {
      const ox = p.x, oz = p.z;
      p.x += dx / n; p.z += dz / n;
      hit = this.clear(p) || hit;
      const g = this.ground(p.x, p.z, p.y);
      if (g === null || g < p.y - 900) {            // no walking into the water or off a roof
        const gx = this.ground(p.x, oz, p.y), gz = this.ground(ox, p.z, p.y);
        if (gx !== null && gx > p.y - 900) p.z = oz; else if (gz !== null && gz > p.y - 900) p.x = ox; else { p.x = ox; p.z = oz; }
        hit = true;
      }
      const f = this.ground(p.x, p.z, p.y);
      if (f !== null) p.y = f;
    }
    return hit;
  }
  clear(p) {
    let hit = false;
    for (let again = 0; again < 3; ++again) {
      const c = this.cell(p.x, p.z);
      if (c < 0) return hit;
      const lo = p.y + STEP, hi = p.y + HEAD, q = this.seg;
      let moved = false;
      const push = (x0, z0, x1, z1, r) => {
        const ex = x1 - x0, ez = z1 - z0, l2 = ex * ex + ez * ez, t = l2 ? Math.min(1, Math.max(0, ((p.x - x0) * ex + (p.z - z0) * ez) / l2)) : 0;
        const nx = p.x - x0 - ex * t, nz = p.z - z0 - ez * t, d = Math.hypot(nx, nz), R = r + BODY;
        if (d >= R) return;
        if (d < 1e-3) { const l = Math.sqrt(l2) || 1; p.x += ez / l * R; p.z -= ex / l * R; } else { p.x += nx / d * (R - d + .5); p.z += nz / d * (R - d + .5); }
        moved = hit = true;
      };
      for (const i of this.segCell[c] || []) {
        const b = i * 7;
        if (this.since[i] > this.now) continue;                   // nobody has built it yet
        if (q[b + 5] < hi && q[b + 6] > lo) push(q[b], q[b + 1], q[b + 2], q[b + 3], q[b + 4]);
      }
      for (const i of this.thingCell[c] || []) if (this.core.a.th[i] <= this.now) for (const o of this.shape(i)) {
        if (o.low >= hi || o.high <= lo) continue;
        const v = o.p;
        if (v.length === 1) push(v[0][0], v[0][1], v[0][0], v[0][1], o.r);
        else for (let k = 0; k < 4; ++k) push(v[k][0], v[k][1], v[(k + 1) % 4][0], v[(k + 1) % 4][1], 0);
      }
      if (!moved) break;
    }
    return hit;
  }
  // The nearest spot in the open, near the height one came to see: a street if there is one within reach, a pier over the water.
  spot(x, z, y = 0, look = null) {
    let best = null;
    for (let r = 0; r < 24000; r += 256) for (let k = 0, n = Math.max(1, r / 200 | 0); k < n; ++k) {
      const a = k / n * 2 * Math.PI, px = x + r * Math.cos(a), pz = z + r * Math.sin(a), s = this.lies(px, pz), py = this.ground(px, pz, Math.max(y, this.height(px, pz)) + 500);
      const deck = py !== null && (s < 0 || (s & 7) === 6 || s & 32 || Math.abs(py - this.height(px, pz)) > 100);
      if (py === null || py < -2000 || !deck && s & 16) continue;
      const street = deck || (s & 7) <= 1 ? 0 : 5000;
      if (best && r + street >= best[0]) continue;
      const p = {x: px, z: pz, y: py}, free = [[0, 0], [650, 0], [-650, 0], [0, 650], [0, -650]].every(([a, b]) => {
        const q = {x: px + a, z: pz + b, y: p.y};
        this.clear(q);
        return Math.hypot(q.x - px - a, q.z - pz - b) < 30;
      });
      if (!free) continue;
      let shut = 0;                                 // better where one sees something: nothing close before the eyes
      if (look) for (let d = 500; d < 7000; d += 190) { const q = {x: px + look[0] * d, z: pz + look[2] * d, y: py}, o = {...q}; this.clear(q); if (Math.hypot(q.x - o.x, q.z - o.z) > 30) { shut = 15000 - 2 * d; break; } }
      const cost = r + street + shut;
      if (!best || cost < best[0]) best = [cost, p];
    }
    return best ? best[1] : {x, z, y: this.height(x, z)};
  }
  roofs() {                                         // how high the houses are, on quarter blocks: for a finger that points at one
    if (this.roof) return this.roof;
    const n = 1024, k = n / (512 * S), out = this.roof = new Float32Array(n * n).fill(-1e9);
    let at = 0;
    for (let i = 0; i < this.ringN.length; ++i) {
      const m = this.ringN[i], v = [];
      for (let j = 0; j < m; ++j) v.push([this.rings[2 * (at + j)] * k, this.rings[2 * (at + j) + 1] * k]);
      at += m;
      const x0 = Math.max(0, Math.floor(Math.min(...v.map(p => p[0])))), x1 = Math.min(n - 1, Math.ceil(Math.max(...v.map(p => p[0]))));
      for (let x = x0; x <= x1; ++x) {
        const cut = [];
        for (let j = 0; j < m; ++j) {
          const [ax, az] = v[j], [bx, bz] = v[(j + 1) % m];
          if (ax <= x + .5 !== bx <= x + .5) cut.push(az + (x + .5 - ax) / (bx - ax) * (bz - az));
        }
        cut.sort((a, b) => a - b);
        for (let j = 0; j + 1 < cut.length; j += 2) for (let z = Math.max(0, Math.round(cut[j])); z < Math.min(n, Math.round(cut[j + 1])); ++z) out[x * n + z] = Math.max(out[x * n + z], this.ringH[2 * i + 1]);
      }
    }
    return out;
  }
  // Where a line of sight ends: a house, the ground or the water.
  ray(o, d, far = 900 * S) {
    const roof = this.roofs();
    const top = (x, z) => {
      if (this.out(x, z)) return Math.max(WATER, this.height(x, z));
      if (x < 0 || z < 0 || x >= 512 * S || z >= 512 * S) return WATER;
      const s = this.lies(x, z);
      return Math.max((s & 7) === 6 ? WATER : this.height(x, z), roof[(x / 512 | 0) * 1024 + (z / 512 | 0)]);
    };
    let t = 0, last = 0;
    while (t < far) {
      const y = o[1] + d[1] * t;
      if (y > 40000 && d[1] >= 0) return null;
      const h = top(o[0] + d[0] * t, o[2] + d[2] * t);
      if (y <= h) break;
      last = t;
      t += Math.min(3000, Math.max(130, (y - h) * .35));
    }
    if (t >= far) return null;
    for (let i = 0; i < 12; ++i) { const m = (last + t) / 2; if (o[1] + d[1] * m <= top(o[0] + d[0] * m, o[2] + d[2] * m)) t = m; else last = m; }
    return [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
  }
}
