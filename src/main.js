import { unpack as unpackDuck } from './duck.js';
import { buildFront, buildBack, W, H, SIGN } from './note.js';
import { createPress } from './press.js';
import { pack, unpack, typed, written, partly, cleanName, FIELD } from './pen.js';
import { flight, toNote, zoomAt } from './camera.js';
import { quack } from './quack.js';

const $ = (q) => document.querySelector(q), { PI, cos, sin, min, max, abs, hypot, exp, log, round } = Math;
const clamp = (v, a, b) => min(b, max(a, v)), smooth = (t) => t * t * (3 - 2 * t), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = $('#note'), body = document.body, KEY = 'dollar-bill';
const news = () => fetch(`dollar.json?${Date.now()}`).then((r) => r.json());
let [bin, money, act, state] = await Promise.all([fetch('src/duck.bin').then((r) => r.arrayBuffer()), fetch('src/money.txt').then((r) => r.text()), fetch('src/act.txt').then((r) => r.text()), news()]);
const duck = unpackDuck(bin), notes = { front: buildFront(duck.front, money), back: buildBack(duck.back, act) }, press = createPress(canvas, notes), eye = duck.front.eye;
if (!press) { $('#say').textContent = 'this needs webgl 2, which your browser has turned off.'; throw new Error('no webgl 2'); }

// ---- what's on the signature line
const WHOLE = { x: W / 2, y: H / 2, z: 1, spin: 0 }, thanks = new URLSearchParams(location.search).has('thanks');
const mine = (() => { try { return localStorage.getItem(KEY); } catch { return null; } })();
let paper = unpack(state.signature), pen = null, shown = 0; // paper: how everybody sees it. pen: what's being written now
const day = (d) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
function ink() {
  if (pen) press.write('front', written({ strokes: [...pen.strokes, ...(pen.now ? [pen.now] : []), ...(pen.strokes.length || pen.now ? [] : typed(pen.name))], name: pen.name }));
  else press.write('front', written(paper && shown ? { strokes: partly(paper.strokes, shown), name: shown < 1 ? '' : paper.name, on: shown < 1 ? '' : state.on ? day(state.on) : 'signed' } : {}));
}

// ---- where everything is
let fit = 1, place = [0, 0], mid = [0, 0], res = 1, dpr = 1, near = 0, wide = false;
function layout() {
  dpr = min(devicePixelRatio || 1, 3) * res; const w = innerWidth, h = innerHeight; canvas.width = round(w * dpr); canvas.height = round(h * dpr);
  const r = $('#place').getBoundingClientRect(); wide = r.left > w * 0.3; fit = min(r.width / W, r.height / H); place = [r.left + r.width / 2, r.top + r.height / 2]; mid = [w / 2, h / 2];
}
addEventListener('resize', layout);

let cam = { ...WHOLE }, want = { ...WHOLE }, trip = null, parent = 0; // parent: how much we see of the eye this note is in
const turn = { x: 0, y: 0, vx: 0, vy: 0, side: 0, held: false }, glow = { light: 0, uv: 0 }, on = { light: false, uv: false };
const swap = (f) => { const go = (c) => { const n = f({ focus: [c.x, c.y], scale: c.z, spin: c.spin }); return { x: n.focus[0], y: n.focus[1], z: n.scale, spin: n.spin }; }; cam = go(cam); want = go(want); if (trip) trip = { ...trip, path: { long: trip.path.long, at: ((p) => (t) => go(p.at(t)))(trip.path) } }; };
const here = () => [place[0] + (mid[0] - place[0]) * smooth(near), place[1] + (mid[1] - place[1]) * smooth(near)];

// ---- moving
const room = () => min(innerWidth / fit, innerHeight / fit);
function fly(to, { secs, then, ease = true } = {}) { const path = flight(cam, to, room()); trip = { path, t: 0, secs: secs ?? clamp(path.long * 0.62, 0.7, 4), then, ease }; want = { ...to }; if (still) { cam = { ...to }; trip = null; then?.(); } }
function stopTour() { if (tour) { tour.stop = true; tour = null; press_('closer', false); } }
let tour = null;
const press_ = (id, v) => $('#' + id).setAttribute('aria-pressed', v);

