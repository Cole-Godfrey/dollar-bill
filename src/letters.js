// the letters, drawn as pen strokes. capitals are 1 high, small letters have a body 1 high. y goes down
// M move, L line, E part of an ellipse: middle x,y, radius x,y, from and to in degrees
const CAPITALS = {
  A: 'M0,1L.31,0L.62,1M.11,.66L.51,.66', B: 'M0,0L0,1M0,0L.3,0E.3,.24,.24,.24,-90,90L0,.48M.3,.48E.3,.74,.28,.26,-90,90L0,1', C: 'E.36,.5,.36,.5,-48,-312', D: 'M0,0L0,1M0,0L.2,0E.2,.5,.42,.5,-90,90L0,1',
  E: 'M.5,0L0,0L0,1L.5,1M0,.48L.42,.48', F: 'M.5,0L0,0L0,1M0,.5L.42,.5', G: 'E.36,.5,.36,.5,-48,-330L.69,.55L.42,.55', H: 'M0,0L0,1M.6,0L.6,1M0,.48L.6,.48', I: 'M0,0L0,1', J: 'M.42,0L.42,.73E.21,.73,.21,.27,0,170',
  K: 'M0,0L0,1M.54,0L0,.6M.2,.4L.58,1', L: 'M0,0L0,1L.48,1', M: 'M0,1L0,0L.38,.7L.76,0L.76,1', N: 'M0,1L0,0L.6,1L.6,0', O: 'E.37,.5,.37,.5,0,360', P: 'M0,1L0,0L.3,0E.3,.28,.28,.28,-90,90L0,.56', Q: 'E.37,.5,.37,.5,0,360M.46,.72L.74,1.06',
  R: 'M0,1L0,0L.3,0E.3,.27,.27,.27,-90,90L0,.54M.26,.54L.58,1', S: 'E.28,.25,.26,.25,-25,-270E.28,.75,.28,.25,-90,155', T: 'M0,0L.6,0M.3,0L.3,1', U: 'M0,0L0,.7E.3,.7,.3,.3,180,0L.6,0', V: 'M0,0L.31,1L.62,0', W: 'M0,0L.22,1L.44,.15L.66,1L.88,0',
  X: 'M0,0L.6,1M.6,0L0,1', Y: 'M0,0L.3,.5L.6,0M.3,.5L.3,1', Z: 'M0,0L.56,0L0,1L.56,1',
  0: 'E.32,.5,.32,.5,0,360', 1: 'M0,.2L.24,0L.24,1', 2: 'E.29,.28,.28,.28,-170,30L0,1L.58,1', 3: 'E.27,.25,.25,.25,-155,90M.27,.5E.27,.75,.28,.25,-90,155', 4: 'M.44,1L.44,0L0,.7L.6,.7', 5: 'M.5,0L.08,0L.04,.44E.27,.68,.29,.32,-128,140',
  6: 'M.44,0L.07,.52E.3,.7,.3,.3,-150,210', 7: 'M0,0L.54,0L.18,1', 8: 'E.29,.25,.24,.25,0,360E.29,.75,.29,.25,0,360', 9: 'M.16,1L.53,.48E.3,.3,.3,.3,30,390',
  '.': 'M0,.97L0,1', ',': 'M.04,.95L-.03,1.15', ';': 'M.02,.4L.02,.43M.04,.95L-.03,1.15', ':': 'M0,.4L0,.43M0,.95L0,.98', "'": 'M.04,0L0,.26', '"': 'M.04,0L0,.26M.22,0L.18,.26', '-': 'M0,.52L.32,.52', '(': 'E.42,.5,.42,.68,-128,-232', ')': 'E-.2,.5,.42,.68,-52,52',
  $: 'E.28,.29,.26,.21,-25,-270E.28,.71,.28,.21,-90,155M.28,-.06L.28,1.06', '!': 'M0,0L0,.68M0,.97L0,1', '?': 'E.27,.27,.26,.27,-170,70L.27,.7M.27,.97L.27,1', '&': 'M.66,1L.1,.3E.27,.2,.18,.2,-210,60L.06,.62E.26,.75,.26,.25,-160,-300L.64,.52', '/': 'M0,1L.4,0',
};
const SMALL = {
  a: 'M1,0L1,1|E.5,.5,.5,.5,0,360', b: 'M0,-.62L0,1|E.5,.5,.5,.5,180,540', d: 'M1,-.62L1,1|E.5,.5,.5,.5,0,360', e: 'M0,.5L1,.5|M1,.5E.5,.5,.5,.5,0,-312', i: 'M0,0L0,1', l: 'M0,-.62L0,1', n: 'M0,0L0,1|M0,1L0,.5E.5,.5,.5,.5,180,360L1,1',
  o: 'E.5,.5,.5,.5,-90,270', r: 'M0,0L0,1|M0,1L0,.5E.5,.5,.5,.5,180,298',
};

