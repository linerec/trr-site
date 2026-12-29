// The page: loads the town from coarse to fine, keeps the clock, and ties the signs and dials to it.
import {Town, TOP} from './town.js?ebf51274';
import {Mover, wrap} from './move.js?ebf51274';
import {Walk, EYE} from './walk.js?ebf51274';
import {sky as skyAt} from './time.js?ebf51274';

// Two languages, by the page's own; data-edition="site": the public page (tools: web/site.py), without rooms, news and notes for us.
const site = document.body.dataset.edition === 'site', korean = document.documentElement.lang === 'ko', say = (ko, en) => korean ? ko : en;
const HOME = location.origin + location.pathname;
const S = 1024, M = 434, $ = id => document.getElementById(id), body = document.body, touch = matchMedia('(pointer:coarse)').matches;
const saved = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('kingsmere.' + k)); localStorage.setItem('kingsmere.' + k, JSON.stringify(v)); } catch { return null; } };
const asked = new URLSearchParams(location.search);             // for tests: ?level=2&still, ?lean=1
// A phone gives a page little memory and ends it without a word when it takes more: smaller pictures, fewer hands, and if the last
// visit broke off while loading, the plainest form of everything.
const lean = asked.has('lean') ? asked.get('lean') === '1' : touch, broke = lean && saved('loading') === 1;

// ---------------------------------------------------------------------------------------------------- fetching
const crew = [], calls = new Map();
let calling = 0, got = 0, due = 3e6;
function hire(n) {
  for (let i = 0; i < n; ++i) {
    const w = new Worker(new URL('unpack.js?ebf51274', import.meta.url));
    w.postMessage({base: new URL('.', import.meta.url).href});
    w.busy = 0;
    w.onmessage = ({data}) => {
      if (data.told) { got += data.told; return progress(); }
      const c = calls.get(data.id);
      calls.delete(data.id); --w.busy;
      if (data.fail) c.no(Error(data.fail)); else c.yes(data.value);
    };
    crew.push(w);
  }
}
const ask = (job, rest = {}) => new Promise((yes, no) => {
  const w = job === 'room' ? crew[0] : crew.reduce((a, b) => b.busy < a.busy ? b : a), id = ++calling;
  ++w.busy;
  calls.set(id, {yes, no});
  w.postMessage({id, job, ...rest});
});
function progress() {
  const k = Math.min(1, got / due);
  $('bar').firstElementChild.style.width = k * 100 + '%';
  $('load').textContent = `${say('도시를 불러옵니다', 'Loading the town')} ${(got / 1e6).toFixed(1)} / ${(due / 1e6).toFixed(1)} MB`;
}

// ---------------------------------------------------------------------------------------------------- state
const stick = {x: 0, y: 0, up: 0}, canvas = $('town');
let town, walk = null, list, guide = {places: [], streets: []}, hour = 16.5, year = 1000, past = 0, playing = false;
const move = new Mover(canvas, stick);
// The history slider: the first half for seven centuries, the rest for the last two.
const YEARS = [[0, 1080], [160, 1250], [300, 1700], [420, 1800], [620, 1870], [800, 1930], [1000, 1997]];
const yearAt = v => { for (let i = 1; i < YEARS.length; ++i) if (v <= YEARS[i][0]) { const [a, y] = YEARS[i - 1], [b, z] = YEARS[i]; return Math.round(y + (z - y) * (v - a) / (b - a)); } return 1997; };
const sliderAt = y => { for (let i = 1; i < YEARS.length; ++i) if (y <= YEARS[i][1]) { const [a, u] = YEARS[i - 1], [b, z] = YEARS[i]; return a + (b - a) * (y - u) / (z - u); } return 1000; };
const clock = h => { const m = Math.round(h * 60) % 1440, a = m / 60 | 0; const at = (a % 12 || 12) + ':' + String(m % 60).padStart(2, '0'); return korean ? (a < 12 ? '오전 ' : '오후 ') + at : at + (a < 12 ? ' am' : ' pm'); };

function setHour(h, quiet) {
  hour = h;
  $('hourout').textContent = clock(h);
  if (!quiet) $('hour').value = h;
  body.classList.toggle('night', skyAt(h % 24).night > .5);
  touched();
}
function setYear(v, quiet) {
  year = v;
  const y = yearAt(v), now = v >= 1000;
  $('yearout').textContent = say(y + '년', y);
  if (!quiet) $('year').value = v;
  turned = performance.now();
  if (town?.a) { town.history(now ? null : y, now ? 0 : 1); if (walk) walk.now = town.year; }
  touched();
}

