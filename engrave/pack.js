// writes both sides of the duck into one small file. src/duck.js reads it
import { AREAS } from '../src/duck.js';
const U = 200; // steps per millimetre

export function pack(sides) {
  const out = []; const u8 = (v) => out.push(v & 255), u16 = (v) => { u8(v); u8(v >> 8); };
  const path = (pts) => {
    let [x, y] = pts[0].map((v) => Math.round(v * U)); u16(pts.length); u16(x); u16(y);
    for (const p of pts.slice(1)) { const a = Math.round(p[0] * U), b = Math.round(p[1] * U); if (Math.abs(a - x) > 127 || Math.abs(b - y) > 127) throw new Error('step too long'); u8(a - x); u8(b - y); x = a; y = b; }
  };
  for (const { lines, areas, eye } of sides) {
    u16(lines.length);
    for (const l of lines) {
      path(l.map((p) => [p.x, p.y])); for (const p of l) u8(Math.round(Math.max(0, Math.min(1, p.w)) * 255)); for (const p of l) u8(Math.round(p.r * 255));
      const runs = []; for (const p of l) { if (runs.at(-1)?.[0] === p.m) runs.at(-1)[1]++; else runs.push([p.m, 1]); }
      u8(runs.length); for (const [m, n] of runs) { u8(m * 2); u16(n); }
    }
    for (const k of AREAS) { u8(areas[k].length); for (const l of areas[k]) path(l); }
    u16(eye.x * U); u16(eye.y * U); u16(eye.r * U);
  }
  return new Uint8Array(out);
}
