// The worker: fetches the town's files and undoes what bits.py did. Everything arrives as plain typed arrays.
const KIND = {u8: Uint8Array, i8: Int8Array, u16: Uint16Array, i16: Int16Array, u32: Uint32Array, i32: Int32Array, f32: Float32Array};

async function inflate(buffer) {
  const s = new Blob([new Uint8Array(buffer, 4)]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
// Filters of bits.py: 0 as it is, 1 bytes sorted by weight, 2 that and differences down each column.
function unfilter(raw, at, kind, rows, cols, filter) {
  const T = KIND[kind], n = T.BYTES_PER_ELEMENT;
  if (!filter) return new T(raw.buffer.slice(raw.byteOffset + at, raw.byteOffset + at + rows * cols * n));
  if (n === 1 && filter === 1 && cols === 1) return new T(raw.buffer.slice(raw.byteOffset + at, raw.byteOffset + at + rows));
  const out = new T(rows * cols), bits = 8 * n;
  for (let c = 0; c < cols; ++c) {
    let sum = 0;
    for (let r = 0; r < rows; ++r) {
      let v = raw[at + r];
      if (n > 1) v |= raw[at + rows + r] << 8;
      if (n > 2) v |= raw[at + 2 * rows + r] << 16 | raw[at + 3 * rows + r] << 24;
      if (filter === 2) {
        v = v >>> 1 ^ -(v & 1);
        sum = bits === 32 ? sum + v | 0 : sum + v & (1 << bits) - 1;
        v = sum;
      }
      out[r * cols + c] = v;
    }
    at += rows * n;
  }
  return out;
}
async function open(buffer) {
  const b = new Uint8Array(buffer, 0, 4);
  if (b[0] !== 75 || b[1] !== 77 || b[2] !== 87) throw Error('not one of our files');
  const raw = await inflate(buffer), n = new DataView(raw.buffer).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))), out = {};
  for (const [name, kind, rows, cols, filter, at] of head.a) out[name] = unfilter(raw, 4 + n + at, kind, rows, cols, filter);
  delete head.a;
  return [out, head];
}
// Three corners the other way about, so that the last one leads; the side they face stays the same.
let lead = false;
function turned(ix) {
  if (lead) for (let i = 0; i + 2 < ix.length; i += 3) { const c = ix[i + 2]; ix[i + 2] = ix[i + 1]; ix[i + 1] = ix[i]; ix[i] = c; }
  return ix;
}
// Corners as the card wants them, 16 bytes each: place, material, shade, normal, year, uv. Indices count within the file.
function corners(a, k = '') {
  const g = n => a[k + n], n = g('m').length, out = new ArrayBuffer(n * 16);
  const w = new Int16Array(out), b = new Uint8Array(out), u = new Uint16Array(out), p = g('p'), m = g('m'), o = g('o'), q = g('n'), uv = g('u'), y = g('y');
  for (let i = 0; i < n; ++i) {
    const s = i * 8, t = i * 16;
    w[s] = p[3 * i]; w[s + 1] = p[3 * i + 1]; w[s + 2] = p[3 * i + 2];
    b[t + 6] = m[i]; b[t + 7] = o[i];
    b[t + 8] = q[3 * i]; b[t + 9] = q[3 * i + 1]; b[t + 10] = q[3 * i + 2]; b[t + 11] = y ? y[i] : 0;
    u[s + 6] = uv[2 * i]; u[s + 7] = uv[2 * i + 1];
  }
  const t = g('t'), head = g('head'), ix = new Uint32Array(t.length), rows = [];
  let v0 = 0, t0 = 0;
  for (let i = 0; i < head.length; i += 4) {
    const nv = head[i + 2], nt = head[i + 3];
    let top = 0;
    for (let j = 0; j < nt; ++j) {
      const v = top - t[t0 + j];
      ix[t0 + j] = v + v0;
      if (v === top) ++top;
    }
    rows.push([head[i], head[i + 1], t0, nt, g('err')[i / 4]]);
    v0 += nv; t0 += nt;
  }
  return {v: out, ix: turned(ix), rows};
}

