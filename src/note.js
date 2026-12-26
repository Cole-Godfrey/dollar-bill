// what's printed on the note. millimetres, (0, 0) is the top left corner, y goes down
import { Mesh, KIND } from './mesh.js';
import { BODY, SPOT, step, capitals } from './letters.js';

export const W = 76, H = 140, POND = 99; // the size of the note, and where the water starts
export const SIGN = { x: 5.5, y: 8, w: 36, h: 11.6 }; // where the signature goes
const GAP = 0.5; // between the lines of the duck
const { sin, cos, PI, hypot, min, max, round, floor, abs } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const between = (stops, v) => { let i = 0; while (i < stops.length - 2 && v > stops[i + 1][0]) i++; const [a, p] = stops[i], [b, q] = stops[i + 1], t = clamp((v - a) / (b - a)); return p.map((k, j) => mix(k, q[j], t)); };

// the colours run into each other from top to bottom, the way they do on real notes
const SKY = [[0, '#e9577a'], [34, '#f07a5a'], [70, '#f3a03f'], [POND, '#e9b64a']].map(([y, c]) => [y, hex(c)]);
const WATER = [[POND, '#2fa39a'], [118, '#1f7f9c'], [H, '#23509c']].map(([y, c]) => [y, hex(c)]);
const INK = { 1: '#b4690f', 2: '#0c5b41', 3: '#66727c', 3.5: '#66727c', 4: '#5b1f1c', 5: '#46505b', 6: '#4a3f38', 7: '#1f2f9a', 8: '#15171f', 9: '#66727c' };
const TINT = { all: '#fbfbf8', flank: '#e6e7e5', breast: '#e6b79c', wing: '#d8cbb8', white: '#ffffff', shiny: '#5f7fe0', rump: '#8b93a2', head: '#8fd0ac', bill: '#fccb3f' };

const pieces = (points, keep) => { const out = []; let run = []; for (const p of points) { if (keep(p)) run.push(p); else { if (run.length > 1) out.push(run); run = []; } } if (run.length > 1) out.push(run); return out; };
const curve = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const inside = ([x, y]) => x >= -0.2 && x <= W + 0.2 && y >= -0.2 && y <= H + 0.2;

const calm = (v, times) => { for (let k = 0; k < times; k++) v = v.map((p, i) => { const a = v[i - 1] ?? p, b = v[i + 1] ?? p; return Array.isArray(p) ? [(a[0] + p[0] + b[0]) / 3, (a[1] + p[1] + b[1]) / 3] : (a + p + b) / 3; }); return v; };

// writes a text along lines, bigger where a line is thicker. returns how many letters fitted
function write(mesh, lines, text, tall, color, { put = true, loose = 1 } = {}) {
  let i = 0;
  for (const { points: p, dark, room, part } of lines) {
    const at = [0]; for (let k = 1; k < p.length; k++) at.push(at[k - 1] + hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]));
    const all = at[at.length - 1]; let s = 0.05, k = 0;
    for (;;) {
      if (i >= text.length) return i;
      while (k < p.length - 2 && at[k + 1] < s) k++;
      const h = tall(dark[k], room?.[k]), long = step(text[i]) * h * loose; if (s + long > all + 0.1) break;
      if (put && text[i] !== ' ') {
        const m = s + (long / loose - 0.27 * h) / 2; let j = k; while (j < p.length - 2 && at[j + 1] < m) j++; // the middle of the letter sits on the line
        const a = p[max(0, j - 1)], b = p[min(p.length - 1, j + 2)], t = (m - at[j]) / (at[j + 1] - at[j] || 1), x = mix(p[j][0], p[j + 1][0], t), y = mix(p[j][1], p[j + 1][1], t), l = hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, half = (m - s);
        mesh.letter(x - ux * half + uy * h * 0.5, y - uy * half - ux * h * 0.5, ux * h, uy * h, SPOT[text[i]], color(part?.[k], x, y), 1, KIND.words);
      }
      s += long; i++;
    }
  }
  return i;
}

// a line of small print. h is the height of a letter
export function print(mesh, text, x, y, h, color, { align = 0, alpha = 1, kind = KIND.plain } = {}) {
  const t = capitals(text), wide = [...t].reduce((s, c) => s + step(c) * h, 0) - 0.27 * h; x -= wide * align;
  for (const c of t) { if (c !== ' ') mesh.letter(x, y, h, 0, SPOT[c], color, alpha, kind); x += step(c) * h; } return wide;
}

