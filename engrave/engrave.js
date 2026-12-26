// looks at the duck with the graphics card and hands back plain arrays
import { trace, even } from './trace.js';
const get = (f) => fetch(f, { cache: 'no-store' }).then((r) => r.text());
const [duck, look] = await Promise.all([get('duck.glsl'), get('look.glsl')]);
const gl = document.createElement('canvas').getContext('webgl2');
gl.getExtension('EXT_color_buffer_float');
const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
const program = gl.createProgram();
gl.attachShader(program, compile(gl.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(gl_VertexID == 1 ? 3 : -1, gl_VertexID == 2 ? 3 : -1, 0, 1); }'));
gl.attachShader(program, compile(gl.FRAGMENT_SHADER, `#version 300 es\nprecision highp float;\n${duck}\n${look}`));
gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));

export function see({ w, h, x, y, unit, yaw, pitch, turn }) {
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  const tex = [0, 1, 2].map((i) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, w, h); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); return t; });
  gl.drawBuffers([0, 1, 2].map((i) => gl.COLOR_ATTACHMENT0 + i));
  gl.useProgram(program); gl.viewport(0, 0, w, h); const u = (n) => gl.getUniformLocation(program, n);
  gl.uniform2f(u('size'), w, h); gl.uniform4f(u('view'), x, y, unit, 0); gl.uniform1f(u('yaw'), yaw); gl.uniform1f(u('pitch'), pitch); gl.uniform1f(u('headTurn'), turn);
  // in strips, so the graphics card isn't busy for too long at once
  gl.enable(gl.SCISSOR_TEST); for (let k = 0; k < h; k += 64) { gl.scissor(0, k, w, 64); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); } gl.disable(gl.SCISSOR_TEST);
  const out = [0, 1, 2].map((i) => { gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); const a = new Float32Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, a); return a; });
  tex.forEach((t) => gl.deleteTexture(t)); gl.deleteFramebuffer(fb);
  return { w, h, pos: out[0], norm: out[1], tone: out[2] };
}

// everything below is in millimetres on the note, y down
export const NOTE = { w: 76, h: 140 };
const PX = 20; // pixels per millimetre
export const SHOT = { scale: 21.4, top: 24, bottom: 105, yaw: 1.10, pitch: 0.12, turn: -0.70, midX: -0.245, water: 100 };

// how much ink a material takes in full light
const DARK = { 1: 0.0, 2: 0.10, 3: 0.0, 3.5: 0.0, 4: 0.06, 5: 0.0, 6: 0.05, 7: 0.30, 8: 0.70, 9: 0.0, 10: 0.92 };