// ---------------------------------------------------------------------------------------------------- the address of a view
// letters, digits and hyphens only: way, then numbers to base 36.
const pack = n => Math.max(0, Math.round(n)).toString(36);
let stage, starting;
const inside = () => stage?.room;
function loader() {
  return Promise.reject(Error("the open air only"));
}
$('stage').onclick = async () => {
  if (!$('rooms').hidden) return sheet(null);
  try {
    const s = await loader();
    await s.directory();
    sheet('rooms');
    $('destinations').querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest'});
  } catch (e) { console.error(e); toast(say('목록을 불러오지 못했습니다', 'The list could not be loaded')); }
};
function backToTown() { if (inside() || stage?.busy) stage.leave(); }
function point(x, y) {
  const ray = move.line(x, y);
  return inside() ? stage.gpu.pick(x, y, ray) : walk?.ray(move.last.eye, ray);
}
function address() {
  if (inside()) return stage.address(hour);
  const e = move.mode === 'map' ? [move.t.x, move.t.y, move.t.z] : [move.p.x, move.p.y, move.p.z], y = yearAt(year);
  return [move.mode[0], pack((e[0] / S + 300) * 20), pack((e[2] / S + 300) * 20), pack((e[1] + 4000) / 8), pack(wrap(move.yaw) + 180), pack(move.pitch + 90), pack(move.mode === 'map' ? move.dist / M : 0), pack(hour * 60), ...(year < 1000 ? [y] : [])].join('-');
}
const named = h => { const p = guide.places.find(p => p[1] === h); if (p) { visit(p); touched(); } return !!p; };           // #home and the like: a place by its name
function follow(h) {
  if (/^[a-z-]{3,}$/.test(h) && named(h)) return true;
  const q = h.replace(/^#/, '').split('-');
  if (q[0] === 'r' && q.length === 12 && /^[fw]$/.test(q[2]) && /^[a-z0-9_]+$/i.test(q[1]) && q.slice(3).every(v => /^[0-9a-z]{1,5}$/.test(v))) {
    loader().then(s => s.follow(q));
    return true;
  }
  if (q.length < 8 || !/^[mfw]$/.test(q[0])) return false;
  const [x, z, y, yaw, pitch, d, min] = q.slice(1, 8).map(v => parseInt(v, 36));
  if ([x, z, y, yaw, pitch, d, min].some(v => !Number.isFinite(v))) return false;
  backToTown();
  const p = {x: (x / 20 - 300) * S, z: (z / 20 - 300) * S, y: y * 8 - 4000};
  move.trip = null; move.yaw = wrap(yaw - 180); move.pitch = pitch - 90;
  if (q[0] === 'm') { move.mode = 'map'; Object.assign(move.t, p); move.dist = Math.min(1900, Math.max(34, d)) * M; } else { move.mode = q[0] === 'f' ? 'fly' : 'walk'; move.p = p; }
  setHour(Math.min(24, min / 60)); setYear(q[8] ? sliderAt(+q[8]) : 1000);
  shown(move.mode);
  return true;
}
let mine = '', last = 0;
const touched = () => { last = performance.now(); };
function keepAddress() {
  if (!firstAt || stage?.busy || !last || performance.now() - last < 900 || move.trip) return;
  last = 0;
  const h = address();
  if (h !== mine) { mine = h; try { location.replace('#' + h); } catch { /* some frames forbid it */ } }
}
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h && h !== mine) { mine = h; follow(h); } });

// ---------------------------------------------------------------------------------------------------- where am I
const SIDES = korean ? ['북', '북동', '동', '남동', '남', '남서', '서', '북서'] : ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const facing = () => SIDES[Math.round(((move.yaw % 360) + 360) % 360 / 45) % 8] + say('쪽', '');
function away(line, u, v) {
  let best = 1e9, spot = null;
  for (const part of line) for (let i = 1; i < part.length; ++i) {
    const [ax, az] = part[i - 1], [bx, bz] = part[i], ex = bx - ax, ez = bz - az, t = Math.min(1, Math.max(0, ((u - ax) * ex + (v - az) * ez) / (ex * ex + ez * ez || 1))), d = Math.hypot(u - ax - ex * t, v - az - ez * t);
    if (d < best) { best = d; spot = [ax + ex * t, az + ez * t]; }
  }
  return [best, spot];
}
function here() {
  if (inside()) return {name: stage.room.title, ward: stage.room.group};
  const e = move.mode === 'map' ? move.t : move.p, u = e.x / S, v = e.z / S;
  let name = '', d0 = move.mode === 'map' ? 22 : 9;
  const sight = guide.places.filter(p => p[0] !== 'quarter').map(p => [Math.hypot(p[4] - u, p[5] - v), p]).sort((a, b) => a[0] - b[0])[0];
  if (sight && sight[0] < Math.max(move.mode === 'map' ? 9 : 12, sight[1][9] * (move.mode === 'map' ? .07 : .2))) name = sight[1][2];
  else for (const s of guide.streets) { const [d] = away(s[3], u, v); if (d < d0) { d0 = d; name = s[0]; } }
  const q = guide.places.filter(p => p[0] === 'quarter').map(p => [Math.hypot(p[4] - u, p[5] - v), p]).sort((a, b) => a[0] - b[0])[0];
  const ward = q && q[0] < 75 ? q[1][2] : '';
  return {name: name || ward || 'Kingsmere', ward: name ? ward : '', u, v};
}
let signAt = 0;
function sign(now) {
  if (now - signAt < 400) return;
  signAt = now;
  const h = here();
  if ($('where').textContent !== h.name) $('where').textContent = h.name;
  if ($('ward').textContent !== h.ward) $('ward').textContent = h.ward;
  const a = -move.yaw;
  $('north').firstElementChild.style.rotate = a + 'deg';
  $('north').dataset.up = Math.abs(a) < 3 ? 1 : 0;
}
function tell(p) {                                              // one line that says where, for people and for us
  if (inside()) {
    const [x,y,z,a,b] = stage.view().map(v => v.toFixed(2));
    return `${stage.room.title} · x ${x}, y ${y}, z ${z} m · ${say('방향', 'heading')} ${a}° · ${say('기울기', 'tilt')} ${b}° · ${clock(hour)} · ${move.mode === 'fly' ? say('비행', 'flying') : say('걷기', 'walking')}\n${HOME}#${p?.a || address()}`;
  }
  const h = p || {...here(), y: move.eye()[1], a: address()}, y = walk ? walk.height(h.u * S, h.v * S) : 0;
  const way = move.mode === 'map' ? say('지도', 'map') : move.mode === 'fly' ? say('비행', 'flying') : say('걷기', 'walking');
  if (site) return HOME + '#' + h.a;
  return `Kingsmere, ${h.name}${h.ward ? ' (' + h.ward + ')' : ''}: u ${h.u.toFixed(1)}, v ${h.v.toFixed(1)}, ${say('땅에서', 'above ground')} ${Math.max(0, (h.y - y) / M).toFixed(1)} m, ${facing()}, ${clock(hour)}${year < 1000 ? ', ' + say(yearAt(year) + '년', yearAt(year)) : ''}, ${way}\n${HOME}#${h.a}`;
}
async function copy(text, said) {
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch {
    const t = document.createElement('textarea');
    t.value = text; t.style.cssText = 'position:fixed;opacity:0'; body.append(t); t.select();
    try { ok = document.execCommand('copy'); } catch { /* below */ }
    t.remove();
  }
  toast(ok ? said : say('복사하지 못했습니다. 주소창의 주소를 써 주세요.', 'It could not be copied. Please take the address from the address bar.'));
}
let toastEnd;
function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastEnd); toastEnd = setTimeout(() => e.classList.remove('on'), 2600); }
let hintEnd;
function hint(t, ms = 5200) { const e = $('hint'); if (t && (inside() || !$('rooms').hidden)) return; if (t && !($('find').hidden && $('news').hidden)) return; e.textContent = t; e.hidden = !t; clearTimeout(hintEnd); if (t) hintEnd = setTimeout(() => { e.hidden = true; }, ms); }

