// The town on the card. What src/city_gl.cpp does with compute shaders is done here by lists: every frame the chunks in view name
// their cells and things, each drops into the finer or the coarser mesh of its kind, and every kind is one instanced draw.
import * as G from './shaders.js?71fda620';
import {yearCode} from './time.js?71fda620';

const S = 1024, THINGS = 512, CELLS = 1024;
const LEVELS = [                                    // what a machine is asked for, from little to much
  {q: 0, near: 26, scale: .62, shadow: 1024, casc: 2, pic: 256, glow: true, px: 1.2},
  {q: 1, near: 34, scale: .8, shadow: 1024, casc: 3, pic: 256, glow: true, px: 1.6},
  {q: 1, near: 42, scale: 1, shadow: 2048, casc: 3, pic: 512, glow: true, px: 2},
  {q: 2, near: 52, scale: 1.15, shadow: 2048, casc: 3, pic: 512, glow: true, px: 2},
];
export const TOP = LEVELS.length - 1;

export class Town {
  constructor(canvas, fetcher) {
    this.canvas = canvas; this.ask = fetcher;
    const gl = this.gl = canvas.getContext('webgl2', {antialias: true, alpha: false, powerPreference: 'high-performance', depth: true, stencil: false});
    if (!gl) throw Error('webgl2');
    this.level = 1; this.sharp = 1; this.packs = []; this.shapes = []; this.tiles = new Map(); this.asked = new Set();
    this.progs = {}; this.waiting = []; this.pic = 0; this.frames = 0; this.stats = {}; this.cascAt = [];
    // Apple's cards read a triangle's flat values from its first corner, WebGL from its last: without this word the browser
    // writes every list of corners anew for every draw (2.6 GB on a phone). unpack.js turns the corners to match.
    const lead = gl.getExtension('WEBGL_provoking_vertex');
    if (lead) lead.provokingVertexWEBGL(lead.FIRST_VERTEX_CONVENTION_WEBGL);
    this.lead = !!lead;
    this.par = gl.getExtension('KHR_parallel_shader_compile');
    this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
    this.inst = gl.createBuffer(); this.instSize = 0;
    this.none = gl.createVertexArray();
    gl.vertexAttribI4ui(5, 0, 0, 0, 0);             // ground has no instances: a whole number stands in for theirs
    this.blank();
  }
  // ---------------------------------------------------------------------------------------------- textures
  tex(target, set) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(target, t);
    for (const [k, v] of set) gl.texParameteri(target, k, v);
    return t;
  }
  plain2d(inner, w, h, format, type, data, filter) {
    const gl = this.gl, f = filter || gl.NEAREST;
    const t = this.tex(gl.TEXTURE_2D, [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, type, data);
    return t;
  }
  blank() {                                         // something in every unit before the pictures come
    const gl = this.gl, one = new Uint8Array([128, 128, 128, 255]);
    this.t = {};
    for (const n of ['colour', 'shape', 'art']) {
      this.t[n] = this.tex(gl.TEXTURE_2D_ARRAY, [[gl.TEXTURE_MIN_FILTER, gl.NEAREST]]);
      gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, 1, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, one);
    }
    for (const n of ['signs', 'posters']) this.t[n] = this.plain2d(gl.RGBA8, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([60, 50, 40, 0]));
    const chance = new Uint8Array(65536);
    let r = 1997;
    for (let i = 0; i < 65536; ++i) { r = Math.imul(r ^ r >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; r = Math.imul(r ^ r >>> 12, 0x297a2d39); chance[i] = (r ^ r >>> 15) & 255; }
    this.t.noise = this.plain2d(gl.R8, 256, 256, gl.RED, gl.UNSIGNED_BYTE, chance, gl.LINEAR);
    for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.REPEAT);
    this.t.sky = this.tex(gl.TEXTURE_3D, [[gl.TEXTURE_MIN_FILTER, gl.NEAREST]]);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, 1, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([210]));
  }
  mips(target, size) {
    const gl = this.gl;
    gl.generateMipmap(target);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (this.aniso) gl.texParameterf(target, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(size > 128 ? 8 : 2, gl.getParameter(this.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  }
  layers(name, {px, size, count}, srgb) {
    const gl = this.gl, t = this.tex(gl.TEXTURE_2D_ARRAY, []);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(size) + 1, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, size, size, count);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 0, size, size, count, gl.RGBA, gl.UNSIGNED_BYTE, px);
    this.mips(gl.TEXTURE_2D_ARRAY, size);
    gl.deleteTexture(this.t[name]);
    this.t[name] = t;
  }
  sheet(name, {px, w, h}) {
    const gl = this.gl;
    gl.deleteTexture(this.t[name]);
    this.t[name] = this.tex(gl.TEXTURE_2D, [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texStorage2D(gl.TEXTURE_2D, 7, gl.SRGB8_ALPHA8, w, h);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    this.mips(gl.TEXTURE_2D, 512);
  }
  // ---------------------------------------------------------------------------------------------- programs
  program(name, vs, fs, q, defs = '') {
    const gl = this.gl, p = gl.createProgram();
    for (const [kind, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(kind);
      gl.shaderSource(s, G.head(q).replace('\n', '\n' + defs) + text);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    return {name, p, q};
  }
  finish(e) {
    const gl = this.gl;
    if (!gl.getProgramParameter(e.p, gl.LINK_STATUS)) {
      const bad = gl.getAttachedShaders(e.p).map(s => gl.getShaderInfoLog(s)).join('\n') || gl.getProgramInfoLog(e.p);
      console.error('shader ' + e.name + ' (' + e.q + '): ' + bad);
      return false;
    }
    e.u = {};
    const n = gl.getProgramParameter(e.p, gl.ACTIVE_UNIFORMS);
    gl.useProgram(e.p);
    for (let i = 0; i < n; ++i) {
      const k = gl.getActiveUniform(e.p, i).name.replace('[0]', '');
      e.u[k] = gl.getUniformLocation(e.p, k);
      if (UNIT[k] !== undefined) gl.uniform1i(e.u[k], UNIT[k]);
    }
    return true;
  }
  set(q) {                                          // all programs of one quality; swapped in together once the driver has them
    const c = '#define SHADOW\n', pane = '#define PANES\n';
    const list = [...['ground', 'thing', 'module'].map((n, i) => this.program(n, G.meshVs, G.meshFs, q, `#define KIND ${i}u\n`)), this.program('front', G.frontVs, G.frontFs, q), this.program('land', G.landVs, G.landFs, Math.min(q, 1)), this.program('meadow', G.landVs, G.landFs, Math.min(q, 1), '#define MEADOW\n'),
      this.program('sea', G.seaVs, G.seaFs, Math.min(q, 1)), this.program('sky', G.skyVs, G.skyFs, Math.min(q, 1)),
      this.program('smesh', G.meshVs, G.shadowFs, 0, c), this.program('sfront', G.frontVs, G.shadowFs, 0, c), this.program('glow', G.glowVs, G.glowFs, 0)];
    if (q) list.push(this.program('pane', G.meshVs, G.meshFs, q, pane + '#define KIND 1u\n'));
    this.gl.flush();
    return {q, list};
  }
  want(q, wait) {
    if (this.progs.q === q || this.waiting.some(w => w.q === q)) return;
    const s = this.set(q);
    s.since = performance.now();
    if (wait) this.take(s); else this.waiting = [s];
  }
  take(s) {
    const out = {q: s.q};
    for (const e of s.list) if (this.finish(e)) out[e.name] = e; else return false;
    for (const k in this.progs) if (this.progs[k].p) this.gl.deleteProgram(this.progs[k].p);
    this.progs = out;
    this.cascAt = [];
    return true;
  }
  arrive() {
    const s = this.waiting[0];
    if (!s) return;
    const COMPLETION = 0x91B1;
    if (this.par && !s.list.every(e => this.gl.getProgramParameter(e.p, COMPLETION))) return;
    if (!this.par && performance.now() - s.since < 1500) return;
    this.waiting = [];
    this.take(s);
  }
  // ---------------------------------------------------------------------------------------------- the town's tables
  core({a, head, g}) {
    const gl = this.gl;
    this.head = head; this.a = a;
    this.first = head.prop; this.end = head.end;
    const n = this.fronts = a.fs.length;
    // Fronts: 64 bytes each, four texels.
    const rows = Math.ceil(n / 256), b = new ArrayBuffer(rows * 256 * 64), f = new Float32Array(b), u = new Uint32Array(b), k8 = new Uint8Array(b);
    const cells = a.g.length;
    this.owner = new Uint32Array(cells); this.cx = new Float32Array(cells * 3); this.ox = new Float32Array(n * 2);
    let grid = 0;
    for (let i = 0; i < n; ++i) {
      const t = i * 16, ax = a.fa[2 * i] / 32767, az = a.fa[2 * i + 1] / 32767, l = 1 / Math.hypot(ax, az), cols = a.fd[2 * i], rw = a.fd[2 * i + 1], cw = a.fc[2 * i] / 64, ch = a.fc[2 * i + 1] / 64;
      const o = 3 * i;
      f[t] = a.fo[o]; f[t + 1] = a.fo[o + 1]; f[t + 2] = a.fo[o + 2]; f[t + 3] = ax * l; f[t + 4] = az * l; f[t + 5] = cw; f[t + 6] = ch; u[t + 7] = cols | rw << 16;
      u[t + 8] = grid; k8.set(a.fm.subarray(o, o + 3), t * 4 + 36); k8[t * 4 + 39] = a.fy[i];
      k8.set(a.fk.subarray(16 * i, 16 * i + 16), t * 4 + 40); u[t + 14] = a.fs[i];
      this.ox[2 * i] = az * l; this.ox[2 * i + 1] = -ax * l;
      for (let r = 0; r < rw; ++r) for (let c = 0; c < cols; ++c, ++grid) {
        this.owner[grid] = i;
        this.cx[3 * grid] = a.fo[o] + ax * l * (c + .5) * cw; this.cx[3 * grid + 1] = a.fo[o + 1] + (r + .5) * ch; this.cx[3 * grid + 2] = a.fo[o + 2] + az * l * (c + .5) * cw;
      }
    }
    this.t.fronts = this.plain2d(gl.RGBA32UI, 1024, rows, gl.RGBA_INTEGER, gl.UNSIGNED_INT, u);
    const cr = Math.ceil(cells / CELLS), cb = new Uint8Array(cr * CELLS).fill(255);
    cb.set(a.g);
    this.t.cells = this.plain2d(gl.R8UI, CELLS, cr, gl.RED_INTEGER, gl.UNSIGNED_BYTE, cb);
    // Things: two texels each; a ball round each for the lists.
    const m = this.things = a.tm.length, tr = Math.ceil(m / THINGS), tb = new ArrayBuffer(tr * THINGS * 32), tf = new Float32Array(tb), tu = new Uint32Array(tb), t8 = new Uint8Array(tb);
    this.ball = new Float32Array(m * 4); this.reach = new Float32Array(m); this.hung = [];
    for (let i = 0; i < m; ++i) {
      const t = i * 8, q = a.tm[i], yaw = a.ty[2 * i] * Math.PI / 32768, s = a.ty[2 * i + 1] / 4096, c = q * 6;
      tf[t] = a.tp[3 * i]; tf[t + 1] = a.tp[3 * i + 1]; tf[t + 2] = a.tp[3 * i + 2]; tu[t + 3] = a.ty[2 * i] | a.ty[2 * i + 1] << 16;
      t8.set(a.tt.subarray(4 * i, 4 * i + 4), t * 4 + 16); tu[t + 5] = a.ts[i]; tu[t + 6] = a.tf[i] | a.th[i] << 16; tu[t + 7] = (a.tb[i] & 255) < 3 ? a.tb[i] : 0;
      if ((a.tb[i] & 255) === 3) this.hung.push([i, (a.tb[i] >>> 24) / 255 * Math.PI * 2]);
      const x = a.mc[c] * s, y = a.mc[c + 1] * s, z = a.mc[c + 2] * s, cs = Math.cos(yaw), sn = Math.sin(yaw);
      this.ball[4 * i] = tf[t] + cs * x + sn * z; this.ball[4 * i + 1] = tf[t + 1] + y; this.ball[4 * i + 2] = tf[t + 2] + sn * x - cs * z; this.ball[4 * i + 3] = a.mc[c + 3] * s;
      this.reach[i] = a.mc[c + 5];
    }
    this.tu = tu; this.tf = tf;
    this.t.things = this.plain2d(gl.RGBA32UI, THINGS * 2, tr, gl.RGBA_INTEGER, gl.UNSIGNED_INT, tu);
    const wheel = this.wheel = this.hung.length ? a.tb.findIndex(v => (v & 255) === 2) : -1;
    if (wheel >= 0) this.hub = [tf[wheel * 8], tf[wheel * 8 + 1], tf[wheel * 8 + 2], a.ty[2 * wheel] * Math.PI / 32768];
    // Materials, years, lamps.
    const mats = a.mt.length / 8;
    this.t.mats = this.plain2d(gl.RGBA32F, 2, mats, gl.RGBA, gl.FLOAT, a.mt);
    const side = Math.sqrt(a.hy.length), yt = new Uint8Array(side * side);
    for (let x = 0; x < side; ++x) for (let z = 0; z < side; ++z) yt[z * side + x] = a.hy[x * side + z];
    this.t.years = this.plain2d(gl.R8UI, side, side, gl.RED_INTEGER, gl.UNSIGNED_BYTE, yt);
    this.lamps(a.lp);
    // The country round it: every 16 blocks a height.
    const [reach, step] = head.out, k = this.landSide = (head.size + 2 * reach) / step + 1;
    this.t.high = this.plain2d(gl.RGB32F, k, k, gl.RGB, gl.FLOAT, Float32Array.from(a.ol));
    this.grid = [-reach * S, -reach * S, step * S, k];
    const mk = this.meadowSide = Math.sqrt(a.gh.length);
    this.t.low = this.plain2d(gl.R32F, mk, mk, gl.RED, gl.FLOAT, Float32Array.from(a.gh));
    this.meadow = [0, 0, head.size / (mk - 1) * S, mk];
    [this.meadowVao, this.meadowN] = this.sheetOf(mk, () => true);
    const lo = reach / step, hi = lo + head.size / step, home = (head.home || [0, 0, 0, 0]).slice(0, 4).map(v => (v + reach) / step);
    [this.landVao, this.landN] = this.sheetOf(k, (i, j) => !(i >= lo && i < hi && j >= lo && j < hi) && !(i >= home[0] && i < home[2] && j >= home[1] && j < home[3]));
    // Chunks: middle, radius, lowest, highest, how far its things stick out.
    this.nc = a.cc.length / 7;
    this.keys = head.keys;
    this.kinds = this.end * 3;                      // slots: three sizes of every mesh
    this.count = new Uint32Array(this.kinds);
    this.hits = new Uint32Array(1 << 16); this.slot = new Uint16Array(1 << 16);
    this.data = new Uint32Array(1 << 17);
    this.pack(g);
    this.year = 255; this.past = 0;
    for (const [n2, i] of [['modC', 0], ['modN', 1], ['modW', 2]]) {
      this.t[n2] = this.tex(gl.TEXTURE_2D_ARRAY, [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR]]);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 8, gl.RGBA8, 128, 128, this.first);
    }
  }
  sheetOf(k, there) {                               // two triangles for every square of a grid that is there
    const gl = this.gl, ix = [], vao = gl.createVertexArray();
    for (let i = 0; i < k - 1; ++i) for (let j = 0; j < k - 1; ++j) if (there(i, j)) { const p = i * k + j; ix.push(p, p + 1, p + k, p + k, p + 1, p + k + 1); }
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(ix), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return [vao, ix.length];
  }
  lamps(l) {
    const gl = this.gl, n = l.length / 8, side = 1024, out = new Uint8Array(side * side * 4), sum = new Float32Array(side * side * 3), top = new Float32Array(side * side), w = new Float32Array(side * side);
    const cell = 512;
    for (let i = 0; i < n; ++i) {
      const [x, y, z, reach, r, g, b, power] = l.subarray(8 * i, 8 * i + 8);
      const R = Math.min(reach, 16000), x0 = Math.max(0, (x - R) / cell | 0), x1 = Math.min(side - 1, (x + R) / cell | 0), z0 = Math.max(0, (z - R) / cell | 0), z1 = Math.min(side - 1, (z + R) / cell | 0);
      const h = power < 0 ? 900 : Math.min(Math.max(1200, y - this.floor(x, z)), 4200);
      for (let c = z0; c <= z1; ++c) for (let d = x0; d <= x1; ++d) {
        const dx = (d + .5) * cell - x, dz = (c + .5) * cell - z, l2 = dx * dx + dz * dz + h * h, k = Math.max(0, 1 - l2 / (reach * reach));
        if (k <= 0) continue;
        const ny = h / Math.sqrt(l2), t = Math.min(1, Math.max(0, (ny + .25) / .7)), e = power < 0 ? -k * k * power * .3 : k * k * t * t * (3 - 2 * t) * power * Math.max(ny, .12) / (1 + l2 / 3.61e6), at = c * side + d;
        sum[3 * at] += r * e; sum[3 * at + 1] += g * e; sum[3 * at + 2] += b * e;
        top[at] += y * e; w[at] += e;
      }
    }
    for (let i = 0; i < side * side; ++i) {
      for (let k = 0; k < 3; ++k) out[4 * i + k] = Math.min(255, Math.sqrt(sum[3 * i + k] / 3) * 255);
      out[4 * i + 3] = w[i] > 0 ? Math.min(255, top[i] / w[i] / 64) : 0;
    }
    this.t.glow = this.plain2d(gl.RGBA8, side, side, gl.RGBA, gl.UNSIGNED_BYTE, out, gl.LINEAR);
    this.mips(gl.TEXTURE_2D, 128);
    this.t.lamps = this.plain2d(gl.RGBA32F, 2, n, gl.RGBA, gl.FLOAT, l);
    const lit = new Uint16Array(64 * 8 * 64).fill(65535), dist = new Float32Array(lit.length).fill(1e30), sq = 8 * S;
    for (let i = 0; i < n; ++i) {
      const x = l[8 * i], z = l[8 * i + 2], r = l[8 * i + 3], c0 = v => Math.max(0, Math.min(63, Math.floor(v / sq)));
      for (let a = c0(x - r); a <= c0(x + r); ++a) for (let b = c0(z - r); b <= c0(z + r); ++b) {
        const dx = (a + .5) * sq - x, dz = (b + .5) * sq - z, d = (dx * dx + dz * dz) / (r * r), at = b * 512 + a * 8;
        let k = 7;
        if (dist[at + 7] <= d) continue;
        while (k > 0 && dist[at + k - 1] > d) { dist[at + k] = dist[at + k - 1]; lit[at + k] = lit[at + k - 1]; --k; }
        dist[at + k] = d; lit[at + k] = i;
      }
    }
    this.t.lit = this.plain2d(gl.R16UI, 512, 64, gl.RED_INTEGER, gl.UNSIGNED_SHORT, lit);
    this.glowVao = gl.createVertexArray();
    gl.bindVertexArray(this.glowVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, l, gl.STATIC_DRAW);
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null);
    this.lampN = n;
  }
  floor() { return 0; }                             // walk.js knows better, later
  sky({a}) {                                        // rows u, columns level * 256 + v -> a block of [level][v][u]
    const gl = this.gl, n = 256, out = new Uint8Array(n * n * 8);
    for (let u = 0; u < n; ++u) for (let k = 0; k < n * 8; ++k) out[k * n + u] = a.s[u * n * 8 + k];
    gl.deleteTexture(this.t.sky);
    this.t.sky = this.tex(gl.TEXTURE_3D, [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]]);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, n, n, 8, 0, gl.RED, gl.UNSIGNED_BYTE, out);
  }
  buffers(g) {
    const gl = this.gl, vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vb = gl.createBuffer(), ib = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, g.v, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.ix, gl.STATIC_DRAW);
    for (let i = 0; i < 5; ++i) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 3, gl.SHORT, false, 16, 0);
    gl.vertexAttribIPointer(1, 2, gl.UNSIGNED_BYTE, 16, 6);
    gl.vertexAttribPointer(2, 3, gl.BYTE, false, 16, 8);
    gl.vertexAttribIPointer(3, 1, gl.UNSIGNED_BYTE, 16, 11);
    gl.vertexAttribIPointer(4, 2, gl.UNSIGNED_SHORT, 16, 12);
    gl.bindVertexArray(null);
    this.bytes = (this.bytes || 0) + g.v.byteLength + g.ix.byteLength;
    return vao;
  }
  pack(g) {                                         // models: any size of any mesh, usable from now on
    const vao = this.buffers(g), gl = this.gl;
    gl.bindVertexArray(vao);
    gl.enableVertexAttribArray(5);
    gl.vertexAttribDivisor(5, 1);
    gl.bindVertexArray(null);
    for (const [mesh, lod, first, count, err] of g.rows) (this.shapes[mesh] ||= [])[lod] = {vao, first: first * 4, count, err};
    this.cascAt = [];
  }
  ground(g) {
    const vao = this.buffers(g);
    for (const [q, , first, count] of g.rows) this.tiles.set(q, {vao, first: first * 4, count});
    this.cascAt = [];
  }
  bake() {                                          // every module from the front, once
    const gl = this.gl, e = this.program('bake', G.bakeVs, G.bakeFs, 0);
    if (!this.finish(e)) return;
    const fb = gl.createFramebuffer(), rb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, 128, 128);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]);
    gl.viewport(0, 0, 128, 128);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    this.units();
    const zero = [0, 0, 0, 0], flat = [.5, .5, 1, 1];
    for (let i = 0; i < this.first; ++i) {
      ['modC', 'modN', 'modW'].forEach((n, k) => gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + k, this.t[n], 0, i));
      gl.clearBufferfv(gl.COLOR, 0, zero); gl.clearBufferfv(gl.COLOR, 1, flat); gl.clearBufferfv(gl.COLOR, 2, zero); gl.clearBufferfv(gl.DEPTH, 0, [1]);
      const s = this.shapes[i][0];
      gl.useProgram(e.p);
      gl.uniform4f(e.u.uMesh, this.a.mc[i * 6 + 4], 0, 0, 0);
      gl.uniform4f(e.u.uSpan, this.a.mz[2 * i], this.a.mz[2 * i + 1], 0, 0);
      gl.bindVertexArray(s.vao);
      gl.disableVertexAttribArray(5);
      gl.drawElements(gl.TRIANGLES, s.count, gl.UNSIGNED_INT, s.first);
      gl.enableVertexAttribArray(5);
    }
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    for (const n of ['modC', 'modN', 'modW']) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.t[n]); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }
    gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(rb); gl.deleteProgram(e.p);
  }
  // ---------------------------------------------------------------------------------------------- a frame
  units() {
    const gl = this.gl;
    for (const [n, unit, target] of BIND) {
      if (!this.t[n]) continue;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl[target], this.t[n]);
    }
    gl.activeTexture(gl.TEXTURE0);
  }
  shadows() {
    const gl = this.gl, L = LEVELS[this.level];
    if (this.shadowSize === L.shadow) return;
    if (this.t.shadow) { gl.deleteTexture(this.t.shadow); this.casters.forEach(f => gl.deleteFramebuffer(f)); }
    this.shadowSize = L.shadow;
    this.t.shadow = this.tex(gl.TEXTURE_2D_ARRAY, [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.DEPTH_COMPONENT24, L.shadow, L.shadow, 3);
    this.casters = [0, 1, 2].map(i => {
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, this.t.shadow, 0, i);
      gl.drawBuffers([gl.NONE]);
      return f;
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.cascAt = [];
  }
  use(name, view) {
    const gl = this.gl, e = this.progs[name];
    gl.useProgram(e.p);
    if (e.u.uF) gl.uniform4fv(e.u.uF, this.F);
    if (e.u.uView) gl.uniformMatrix4fv(e.u.uView, false, view);
    if (e.u.uKeys) gl.uniform4f(e.u.uKeys, this.keys[0], this.keys[1], this.keys[3], this.keys[7]);
    if (e.u.uKeys2) gl.uniform2f(e.u.uKeys2, this.keys[2], this.keys[8] || 1e6);
    if (e.u.uShops) gl.uniform1f(e.u.uShops, this.keys[5]);
    return e;
  }
  // Which instances a view shows. planes: four sides round the camera; rule: near cells, reach, least size, what counts as near.
  gather(planes, cam, eye, rule, cast) {
    const {a, first, end, count, cx, ox, ball, owner, reach} = this, cc = a.cc, now = this.year, nc = this.nc, shapes = this.shapes;
    let {hits, slot} = this, n = 0;
    count.fill(0);
    const np = planes.length, cut = rule.near * rule.near, wanted = this.wanted;
    const grow = need => {
      if (need <= hits.length) return;
      const h = new Uint32Array(need * 2), s = new Uint16Array(need * 2);
      h.set(hits); s.set(slot);
      this.hits = hits = h; this.slot = slot = s; this.data = new Uint32Array(need * 4);
    };
    for (let i = 0; i < nc; ++i) {
      const c = i * 7, x = cc[c] - cam[0], y = cc[c + 1] - cam[1], z = cc[c + 2] - cam[2], r = cc[c + 3] + Math.max(6000, cc[c + 6]);
      let out = false, all = true;
      for (let k = 0; k < np; ++k) {
        const p = planes[k], d = p[0] * x + p[1] * y + p[2] * z + p[3];
        if (d < -r) { out = true; break; }
        if (d < r) all = false;
      }
      if (out) continue;
      const gx = x - eye[0], gz = z - eye[2], dist = Math.sqrt(gx * gx + gz * gz) - 24000;
      if (rule.near > 0 && dist < rule.near) {
        const e = a.cg[i + 1];
        grow(n + e - a.cg[i]);
        for (let j = a.cg[i]; j < e; ++j) {
          const m = a.g[j];
          if (m === 255) continue;
          const px = cx[3 * j] - cam[0], py = cx[3 * j + 1] - cam[1], pz = cx[3 * j + 2] - cam[2], ex = px - eye[0], ey = py - eye[1], ez = pz - eye[2], d2 = ex * ex + ey * ey + ez * ez, f = owner[j];
          if (d2 > cut || a.fy[f] > now || !cast && ox[2 * f] * ex + ox[2 * f + 1] * ez > 900) continue;
          if (!all) {
            let gone = false;
            for (let k = 0; k < np; ++k) { const p = planes[k]; if (p[0] * px + p[1] * py + p[2] * pz + p[3] < -1500) { gone = true; break; } }
            if (gone) continue;
          }
          const s = m * 3 + (d2 > rule.fine2 ? 1 : 0);
          ++count[s]; slot[n] = s; hits[n++] = j | 0x80000000;
        }
      }
      if (dist < rule.things) {
        const e = a.ct[i + 1];
        grow(n + e - a.ct[i]);
        for (let j = a.ct[i]; j < e; ++j) {
          const b = j * 4, px = ball[b] - cam[0], py = ball[b + 1] - cam[1], pz = ball[b + 2] - cam[2], br = ball[b + 3], ex = px - eye[0], ey = py - eye[1], ez = pz - eye[2];
          const d = Math.sqrt(ex * ex + ey * ey + ez * ez);
          if (d - br > reach[j] * rule.reach || br < d * rule.least || a.th[j] > now) continue;
          if (!all) {
            let gone = false;
            for (let k = 0; k < np; ++k) { const p = planes[k]; if (p[0] * px + p[1] * py + p[2] * pz + p[3] < -br) { gone = true; break; } }
            if (gone) continue;
          }
          const m = a.tm[j], sh = shapes[m];
          if (!sh) continue;
          // The coarser is good enough once its error is less than a pixel, and nobody looks closely.
          let l = d - br > Math.max(sh[2].err * rule.focal, Math.min(br * 46, 90000)) * rule.sharp ? 2 : (d - br > Math.min(Math.max(br * 16, 11000), 50000) * rule.sharp ? 1 : 0);
          if (l === 0 && !sh[0]) { if (wanted && sh[1]) wanted.set(m, Math.min(wanted.get(m) ?? 1e9, d)); l = 1; }
          if (l === 1 && !sh[1]) l = 2;
          const s = m * 3 + l;
          ++count[s]; slot[n] = s; hits[n++] = j;
        }
      }
    }
    // Sorted by kind: one run of numbers for each draw.
    const start = this.start ||= new Uint32Array(this.kinds + 1), data = this.data;
    let at = 0;
    for (let i = 0; i < this.kinds; ++i) { start[i] = at; at += count[i]; }
    for (let i = 0; i < n; ++i) {
      const h = hits[i], k = start[slot[i]]++, c = h & 0x7FFFFFFF;
      data[2 * k] = c; data[2 * k + 1] = h >>> 31 ? owner[c] : 0;
    }
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
    if (n * 8 > this.instSize) { this.instSize = Math.max(n * 16, 1 << 18); }
    gl.bufferData(gl.ARRAY_BUFFER, this.instSize, gl.STREAM_DRAW);
    if (n) gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 2);
    return n;
  }
  drawLists(name, view, panes, ready) {             // modules with one program, things with another; or all with one that is ready
    const gl = this.gl, {a, count, first, shapes} = this;
    let at = 0, vao = null, tris = 0, draws = 0, e = ready || null, now = ready ? 2 : -1;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
    for (let s = 0; s < this.kinds; ++s) {
      const n = count[s];
      if (!n) continue;
      const m = s / 3 | 0, from = at, kind = m < first ? 0 : 1;
      at += n;
      if (panes && !(a.mf[m] & 8 && s % 3 < 2)) continue;
      if (now < 2 && now !== kind) { now = kind; e = this.use(name || (kind ? 'thing' : 'module'), view); }
      const h = shapes[m][s % 3] || shapes[m][1] || shapes[m][2];
      if (vao !== h.vao) { gl.bindVertexArray(vao = h.vao); }
      gl.vertexAttribIPointer(5, 2, gl.UNSIGNED_INT, 8, from * 8);
      gl.uniform4f(e.u.uMesh, a.mc[m * 6 + 4], m < first ? 2 : 1, a.mf[m], 0);
      if (m < first) gl.uniform4f(e.u.uSpan, a.mz[2 * m], a.mz[2 * m + 1], 0, -1);
      gl.drawElementsInstanced(gl.TRIANGLES, h.count, gl.UNSIGNED_INT, h.first, n);
      tris += h.count / 3 * n; ++draws;
    }
    gl.bindVertexArray(null);
    return [tris, draws];
  }
  chunks(planes, cam) {
    const cc = this.a.cc, out = [];
    for (let i = 0; i < this.nc; ++i) {
      const c = i * 7, x = cc[c] - cam[0], y = cc[c + 1] - cam[1], z = cc[c + 2] - cam[2], r = cc[c + 3];
      if (planes.every(p => p[0] * x + p[1] * y + p[2] * z + p[3] >= -r)) out.push([x * x + z * z, i]);
    }
    return out.sort((a, b) => a[0] - b[0]).map(e => e[1]);       // near ground first: what it hides costs nothing
  }
  drawGround(e, list) {
    const gl = this.gl, k = this.head.chunk * S, side = this.head.size / this.head.chunk, home = this.head.home, own = side * side;
    let vao = null, tris = 0;
    gl.uniform4f(e.u.uMesh, 2, 0, 2, this.head.mats.indexOf('asphalt'));
    for (const i of list) {
      const t = this.tiles.get(i);
      if (!t) continue;
      if (vao !== t.vao) gl.bindVertexArray(vao = t.vao);
      if (i < own) gl.uniform4f(e.u.uSpan, ((i / side | 0) + .5) * k, this.head.middle, (i % side + .5) * k, this.keys[6]);
      else gl.uniform4f(e.u.uSpan, home[0] * S + (((i - own) / home[5] | 0) + .5) * k, this.head.middle, home[1] * S + ((i - own) % home[5] + .5) * k, this.keys[6]);
      gl.drawElements(gl.TRIANGLES, t.count, gl.UNSIGNED_INT, t.first);
      tris += t.count / 3;
    }
    gl.bindVertexArray(null);
    return tris;
  }
  drawFronts(e, list) {
    const gl = this.gl, s = list.slice().sort((a, b) => a - b), cf = this.a.cf;
    gl.bindVertexArray(this.none);
    let n = 0;
    for (let i = 0; i < s.length;) {
      let j = i;
      while (j + 1 < s.length && s[j + 1] === s[j] + 1) ++j;
      const from = cf[s[i]], many = cf[s[j] + 1] - from;
      if (many) { gl.uniform1i(e.u.uBase, from); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, many); n += many * 2; }
      i = j + 1;
    }
    return n;
  }
  cast(view, sky) {                                 // the shadow maps, only those whose place, sun or year has changed
    const gl = this.gl, L = LEVELS[this.level], F = this.F, cam = view.eye, z = sky.sun;
    const x = norm(cross([0, 1, 0], z)), y = cross(z, x), axes = [x, y, z];
    const range = [40000, 90000, 520000], rad = [13 * S, 56 * S, 392 * S];
    for (let i = 0; i < 3; ++i) F.set([...axes[i], 1 / range[i]], 24 + 4 * i);
    const on = sky.light > .01 && this.tiles.size > 0;
    const high = view.over > 60 * 434, far = [256 * S, 0, 256 * S];
    if (this.head.home && view.focus[2] < -40 * S) { far[0] = Math.round(view.focus[0] / (128 * S)) * 128 * S; far[2] = Math.round(view.focus[2] / (128 * S)) * 128 * S; }   // out in the country the wide map goes along
    for (let i = 2; i >= 0; --i) {
      const use = on && i >= 3 - L.casc && !(i === 0 && view.over > 25 * 434) && !(i === 1 && high && view.over > 160 * 434);
      if (!use) { F.set([0, 0, 0, 0], 36 + 4 * i); continue; }
      let want = i === 2 ? far : [view.focus[0], view.focus[1], view.focus[2]];
      const t = 2 * rad[i] / this.shadowSize, snap = x2 => Math.floor(x2 / t) * t;
      const p = axes.map(q => dot(q, want)), c = axes[0].map((_, k) => snap(p[0]) * x[k] + snap(p[1]) * y[k] + p[2] * z[k]);
      const old = this.cascAt[i], slack = [.16, .16, 1][i] * rad[i];
      const stale = !old || old.sun !== z || old.year !== (this.year | 0) || i === 2 && old.far !== far.join() || i < 2 && Math.hypot(old.c[0] - c[0], old.c[1] - c[1], old.c[2] - c[2]) > slack;
      const at = stale ? {c, sun: z, year: this.year | 0, axes} : old;
      if (stale) { at.far = far.join(); this.cascAt[i] = at; this.fill(i, at, rad[i], range[i], view, L); }
      F.set([at.c[0] - cam[0], at.c[1] - cam[1], at.c[2] - cam[2], rad[i]], 36 + 4 * i);
    }
  }
  fill(i, at, radius, range, view, L) {
    const gl = this.gl, cam = view.eye, c = at.c.map((v, k) => v - cam[k]), planes = [];
    for (let a = 0; a < 2; ++a) {
      const q = at.axes[a], d = dot(q, c);
      planes.push([...q, radius - d], [-q[0], -q[1], -q[2], radius + d]);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.casters[i]);
    gl.viewport(0, 0, this.shadowSize, this.shadowSize);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    gl.clearBufferfv(gl.DEPTH, 0, [1]);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(i === 2 ? 1.1 : 1.6, 2);
    gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    // The far map takes the great things only: towers, ships, cranes.
    this.wanted = null;
    this.gather(planes, cam, c, {near: i === 0 ? L.near * S : 0, fine2: 0, things: radius * 1.6, reach: 1e3, least: [.003, .006, .008][i], focal: 0, sharp: i === 0 ? .5 : .02}, true);
    const list = this.chunks(planes, cam);
    let e = this.use('smesh', view.m);
    gl.uniform4f(e.u.uCast, ...c, radius); gl.uniform1f(e.u.uCastZ, 1 / range);
    this.drawGround(e, list);
    this.drawLists('', view.m, false, e);
    e = this.use('sfront', view.m);
    gl.uniform4f(e.u.uCast, ...c, radius); gl.uniform1f(e.u.uCastZ, 1 / range);
    this.drawFronts(e, list);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  turnWheel(t) {                                    // the gondolas go round with the rim and hang level
    if (this.wheel < 0 || !this.hung.length) return;
    const gl = this.gl, [hx, hy, hz, yaw] = this.hub, a = t * .0698, tf = this.tf;
    gl.activeTexture(gl.TEXTURE0 + UNIT.tThings);
    gl.bindTexture(gl.TEXTURE_2D, this.t.things);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    for (const h of this.hung) {
      const i = h[0], b = i * 8;
      h[2] ??= [(tf[b] - hx) * Math.cos(yaw) + (tf[b + 2] - hz) * Math.sin(yaw), tf[b + 1] - hy, tf[b], tf[b + 1], tf[b + 2]];
      const [x, y] = h[2], c = Math.cos(a), s = Math.sin(a), nx = c * x - s * y, ny = s * x + c * y;
      tf[b] = h[2][2] + (nx - x) * Math.cos(yaw); tf[b + 1] = hy + ny; tf[b + 2] = h[2][4] + (nx - x) * Math.sin(yaw);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, i % THINGS * 2, i / THINGS | 0, 1, 1, gl.RGBA_INTEGER, gl.UNSIGNED_INT, this.tu, b);
    }
    gl.activeTexture(gl.TEXTURE0);
  }
  // view: eye (units, y up), m (projection and turn round the eye), back (its inverse), planes, focus, over (height over ground), clear
  draw(view, sky, seconds, w, h) {
    const gl = this.gl;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.arrive();
    if (!this.progs.thing || !this.a) return;
    this.shadows();
    // The sun goes in small steps: the shadow maps are drawn anew with each.
    if (!this.sun || dot(this.sun, sky.sun) < 1 - 1.2e-5) this.sun = sky.sun.slice();
    sky.sun = this.sun;
    const L = LEVELS[this.level], F = this.F ||= new Float32Array(52), near = L.near * S;
    F.set([...view.eye, seconds % 3600, ...sky.sun, sky.light, sky.night, sky.amber, sky.lamps, sky.hour, ...sky.mist, 1, view.clear, view.reach, near, L.scale, this.year, this.past, this.pic, 0]);
    F.set([w, h, view.focal, 1 / this.shadowSize], 48);
    this.units();
    if (view.over < 90000 && Math.hypot(view.eye[0] - 337000, view.eye[2] - 76000) < 260000) this.turnWheel(seconds);
    this.cast(view, sky);
    gl.viewport(0, 0, w, h);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    this.wanted = new Map();
    const n = this.gather(view.planes, view.eye, [0, 0, 0], {near, fine2: (24 * S * L.scale) ** 2, things: view.reach, reach: L.scale * (view.over > 60 * 434 ? 2.4 : 1), least: .8 / view.focal / L.scale, focal: view.focal * 1.2, sharp: L.scale});
    const list = this.chunks(view.planes, view.eye);
    gl.enable(gl.CULL_FACE); gl.frontFace(gl.CCW); gl.cullFace(gl.BACK);
    const [tris, draws] = this.drawLists('', view.m);
    let e = this.use('ground', view.m);
    const ground = this.drawGround(e, list);
    gl.disable(gl.CULL_FACE);
    e = this.use('front', view.m);
    const fronts = this.drawFronts(e, list);
    e = this.use('land', view.m);
    gl.uniform4f(e.u.uGrid, ...this.grid);
    gl.bindVertexArray(this.landVao);
    gl.drawElements(gl.TRIANGLES, this.landN, gl.UNSIGNED_INT, 0);
    if (this.past) {                                // fields where houses are still to come
      e = this.use('meadow', view.m);
      gl.uniform4f(e.u.uGrid, ...this.meadow);
      gl.activeTexture(gl.TEXTURE0 + UNIT.tHigh); gl.bindTexture(gl.TEXTURE_2D, this.t.low); gl.activeTexture(gl.TEXTURE0);
      gl.bindVertexArray(this.meadowVao);
      gl.drawElements(gl.TRIANGLES, this.meadowN, gl.UNSIGNED_INT, 0);
    }
    gl.bindVertexArray(this.none);
    this.use('sea', view.m);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    e = this.use('sky', view.m);
    gl.uniformMatrix4fv(e.u.uBack, false, view.back);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND); gl.depthMask(false);
    if (this.progs.pane && view.over < 30 * 434) {               // car windows, over whatever is behind them
      gl.enable(gl.CULL_FACE);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      this.drawLists('pane', view.m, true);
      gl.disable(gl.CULL_FACE);
    }
    if (sky.lamps > 0 && this.year > 200) {
      gl.blendFunc(gl.ONE, gl.ONE);
      this.use('glow', view.m);
      gl.bindVertexArray(this.glowVao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.lampN);
    }
    gl.disable(gl.BLEND); gl.depthMask(true);
    gl.bindVertexArray(null);
    this.stats = {tris: tris + ground + fronts + this.landN / 3 | 0, draws: draws + list.length, n, chunks: list.length};
    ++this.frames;
  }
  history(year, colour) { this.year = year === null ? 255 : yearCode(year); this.past = colour; }
  info() { return LEVELS[this.level]; }
}

