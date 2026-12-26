// the signature. stripe passes on up to 200 letters with a payment, so the whole drawing has to fit in there
import { SIGN, print } from './note.js';
import { FONT, step, capitals } from './letters.js';
import { Mesh, KIND } from './mesh.js';

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', NAMES = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,'&-!?()$/:";
export const FIELD = { x: SIGN.x - 1, y: SIGN.y - 2.2, w: SIGN.w + 2, h: SIGN.h + 5.4 }, LONGEST = 24; // where the pen writes, and letters in a name
const STEPS = Array.from({ length: 16 }, (_, i) => 0.45 * 1.13 ** i), WAYS = 32, FULL = 200 * 6;
const { hypot, round, min, max, cos, sin, atan2, PI } = Math;

export const cleanName = (t) => capitals((t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')).split('').filter((c) => NAMES.includes(c)).join('').replace(/\s+/g, ' ').trimStart().slice(0, LONGEST);

// a stroke becomes steps of the same length, each in one of 32 directions. every step aims at the real line again, so mistakes don't add up
function walk(stroke, d) {
  const cx = (p) => round(((p[0] - FIELD.x) / FIELD.w) * 255), cy = (p) => round(((p[1] - FIELD.y) / FIELD.h) * 127), a = [cx(stroke[0]), cy(stroke[0])].map((v, i) => max(0, min(i ? 127 : 255, v)));
  let x = FIELD.x + (a[0] / 255) * FIELD.w, y = FIELD.y + (a[1] / 127) * FIELD.h, i = 0; const ways = [];
  for (;;) {
    let j = i; while (j < stroke.length && hypot(stroke[j][0] - x, stroke[j][1] - y) < d) j++;
    let to = stroke[j]; if (!to) { to = stroke[stroke.length - 1]; if (hypot(to[0] - x, to[1] - y) < d * 0.55) break; i = stroke.length; } else i = j;
    const w = round((atan2(to[1] - y, to[0] - x) / (2 * PI)) * WAYS); ways.push((w + WAYS) % WAYS); x += d * cos((w / WAYS) * 2 * PI); y += d * sin((w / WAYS) * 2 * PI); if (i >= stroke.length || ways.length > 400) break;
  }
  return { a, ways };
}

// gives null if there's too much ink to fit
export function pack({ strokes, name = '' }) {
  const who = cleanName(name).trimEnd(); if (strokes.length > 31) return null;
  for (let s = 0; s < STEPS.length; s++) {
    const bits = [], put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1); }; put(1, 3); put(who.length, 5); for (const c of who) put(NAMES.indexOf(c), 6);
    const lines = strokes.map((l) => walk(l, STEPS[s])); put(s, 4); put(lines.length, 5);
    for (const { a, ways } of lines) { put(a[0], 8); put(a[1], 7); put(min(511, ways.length), 9); for (const w of ways.slice(0, 511)) put(w, 5); }
    if (bits.length > FULL) continue;
    let out = ''; for (let i = 0; i < bits.length; i += 6) out += ABC[parseInt(bits.slice(i, i + 6).join('').padEnd(6, '0'), 2)]; return out;
  }
  return null;
}

export function unpack(text) {
  if (!text || !/^[\w-]{4,200}$/.test(text)) return null;
  const bits = [...text].flatMap((c) => [...ABC.indexOf(c).toString(2).padStart(6, '0')].map(Number)); let at = 0; const get = (n) => { let v = 0; for (let i = 0; i < n; i++) v = v * 2 + (bits[at++] ?? 0); return v; };
  if (get(3) !== 1) return null; let name = ''; for (let n = get(5); n > 0; n--) name += NAMES[get(6)] ?? '';
  const d = STEPS[get(4)], strokes = [];
  for (let n = get(5); n > 0; n--) { let x = FIELD.x + (get(8) / 255) * FIELD.w, y = FIELD.y + (get(7) / 127) * FIELD.h; const l = [[x, y]]; for (let k = get(9); k > 0 && at < bits.length; k--) { const w = (get(5) / WAYS) * 2 * PI; l.push([(x += d * cos(w)), (y += d * sin(w))]); } strokes.push(l); }
  name = name.trim(); return { name, strokes: strokes.length ? strokes : typed(name) };
}