const SAY = {
  light: 'that’s the watermark. it’s what he’s doing under the water.', uv: 'there are fish. you can only see them under uv.', flip: 'the back of the bill is the back of bill.',
  words: 'every line he’s made of is text. it’s a chapter about where money comes from, written in 1776, all 2,652 words of it.', water: 'the water is made of something else.', eye: 'he’s looking at this dollar.', loop: 'and so is the duck on that one.', out: 'there’s always a bigger duck.',
};
let told = '';
function tell(key) { if (told === key) return; told = key; const text = key ? SAY[key] : ''; $('#caption').textContent = text; $('#caption').hidden = !text; $('#say').textContent = text || $('#say').dataset.text; }

// ---- drawing
let last = 0, time = 0, blink = 0, nextBlink = 3.5, slow = 0, frames = 0, tilt = [0, 0];
const GROUND = () => getComputedStyle(body).backgroundColor.match(/[\d.]+/g).slice(0, 3).map((v) => v / 255);
function frame(now) {
  requestAnimationFrame(frame); const dt = min(0.05, (now - last) / 1000 || 0.016), raw = now - last; last = now; if (document.hidden) return; time += dt;
  if (raw < 200) { slow = slow * 0.95 + raw * 0.05; if (++frames > 50 && slow > 26 && res > 0.5) { res *= 0.8; frames = 0; slow = 16; layout(); } }
  const k = (rate) => 1 - exp(-dt * rate);
  if (trip) { trip.t = min(1, trip.t + dt / trip.secs); const u = trip.ease ? smooth(trip.t) : trip.t; cam = trip.path.at(u); if (trip.t >= 1) { const f = trip.then; cam = { ...want }; trip = null; f?.(); } }
  else { const a = 1 / want.z - 1 / cam.z, z = cam.z * exp(log(want.z / cam.z) * k(16)), b = 1 / want.z - 1 / z, r = abs(a) > 1e-9 ? b / a : 1 - k(16); cam = { x: want.x + (cam.x - want.x) * r, y: want.y + (cam.y - want.y) * r, z, spin: cam.spin + (want.spin - cam.spin) * k(6) }; }
  // through the eye, in or out
  const inside = press.inner({ focus: [cam.x, cam.y], scale: cam.z, spin: cam.spin });
  if (inside.scale > 0.985 && abs(inside.focus[0] - W / 2) < W * 0.7 && abs(inside.focus[1] - H / 2) < H * 0.6) { swap(press.inner); parent = 1; if (!trip) want.spin = 0; }
  else if (cam.z < 0.62) { swap(press.outer); parent = 0; }
  parent += ((cam.z < 0.94 ? 1 : 0) - parent) * k(cam.z < 0.94 ? 9 : 4); if (parent < 0.004) parent = 0;
  const close = cam.z > 1.35 || cam.z < 0.94 || pen; near = clamp(near + (close && !pen ? dt : -dt) * 2.2, 0, 1); body.classList.toggle('near', !!close && !pen);
  if (!tour && !trip && !pen) { if (cam.z < 0.94) tell('out'); else if (told === 'out') tell(state_()); }
  // the note follows the finger and settles on one of its sides
  const flat = pen ? 1 : 0, sway = (still ? 0 : 1) * (1 - flat) / (1 + max(0, log(cam.z)) * 1.6), rest = turn.side * PI;
  if (!turn.held) { turn.vy += (rest - turn.y) * 46 * dt - turn.vy * 8.5 * dt; turn.vx += (0 - turn.x) * 60 * dt - turn.vx * 10 * dt; turn.y += turn.vy * dt; turn.x += turn.vx * dt; }
  const rx = (turn.x + sway * (0.055 * sin(time * 0.63) + tilt[0])) * (1 - flat), ry = (turn.y + sway * (0.16 * sin(time * 0.47 + 0.5) + 0.6 * exp(-time * 0.8) * cos(time * 2.1) + tilt[1])) * (1 - flat) + flat * rest;
  glow.light += ((on.light && !pen ? 1 : 0) - glow.light) * k(7); glow.uv += ((on.uv && !pen ? 1 : 0) - glow.uv) * k(7);
  if (!blink && cam.z > 30) nextBlink = max(nextBlink, time + 1.5); // not while somebody is flying into his eye
  if (time > nextBlink) { blink += dt * 9; if (blink > 2) { blink = 0; nextBlink = time + 3.5 + Math.random() * 6; } }
  if (paper && shown < 1 && time > 1.2) { shown = still ? 1 : min(1, shown + dt / 2.6); ink(); }
  draw(rx, ry);
}
const turned = (rx, ry) => { const a = cos(rx), b = sin(rx), c = cos(ry), d = sin(ry); return [c, b * d, -a * d, 0, a, b, d, -b * c, a * c]; };
function shotOf(rx, ry, c, mid_, view, scale) {
  const m = turned(rx, ry), bow = 1 / (1 + max(0, c.z - 1) * 0.8) * (still || pen ? 0 : 1);
  return { focus: [c.x, c.y], scale: scale * c.z, spin: c.spin, turn: m, mid: mid_, view, light: glow.light, uv: glow.uv, time, blink: blink ? 1 - abs(1 - blink) : 0, feet: still ? 0.6 : time * 2.6, bend: [bow * (1.5 * sin(time * 0.5) - turn.vy * 0.8), bow * 1.3 * sin(time * 0.41 + 1)], far: 1500 * (view[0] / innerWidth), back: m[8] < 0 };
}
function draw(rx, ry) {
  const m = here(), s = shotOf(rx, ry, cam, [m[0] * dpr, m[1] * dpr], [canvas.width, canvas.height], fit * dpr); press.clear(canvas.width, canvas.height);
  if (parent) { press.note({ ...press.outer(s), bend: [0, 0], blink: 0 }, 1); if (parent < 0.996) press.veil(GROUND(), 1 - parent); }
  const lift = (1 - glow.light) * (1 - glow.uv) * (1 - parent); if (lift > 0.02 && cam.z < 3) press.shadow(s, [5 * dpr, 13 * dpr, 0], 7, 0.42 * lift);
  press.note(s);
}