// ---------------------------------------------------------------------------------------------------- pins
let pins = !site && saved('pins') || [], placing = null, db = null;
async function openDb() {                                       // a private table of the page, if this view has one: then Claude can read the pins too
  try { db = await window.claude?.use?.('db'); } catch { db = null; }
  if (!db) return;
  try {
    const r = await db.collection('pins').get(), far = r.docs.map(d => ({id: d.id, ...d.data()}));
    const known = new Set(far.map(p => p.id));
    for (const p of pins) if (!known.has(p.id) && !p.sent) { const {id, ...rest} = p; await db.doc('pins/' + id).set({...rest, sent: 1}); far.push({...p, sent: 1}); }
    if (!r.metadata?.fromCache || far.length) { pins = far; keepPins(); }
  } catch { db = null; }
}
function keepPins() { saved('pins', pins); drawPins(); }
function drawPins() {
  $('pins').replaceChildren(...pins.map(p => { const b = document.createElement('button'); b.setAttribute('aria-label', '핀: ' + (p.note || p.name)); b.dataset.id = p.id; b.onclick = () => openPin(b, p); return b; }));
  $('pinhead').hidden = !pins.length;
  $('pinlist').replaceChildren(...pins.map(p => {
    const d = document.createElement('div'), t = document.createElement('p'), act = (n, f) => { const b = document.createElement('button'); b.textContent = n; b.onclick = f; return b; };
    t.textContent = (p.note || '메모 없음') + ' · ' + p.name;
    d.append(t, act('가기', () => { sheet(null); follow(p.a); touched(); }), act('복사', () => copy(line(p), '핀을 복사했습니다')), act('삭제', () => remove(p)));
    return d;
  }));
}
const line = p => p.line || `[핀] ${p.note || '메모 없음'}\n${tell(p)}`;
function remove(p) { pins = pins.filter(q => q.id !== p.id); keepPins(); db?.doc('pins/' + p.id).delete().catch(() => {}); }
function openPin(b, p) {
  const open = b.querySelector('span');
  $('pins').querySelectorAll('span').forEach(s => s.remove());
  if (open) return;
  const s = document.createElement('span');
  s.textContent = p.note || p.name;
  b.append(s);
  copy(line(p), '핀을 복사했습니다');
}
function placePin(on) {
  $('toast').classList.remove('on');
  $('cross').style.left = $('cross').style.top = '50%';
  placing = on ? {} : null;
  $('cross').hidden = !on; $('note').hidden = !on;
  if (!on) return;
  $('text').value = saved('draft') || '';
  hint(move.mode === 'map' ? '화면을 움직여 십자를 맞추거나, 원하는 곳을 누르세요' : '십자가 가리키는 곳에 꽂힙니다');
}
$('pin').onclick = () => placePin(!placing);
$('drop').onclick = () => placePin(false);
$('text').oninput = () => saved('draft', $('text').value);
$('note').onsubmit = e => {
  e.preventDefault();
  const at = placing.at || point(.5, .5) || (inside() ? null : [move.t.x, move.t.y, move.t.z]);
  if (!at) return toast('핀을 꽂을 곳을 골라 주세요');
  const keep = {x: move.t.x, z: move.t.z}, u = at[0] / S, w = at[2] / S;
  Object.assign(move.t, {x: at[0], z: at[2]});
  const mode = move.mode, h = (move.mode = 'map', here());
  move.mode = mode; Object.assign(move.t, keep);
  const p = {id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), note: $('text').value.trim(), name: h.name, ward: h.ward, u: +u.toFixed(2), v: +w.toFixed(2), y: Math.round(at[1]), a: address(), when: new Date().toISOString()};
  if (inside()) { p.room = stage.room.id; p.at = at; }
  p.line = line(p);                                             // as it was then: hour, year and way of looking
  pins.push(p);
  saved('draft', '');
  keepPins(); placePin(false);
  copy(line(p), '핀을 꽂고 복사했습니다');
  if (db) { const {id, ...rest} = p; db.doc('pins/' + id).set({...rest, sent: 1}).then(() => { p.sent = 1; saved('pins', pins); }).catch(() => {}); }
};
$('link').onclick = () => copy(tell(), say('이 자리의 주소를 복사했습니다', 'Copied the address of this view'));
// A name on the picture is a way there: press it. (The names take no presses themselves, so the ground under them can still be dragged.)
function tagAt(x, y) {
  if (placing || inside()) return null;
  const slack = touch ? 12 : 4;
  let best = null, near = 1e9;
  for (const t of tags) if (t.on) {
    const r = t.e.getBoundingClientRect(), dx = Math.max(r.left - x, x - r.right, 0), dy = Math.max(r.top - y, y - r.bottom - 8, 0), d = Math.hypot(dx, dy);
    if (d <= slack && d < near) { near = d; best = t; }
  }
  return best;
}
canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !e.buttons) canvas.style.cursor = tagAt(e.clientX, e.clientY) ? 'pointer' : ''; });
let lastTap = [0, 0, 0];
move.tap = (x, y) => {
  sheet(null);
  const r = canvas.getBoundingClientRect(), px = r.left + x * r.width, py = r.top + y * r.height, t = tagAt(px, py), now = performance.now();
  const twice = now - lastTap[0] < 420 && Math.hypot(px - lastTap[1], py - lastTap[2]) < 28;
  lastTap = [twice || t ? 0 : now, px, py];
  if (t) { canvas.style.cursor = ''; t.go(); return; }
  if (twice && !placing && !inside() && move.mode === 'map') {                   // two presses on a spot: there
    const at = point(x, y);
    if (at) { hint(''); move.fly({x: at.x ?? at[0], y: at.y ?? at[1], z: at.z ?? at[2], dist: Math.max(60 * M, move.dist * .4)}); touched(); return; }
  }
  if (placing) { const at = point(x, y); if (at) { placing.at = at; const c = $('cross'); c.style.left = x * 100 + '%'; c.style.top = y * 100 + '%'; } }
  $('pins').querySelectorAll('span').forEach(s => s.remove());
};

