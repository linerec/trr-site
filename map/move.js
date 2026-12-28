// Three ways to go about: over the map, in the air, on foot. One camera, turned by mouse, keys and fingers.
// Yaw 0 looks north and grows clockwise; pitch is up positive. Lengths in city units (1024 a block, 434 a metre).
import {EYE} from './walk.js?71fda620';
import {dot, norm} from './town.js?71fda620';

const S = 1024, M = 434, RAD = Math.PI / 180, SIZE = 512 * S;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
export const wrap = a => (a % 360 + 540) % 360 - 180;

export class Mover {
  constructor(el, stick) {
    this.el = el; this.stick = stick; this.mode = 'map'; this.walk = null;
    this.t = {x: 236 * S, y: 10 * M, z: -418 * S}; this.dist = 205 * M; this.yaw = -22; this.pitch = -15;    // over the map: what it turns round
    this.p = {x: 0, y: 0, z: 0};                                        // in the air and on foot: the eye, the soles
    this.v = [0, 0, 0]; this.fling = null; this.trip = null; this.keys = new Set(); this.fingers = new Map(); this.moved = 0;
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.listen();
  }
  land(x, z) { return this.room ? 0 : this.walk ? Math.max(this.walk.height(x, z), -300) : 0; }
  // ------------------------------------------------------------------------------------------------ the picture
  forward(yaw = this.yaw, pitch = this.pitch) {
    const cp = Math.cos(pitch * RAD), y = yaw * RAD;
    return [Math.sin(y) * cp, Math.sin(pitch * RAD), Math.cos(y) * cp];
  }
  eye() {
    if (this.mode === 'map') { const f = this.forward(); return [this.t.x - f[0] * this.dist, this.t.y - f[1] * this.dist, this.t.z - f[2] * this.dist]; }
    return [this.p.x, this.p.y + (this.mode === 'walk' ? EYE + (this.bob || 0) : 0), this.p.z];
  }
  view(w, h) {
    const eye = this.eye(), f = this.forward(), y = this.yaw * RAD, r = [Math.cos(y), 0, -Math.sin(y)];
    const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]].map(v => -v);
    const wide = w / h, fov = this.room ? this.room.fov || (wide < 1 ? 84 : 66) : this.mode === 'map' ? 42 : wide < 1 ? 74 : 62, t = 1 / Math.tan(fov * RAD / 2), px = t / wide;
    const over = this.over = eye[1] - this.land(eye[0], eye[2]);
    const zn = this.room ? 14 : this.mode === 'walk' ? 24 : clamp(over * .12, 40, 24000), zf = 2.6e6, a = -(zf + zn) / (zf - zn), b = -2 * zf * zn / (zf - zn);
    const m = new Float32Array([r[0] * px, u[0] * t, -f[0] * a, f[0], r[1] * px, u[1] * t, -f[1] * a, f[1], r[2] * px, u[2] * t, -f[2] * a, f[2], 0, 0, b, 0]);
    const back = new Float32Array([r[0] / px, r[1] / px, r[2] / px, 0, u[0] / t, u[1] / t, u[2] / t, 0, 0, 0, 0, 0, f[0], f[1], f[2], 1]);
    const plane = (s, k, n) => { const v = norm([0, 1, 2].map(i => n[i] * k * s + f[i])); return [...v, 0]; };
    const planes = [plane(1, px, r), plane(-1, px, r), plane(1, t, u), plane(-1, t, u), [...f, 0]];
    const high = clamp(over / (250 * M), 0, 1);
    // Shadows gather where one looks: ahead on the ground.
    const reach = this.mode === 'map' ? this.dist : clamp(over * 1.2, 7 * S, 40 * S), focus = [eye[0] + f[0] * reach, this.land(eye[0] + f[0] * reach, eye[2] + f[2] * reach), eye[2] + f[2] * reach];
    return this.last = {eye, m, back, planes, f, r, u, px, t, w, h, focus, over, focal: h * t / 2, reach: 1.35e6 + 1.1e6 * high, clear: 620000 + 4.2e6 * high * high};
  }
  // A spot on the screen (0..1) as a line from the eye, and the other way.
  line(x, y) {
    const v = this.last, a = (2 * x - 1) / v.px, b = (1 - 2 * y) / v.t;
    return norm([0, 1, 2].map(i => v.f[i] + v.r[i] * a + v.u[i] * b));
  }
  project(p) {
    const v = this.last, q = [p[0] - v.eye[0], p[1] - v.eye[1], p[2] - v.eye[2]], z = dot(q, v.f);
    return z < 100 ? null : [(dot(q, v.r) * v.px / z + 1) / 2, (1 - dot(q, v.u) * v.t / z) / 2, z];
  }
  onPlane(x, y, high = this.t.y) {
    const d = this.line(x, y), e = this.last.eye;
    if (d[1] > -.02) return null;
    const k = (high - e[1]) / d[1];
    return k > 0 && k < 6e6 ? [e[0] + d[0] * k, e[2] + d[2] * k] : null;
  }
  // ------------------------------------------------------------------------------------------------ fingers, mouse, keys
  listen() {
    const el = this.el, at = e => { const r = el.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('pointerdown', e => {
      el.setPointerCapture(e.pointerId);
      const [x, y] = at(e);
      this.fingers.set(e.pointerId, {x, y, x0: x, y0: y, time: performance.now(), button: e.button, touch: e.pointerType !== 'mouse', grab: null});
      this.fling = null; this.trip = this.trip && this.trip.firm ? this.trip : null;
      for (const f of this.fingers.values()) f.grab = null;
      this.pair = null; this.moved = performance.now();
      el.focus({preventScroll: true});
    });
    el.addEventListener('pointermove', e => {
      const f = this.fingers.get(e.pointerId);
      if (!f) return;
      const [x, y] = at(e), dx = x - f.x, dy = y - f.y;
      f.x = x; f.y = y; f.gone = (f.gone || 0) + Math.hypot(dx * el.clientWidth, dy * el.clientHeight);
      if (this.trip) return;
      this.moved = performance.now();
      if (this.mode === 'map') this.drag(f, dx, dy, e); else if (this.fingers.size === 1 || f.touch) this.look(dx, dy, f.touch);
    });
    const up = e => {
      const f = this.fingers.get(e.pointerId);
      this.fingers.delete(e.pointerId);
      for (const g of this.fingers.values()) g.grab = null;
      this.pair = null;
      if (!f || e.type === 'pointercancel') return;
      if ((f.gone || 0) < 9 && performance.now() - f.time < 500 && f.button === 0) this.tap?.(f.x, f.y);
      else if (this.mode === 'map' && f.pace && performance.now() - f.last < 60 && !this.fingers.size && !this.still) this.fling = f.pace;
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => {
      e.preventDefault();
      if (this.trip) return;
      this.moved = performance.now();
      const [x, y] = at(e), k = Math.exp(clamp(e.deltaY * (e.deltaMode ? 24 : 1), -240, 240) * (e.ctrlKey ? .008 : .0016));
      if (this.mode === 'map') this.zoom(k, x, y); else { this.pace = clamp((this.pace || 1) / k, .25, 6); }
    }, {passive: false});
    const typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'range';
    addEventListener('keydown', e => {
      if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^(Key[WASDQERF]|Arrow|Shift|Space|Equal|Minus|Page)/.test(e.code) && !(e.target.type === 'range')) { this.keys.add(e.code); this.moved = performance.now(); if (/Arrow|Space|Page/.test(e.code)) e.preventDefault(); }
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.fingers.clear(); });
  }
  look(dx, dy, touch) {
    const v = this.last, k = touch ? 1.25 : 1;
    this.yaw = wrap(this.yaw + dx * 2 / v.px / RAD * k * .8); this.pitch = clamp(this.pitch - dy * 2 / v.t / RAD * k * .8, -88, 88);
  }
  drag(f, dx, dy, e) {
    const all = [...this.fingers.values()];
    if (all.length >= 2) {                                              // two fingers: size, turn, and tilt when both go up or down
      const [a, b] = all, w = this.el.clientWidth, h = this.el.clientHeight, px = (a.x + b.x) / 2, py = (a.y + b.y) / 2;
      const vx = (b.x - a.x) * w, vy = (b.y - a.y) * h, l = Math.hypot(vx, vy), turn = Math.atan2(vy, vx);
      if (this.pair) {
        const q = this.pair, dt = wrap((turn - q.turn) / RAD);
        q.sum += dt; q.scale *= l / q.l; q.up += (py - q.py) * h;
        if (!q.way && Math.abs(q.up) > 16 && Math.abs(q.sum) < 5 && Math.abs(Math.log(q.scale)) < .1 && Math.abs(vy) < Math.abs(vx) * 1.2) q.way = 'tilt';
        if (!q.way && (Math.abs(q.sum) > 7 || Math.abs(Math.log(q.scale)) > .07)) q.way = 'zoom';
        if (q.way === 'tilt') this.tilt((py - q.py) * h * .22);
        else if (q.way === 'zoom') {
          const g = this.onPlane(q.px, q.py);
          this.dist = clamp(this.dist * q.l / l, 34 * M, 1900 * M);
          this.yaw = wrap(this.yaw - dt);
          this.view(this.last.w, this.last.h);
          const n = this.onPlane(px, py);
          if (g && n) this.pan(g[0] - n[0], g[1] - n[1]);
        }
        q.px = px; q.py = py; q.l = l; q.turn = turn;
      } else this.pair = {px, py, l, turn, sum: 0, scale: 1, up: 0};
      return;
    }
    if (f.button === 2 || f.button === 1 || e.shiftKey || e.ctrlKey) { this.yaw = wrap(this.yaw + dx * 170); this.tilt(dy * 90); return; }
    // The spot that was taken stays under the finger.
    f.grab ||= this.onPlane(f.x - dx, f.y - dy);
    const n = f.grab && this.onPlane(f.x, Math.max(f.y, this.sky()));
    if (n) {
      const ax = clamp(f.grab[0] - n[0], -this.dist * .4, this.dist * .4), az = clamp(f.grab[1] - n[1], -this.dist * .4, this.dist * .4), now = performance.now(), dt = Math.max(8, now - (f.last || now - 16));
      this.pan(ax, az);
      f.pace = [.7 * (f.pace?.[0] || 0) + .3 * ax / dt, .7 * (f.pace?.[1] || 0) + .3 * az / dt]; f.last = now;
      this.view(this.last.w, this.last.h);
    }
  }
  sky() { const v = this.last; return .5 - Math.tan((-this.pitch - 6) * RAD) * v.t / 2; }      // as high as a finger can still hold the ground
  tilt(d) { this.pitch = clamp(this.pitch - d, -89, -9); }
  pan(dx, dz) {
    this.t.x = clamp(this.t.x + dx, -120 * S, SIZE + 120 * S); this.t.z = clamp(this.t.z + dz, -610 * S, SIZE + 120 * S);
  }
  zoom(k, x = .5, y = .5) {
    const g = this.onPlane(x, y), d = clamp(this.dist * k, 34 * M, 1900 * M), r = d / this.dist;
    this.dist = d;
    if (g && r !== 1) this.pan((g[0] - this.t.x) * (1 - r), (g[1] - this.t.z) * (1 - r));
  }
  // ------------------------------------------------------------------------------------------------ time goes on
  tick(dt) {
    const k = c => this.keys.has(c) ? 1 : 0, go = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown'), side = k('KeyD') - k('KeyA'), turn = k('ArrowRight') - k('ArrowLeft'), up = k('KeyE') + k('Space') + k('PageUp') - k('KeyQ') - k('PageDown');
    const fast = k('ShiftLeft') || k('ShiftRight'), s = this.stick;
    let busy = this.fingers.size > 0 || go || side || turn || up || s.x || s.y || s.up;
    if (this.trip) { this.travel(dt); return true; }
    const y = this.yaw * RAD, fx = Math.sin(y), fz = Math.cos(y);
    if (this.mode === 'map') {
      const v = this.dist * .8 * dt * (fast ? 2 : 1);
      if (go || side) this.pan((fx * go + fz * side) * v, (fz * go - fx * side) * v);
      if (turn) this.yaw = wrap(this.yaw + turn * 70 * dt);
      if (up || k('Equal') || k('Minus')) this.zoom(Math.exp((up + k('Minus') - k('Equal')) * 1.4 * dt));
      if (this.fling) {
        this.pan(this.fling[0] * dt * 1000, this.fling[1] * dt * 1000);
        const f = Math.exp(-4.2 * dt);
        this.fling = this.fling.map(q => q * f);
        if (Math.hypot(...this.fling) * 1000 < this.dist * .004) this.fling = null; else busy = 1;
      }
      const high = this.land(this.t.x, this.t.z), d = high - this.t.y;
      if (Math.abs(d) > 4 && !this.fingers.size) { this.t.y += d * Math.min(1, dt * 3); busy = 1; }
      return !!busy;
    }
    if (turn) this.yaw = wrap(this.yaw + turn * 75 * dt);
    const f = this.mode === 'fly' ? this.forward() : [fx, 0, fz];
    let a = go - s.y, b = side + s.x;
    const l = Math.hypot(a, b);
    if (l > 1) { a /= l; b /= l; }
    if (this.mode === 'fly') {
      const v = (this.room ? 4.6 * M : clamp(this.over * .9, 16 * M, 260 * M)) * (fast ? 2.6 : 1) * (this.pace || 1);
      const want = [(f[0] * a + fz * b) * v, (f[1] * a) * v + (up + s.up) * v * .7, (f[2] * a - fx * b) * v], q = 1 - Math.exp(-dt * 5);
      for (let i = 0; i < 3; ++i) this.v[i] += (want[i] - this.v[i]) * q;
      const p = this.p;
      p.x = clamp(p.x + this.v[0] * dt, -260 * S, SIZE + 260 * S); p.y += this.v[1] * dt; p.z = clamp(p.z + this.v[2] * dt, -700 * S, SIZE + 260 * S);
      if (!this.room) p.y = clamp(p.y, this.land(p.x, p.z) + 1.4 * M, 1500 * M);
      return !!busy || Math.hypot(...this.v) > 60;
    }
    const v = (this.room ? fast ? 5 : 2.25 : fast ? 10.5 : 4.8) * M * clamp(this.pace || 1, .4, 2), want = [(f[0] * a + fz * b) * v, 0, (f[2] * a - fx * b) * v], q = 1 - Math.exp(-dt * 11);
    this.v[0] += (want[0] - this.v[0]) * q; this.v[2] += (want[2] - this.v[2]) * q;
    const pace = Math.hypot(this.v[0], this.v[2]);
    if (pace > 20 && (this.room || this.walk)) {
      const o = {...this.p};
      (this.room || this.walk).step(this.p, this.v[0] * dt, this.v[2] * dt);
      this.high = (this.high ?? o.y) + (this.p.y - (this.high ?? o.y));
      const gone = Math.hypot(this.p.x - o.x, this.p.z - o.z);
      this.stride = (this.stride || 0) + gone;
      this.soft = (this.soft || 0) + o.y - this.p.y;                    // kerbs and stairs come softly
    }
    this.soft = (this.soft || 0) * Math.exp(-dt * 12);
    this.bob = this.soft + (this.still ? 0 : Math.sin(this.stride / 330 * Math.PI) * 9 * Math.min(1, pace / (3 * M)));
    return !!busy || pace > 20 || Math.abs(this.soft) > 2;
  }
  // ------------------------------------------------------------------------------------------------ journeys
  pose() {                                                              // wherever we are, as a view over the map
    if (this.mode === 'map') return {x: this.t.x, y: this.t.y, z: this.t.z, dist: this.dist, yaw: this.yaw, pitch: this.pitch};
    const e = this.eye(), d = this.mode === 'walk' ? 14 * M : clamp(this.over * 1.4, 20 * M, 600 * M), f = this.forward();
    return {x: e[0] + f[0] * d, y: e[1] + f[1] * d, z: e[2] + f[2] * d, dist: d, yaw: this.yaw, pitch: this.pitch};
  }
  fly(to, then, firm = false) {
    const a = this.pose(), b = {...a, ...to}, far = Math.hypot(b.x - a.x, b.z - a.z);
    b.yaw = a.yaw + wrap(b.yaw - a.yaw);
    this.mode = 'map'; this.fling = null; this.v = [0, 0, 0]; this.bob = 0;
    Object.assign(this.t, {x: a.x, y: a.y, z: a.z}); this.dist = a.dist; this.pitch = a.pitch;
    const hop = Math.max(0, far * .55 - Math.max(a.dist, b.dist));
    this.trip = {a, b, t: 0, hop, long: this.still ? .01 : clamp(.9 + Math.sqrt(far / (60 * S)) * .75 + Math.abs(Math.log(b.dist / a.dist)) * .25, .9, 4.2), then, firm};
  }
  travel(dt) {
    const q = this.trip;
    q.t = Math.min(1, q.t + dt / q.long);
    const e = ease(q.t), mix = (u, v) => u + (v - u) * e, {a, b} = q;
    this.t.x = mix(a.x, b.x); this.t.y = mix(a.y, b.y); this.t.z = mix(a.z, b.z);
    this.yaw = wrap(mix(a.yaw, b.yaw)); this.pitch = mix(a.pitch, b.pitch) - q.hop / (q.hop + 200 * S) * 18 * Math.sin(Math.PI * e);
    this.pitch = Math.max(this.pitch, -89);
    this.dist = Math.exp(mix(Math.log(a.dist), Math.log(b.dist))) + q.hop * Math.sin(Math.PI * e) ** 1.5;
    if (q.t >= 1) { this.trip = null; q.then?.(); }
  }
  // Another way of moving from the same spot.
  go(mode, spot) {
    if (mode === this.mode && !spot && !this.trip) return;
    if (mode === 'map') {
      const p = this.pose(), y = this.land(p.x, p.z);
      return this.fly({y, dist: Math.max(p.dist, 150 * M), pitch: Math.min(this.pitch, -32)});
    }
    if (mode === 'fly') {
      if (this.mode === 'walk') { this.set('fly', {x: this.p.x, y: this.p.y + EYE, z: this.p.z}); this.v[1] = 26 * M; return; }
      const e = this.eye();
      return this.set('fly', {x: e[0], y: e[1], z: e[2]});
    }
    // On foot one stands a little before what one looked at, and looks at it still.
    const p = this.pose(), yaw = spot?.yaw ?? this.yaw, f = this.forward(yaw, 0), back = this.mode === 'map' ? clamp(p.dist * .3, 7 * M, 46 * M) : 0;
    const q = spot || this.walk.spot(p.x - f[0] * back, p.z - f[2] * back, p.y, f);
    this.fly({x: q.x + f[0] * 6 * M, y: q.y + EYE, z: q.z + f[2] * 6 * M, dist: 6 * M, yaw, pitch: 0}, () => { this.pitch = 0; this.set('walk', q); });
  }
  set(mode, p) { this.mode = mode; this.trip = null; this.v = [0, 0, 0]; this.p = {x: p.x, y: p.y, z: p.z}; this.bob = this.soft = 0; this.turned?.(mode); }
}