export function engrave(back = false, gap = 0.5) {
  const S = SHOT, w = NOTE.w * PX, h = (S.bottom - S.top) * PX, unit = 1 / (S.scale * PX);
  // the middle of the picture, in units. the back shows him from the other side, so left and right swap
  const midY = (S.water - (S.top + S.bottom) / 2) / S.scale, x = S.midX * (back ? -1 : 1);
  const s = see({ w, h, x, y: midY, unit, yaw: S.yaw + (back ? Math.PI : 0), pitch: S.pitch * (back ? -1 : 1), turn: S.turn });
  const n = w * h, F = new Float32Array(n), M = new Float32Array(n), D = new Float32Array(n).fill(-999), C = new Float32Array(n), on = new Uint8Array(n);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const o = j * w + i, a = ((h - 1 - j) * w + i) * 4; if (!s.pos[a + 3]) continue;
    on[o] = 1; M[o] = Math.round(s.norm[a + 3] * 2) / 2; D[o] = s.tone[a + 1] * S.scale; const Y = S.top + (j + 0.5) / PX;
    const slope = M[o] === 1 ? 0.10 : 0.34, ruffle = M[o] === 4 || M[o] === 6 ? 0.42 * Math.min(1, s.tone[a + 2] * 2.4) : 0;
    F[o] = (Y - slope * D[o]) / gap - ruffle;
    const seen = Math.max(0, Math.min(1, (s.tone[a] * (1 - (DARK[M[o]] ?? 0.3)) - 0.02) / 0.80));
    C[o] = (1 - Math.pow(seen, 0.72)) * (M[o] === 3 || M[o] === 3.5 ? 0.5 : M[o] === 9 ? 0.55 : 1);
  }
  const same = (a, b) => on[a] && on[b] && Math.abs(D[a] - D[b]) < 1.1 && (M[a] === 1) === (M[b] === 1) && M[a] !== 10 && M[b] !== 10;
  const at = (p) => [(p[0] + 0.5) / PX, S.top + (p[1] + 0.5) / PX];
  const pick = (A, p) => A[Math.max(0, Math.min(h - 1, Math.round(p[1]))) * w + Math.max(0, Math.min(w - 1, Math.round(p[0])))];
  const mean = (A, p, r) => { let t = 0, c = 0; for (let y = -r; y <= r; y += r / 2) for (let q = -r; q <= r; q += r / 2) { const i = Math.round(p[0] + q), j = Math.round(p[1] + y); if (i < 0 || j < 0 || i >= w || j >= h || !on[j * w + i]) continue; t += A[j * w + i]; c++; } return c ? t / c : 0; };

  // how far apart the lines are here, in millimetres
  const apart = (p) => { const i = Math.max(3, Math.min(w - 4, Math.round(p[0]))), j = Math.max(3, Math.min(h - 4, Math.round(p[1]))), o = j * w + i; const d = (a, b) => (on[a] && on[b] && same(a, o) && same(b, o) ? (F[a] - F[b]) / 6 : 0); const g = Math.hypot(d(o + 3, o - 3), d(o + 3 * w, o - 3 * w)) * PX; return g > 0.2 ? 1 / g : gap; };

  const lines = trace(F, w, h, same).map((l) => even(l.points, 0.36 * PX)).filter((l) => l.length > 2).map((l) => {
    if (l[0][0] > l.at(-1)[0]) l.reverse();
    let room = l.map((p) => Math.max(0.12, Math.min(0.95, apart(p)))); for (let k = 0; k < 3; k++) room = room.map((r, i) => ((room[i - 1] ?? r) + r + (room[i + 1] ?? r)) / 3);
    return l.map((p, i) => { const [x, y] = at(p); return { x, y, w: mean(C, p, 3), m: pick(M, p), r: room[i] }; });
  });

  // the edge of an area, as closed loops
  const around = (inside, least = 0.6) => {
    const W = w + 4, H = h + 4, A = new Float32Array(W * H), B = new Float32Array(W * H);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (inside(j * w + i)) A[(j + 2) * W + i + 2] = 1;
    for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { let t = 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) t += A[(j + y) * W + i + x]; B[j * W + i] = t / 9; }
    return trace(B, W, H, () => true).map((l) => l.points.map((p) => [p[0] - 2, p[1] - 2])).map((l) => soften(even(l, 0.3 * PX), 2)).map((l) => l.map(at)).filter((l) => Math.abs(area(l)) > least);
  };
  const areas = {
    all: around((o) => on[o]), flank: around((o) => M[o] === 5), breast: around((o) => M[o] === 4), wing: around((o) => M[o] === 6 || M[o] === 7 || M[o] === 3.5), white: around((o) => M[o] === 7 || M[o] === 3.5), shiny: around((o) => M[o] === 7),
    rump: around((o) => M[o] === 8), head: around((o) => M[o] === 2 || M[o] === 10, 2), bill: around((o) => M[o] === 1),
  };
  const eye = around((o) => M[o] === 10, 0.2)[0], e = { x: 0, y: 0, r: 0 };
  if (eye) { for (const p of eye) { e.x += p[0] / eye.length; e.y += p[1] / eye.length; } e.r = Math.sqrt(Math.abs(area(eye)) / Math.PI); }
  return { lines, areas, eye: e, gap };
}
const area = (l) => { let t = 0; for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length]; t += a[0] * b[1] - b[0] * a[1]; } return t / 2; };
const soften = (l, times) => { const closed = Math.hypot(l[0][0] - l.at(-1)[0], l[0][1] - l.at(-1)[1]) < 1; for (let k = 0; k < times; k++) l = l.map((p, i) => { const a = l[i - 1] ?? (closed ? l.at(-2) : p), b = l[i + 1] ?? (closed ? l[1] : p); return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; }); return l; };