// ---------------------------------------------------------------------------------------------------- signs on the map
let tags = [];
function makeTags() {
  const out = [];
  for (const p of guide.places) { const [kind, id, name, , u, v, over, , , , since] = p; out.push({go: () => visit(p), name, kind, since, home: id === 'home', p: [u * S, (over + (kind === 'sight' || kind === 'country' ? 16 : 6)) * M, v * S], w: kind === 'quarter' ? 3 : 2}); }
  for (const s of guide.streets) { const [name, since, , line] = s; for (const part of line.slice(0, 2)) if (part.length > 1) { const m = part[part.length >> 1]; out.push({go: () => street(s), name, kind: 'street', since, p: [m[0] * S, 500, m[1] * S], w: 1}); } }
  out.push({go: wholeTown, name: 'KINGSMERE', kind: 'town', p: [236 * S, 95 * M, 250 * S], w: 3});              // seen from the hills
  tags = out.map(t => { const e = document.createElement('span'); e.textContent = t.name; e.className = t.kind; e.hidden = true; $('labels').append(e); return {...t, e, on: false}; });
}
function drawTags() {
  const now = yearAt(year), show = !inside() && move.mode !== 'walk', w = canvas.clientWidth, h = canvas.clientHeight, roof = Math.max(.09, ($('ways').getBoundingClientRect().bottom + 24) / h), taken = [], far = move.over / M;
  for (const t of tags) {
    let on = false, x, y;
    if (show && far > 25 && !(t.since > now)) {
      const q = move.project(t.p);
      if (q && q[0] > 0 && q[0] < 1 && q[1] > roof && q[1] < .9) {
        const m = q[2] / M;
        const fits = t.kind === 'town' ? m > 1050 : t.home ? m < 3200 : t.kind === 'country' ? m < 1100 && far < 900 : t.kind === 'quarter' ? far > 230 && m < 1900 : t.kind === 'street' ? m < 330 && far < 330 : m < (far > 230 ? 640 : 520) && far < 700;
        if (fits) {
          x = q[0] * w; y = q[1] * h;
          const half = t.name.length * (t.kind === 'quarter' ? 4.9 : 3.7) + 8, high = t.kind === 'quarter' ? 24 : 20;
          if (!taken.some(k => Math.abs(k[0] - x) < k[2] + half && Math.abs(k[1] - y) < high + 4) && taken.length < (w < 700 ? 12 : 26)) { taken.push([x, y, half]); on = true; }
        }
      }
    }
    if (on !== t.on) { t.e.hidden = !on; t.on = on; }
    if (on) t.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
  }
  for (const b of $('pins').children) {
    const p = pins.find(q => q.id === b.dataset.id), q = p && p.room === stage?.room?.id && move.project(p.at || [p.u * S, p.y, p.v * S]);
    b.style.display = q && q[0] > -.1 && q[0] < 1.1 && q[1] > -.1 && q[1] < 1.1 ? '' : 'none';
    if (q) b.style.transform = `translate(${(q[0] * w).toFixed(1)}px,${(q[1] * h).toFixed(1)}px)`;
  }
}