// ---- fingers and mouse
const fingers = new Map(); let tapped = null, pinch = null, lastTap = 0;
const off = (e) => { const m = here(); return [e.clientX - m[0], e.clientY - m[1]]; };
const spot = (e) => toNote(cam, fit, ...off(e));
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); if (pen) return startStroke(e);
  stopTour(); if (trip) { trip = null; want = { ...cam }; } tapped = { x: e.clientX, y: e.clientY, t: performance.now(), far: 0 };
  if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = hypot(a[0] - b[0], a[1] - b[1]); turn.held = false; }
});
canvas.addEventListener('pointermove', (e) => {
  if (!fingers.has(e.pointerId)) return; const [px, py] = fingers.get(e.pointerId), dx = e.clientX - px, dy = e.clientY - py; if (pen) return moveStroke(e); fingers.set(e.pointerId, [e.clientX, e.clientY]);
  if (tapped) tapped.far = max(tapped.far, hypot(e.clientX - tapped.x, e.clientY - tapped.y));
  if (fingers.size === 2) {
    const [a, b] = [...fingers.values()], d = hypot(a[0] - b[0], a[1] - b[1]), m = here(), cx = (a[0] + b[0]) / 2 - m[0], cy = (a[1] + b[1]) / 2 - m[1]; want = zoomAt(want, fit, cx, cy, d / (pinch || d)); pinch = d; const [x0, y0] = toNote(want, fit, 0, 0), [x1, y1] = toNote(want, fit, dx / 2, dy / 2); want.x += x0 - x1; want.y += y0 - y1; cam = { ...want, spin: cam.spin }; return;
  }
  if (cam.z > 1.3 || cam.z < 0.94) { const [x0, y0] = toNote(want, fit, 0, 0), [x1, y1] = toNote(want, fit, dx, dy); want.x += x0 - x1; want.y += y0 - y1; cam.x += x0 - x1; cam.y += y0 - y1; return; }
  turn.held = true; const f = PI / max(260, W * fit * 1.25); turn.y += dx * f; turn.x = clamp(turn.x - dy * f * 0.7, -0.9, 0.9); turn.vy = turn.vy * 0.6 + ((dx * f) / 0.016) * 0.4; turn.vx = 0;
});
function lift(e) {
  if (!fingers.delete(e.pointerId)) return; pinch = null; if (pen) return endStroke();
  if (turn.held) { turn.held = false; const aim = turn.y + clamp(turn.vy, -9, 9) * 0.12; turn.side = round(aim / PI); press_('flip', turn.side % 2 !== 0); if (told === 'flip' || turn.side % 2) tell(state_()); }
  if (tapped && tapped.far < 7 && performance.now() - tapped.t < 400 && e.type === 'pointerup') tap(e); tapped = null;
}
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setTimeout(() => location.reload(), 500); });
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (pen) return; stopTour(); if (trip) { trip = null; want = { ...cam }; } want = zoomAt(want, fit, ...off(e), exp(-clamp(e.deltaY * (e.deltaMode ? 24 : 1), -120, 120) * (e.ctrlKey ? 0.012 : 0.0026))); }, { passive: false });
function tap(e) {
  const twice = performance.now() - lastTap < 320, [x, y] = spot(e); lastTap = performance.now(); const front = turn.side % 2 === 0;
  if (twice) { lastTap = 0; if (cam.z > 1.35 || cam.z < 0.94) return home(); const [dx, dy] = off(e); return fly(zoomAt(cam, fit, dx, dy, 7), { secs: 1 }); }
  if (cam.z > 3) return;
  if (front && !paper && x > SIGN.x && x < SIGN.x + SIGN.w && y > SIGN.y - 2 && y < SIGN.y + SIGN.h + 2) return startPen();
  const hx = front ? x : W - x; if (hx > (front ? 3 : 24) && hx < (front ? 45 : 74) && y > 29 && y < 62) { quack(); blink ||= 0.01; nextBlink = min(nextBlink, time); turn.vx -= 1.1; }
}
const home = () => { stopTour(); fly(WHOLE); tell(state_()); };
const state_ = () => (on.light ? 'light' : on.uv ? 'uv' : turn.side % 2 ? 'flip' : '');
// tilting the phone tilts the note. iphones only send this after asking, and they only ask when something is tapped
let base = null;
addEventListener('deviceorientation', (e) => {
  if (e.beta === null || pen) return; const a = screen.orientation?.angle ?? 0, [x, y] = a === 90 ? [-e.gamma, e.beta] : a === 270 ? [e.gamma, -e.beta] : [e.beta, e.gamma];
  if (!base || hypot(x - base[0], y - base[1]) > 70) base = [x, y]; base[0] += (x - base[0]) * 0.008; base[1] += (y - base[1]) * 0.008; tilt = [clamp((x - base[0]) * -0.02, -0.5, 0.5), clamp((y - base[1]) * 0.026, -0.65, 0.65)];
});
if (window.DeviceOrientationEvent?.requestPermission && !still && matchMedia('(pointer: coarse)').matches) setTimeout(() => {
  if (base) return; // it tilts without asking
  $('#tilt').hidden = false; $('#tilt').onclick = () => { DeviceOrientationEvent.requestPermission().catch(() => {}); $('#tilt').hidden = true; };
}, 800);

