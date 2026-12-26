// follows the lines f = 0.5, 1.5, 2.5 ... through a picture of numbers. returns a list of lines, each a list of [x, y] in pixels
// ok(a, b) says whether two neighbouring pixels belong to the same surface
export function trace(f, w, h, ok) {
  const found = new Map(); // level -> pieces, by the grid edge they start from
  const cross = (a, b, k) => (k - f[a]) / (f[b] - f[a]);
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
    const a = y * w + x, b = a + 1, d = a + w, c = d + 1; if (!ok(a, b) || !ok(a, d) || !ok(b, c) || !ok(d, c)) continue;
    const lo = Math.min(f[a], f[b], f[c], f[d]), hi = Math.max(f[a], f[b], f[c], f[d]); if (hi - lo > 6) continue;
    for (let k = Math.ceil(lo - 0.5) + 0.5; k < hi; k++) {
      const s = (f[a] > k) | ((f[b] > k) << 1) | ((f[c] > k) << 2) | ((f[d] > k) << 3); if (s === 0 || s === 15) continue;
      // edges: 0 top a-b, 1 right b-c, 2 bottom d-c, 3 left a-d
      const at = [() => [x + cross(a, b, k), y, a * 2], () => [x + 1, y + cross(b, c, k), b * 2 + 1], () => [x + cross(d, c, k), y + 1, d * 2], () => [x, y + cross(a, d, k), a * 2 + 1]];
      const pairs = { 1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 2], [1, 0]], 6: [[0, 2]], 7: [[3, 2]], 8: [[2, 3]], 9: [[2, 0]], 10: [[0, 3], [2, 1]], 11: [[2, 1]], 12: [[1, 3]], 13: [[1, 0]], 14: [[0, 3]] }[s];
      if (!found.has(k)) found.set(k, new Map());
      const m = found.get(k);
      for (const [p, q] of pairs) { const P = at[p](), Q = at[q](); for (const [A, B] of [[P, Q], [Q, P]]) { if (!m.has(A[2])) m.set(A[2], []); m.get(A[2]).push([A, B]); } }
    }
  }
  const lines = [];
  for (const [k, m] of [...found].sort((p, q) => p[0] - q[0])) {
    const used = new Set(), key = (e) => (e[0][2] < e[1][2] ? `${e[0][2]} ${e[1][2]}` : `${e[1][2]} ${e[0][2]}`);
    const walk = (start) => {
      const line = []; let at = start;
      for (;;) { const e = (m.get(at) || []).find((s) => !used.has(key(s))); if (!e) return line; used.add(key(e)); if (!line.length) line.push([e[0][0], e[0][1]]); line.push([e[1][0], e[1][1]]); at = e[1][2]; }
    };
    const ends = [...m].filter(([, v]) => v.length === 1).map(([e]) => e);
    for (const e of ends) { const l = walk(e); if (l.length > 1) lines.push({ k, points: l }); }
    for (const e of m.keys()) { const l = walk(e); if (l.length > 2) lines.push({ k, points: l, ring: true }); }
  }
  return lines;
}

// the same line with evenly spaced points
export function even(points, step) {
  const at = [0]; for (let i = 1; i < points.length; i++) at.push(at[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const all = at.at(-1), n = Math.max(1, Math.round(all / step)), out = []; let j = 0;
  for (let i = 0; i <= n; i++) { const s = (all * i) / n; while (j < at.length - 2 && at[j + 1] < s) j++; const t = at[j + 1] > at[j] ? (s - at[j]) / (at[j + 1] - at[j]) : 0; out.push([points[j][0] + (points[j + 1][0] - points[j][0]) * t, points[j][1] + (points[j + 1][1] - points[j][1]) * t]); }
  return out;
}