// ---------------------------------------------------------------------------------------------------- sheets
function sheet(name) {
  if (name) hint('');
  for (const n of ['find', 'news', 'rooms', 'layers']) $(n).hidden = n !== name;
  $('stage').setAttribute('aria-expanded', name === 'rooms');
  $('design').setAttribute('aria-expanded', name === 'layers');
  $('sign').setAttribute('aria-expanded', name === 'find'); $('newsbtn').setAttribute('aria-expanded', name === 'news');
}
$('sign').onclick = async () => {
  const open = $('find').hidden;
  sheet(open ? 'find' : null);
  if (!open) return;
  search(''); $('q').value = '';
  if (!touch) $('q').focus();
  if (!$('stage').hidden && !stage?.index) {
    try {
      if (!$('find').hidden) search($('q').value);
    } catch { /* the street index works even if the room list is unavailable */ }
  }
};
$('newsbtn').onclick = () => { const open = $('news').hidden; sheet(open ? 'news' : null); if (open) { saved('news', news[0]?.date + news.length); $('newsnum').hidden = true; facts(); } };
$('news').querySelector('.close').onclick = () => sheet(null);
addEventListener('keydown', e => { if (e.key === 'Escape') { sheet(null); placePin(false); } if (e.key === 'h' && !/INPUT|TEXTAREA/.test(e.target.tagName)) body.classList.toggle('bare'); });
const GROUPS = [['country', say('라라의 집과 교외', "Lara's Home and the country")], ['tale', say('소문', 'A rumour')], ['sight', say('가 볼 곳', 'Sights')], ['bridge', say('다리', 'Bridges')], ['quarter', say('동네', 'Quarters')]];
function search(q) {
  q = q.trim().toLowerCase();
  const fits = (...t) => !q || t.some(s => s.toLowerCase().includes(q)), out = [];
  const rank = (...t) => q ? Math.min(...t.map(s => { s = s.toLowerCase(); return s.startsWith(q) ? 0 : s.includes(' ' + q) ? 1 : 2; })) : 0;
  const row = (en, ko, f) => { const b = document.createElement('button'), n = document.createElement('b'), s = document.createElement('span'); n.textContent = en; s.textContent = ko; b.append(n, s); b.onclick = () => { sheet(null); f(); }; return b; };
  const head = t => { const h = document.createElement('h3'); h.textContent = t; return h; };
  const groups = [];
  for (const [k, title] of GROUPS) {
    const r = guide.places.filter(p => p[0] === k && fits(p[2], p[3])).sort((a, b) => rank(a[2], a[3]) - rank(b[2], b[3]));
    if (r.length) groups.push([rank(r[0][2], r[0][3]), head(title), ...r.map(p => row(p[2], say(p[3], p[10] > 0 ? 'since ' + p[10] : ''), () => visit(p)))]);
  }
  for (const [, ...g] of groups.sort((a, b) => a[0] - b[0])) out.push(...g);
  const st = guide.streets.filter(s => fits(s[0], say('거리', 'street')));
  if (st.length) out.push(head(say('거리', 'Streets')), ...st.map(s => row(s[0], say(s[1] + '년', 'since ' + s[1]), () => street(s))));
  const rooms = stage?.index?.filter(r => fits(r.title, r.group)) || [];
  if (rooms.length) out.push(head('지하·스테이지'), ...rooms.map(r => row(r.title, r.group, () => stage.enter(r.id))));
  if (!out.length) { const p = document.createElement('p'); p.textContent = say('그런 이름은 이 도시에 없습니다.', 'Nothing in this town has that name.'); out.push(p); }
  $('found').replaceChildren(...out);
}
$('q').oninput = e => search(e.target.value);
$('q').onkeydown = e => { if (e.key === 'Enter') $('found').querySelector('button')?.click(); };
function visit([kind, , , , u, v, over, yaw, pitch, dist]) {
  backToTown();
  hint('');
  if (kind === 'tale') hint(say('노선도에 그려진 역은 여섯 곳입니다. 그런데 밤이 되면 거리 사람들이 23시 47분 열차 이야기를 꺼냅니다. 어느 노선도에도 없는 역 이야기도요.', 'The plan on the wall shows six stations. After dark, people in the street bring up the 23:47, and a stop that is on no plan.'), 14000);
  const tall = canvas.clientHeight > canvas.clientWidth ? 1.35 : 1;
  move.fly({x: u * S, y: over * M, z: v * S, yaw, pitch: -pitch, dist: dist * tall * M}); shown('map'); touched();
}
function wholeTown() { sheet(null); backToTown(); hint(''); move.fly({x: 236 * S, y: 0, z: 262 * S, yaw: -24, pitch: -34, dist: 560 * M}); shown('map'); touched(); }
function street([, , , parts]) {
  backToTown();
  const line = parts[0], i = line.length >> 1, a = line[i - 1], b = line[i], yaw = Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI, x = (a[0] + b[0]) / 2 * S, z = (a[1] + b[1]) / 2 * S;
  const turn = Math.abs(wrap(yaw - move.yaw)) > 90 ? wrap(yaw + 180) : yaw;
  move.fly({x, y: move.land(x, z), z, yaw: turn, pitch: -24, dist: 130 * M}); shown('map'); touched();
}

let news = [], paced = 0;
function facts() {                                              // how it goes on this very machine
  const all = Object.values(list?.files || {}).reduce((n, f) => n + f[0], 0);
  $('facts').textContent = [paced ? `이 기기에서 1초에 ${Math.round(1 / paced)}장을 그립니다` : '', `그림 품질 ${level + 1}/${TOP + 1}`, stats.first ? `첫 그림까지 ${(stats.first / 1000).toFixed(1)}초` : '', `도시 전체 ${(all / 1e6).toFixed(0)} MB`].filter(Boolean).join(', ') + '.';
}
const day = d => { const [y, m, n] = d.split('-').map(Number); return `${y}년 ${m}월 ${n}일`; };
function drawNews() {
  $('strip').replaceChildren(...news.map((e, i) => {
    const a = document.createElement('article'), im = document.createElement('img'), t = document.createElement('time'), p = document.createElement('p');
    im.src = e.picture; im.alt = e.text; im.loading = i < 2 ? 'eager' : 'lazy'; im.width = e.w; im.height = e.h;
    t.textContent = day(e.date); t.dateTime = e.date; p.textContent = e.text;
    a.append(im, t, p);
    if (e.at || e.room) {
      const b = document.createElement('button'), there = () => { sheet(null); if (e.room) { loader().then(s => s.enter(e.room)); return; } const q = guide.places.find(k => k[1] === e.at); if (q) visit(q); else { mine = e.at; follow(e.at); } };
      b.textContent = '거기로 가기'; b.onclick = there; im.onclick = there; im.style.cursor = 'pointer'; a.append(b);
    }
    return a;
  }));
  if (news[0]) { $('newspic').src = news[0].picture; $('newspic').hidden = false; }
  const seen = saved('news'), n = seen === null ? news.length : seen === news[0]?.date + news.length ? 0 : Math.max(1, news.length - (+String(seen).slice(10) || 0));
  $('newsnum').textContent = n; $('newsnum').hidden = !n;
}
const go = d => { const s = $('strip'); s.scrollBy({left: d * (s.firstElementChild?.offsetWidth + 12 || 300), behavior: move.still ? 'auto' : 'smooth'}); };
$('prev').onclick = () => go(-1); $('next').onclick = () => go(1);
$('strip').onkeydown = e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); go(e.key === 'ArrowLeft' ? -1 : 1); } };
const STATES = {run: '하는 중', done: '끝', wait: '기다림'};
function drawWork(rows) {
  $('work').replaceChildren(...rows.map(r => {
    const d = document.createElement('div'), b = document.createElement('b'), i = document.createElement('i'), p = document.createElement('p');
    b.textContent = r.name; i.textContent = STATES[r.state] || r.state; i.dataset.s = r.state; p.textContent = r.text;
    d.append(b, i, p); return d;
  }));
}