// ---- the buttons
const lamp = (id, other) => () => { on[id] = !on[id]; on[other] = false; press_(id, on[id]); press_(other, false); body.classList.toggle('light', on.light); body.classList.toggle('uv', on.uv); if (!tour) tell(state_()); };
$('#light').onclick = lamp('light', 'uv'); $('#uv').onclick = lamp('uv', 'light');
$('#flip').onclick = () => { stopTour(); if (cam.z > 1.35 || cam.z < 0.94) fly(WHOLE); turn.side += turn.side % 2 ? -1 : 1; turn.vy += turn.side % 2 ? 2 : -2; press_('flip', turn.side % 2 !== 0); tell(state_()); };
$('#closer').onclick = async () => {
  if (tour || cam.z > 1.35 || cam.z < 0.94) return home();
  const t = (tour = { stop: false }), go = (to, o) => new Promise((ok) => fly(to, { ...o, then: ok })), wait = (s) => new Promise((ok) => setTimeout(ok, s * 1000)); press_('closer', true); if (turn.side % 2) { turn.side--; press_('flip', false); await wait(0.5); }
  const zoom = (z) => max(z, 36 / fit), into = press.outer({ focus: [W / 2, H / 2], scale: 1, spin: 0 });
  for (const [to, key, secs, rest] of [[{ x: 29.5, y: 81.5, z: zoom(8.2), spin: 0 }, 'words', 2.6, 4.4], [{ x: 58, y: 116, z: zoom(9), spin: 0 }, 'water', 2.2, 2.6], [{ x: eye.x, y: eye.y, z: zoom(24), spin: 0 }, 'eye', 3.0, 1.6]]) { if (t.stop) return; const p = go(to, { secs }); setTimeout(() => !t.stop && tell(key), secs * 600); await p; await wait(rest); }
  if (t.stop) return; await go({ x: into.focus[0], y: into.focus[1], z: into.scale, spin: into.spin }, { secs: 3.6 }); if (t.stop) return; tell('loop'); want = { ...WHOLE }; tour = null; press_('closer', false); setTimeout(() => told === 'loop' && tell(state_()), 4200);
};
$('#whole').onclick = home;
addEventListener('keydown', (e) => {
  if (e.target.matches?.('input') || e.metaKey || e.ctrlKey || e.altKey) return; const step = 40 / cam.z / fit, m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (e.key === 'Escape') { if (pen) stopPen(); else home(); } else if (pen) return; else if (m) { e.preventDefault(); if (cam.z > 1.3 || cam.z < 0.94) { want.x += m[0] * step; want.y += m[1] * step; } else { turn.vy += m[0] * 2.2; turn.vx -= m[1] * 2.2; } } else if (e.key === '+' || e.key === '=') want = zoomAt(want, fit, 0, 0, 1.4); else if (e.key === '-') want = zoomAt(want, fit, 0, 0, 1 / 1.4);
});