// big letters made of side by side lines. each stroke lies on top of the one before
function banner(mesh, text, x, y, size, { lines = 5, gap = 0.62, pen = 0.3, color, under, space = 0.9 }) {
  const band = (lines - 1) * gap;
  for (const c of text) {
    if (c === ' ') { x += size * space; continue; }
    const { strokes, wide } = BODY[c];
    for (const s of strokes) {
      const pts = s.map((p) => [x + p[0] * size, y + p[1] * size]), closed = hypot(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]) < 0.01;
      mesh.line(pts, band + gap * 1.5, under, { closed });
      for (let k = 0; k < lines; k++) mesh.line(aside(pts, (k - (lines - 1) / 2) * gap, closed), pen, color, { closed });
    }
    x += wide * size + band + gap * 2.1;
  }
  return x;
}
// the same line, moved to the side
function aside(p, d, closed) {
  return p.map((q, i) => {
    const a = p[i - 1] ?? (closed ? p.at(-2) : q), b = p[i + 1] ?? (closed ? p[1] : q); let ax = q[0] - a[0], ay = q[1] - a[1], bx = b[0] - q[0], by = b[1] - q[1]; const la = hypot(ax, ay) || 1, lb = hypot(bx, by) || 1; ax /= la; ay /= la; bx /= lb; by /= lb;
    if (q === a) { ax = bx; ay = by; } if (q === b) { bx = ax; by = ay; } let nx = -(ay + by), ny = ax + bx; const l = hypot(nx, ny) || 1; nx /= l; ny /= l; const m = min(2.5, 1 / max(0.4, nx * -ay + ny * ax)); return [q[0] + nx * m * d, q[1] + ny * m * d];
  });
}

function sky(mesh, side, head) {
  const flip = side === 'back' ? -1 : 1, [cx, cy] = head;
  const quiet = (p) => (side === 'front' ? mix(0.25, 1, max(smooth(27, 34, p[1]), smooth(43, 50, p[0]))) : 1);
  // rings that weave through each other
  for (let r = 23.2, k = 0; r < 112; r += 1.02, k++) {
    const n = round((r * 2 * PI) / 4.4), pts = curve(max(80, n * 12), (t) => { const a = t * 2 * PI, q = r + 0.56 * sin(n * a + (k % 2) * PI) * smooth(21, 31, r); return [cx + flip * q * cos(a), cy + q * sin(a)]; });
    for (const l of pieces(pts, (p) => inside(p) && p[1] < POND + 0.4)) mesh.line(l, 0.17, l.map((p) => between(SKY, p[1])), { alpha: l.map((p) => 0.62 * quiet(p)) });
  }
  // the ring behind his head
  const braid = (mid, amp, m, n, width, color, alpha) => { for (let k = 0; k < n; k++) mesh.line(curve(m * 26, (t) => { const a = t * 2 * PI, w = m * a + (k / n) * 2 * PI, q = mid + amp * sin(w) + 0.22 * amp * sin(3 * w); return [cx + flip * q * cos(a), cy + q * sin(a)]; }), width, color, { alpha, closed: true, kind: KIND.neon }); };
  braid(19.4, 2.2, 26, 6, 0.17, '#e8663f', 0.9); braid(14.0, 2.8, 18, 8, 0.16, '#f2a51e', 0.95); braid(7.8, 3.2, 10, 8, 0.15, '#f6bd2b', 0.9);
}