const BIND = [['colour', 0, 'TEXTURE_2D_ARRAY'], ['shape', 1, 'TEXTURE_2D_ARRAY'], ['sky', 2, 'TEXTURE_3D'], ['shadow', 3, 'TEXTURE_2D_ARRAY'], ['glow', 4, 'TEXTURE_2D'], ['mats', 5, 'TEXTURE_2D'],
  ['years', 6, 'TEXTURE_2D'], ['lamps', 7, 'TEXTURE_2D'], ['lit', 8, 'TEXTURE_2D'], ['fronts', 9, 'TEXTURE_2D'], ['things', 10, 'TEXTURE_2D'], ['cells', 11, 'TEXTURE_2D'],
  ['modC', 12, 'TEXTURE_2D_ARRAY'], ['modN', 13, 'TEXTURE_2D_ARRAY'], ['modW', 14, 'TEXTURE_2D_ARRAY'], ['signs', 12, 'TEXTURE_2D'], ['posters', 13, 'TEXTURE_2D'], ['high', 15, 'TEXTURE_2D'], ['noise', 16, 'TEXTURE_2D'], ['art', 17, 'TEXTURE_2D_ARRAY']];
const UNIT = {tColour: 0, tShape: 1, tSky: 2, tShadow: 3, tGlow: 4, tMats: 5, tYears: 6, tLamps: 7, tLit: 8, tFronts: 9, tThings: 10, tCells: 11, tModule: 12, tModuleN: 13, tModuleW: 14, tSigns: 12, tPosters: 13, tHigh: 15, tNoise: 16, tArt: 17};
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