// ---- signing it
// back to daylight, front side up
function plain() { stopTour(); on.light = on.uv = false; body.classList.remove('light', 'uv'); for (const k of ['light', 'uv', 'flip']) press_(k, false); turn.side = 0; tell(''); }
function startPen() {
  if (paper) return; plain(); pen = { strokes: [], now: null, name: $('#who').value };
  $('#offer').hidden = true; $('#pen').hidden = false; $('#say').textContent = 'write on the line with your finger or your mouse.'; body.classList.add('pen'); layout(); const z = min(innerWidth * 0.94 / (FIELD.w * fit), $('#place').getBoundingClientRect().height * 0.8 / (FIELD.h * fit)); fly({ x: FIELD.x + FIELD.w / 2, y: FIELD.y + FIELD.h / 2, z: wide ? min(z, $('#place').getBoundingClientRect().width * 0.92 / (FIELD.w * fit)) : z, spin: 0 }, { secs: 1.1 }); ink(); ready();
}
function stopPen() { pen = null; body.classList.remove('pen'); $('#offer').hidden = false; $('#pen').hidden = true; $('#say').textContent = $('#say').dataset.text; layout(); fly(WHOLE); ink(); }
const ready = () => { const some = pen.strokes.length || cleanName(pen.name); $('#pay').disabled = !some; $('#wipe').disabled = !some; };
function startStroke(e) { if (fingers.size > 1) return; pen.now = [spot(e)]; ink(); }
function moveStroke(e) { if (!pen.now) return; for (const q of e.getCoalescedEvents?.() ?? [e]) { const p = spot(q), l = pen.now[pen.now.length - 1]; const c = [clamp(p[0], FIELD.x, FIELD.x + FIELD.w), clamp(p[1], FIELD.y, FIELD.y + FIELD.h)]; if (hypot(c[0] - l[0], c[1] - l[1]) > 0.12) pen.now.push(c); } ink(); }
function endStroke() { if (!pen.now) return; const strokes = [...pen.strokes, pen.now]; pen.now = null; const p = pack({ strokes, name: pen.name }); if (p) { pen.strokes = strokes; $('#say').textContent = 'write on the line with your finger or your mouse.'; } else $('#say').textContent = 'the pen’s empty. start again if you want to change something.'; ink(); ready(); }
$('#sign').onclick = startPen; $('#back').onclick = stopPen; $('#wipe').onclick = () => { pen.strokes = []; $('#who').value = pen.name = ''; ink(); ready(); };
$('#who').oninput = () => { pen.name = cleanName($('#who').value); ink(); ready(); };
$('#pen').onsubmit = async (e) => {
  e.preventDefault(); const ref = pack(pen); if (!ref || !state.pay) return; try { localStorage.setItem(KEY, ref); } catch { /* stripe remembers it anyway */ }
  $('#pay').disabled = true; const now = await news().catch(() => state); if (now.signature || now.sold) return update(now); $('#pay').disabled = false;
  const link = new URL(state.pay); link.searchParams.set('client_reference_id', ref); location.href = link.href;
};
if (!state.pay) { $('#pen .small').textContent = 'you can’t pay yet. come back in a bit.'; $('#pay').remove(); }