// ---------------------------------------------------------------------------------------------------- dials and ways
$('hour').oninput = e => setHour(+e.target.value, true);
$('year').oninput = e => { play(false); setYear(+e.target.value, true); };
function play(on) { playing = on; $('play').classList.toggle('on', on); if (on && year >= 1000) setYear(0); if (on && move.mode !== 'map') choose('map'); }
$('play').onclick = e => { e.preventDefault(); play(!playing); };
$('tune').onclick = () => { const on = body.classList.toggle('tuned'); $('tune').setAttribute('aria-expanded', on); };
function shown(mode) {
  body.classList.remove('map', 'fly', 'walk');
  body.classList.add(mode);
  for (const b of $('modes').querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', b.dataset.mode === mode);
}
move.turned = m => { shown(m); touched(); };
// The way to what lies outside the walls: nobody finds a house a mile behind the lens. Always on the picture, one press each.
const WAYS = [['home', '라라의 집', "Lara's Home"], ['beach', '해변', 'The beach'], ['wall-works', '만리장성 공사장', 'Great Wall works'], ['museum', '교회 박물관', 'Church museum'], ['last-train', '23시 47분 열차', 'The 23:47'], ['', '킹스미어 시내', 'The town']];
$('ways').append(...WAYS.map(([id, ko, en]) => {
  const b = document.createElement('button');
  b.className = 'plate'; b.textContent = say(ko, en);
  b.onclick = () => {
    if (id) { const p = guide?.places.find(q => q[1] === id); if (p) { sheet(null); visit(p); } return; }
    wholeTown();
  };
  return b;
}));
const HINTS = touch ? {map: say('한 손가락으로 끌고, 두 손가락으로 키우고 돌립니다', 'Drag with one finger, zoom and turn with two'), fly: say('왼쪽 동그라미로 날고, 화면을 밀어 둘러봅니다', 'Fly with the circle on the left, slide to look around'), walk: say('왼쪽 동그라미로 걷고, 화면을 밀어 둘러봅니다', 'Walk with the circle on the left, slide to look around')}
  : {map: say('끌어서 옮기고, 휠로 키우고, 오른쪽 단추로 돌립니다', 'Drag to move, wheel to zoom, right button to turn'), fly: say('WASD로 날고 E·Q로 오르내립니다. 끌면 둘러봅니다', 'WASD to fly, E and Q for up and down. Drag to look around'), walk: say('WASD로 걷고 Shift로 뜁니다. 끌면 둘러봅니다', 'WASD to walk, Shift to run. Drag to look around')};
async function choose(mode) {
  sheet(null);
  if (inside() && mode !== 'map') return stage.choose(mode);
  backToTown();
  if (mode === 'walk' && !walk) { toast(say('길을 불러옵니다', 'Loading the streets')); await walking; }
  shown(mode);
  move.go(mode);
  hint(HINTS[mode]); touched();
}
for (const b of $('modes').querySelectorAll('[data-mode]')) b.onclick = () => choose(b.dataset.mode);
$('north').onclick = () => { const p = move.pose(); move.fly({...p, yaw: 0}); };
for (const [id, d] of [['up', 1], ['down', -1]]) {
  $(id).onpointerdown = e => { stick.up = d; e.currentTarget.setPointerCapture(e.pointerId); };
  $(id).onpointerup = $(id).onpointercancel = () => { stick.up = 0; touched(); };
}
// The left thumb's ring: a finger that begins on it steers, any other looks round.
{
  const ring = $('stick'), knob = ring.firstElementChild;
  let id = null;
  const reach = 46, at = e => { const r = ring.getBoundingClientRect(); return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2]; };
  const put = (x, y) => { const l = Math.hypot(x, y), k = l > reach ? reach / l : 1; stick.x = x * k / reach; stick.y = y * k / reach; knob.style.translate = `${x * k}px ${y * k}px`; };
  addEventListener('pointerdown', e => {
    if (move.mode === 'map' || id !== null || e.pointerType === 'mouse' || e.target !== canvas) return;
    const [x, y] = at(e);
    if (Math.hypot(x, y) > 92) return;
    id = e.pointerId; e.stopPropagation(); put(x, y);
  }, true);
  addEventListener('pointermove', e => { if (e.pointerId === id) { e.stopPropagation(); put(...at(e)); touched(); } }, true);
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === id) { id = null; stick.x = stick.y = 0; knob.style.translate = ''; e.stopPropagation(); touched(); } }, true);
}