// A picture of squares, cut into the layers of a texture. Its bytes are read back from a canvas, where nothing is blended.
async function pixels(buffer, type, limit = Infinity) {
  const im = await createImageBitmap(new Blob([buffer], {type}), {colorSpaceConversion: 'none', premultiplyAlpha: 'none'});
  const width = Math.min(limit, im.width), height = im.height * width / im.width;
  const c = new OffscreenCanvas(width, height), x = c.getContext('2d', {willReadFrequently: true});
  x.drawImage(im, 0, 0, width, height);
  const d = x.getImageData(0, 0, width, height);
  im.close();
  c.width = c.height = 1;                                       // a phone gives the canvas back only when told to
  return d;
}
function layers(list, size, cols, count) {
  const out = new Uint8Array(size * size * 4 * count);
  let k = 0;
  for (const d of list) {
    const per = cols * (d.height / size), w = d.width * 4, row = size * 4;
    for (let i = 0; i < per && k < count; ++i, ++k) {
      const x = i % cols * row, y = (i / cols | 0) * size;
      for (let r = 0; r < size; ++r) out.set(d.data.subarray((y + r) * w + x, (y + r) * w + x + row), (k * size + r) * row);
    }
  }
  return out;
}
let base = '', list = null;
async function get(name, told) {
  const e = list && list.files[name], r = await fetch(base + name + (e ? '?' + e[1] : ''));
  if (!r.ok) throw Error(name + ' ' + r.status);
  if (!told || !r.body) return r.arrayBuffer();
  const parts = [], g = r.body.getReader();
  let n = 0;
  for (;;) {
    const {done, value} = await g.read();
    if (done) break;
    parts.push(value); n += value.length;
    postMessage({told: value.length});
  }
  const all = new Uint8Array(n);
  n = 0;
  for (const p of parts) { all.set(p, n); n += p.length; }
  return all.buffer;
}
// Only the requested layers go to the card. Compressed pages stay in this worker across rooms.
const pages = new Map();
async function album(ids, kind) {
  const size = kind ? 256 : 512, row = size * 4, px = new Uint8Array(size * row * Math.max(1, ids.length));
  const groups = new Set(ids.map(i => i >> 3));
  await Promise.all([...groups].map(async g => {
    const name = 'r/a' + kind + '-' + g + '.webp';
    if (!pages.has(name)) pages.set(name, get(name).catch(e => { pages.delete(name); throw e; }));
    const d = await pixels(await pages.get(name), 'image/webp');
    ids.forEach((id, k) => {
      if (id >> 3 !== g) return;
      const p = (id % 4 + (id & 4) * size) * row;
      for (let y = 0; y < size; y++) {
        const at = p + y * 4 * row;
        px.set(d.data.subarray(at, at + row), (k * size + y) * row);
      }
    });
  }));
  return {size, count: Math.max(1, ids.length), px};
}
const JOBS = {
  async room({name, fine}) {
    const [a, head] = await open(await get(name));
    const [sheets, tiles, lamp, sky] = await Promise.all([album(head.pages[0], 0), album(head.pages[1], 1),
      pixels(a.light, 'image/webp', fine ? 1024 : 512), pixels(a.cube, 'image/webp')]);
    delete a.light; delete a.cube;
    let top = 0;
    for (let i = 0; i < a.index.length; i++) {
      const v = top - a.index[i];
      a.index[i] = v;
      if (v === top) top++;
    }
    turned(a.index);
    const images = {sheets, tiles, lamp: {size: lamp.width, px: new Uint8Array(lamp.data.buffer), count: 2},
      sky: {size: sky.width, px: new Uint8Array(sky.data.buffer), count: 12}};
    return [{a, head, images}, [...Object.values(a).map(x => x.buffer), ...Object.values(images).map(x => x.px.buffer)]];
  },
  async core({name}) {
    const [a, head] = await open(await get(name, true)), g = corners(a, 'v');
    const send = {};
    for (const k in a) if (k[0] !== 'v') send[k] = a[k];
    return [{a: send, head, g}, [g.v, g.ix.buffer, ...Object.values(send).map(v => v.buffer)]];
  },
  async model({name, told}) {
    const g = corners((await open(await get(name, told)))[0]);
    return [g, [g.v, g.ix.buffer]];
  },
  async plain({name, told}) {
    const [a, head] = await open(await get(name, told));
    return [{a, head}, [...new Set(Object.values(a).map(v => v.buffer))]];
  },
  async colours({names, size, cols, count, cut, told}) {
    const [a, ...d] = await Promise.all([cut?.length && size > 128 ? get('t/a.webp').then(b => pixels(b, 'image/webp')) : null,
      ...names.map(n => get(n, told).then(b => pixels(b, n.endsWith('jpg') ? 'image/jpeg' : 'image/webp')))]);
    count ||= d.reduce((n, e) => n + cols * (e.height / size), 0);
    const out = layers(d, size, cols, count);
    if (a) cut.forEach((l, i) => {                              // where paint takes, or where a leaf ends
      const f = 512 / size, x0 = i % 4 * 512, y0 = (i / 4 | 0) * 512;
      for (let y = 0; y < size; ++y) for (let x = 0; x < size; ++x)
        out[(l * size * size + y * size + x) * 4 + 3] = a.data[((y0 + y * f) * a.width + x0 + x * f) * 4];
    });
    return [{px: out, size, count}, [out.buffer]];
  },
  async sheet({name, half, limit}) {
    const d = await pixels(await get(name), 'image/webp', limit), h = half ? d.height / 2 : d.height, out = new Uint8Array(d.data.buffer.slice(0, d.width * h * 4));
    if (half) for (let i = 0, n = d.width * h; i < n; ++i) out[4 * i + 3] = d.data[(n + i) * 4];
    return [{px: out, w: d.width, h}, [out.buffer]];
  },
};
onmessage = async ({data}) => {
  if (data.base !== undefined) { base = data.base; return; }
  if (data.files) { list = data.files; lead = data.lead; return; }
  try {
    const [value, move] = await JOBS[data.job](data);
    postMessage({id: data.id, value}, move);
  } catch (e) { postMessage({id: data.id, fail: String(e && e.message || e)}); }
};