const within = (loop, x, y) => { let c = false; for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) { const a = loop[i], b = loop[j]; if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const GLEAM = { bill: '#c98a1c', head: '#0f7f62', white: '#7fb6bf', breast: '#7d3a34', wing: '#6d6258', rump: '#2c3140', flank: '#6f8790' };
function pond(mesh, side, areas) {
  const flip = side === 'back', lines = [], X = (x) => (flip ? W - x : x), thin = {}; for (const k in GLEAM) thin[k] = areas[k].map((l) => l.filter((_, i) => i % 3 === 0));
  const mirror = ([x, y]) => { const q = POND + 1.5 - (y - POND - 1.5) * 1.75, w = x + 1.5 * sin(y * 2.1) + 0.8 * sin(y * 0.83); for (const k in thin) if (thin[k].some((l) => within(l, w, q))) return hex(GLEAM[k]); return null; };
  for (let i = 0; i < 46; i++) {
    const v = i / 45, y0 = POND + 0.25 + 41.5 * (0.42 * v + 0.58 * v * v), z = (y0 - POND) * 2.4, far_ = (x) => hypot((X(x) - 43) * 0.92, z + 3);
    const pts = curve(200, (t) => { const x = t * W, d = far_(x), a = smooth(-4, 30, d) / (1 + d * 0.018); return [x, y0 + (0.22 + 1.35 * v) * a * sin(d * 0.56 - 0.8) + 0.42 * v * sin(x * 0.23 + i * 1.7)]; });
    lines.push({ points: pts, dark: pts.map((p) => mix(0.20, 0.80, 0.5 + 0.5 * cos(far_(p[0]) * 0.56 - 0.2)) * mix(0.78, 1.12, v)), gap: mix(0.62, 1.42, v) });
  }
  for (const l of lines) mesh.line(l.points, l.dark.map((d) => d * l.gap * 0.66), l.points.map((p) => mirror(p) ?? between(WATER, p[1])), { kind: KIND.words, alpha: 0.95 });
  return lines;
}
// small waves where he sits in the water
function wake(mesh, areas) {
  const all = areas.all[0]; const i0 = all.findIndex((p) => p[1] < POND - 6); const turned = [...all.slice(i0), ...all.slice(0, i0)], edge = turned.filter((p) => p[1] > POND + 0.1); if (edge[0][0] > edge[edge.length - 1][0]) edge.reverse();
  const a = edge[0], b = edge[edge.length - 1], mid = (a[0] + b[0]) / 2, half = (b[0] - a[0]) / 2;
  for (let k = 0; k < 6; k++) { const out = 0.35 + k * 0.95 + k * k * 0.10; const pts = curve(90, (t) => { const u = (t - 0.5) * PI * mix(1.16, 1.02, k / 5), e = clamp(mid + sin(u) * half, a[0], b[0]); let y = POND; for (let i = 1; i < edge.length; i++) if (edge[i][0] >= e) { const q = (e - edge[i - 1][0]) / (edge[i][0] - edge[i - 1][0] || 1); y = mix(edge[i - 1][1], edge[i][1], q); break; } return [mid + sin(u) * (half + out * 2.1), mix(POND + 0.3, y, smooth(1.62, 1.1, abs(u))) + out * cos(u) * 0.8]; });
    mesh.line(pts, pts.map((_, i) => sin((i / 90) * PI) ** 0.6 * (k ? 0.30 - k * 0.03 : 0.62)), k % 2 ? '#1d7f86' : '#f4fbf8', { alpha: 0.95 - k * 0.10 }); }
}

// the big number, standing behind him
function number(mesh, x, top, bottom, color, under) {
  const gap = 1.64, n = 7, half = ((n - 1) / 2) * gap, lean = 0.66, c = cos(lean), q = sin(lean), long = 15.4;
  // d is how far a line is from the middle one. it comes up from the left, turns at the top and goes straight down
  const line = (d, more = 0) => [[x - c * (long + more) - q * d, top + q * (long + more) - c * d], [x + d, top - (d * (1 + q)) / c], [x + d, bottom]];
  const out = line(half + 0.9, 0.7), in_ = line(-half - 0.9, 0.7); mesh.area([...out, in_[2], in_[1], in_[0]], under);
  for (let k = 0; k < n; k++) mesh.line(line((k - (n - 1) / 2) * gap), 0.86, color, { kind: KIND.neon });
}

function duckOn(mesh, side, duck, text) {
  const { lines, areas, eye } = duck, loops = (k, color, o) => { const all = areas[k]; for (const l of all) if (l.length > 8) mesh.area(l, color, o); };
  for (const k of ['all', 'flank', 'breast', 'wing', 'white', 'rump', 'head', 'bill']) loops(k, TINT[k], { kind: k === 'head' ? KIND.shift : KIND.plain });
  loops('shiny', TINT.shiny, { kind: KIND.foil });
  // read him from left to right and top to bottom
  const wide = (d, r) => clamp(d, 0.06, 0.92) * min(r, 0.7), sheet = [];
  for (const l of lines) for (const run of pieces(l.points.map((p, i) => [p[0], p[1], l.dark[i], l.part[i], l.room[i]]), (p) => p[3] !== 7)) {
    mesh.line(run, run.map((p) => wide(p[2], p[4])), run.map((p) => hex(INK[p[3]] ?? INK[6])), { kind: KIND.words, alpha: run.map((p) => (p[3] === 2 ? 0.995 : 1)) });
    if (run.length > 3) sheet.push({ points: calm(run.map((p) => [p[0], p[1]]), 8), dark: calm(run.map((p) => p[2]), 5), room: run.map((p) => p[4]), part: run.map((p) => p[3]) });
  }
  // the spacing is chosen so the last word ends on the last line
  const t = capitals(text), tall = (d, r) => clamp(d * r * 1.7, 0.13, min(r, 0.7) * 0.88); let lo = 0.5, hi = 2.5;
  for (let i = 0; i < 20; i++) { const g = (lo + hi) / 2; if (write(mesh, sheet, t, tall, null, { put: false, loose: g }) >= t.length) lo = g; else hi = g; }
  const fitted = write(mesh, sheet, t, tall, (m) => INK[m] ?? INK[6], { loose: lo }); if (globalThis.debugNote) console.log(side, 'letters', fitted, 'of', t.length, 'spacing', lo.toFixed(3));
  // outlines
  for (const [k, c, w] of [['wing', '#2c2521', 0.16], ['breast', '#3f1412', 0.15], ['rump', '#0c0d13', 0.16], ['head', '#073a2a', 0.17], ['bill', '#6b3a05', 0.19], ['shiny', '#0f1a55', 0.12], ['all', '#23262b', 0.13]]) for (const l of areas[k]) mesh.line(l, w, c, { closed: true });
  return eye;
}

const ring = ({ x, y }, q, n = 64) => curve(n, (t) => [x + q * cos(t * 2 * PI), y + q * sin(t * 2 * PI)]);
function eyeOn(mesh, eye) {
  const { x, y, r } = eye;
  mesh.area(ring(eye, r * 1.06), '#0a2f23'); mesh.area(ring(eye, r * 0.93), '#2a1508');
  for (let i = 0; i < 120; i++) { const a = (i / 120) * 2 * PI, k = 0.5 + 0.5 * sin(i * 2.4); mesh.line([[x + r * 0.60 * cos(a), y + r * 0.60 * sin(a)], [x + r * (0.82 + 0.08 * k) * cos(a), y + r * (0.82 + 0.08 * k) * sin(a)]], r * 0.020, k > 0.5 ? '#7d4a22' : '#532d13'); }
  mesh.area(ring(eye, r * 0.62), '#050403');
  mesh.line(curve(16, (t) => { const a = mix(0.25, 1.2, t); return [x + r * 0.74 * cos(a), y + r * 0.74 * sin(a)]; }), curve(16, (t) => r * 0.10 * sin(t * PI)), '#c9e4dc', { alpha: 0.75 });
}
function lidOn(mesh, eye) {
  const { x, y, r } = eye; mesh.mark('lid'); mesh.area(ring(eye, r * 1.07), '#4fa583', { kind: KIND.lid });
  for (let i = -5; i <= 5; i++) { const q = i / 5.6, h = Math.sqrt(1 - q * q) * r * 1.05; mesh.line(curve(14, (t) => { const u = mix(-1, 1, t); return [x + u * h, y + q * r * 1.05 + 0.10 * r * (1 - u * u)]; }), r * 0.105, '#0b4a35', { kind: KIND.lid }); }
}

// drawings that only show under the uv lamp. the fish swim, so each one is a part of its own
export const FISH = [{ x: 22, y: 109, s: 6.6, to: 1, c: '#ffd21f', fast: 2.6 }, { x: 55, y: 116.5, s: 8.2, to: -1, c: '#ff5b2e', fast: 1.9 }, { x: 40, y: 104.5, s: 3.4, to: -1, c: '#ff8ad8', fast: 4.4 }, { x: 30, y: 125.5, s: 5.0, to: 1, c: '#38ffb0', fast: 3.4 }, { x: 14, y: 132.5, s: 4.2, to: -1, c: '#ffd21f', fast: 3.9 }, { x: 62, y: 133.5, s: 4.6, to: 1, c: '#5fc8ff', fast: 3.0 }];
function secret(mesh, side, areas) {
  const glow = (p, w, c, closed = false, soft = 0.42) => { mesh.line(p, w * 6, c, { kind: KIND.glow, alpha: soft, closed }); mesh.line(p, w, c, { kind: KIND.glow, alpha: 1, closed }); };
  for (const l of areas.all) mesh.line(l, 0.9, '#1f8f9c', { kind: KIND.glow, alpha: 0.8, closed: true });
  const star = (x, y, s, c) => { for (let k = 0; k < 4; k++) { const a = (k * PI) / 4, q = k % 2 ? s * 0.5 : s; glow([[x - q * cos(a), y - q * sin(a)], [x + q * cos(a), y + q * sin(a)]], 0.12, c); } };
  let seed = side === 'front' ? 7 : 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, on = (x, y) => areas.all.some((l) => within(l, x, y));
  for (let i = 0; i < 26; i++) { const x = 4 + rnd() * 68, y = 5 + rnd() * 88, s = 0.7 + rnd() * 1.3, c = ['#ffffff', '#8fd3ff', '#ffe98a'][floor(rnd() * 3)]; if (!on(x, y)) star(x, y, s, c); }
  for (let i = 0; i < 46; i++) { let x = rnd() * W, y = rnd() * H, a = rnd() * 6.3; const c = ['#ff4a4a', '#4aa8ff', '#5dff6e'][i % 3]; mesh.line(curve(8, () => { a += (rnd() - 0.5) * 0.9; x += cos(a) * 0.36; y += sin(a) * 0.36; return [x, y]; }), 0.09, c, { kind: KIND.glow, alpha: 0.9 }); }
  FISH.forEach(({ x, y, s, to, c }, i) => {
    mesh.mark('fish' + i);
    for (let k = 0; k < 4; k++) { const f = 1 - k * 0.24; glow(curve(40, (t) => { const a = t * 2 * PI; return [x - to * s * (cos(a) * f), y + s * 0.42 * f * sin(a) * (1 - 0.18 * cos(a))]; }), 0.18, c, true); }
    for (let k = -2; k <= 2; k++) glow(curve(6, (t) => [x - to * s * mix(0.96, 1.62 - 0.05 * abs(k), t), y + s * 0.21 * k * t]), 0.17, c);
    glow(curve(12, (t) => [x + to * s * 0.62 + 0.05 * s * cos(t * 2 * PI), y - s * 0.09 + 0.05 * s * sin(t * 2 * PI)]), 0.2, '#ffffff', true);
  });
}

export const inEye = (e) => ({ x: e.x - e.r * 0.27, y: e.y - e.r * 0.30, size: (e.r * 0.80) / H, spin: -0.16 }); // he's looking at the same note, and so is the duck on that one
const NAVY = '#15204a', QUACK = capitals('quack '.repeat(2400));
function quacks(mesh, water) { mesh.mark('bed'); write(mesh, water, QUACK, (d) => clamp(d * 0.95, 0.3, 0.85), (_, x, y) => between(WATER, y)); mesh.mark('duck'); }

// small print on the water, with a pale strip under it
function strip(mesh, text, x, align) { const wide = [...capitals(text)].reduce((s, c) => s + step(c) * 1.12, -0.3), x0 = x - wide * align; mesh.area([[x0 - 0.8, 135.3], [x0 + wide + 0.8, 135.3], [x0 + wide + 0.8, 137.7], [x0 - 0.8, 137.7]], '#e6f1fa'); print(mesh, text, x0, 135.94, 1.12, NAVY); }

export function buildFront(duck, text) {
  const mesh = new Mesh(), eye = duck.eye;
  sky(mesh, 'front', [eye.x + 1.5, eye.y + 1.5]); number(mesh, 65.3, 15.6, 80, '#d9412f', '#fdf6ee'); quacks(mesh, pond(mesh, 'front', duck.areas));
  duckOn(mesh, 'front', duck, text); wake(mesh, duck.areas); eyeOn(mesh, eye);
  banner(mesh, 'one dollar', 7.4, 127.2, 4.72, { color: NAVY, under: '#eef7f5', gap: 0.52, pen: 0.28, space: 0.40 });
  mesh.line([[SIGN.x, SIGN.y + SIGN.h], [SIGN.x + SIGN.w, SIGN.y + SIGN.h]], 0.15, NAVY);
  print(mesh, 'nobody promises to pay the bearer anything', SIGN.x, 4.4, 1.12, NAVY);
  strip(mesh, 'number 1 of 1', 5.5, 0); strip(mesh, 'the duck is called bill', W - 5.5, 1);
  mesh.mark('glow'); secret(mesh, 'front', duck.areas); lidOn(mesh, eye); return { ...mesh.done(), eye };
}

export function buildBack(duck, text) {
  const mesh = new Mesh(), eye = duck.eye;
  sky(mesh, 'back', [eye.x - 1.5, eye.y + 1.5]); quacks(mesh, pond(mesh, 'back', duck.areas));
  duckOn(mesh, 'back', duck, text); wake(mesh, duck.areas); eyeOn(mesh, eye);
  banner(mesh, 'bill', 26, 127.2, 4.72, { color: NAVY, under: '#eef7f5', gap: 0.52, pen: 0.28, space: 0.40 });
  print(mesh, 'please don\'t feed him bread', 6, 5.2, 1.5, NAVY); print(mesh, 'legal tender for nothing', 6, 8.2, 1.5, NAVY);
  mesh.mark('glow'); secret(mesh, 'back', duck.areas); lidOn(mesh, eye); return { ...mesh.done(), eye };
}
