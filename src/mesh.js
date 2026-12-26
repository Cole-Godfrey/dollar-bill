// collects lines, areas and letters into arrays the graphics card can take
export const KIND = { plain: 0, words: 1, shift: 2, foil: 3, glow: 4, lid: 5, neon: 6 };
const BYTES = 24, LETTER = 24;
const rgb = (c) => (typeof c === 'string' ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c);

export class Mesh {
  constructor() { this.n = 0; this.room = 4096; this.buf = new ArrayBuffer(this.room * BYTES); this.v = new DataView(this.buf); this.index = []; this.letters = []; this.marks = {}; }
  mark(name) { this.marks[name] = { index: this.index.length, letters: this.letters.length }; }

  point(x, y, nx, ny, half, c, alpha, kind, side) {
    if (this.n === this.room) { this.room *= 2; const b = new ArrayBuffer(this.room * BYTES); new Uint8Array(b).set(new Uint8Array(this.buf)); this.buf = b; this.v = new DataView(b); }
    const o = this.n * BYTES, v = this.v;
    v.setFloat32(o, x, true); v.setFloat32(o + 4, y, true); v.setInt16(o + 8, nx * 8000, true); v.setInt16(o + 10, ny * 8000, true); v.setFloat32(o + 12, half, true);
    v.setUint8(o + 16, c[0]); v.setUint8(o + 17, c[1]); v.setUint8(o + 18, c[2]); v.setUint8(o + 19, Math.round(alpha * 255)); v.setUint8(o + 20, kind); v.setUint8(o + 21, side > 0 ? 255 : 0);
    return this.n++;
  }

  // a line that can change its width, colour and strength on the way
  line(points, width, color, { kind = KIND.plain, alpha = 1, closed = false } = {}) {
    const n = points.length; if (n < 2) return; const at = (v, i) => (typeof v === 'function' ? v(points[i], i) : Array.isArray(v) && v.length === n && typeof v !== 'string' ? v[i] : v);
    let one = typeof color === 'string' || (Array.isArray(color) && typeof color[0] === 'number') ? rgb(color) : null, last = -1;
    for (let i = 0; i < n; i++) {
      const p = points[i], a = points[i - 1] ?? (closed ? points[n - 2] : p), b = points[i + 1] ?? (closed ? points[1] : p);
      let ax = p[0] - a[0], ay = p[1] - a[1], bx = b[0] - p[0], by = b[1] - p[1]; const la = Math.hypot(ax, ay) || 1, lb = Math.hypot(bx, by) || 1; ax /= la; ay /= la; bx /= lb; by /= lb;
      if (p === a) { ax = bx; ay = by; } if (p === b) { bx = ax; by = ay; }
      let nx = -(ay + by), ny = ax + bx; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; const m = Math.min(3, 1 / Math.max(0.33, nx * -ay + ny * ax)); // longer at corners, so the width stays the same
      const c = one ?? rgb(at(color, i)), h = at(width, i) / 2, s = at(alpha, i);
      const k = this.point(p[0], p[1], nx * m, ny * m, h, c, s, kind, 1); this.point(p[0], p[1], -nx * m, -ny * m, h, c, s, kind, -1);
      if (last >= 0) this.index.push(last, last + 1, k, k, last + 1, k + 1); last = k;
    }
  }

  // a filled area. loop is a list of points around it
  area(loop, color, { kind = KIND.plain, alpha = 1 } = {}) {
    const c = rgb(color), pts = loop.slice(); if (Math.hypot(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]) < 1e-6) pts.pop(); if (pts.length < 3) return;
    const first = this.n; for (const p of pts) this.point(p[0], p[1], 0, 0, -1, c, alpha, kind, 1);
    for (const t of ears(pts)) this.index.push(first + t);
  }

  letter(x, y, ux, uy, spot, color, alpha = 1, kind = KIND.plain) { this.letters.push([x, y, ux, uy, spot, color, alpha, kind]); }

  done() {
    const b = new ArrayBuffer(this.letters.length * LETTER), v = new DataView(b);
    this.letters.forEach(([x, y, ux, uy, spot, color, alpha, kind], i) => { const o = i * LETTER, c = rgb(color); [x, y, ux, uy].forEach((k, j) => v.setFloat32(o + j * 4, k, true)); c.forEach((k, j) => v.setUint8(o + 16 + j, k)); v.setUint8(o + 19, Math.round(alpha * 255)); v.setUint8(o + 20, spot); v.setUint8(o + 21, kind); });
    this.mark('end'); return { points: new Uint8Array(this.buf, 0, this.n * BYTES), index: new Uint32Array(this.index), letters: b, marks: this.marks };
  }
}

const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
// cuts an area into triangles, one corner at a time
function ears(p) {
  let turn = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; turn += a[0] * b[1] - b[0] * a[1]; }
  const left = p.map((_, i) => i), out = []; if (turn < 0) left.reverse(); let tries = 0, i = 0;
  while (left.length > 3 && tries < left.length) {
    const n = left.length, a = left[(i + n - 1) % n], b = left[i % n], c = left[(i + 1) % n]; const A = p[a], B = p[b], C = p[c];
    let ok = cross(A, B, C) > 1e-9; if (ok) for (const k of left) { if (k === a || k === b || k === c) continue; const q = p[k]; if (cross(A, B, q) >= 0 && cross(B, C, q) >= 0 && cross(C, A, q) >= 0) { ok = false; break; } }
    if (ok || Math.abs(cross(A, B, C)) <= 1e-9) { if (ok) out.push(a, b, c); left.splice(i % n, 1); tries = 0; } else { i++; tries++; } i %= left.length;
  }
  if (left.length === 3) out.push(...left); return out;
}