function strokes(path) {
  const all = []; let line = null;
  for (const [, c, args] of path.matchAll(/([MLE])([^MLE|]+)/g)) {
    const a = args.split(',').map(Number);
    if (c === 'M') all.push(line = [[a[0], a[1]]]);
    else if (c === 'L') line.push([a[0], a[1]]);
    else {
      const n = Math.max(3, Math.ceil(Math.abs(a[5] - a[4]) / 12)), arc = Array.from({ length: n + 1 }, (_, i) => { const t = ((a[4] + ((a[5] - a[4]) * i) / n) * Math.PI) / 180; return [a[0] + a[2] * Math.cos(t), a[1] + a[3] * Math.sin(t)]; });
      if (line && Math.hypot(line.at(-1)[0] - arc[0][0], line.at(-1)[1] - arc[0][1]) < 0.12) line.push(...arc.slice(1)); else all.push(line = arc);
    }
  }
  return all;
}
const widest = (s) => Math.max(...s.flat().map((p) => p[0]));

export const FONT = Object.fromEntries(Object.entries(CAPITALS).map(([c, d]) => { const s = strokes(d); return [c, { strokes: s, wide: widest(s) }]; }));
export const BODY = Object.fromEntries(Object.entries(SMALL).map(([c, d]) => { const s = d.split('|').flatMap(strokes); return [c, { strokes: s, wide: widest(s) }]; }));
export const PEN = 0.15, SPACE = 0.42, BETWEEN = 0.27; // pen width, a space, and the gap between letters, for letters 1 high
export const CHARS = Object.keys(FONT), SPOT = Object.fromEntries(CHARS.map((c, i) => [c, i]));
export const step = (c) => (c === ' ' ? SPACE : (FONT[c]?.wide ?? 0) + BETWEEN);
const PLAIN = { '’': "'", '‘': "'", '“': '"', '”': '"', '\n': ' ' };
export const capitals = (text) => [...text.toUpperCase()].map((c) => PLAIN[c] ?? c).filter((c) => c === ' ' || FONT[c]).join('');

// one picture with every letter in it. each pixel says how far it is from the pen's path, so the letters stay sharp at any size
export const CELL = 64, COLS = 8, ROWS = Math.ceil(CHARS.length / COLS), REACH = 0.22;
export const BOX = 1.45; // a cell is this wide and high, with the letter's top left corner at (0.2, 0.2)
export function atlas() {
  const px = new Uint8Array(CELL * CELL * COLS * ROWS);
  CHARS.forEach((c, i) => {
    const X = (i % COLS) * CELL, Y = Math.floor(i / COLS) * CELL, segs = FONT[c].strokes.flatMap((s) => s.slice(1).map((b, k) => [s[k], b]));
    for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
      const u = ((x + 0.5) / CELL) * BOX - 0.2, v = ((y + 0.5) / CELL) * BOX - 0.2; let d = 9;
      for (const [a, b] of segs) { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((u - a[0]) * dx + (v - a[1]) * dy) / (dx * dx + dy * dy || 1))); d = Math.min(d, Math.hypot(u - a[0] - dx * t, v - a[1] - dy * t)); }
      px[(Y + y) * CELL * COLS + X + x] = Math.max(0, Math.min(255, Math.round(255 * (0.5 - (d - PEN / 2) / (2 * REACH)))));
    }
  });
  return { px, w: CELL * COLS, h: CELL * ROWS };
}