// ---- the text
function texts() {
  const say = (t) => { $('#say').textContent = $('#say').dataset.text = t; };
  if (!paper && !state.sold) return say($('#say').textContent);
  $('#sign')?.remove(); $('#offer .small')?.remove(); if (!paper) { $('h1').textContent = 'somebody just signed this dollar'; return say('their signature will be on it soon.'); }
  $('h1').textContent = 'this dollar is worth $1 now'; canvas.setAttribute('aria-label', canvas.getAttribute('aria-label').replace('the line for the signature is empty.', `it’s signed by ${paper.name || 'somebody'}.`));
  say(state.signature ? `${paper.name ? paper.name.toLowerCase() : 'somebody'} signed it on ${day(state.on).toLowerCase()} and paid a dollar for it, so that’s what it’s worth. claude code drew it because it was told to make $1 with $0.` : 'thank you. it’s real now. everybody else will see your signature within a day.');
  if (thanks && !$('#offer button')) { const b = document.createElement('button'); b.className = 'big'; b.textContent = 'save it'; b.onclick = () => save(b); $('#offer').append(b); }
}
// somebody signed it while this page was open
function update(now) { if (pen) stopPen(); state = now; const s = unpack(now.signature); if (s && !paper) { paper = s; shown = 0; plain(); home(); } texts(); }
if (thanks && !paper && mine) paper = unpack(mine);
texts(); if (!state.signature) { const timer = setInterval(async () => { if (document.hidden) return; const now = await news().catch(() => state); if (now.signature && !state.signature) { clearInterval(timer); update(now); } else if (now.sold && !state.sold) update(now); }, 45000); }

// the whole note as one big picture, printed in tiles
async function save(button) {
  const px = min(innerWidth, innerHeight) < 600 ? 28 : 40, w = W * px, h = H * px, out = document.createElement('canvas'), T = 1024; out.width = w; out.height = h; const g = out.getContext('2d'); button.disabled = true; const old = [canvas.width, canvas.height]; canvas.width = canvas.height = T;
  for (let y = 0; y < h; y += T) for (let x = 0; x < w; x += T) { press.clear(T, T); const s = { ...shotOf(0, 0, WHOLE, [w / 2 - x, h / 2 - y], [T, T], px), light: 0, uv: 0, blink: 0, bend: [0, 0], turn: turned(0, 0), back: false, far: 1e9, line: 0.62 }; press.note(s); g.drawImage(canvas, x, y); }
  [canvas.width, canvas.height] = old; const blob = await new Promise((ok) => out.toBlob(ok, 'image/png')), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'one-dollar.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); button.disabled = false;
}

ink(); layout(); document.fonts?.ready.then(layout); body.classList.add('ready'); requestAnimationFrame(frame);
window.bill = { get cam() { return cam; }, look(to) { trip = null; cam = { ...cam, ...to }; want = { ...cam }; }, turn, duck }; // handy in the console