// ---------------------------------------------------------------------------------------------------- how much the machine can do
const pace = {sum: 0, n: 0, slow: 0, fine: 0, tries: 0, last: 0};
let sharp = 1, level = 1, ceiling = TOP, fixed = false;
function judge(dt) {                                            // a frame's time says enough: less when it is long, more when it stays short
  if (dt > .25 || document.hidden) return;
  pace.sum += dt; ++pace.n;
  if (pace.n < 45) return;
  paced = pace.sum / pace.n;
  if (!$('news').hidden) facts();
  if (fixed) { pace.sum = pace.n = 0; return; }
  const ms = paced * 1000, goal = touch ? 30 : 19.5;
  pace.sum = pace.n = 0;
  if (ms > goal * 1.12) { pace.fine = 0; if (++pace.slow >= 2) { pace.slow = 0; less(); } } else { pace.slow = 0; if (ms < goal * .92 && ++pace.fine >= 7 && pace.tries < 3) { pace.fine = 0; more(); } }
}
function less() {
  if (performance.now() - pace.last < 9000) { ++pace.tries; ceiling = Math.max(0, Math.min(ceiling, level)); }
  if (sharp > .8) sharp = .8; else if (level > 0) { setLevel(level - 1); sharp = 1; } else if (sharp > .55) sharp -= .12;
  saved('level', level);
}
function more() {
  pace.last = performance.now();
  if (sharp < 1) sharp = 1; else if (level < ceiling) setLevel(level + 1); else return;
  saved('level', level);
}
let picture = 0;
function setLevel(n) {
  level = n;
  town.level = n;
  town.want(town.info().q);
  const p = town.info().pic;
  if (settled && p > picture) pictures(p);
}
async function pictures(size) {
  picture = size;
  const t = list.core.tex, {count, cut} = t, n = Math.ceil(count / 16), names = p => Array.from({length: n}, (_, i) => p + i);
  const c = await (size === 512 ? ask('colours', {names: names('t/c512_').map(s => s + '.webp'), size, cols: 4, count, cut}) : ask('colours', {names: ['t/c256.webp'], size, cols: 8, count, cut}));
  town.layers('colour', c, true); town.pic = Math.max(town.pic, 1);
  if (size === 512) { town.layers('shape', await ask('colours', {names: names('t/s512_').map(s => s + '.jpg'), size, cols: 4, count, cut: []}), false); town.pic = 2; }
}

// ---------------------------------------------------------------------------------------------------- fine models when near
const underway = new Map();
function refine() {
  if (!settled || !town.wanted || underway.size > 2) return;
  const near = [...town.wanted].filter(([m]) => list.fine[m]).sort((a, b) => a[1] - b[1]);
  for (const [m] of near) {
    const f = list.fine[m];
    if (underway.has(f)) continue;
    underway.set(f, 1);
    ask('model', {name: f}).then(g => { town.pack(g); }).catch(() => {}).finally(() => { underway.delete(f); for (const k in list.fine) if (list.fine[k] === f) delete list.fine[k]; });
    if (underway.size > 2) break;
  }
}

// ---------------------------------------------------------------------------------------------------- the clock of the page
let eye = [0, 0, 0, 0, 0], turned = 0, before = 0, idle = 0, seconds = 0, firstAt = 0, rested = 0;
function frame(now) {
  if (lost) return;
  requestAnimationFrame(frame);
  const dt = Math.min(.1, (now - before) / 1000 || .016);
  const full = (now - before) / 1000;
  // Nothing moves but leaves and water: every other frame will do.
  if (idle > 90 && ++rested % (touch ? 3 : 2)) return;
  before = now;
  if (playing) { setYear(Math.min(1000, year + dt * 1000 / 26)); if (year >= 1000) play(false); }
  if (year < 1000) town.past = playing ? 1 : Math.max(.01, 1 - Math.max(0, now - turned - 900) / 1500);     // what is new glows while the years go by
  const busy = (inside() ? stage.tick(dt) : move.tick(dt)) || playing || now - turned < 2600;
  if (busy) idle = 0; else ++idle;
  const e = move.eye(), stood = Math.abs(e[0] - eye[0]) + Math.abs(e[1] - eye[1]) + Math.abs(e[2] - eye[2]) < 60 && Math.abs(move.yaw - eye[3]) + Math.abs(move.pitch - eye[4]) < .3;
  if (!stood) { eye = [...e, move.yaw, move.pitch]; idle = 0; touched(); }
  if (idle < 60) judge(full);
  seconds += dt;
  const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, touch ? 2 : 2) * (touch ? .8 : 1) * sharp, v = move.view(w, h);
  v.focal *= dpr;
  const renderer = inside() ? stage : town;
  renderer.draw(v, skyAt(hour % 24), seconds, Math.max(2, Math.round(w * dpr)), Math.max(2, Math.round(h * dpr)));
  drawTags(); sign(now); keepAddress();
  if (!inside() && !(town.frames % 20)) refine();
  if (!firstAt && town.frames > 1) { firstAt = performance.now(); body.classList.add('ready'); body.classList.remove('loading'); stats.first = Math.round(firstAt); hintOnce(); }
}
function hintOnce() { if (!saved('hello')) { saved('hello', 1); setTimeout(() => hint(HINTS[move.mode], 7000), 600); } }
const stats = window.kingsmere = {move, get stage() { return stage; }, address, only(l) { for (const s of town.shapes) if (s && s[2]) { for (const k of [0, 1, 2]) if (k !== l) s[k] = s[l]; } town.wanted = null; }, get town() { return town; }, get walk() { return walk; }, setHour, setYear, follow, choose, visit: id => visit(guide.places.find(p => p[1] === id)), get level() { return [level, sharp]; }, get settled() { return settled; },
  fix(l, s = 1) { fixed = true; sharp = s; setLevel(l); }, times: {}};