// for people who'd rather type: the name in slanted letters
export function typed(name) {
  const t = cleanName(name).trimEnd(); if (!t) return []; const wide = [...t].reduce((s, c) => s + step(c), 0), h = min(6.4, (SIGN.w - 4) / wide), out = []; let x = SIGN.x + 1.6; const y = SIGN.y + SIGN.h - h - 1.1;
  for (const c of t) { if (c !== ' ') for (const s of FONT[c].strokes) out.push(s.flatMap((p, i) => { const q = s[i - 1], at = (p) => [x + p[0] * h + (1 - p[1]) * h * 0.32, y + p[1] * h]; return q && hypot(p[0] - q[0], p[1] - q[1]) > 0.3 ? [at([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]), at(p)] : [at(p)]; })); x += step(c) * h; } return out;
}

const curved = (p) => { if (p.length < 3) return p; const out = []; for (let i = 0; i < p.length - 1; i++) { const a = p[i - 1] ?? p[i], b = p[i], c = p[i + 1], d = p[i + 2] ?? c; for (let k = 0; k < 5; k++) { const t = k / 5, u = t * t, v = u * t; out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * v))); } } out.push(p[p.length - 1]); return out; };

// everything on the signature line. the pen has a flat tip: thin going up to the right, thick going down
export function written({ strokes = [], name = '', on = '' }, ink = '#1c37a0', small = '#15204a') {
  const mesh = new Mesh();
  for (const s of strokes) {
    if (s.length < 2) { const [x, y] = s[0]; mesh.area(Array.from({ length: 14 }, (_, i) => [x + 0.32 * cos((i / 14) * 2 * PI), y + 0.32 * sin((i / 14) * 2 * PI)]), ink); continue; }
    const p = curved(s), n = p.length - 1; let w = p.map((q, i) => { const a = p[max(0, i - 2)], b = p[min(n, i + 2)], way = atan2(b[1] - a[1], b[0] - a[0]); return 0.19 + 0.40 * Math.abs(sin(way + 0.70)); });
    for (let k = 0; k < 4; k++) w = w.map((v, i) => ((w[i - 1] ?? v) + v + (w[i + 1] ?? v)) / 3);
    w = w.map((v, i) => v * min(1, 0.45 + i / 5, 0.25 + (n - i) / 7)); mesh.line(p, w, ink); mesh.line(p, w, '#4f9dff', { kind: KIND.glow }); mesh.line(p, 2.2, '#2f6dff', { kind: KIND.glow, alpha: 0.5 }); // it glows under uv too
  }
  // under the line: who, and when. if both don't fit, the least important words go first
  const y = SIGN.y + SIGN.h + 0.9, wide = (t) => [...capitals(t)].reduce((n, c) => n + step(c), 0) * 1.12, right = on || 'not valid until signed', fits = ([a, b]) => wide(a) + wide(b) < SIGN.w - 0.8;
  const [left, end] = [[name ? `${name}, treasurer` : 'treasurer', right], [name, right], [`${name}, treasurer`, '']].find(fits) ?? [name, ''];
  print(mesh, left, SIGN.x, y, 1.12, small); if (end) print(mesh, end, SIGN.x + SIGN.w, y, 1.12, small, { align: 1 });
  return mesh.done();
}

// the first part of a signature, the way it looked while it was being written. t goes from 0 to 1
export function partly(strokes, t) {
  let left = strokes.reduce((n, s) => n + s.length + 3, 0) * t; const out = [];
  for (const s of strokes) { if (left < 1) break; out.push(s.slice(0, Math.ceil(left))); left -= s.length + 3; } return out;
}