let settled = false, lost = false, walking;
async function start() {
  const mark = n => { stats.times[n] = Math.round(performance.now()); };
  setHour(16.5); setYear(1000);
  const roomHash = location.hash.startsWith('#r-') && location.hash;
  const asks = roomHash || (location.hash.length > 8 && follow(location.hash));
  if (!asks && innerHeight > innerWidth) Object.assign(move, {t: {x: 226 * S, y: 16 * M, z: -441 * S}, dist: Math.min(420, 190 / (innerWidth / innerHeight)) * M, yaw: -26, pitch: -15});    // a tall picture: the whole house, the town behind
  mine = location.hash.slice(1);
  if (asks) body.classList.add('deep');
  hire(lean ? 2 : 4);
  if (lean) { saved('loading', 1); addEventListener('pagehide', () => saved('loading', 0)); }
  try { town = new Town(canvas); } catch { $('load').textContent = say('이 브라우저는 3차원 그림(WebGL 2)을 그리지 못합니다.', 'This browser cannot draw 3D pictures (WebGL 2).'); return; }
  // A phone may take the card away while the page sleeps: come back to the same spot, a little plainer if it happened at once.
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    lost = true;
    if (performance.now() < 60000) saved('level', Math.max(0, level - 1));
    toast(say('그림을 다시 불러옵니다', 'Loading the picture again'));
    const again = () => { if (document.hidden) return; const h = address(); try { location.replace('#' + h); } catch { /* the hash is there already */ } location.reload(); };
    setTimeout(again, 600); document.addEventListener('visibilitychange', again);
  });
  const small = town.gl.getParameter(town.gl.MAX_TEXTURE_SIZE) < 8192, kept = saved('level');
  level = asked.has('level') ? +asked.get('level') : kept ?? (touch ? (small ? 0 : 1) : 2);
  if (lean) { ceiling = broke ? 0 : 1; level = Math.min(level, ceiling); }
  fixed = asked.has('level');
  town.level = level;
  town.want(0);                                                 // the plain programs first: they are ready soonest
  list = JSON.parse($('list').textContent);                      // make.py writes it into the page
  $('stage').hidden = !list.files['r/list.json'];
  crew.forEach(w => w.postMessage({files: list, lead: town.lead}));
  const size = n => list.files[n]?.[0] || 0, focus = () => move.mode === 'map' ? move.t : move.p;
  const tileAway = n => { const p = focus(); return Math.hypot((parseInt(n[2], 16) + .5) * 128 * S - p.x, (parseInt(n[3], 16) + .5) * 128 * S - p.z); };
  const tiles = Object.keys(list.files).filter(n => n.startsWith('g/')).sort((a, b) => tileAway(a) - tileAway(b)), first = tiles.slice(0, 9);
  due = size('core.bin') + size('far.bin') + first.reduce((a, n) => a + size(n), 0) + size('t/c128.webp');
  // The first picture: tables, fronts, the ground nearest by, and everything else in its coarsest shape.
  const core = ask('core', {name: 'core.bin'}), low = ask('colours', {names: ['t/c128.webp'], size: 128, cols: 8, count: 0, cut: [], told: true});
  const far = ask('model', {name: 'far.bin', told: true}), lay = n => ask('model', {name: n, told: true}), near = first.map(lay);
  fetch(new URL('places.json?ebf51274', import.meta.url)).then(r => r.json()).then(g => { guide = g; makeTags(); const s = move.still; move.still = true; named(location.hash.slice(1)); move.still = s; });      // whoever comes by a link is there at once
  const c = await core;
  mark('core');
  list.core = c.head;
  town.core(c);
  setYear(year);
  const laid = near.map(p => p.then(g => town.ground(g))), rest = Promise.all(laid).then(() => Promise.all(tiles.slice(9).map(n => lay(n).then(g => town.ground(g)))));
  const models = far.then(g => town.pack(g));
  town.layers('colour', await low, true);
  await Promise.all([models, ...laid]);
  mark('first files');
  if (!town.progs.thing && town.waiting[0] && !town.par) town.take(town.waiting.shift());
  town.bake();
  requestAnimationFrame(t => { before = t; frame(t); });
  if (roomHash && !$('stage').hidden) {
    while (!firstAt) await new Promise(requestAnimationFrame);
    follow(roomHash);
  }
  ask('plain', {name: 'sky.bin'}).then(a => town.sky(a));
  await rest;
  if (list.files['e/land.bin']) town.ground(await ask('model', {name: 'e/land.bin'}));
  mark('all ground');
  // From here on it only gets finer.
  walking = ask('plain', {name: 'walk.bin'}).then(w => {
    walk = move.walk = new Walk(w, {a: town.a, head: town.head});
    if (!inside() && move.mode === 'walk') { const q = {...move.p}; walk.clear(q); }
    mark('walk');
  });
  while (!firstAt) await new Promise(requestAnimationFrame);
  if (list.files['small.bin']) town.pack(await ask('model', {name: 'small.bin'}));
  const mid = ask('model', {name: 'mid.bin'}).then(g => { town.pack(g); mark('mid'); });
  town.want(town.info().q);
  await Promise.all([mid, walking]);
  settled = true;
  await pictures(town.info().pic);
  mark('pictures');
  for (const [n, half] of [['signs', true], ['posters', false]]) town.sheet(n, await ask('sheet', {name: `t/${n}.webp`, half, limit: lean ? 1024 : undefined}));
  town.bake();
  mark('done');
  if (list.files['t/street.webp'] && !broke) {
    const art = await ask('colours', {names: ['t/street.webp'], size: 256, cols: 10, cut: null, count: list.core.tex.street + 2});
    town.layers('art', art, true);
  }
  stats.done = true;
  if (lean) {                                                   // the rooms need one worker, the rest give their memory back
    crew.splice(1).forEach(w => { const t = setInterval(() => { if (!w.busy) { clearInterval(t); w.terminate(); } }, 500); });
    setTimeout(() => saved('loading', 0), 4000);
  }
  if (!site) openDb();
}
async function words() {
  if (site) return;
  try { news = await (await fetch('news.json', {cache: 'no-cache'})).json(); drawNews(); } catch { /* the town does without */ }
  try { const s = await (await fetch('status.json', {cache: 'no-cache'})).json(); drawWork(s.rows || s); } catch { /* same */ }
  drawPins();
}
start().catch(e => { console.error(e); $('load').textContent = say('불러오지 못했습니다. 새로 고쳐 주세요.', 'It could not be loaded. Please reload the page.'); });
words();
