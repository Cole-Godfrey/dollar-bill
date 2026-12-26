// prints the note on the screen. every line is drawn again for every frame, so it stays sharp however close you get
import { KIND } from './mesh.js';
import { W, H, POND, FISH, inEye } from './note.js';
import { atlas, CELL, COLS, ROWS, REACH, BOX } from './letters.js';

const HEAD = `#version 300 es
precision highp float;
#define PI 3.14159265
const vec2 SIZE = vec2(${W}.0, ${H}.0); const float POND = ${POND}.0;
uniform vec2 uFocus, uMid, uView, uBend; uniform mat2 uBasis; uniform mat3 uTurn; uniform float uScale, uFar, uSide;
uniform float uLight, uUv, uTime, uBlink, uGhost; uniform vec3 uEye;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
`;
// from millimetres on the note to the screen. the note can turn, lean and bend
const PLACE = `
float bend(vec2 p) { return uBend.x * sin(PI * p.x / SIZE.x) + uBend.y * sin(PI * p.y / SIZE.y); }
vec3 facing(vec2 p) { vec2 s = uBasis * vec2(uBend.x * PI / SIZE.x * cos(PI * p.x / SIZE.x), uBend.y * PI / SIZE.y * cos(PI * p.y / SIZE.y)); return normalize(uTurn * vec3(-s, 1.0)) * uSide; }
vec3 place(vec2 p) { return uTurn * vec3(uBasis * (p - uFocus) * uScale, (bend(p) - bend(uFocus)) * uScale); }
vec4 show(vec3 P) { float w = max(1.0 - P.z / uFar, 0.05); return vec4(((uMid * w + P.xy) / uView * 2.0 - w) * vec2(1, -1), 0.0, w); }
`;
const LIGHT = `
const vec3 LAMP = vec3(-0.36, -0.56, 0.745);
float lit(vec3 n) { return 0.62 + 0.51 * max(dot(n, LAMP), 0.0); }
vec3 rainbow(float t) { t = fract(t); return clamp(vec3(abs(t * 6.0 - 3.0) - 1.0, 2.0 - abs(t * 6.0 - 2.0), 2.0 - abs(t * 6.0 - 4.0)), 0.0, 1.0); }
// what the room does to a printed colour: daylight, a lamp behind the note, or the uv lamp
vec3 room(vec3 c, float l) { vec3 day = c * l; vec3 behind = c * vec3(1.04, 0.96, 0.82) * mix(0.80, 1.04, dot(c, vec3(0.33))); vec3 uv = c * vec3(0.085, 0.055, 0.30) + vec3(0.012, 0.006, 0.05); return mix(mix(day, behind, uLight), uv, uUv); }
// his head goes from green to blue to violet, like a real one
vec3 shift(vec3 c, vec3 n, vec2 p) { float t = clamp(0.5 + (n.x * 2.1 + n.y * 1.3) + 0.35 * sin(p.x * 0.10 - p.y * 0.07) - 0.42, 0.0, 1.0); float g = dot(c, vec3(0.3, 0.5, 0.2)); vec3 to = t < 0.5 ? mix(c, vec3(0.02, 0.42, 0.62) * (0.35 + 1.25 * g), t * 2.0) : mix(vec3(0.02, 0.42, 0.62) * (0.35 + 1.25 * g), vec3(0.36, 0.16, 0.66) * (0.40 + 1.2 * g), t * 2.0 - 1.0); return mix(c, to, 0.94); }
`;

const INK_V = HEAD + PLACE + `
layout(location = 0) in vec2 aP; layout(location = 1) in vec2 aN; layout(location = 2) in float aHalf; layout(location = 3) in vec4 aColor; layout(location = 4) in vec2 aKind;
out vec4 vColor; out vec3 vN; out vec2 vP; out vec3 vD; flat out float vKind; out vec2 vDir; uniform vec4 uFish; uniform vec2 uSwim;
void main() {
  vec2 at = aP; if (uFish.z != 0.0) { float tail = (uFish.x - at.x) * uFish.z; at += uSwim + vec2(0, sin(tail * 0.42 - uTime * uFish.w) * (0.12 + 0.085 * max(tail + 2.0, 0.0))); }
  vec3 P = place(at); vec4 q = show(P); vColor = aColor; vKind = floor(aKind.x * 255.0 + 0.5); vP = at; vN = facing(at); vD = vec3(0, 1e5, 1); vDir = vec2(0);
  if (aHalf >= 0.0) {
    vec2 n = aN * 4.096; float len = length(n); vec3 o = uTurn * vec3(uBasis * (n / len), 0.0); float shrink = length(o.xy) / q.w, px = aHalf * uScale * shrink, wide = max(px, 0.55);
    vec2 dir = o.xy / max(length(o.xy), 1e-4); q.xy += dir * (wide + 1.0) * len / uView * 2.0 * vec2(1, -1) * q.w;
    vD = vec3((aKind.y > 0.5 ? 1.0 : -1.0) * (wide + 1.0), wide, px / wide); vDir = dir * (aKind.y > 0.5 ? 1.0 : -1.0);
  }
  gl_Position = q;
}`;
const INK_F = HEAD + LIGHT + `
in vec4 vColor; in vec3 vN; in vec2 vP; in vec3 vD; flat in float vKind; in vec2 vDir; out vec4 color;
uniform float uWords, uLine;
void main() {
  float a = clamp(vD.y + 0.5 - abs(vD.x), 0.0, 1.0) * vD.z * vColor.a; vec3 c = vColor.rgb, n = normalize(vN); float l = lit(n);
  if (vKind == ${KIND.glow}.0) { if (min(min(vP.x, vP.y), min(SIZE.x - vP.x, SIZE.y - vP.y)) < 0.0) discard; float t = abs(vD.x) / vD.y; float g = vColor.a > 0.85 ? 1.0 : exp(-t * t * 5.0) * 0.6; color = vec4(c * a * g * uUv, 0.0); return; }
  if (vKind == ${KIND.lid}.0) { vec2 e = (vP - uEye.xy) / uEye.z; float edge = mix(-1.15, 1.15, uBlink) - 0.25 * (e.x * e.x); a *= clamp((edge - e.y) / max(fwidth(e.y), 1e-5) + 0.5, 0.0, 1.0); }
  if (vKind == ${KIND.words}.0) { a *= mix(1.0, uLine, uWords); if (vColor.a > 0.985 && vColor.a < 0.999) c = shift(c, n, vP); }
  if (vKind == ${KIND.shift}.0) c = shift(c, n, vP);
  if (vKind == ${KIND.foil}.0) {
    // the shiny patch on his wing. tip it and the ones turn into zeros
    vec2 g = vec2(vP.x + vP.y * 0.32, vP.y) * vec2(0.62, 0.46), f = fract(g) - 0.5; float way = n.x * 3.4 + n.y * 2.3, flip = smoothstep(-0.03, 0.03, n.x + n.y * 0.5 + 0.015 * sin(g.y * 2.0)), w = max(fwidth(g.x), 1e-4);
    float one = min(smoothstep(0.10 + w, 0.10 - w, abs(f.x + 0.02)) * step(abs(f.y), 0.36), 1.0); one = max(one, smoothstep(0.075 + w, 0.075 - w, abs(f.y + 0.36 - (0.08 - f.x) * 0.75 + 0.04)) * step(-0.26, f.x) * step(f.x, 0.08)); float o = smoothstep(0.075 + w, 0.075 - w, abs(length(f * vec2(1.35, 1.0)) - 0.30));
    float rows = 0.5 + 0.5 * sin((vP.y * 0.9 + vP.x * 0.3) * 6.2832 * 2.0); vec3 r = rainbow(way + 0.60 + 0.030 * vP.x - 0.022 * vP.y + 0.05 * rows), q = rainbow(way + 0.12 + 0.03 * vP.y); float shine = pow(max(dot(n, normalize(LAMP + vec3(0, 0, 1))), 0.0), 60.0);
    c = mix(vec3(0.16, 0.24, 0.66), r * 0.85 + 0.12, 0.55) + 0.22 * shine; c = mix(c, q * 0.45 + 0.55, 0.85 * mix(one, o, flip)); c = mix(c, vec3(0.12, 0.13, 0.2), uLight * 0.85); l = 1.0;
  }
  // printed lines stand up from the paper a little, which shows from close by
  float close = smoothstep(2.5, 9.0, vD.y) * step(vD.y, 9e4); if (close > 0.0 && vKind != ${KIND.foil}.0) { float t = clamp(vD.x / vD.y, -1.0, 1.0); l += close * 0.30 * dot(vDir, LAMP.xy) * t * t * t; }
  vec2 in_ = min(vP, SIZE - vP) / max(fwidth(vP), vec2(1e-5)) + 0.5; a *= clamp(min(in_.x, in_.y), 0.0, 1.0) * mix(1.0, uGhost, step(uGhost, 0.999)); if (vKind == ${KIND.words}.0 && vColor.a < 0.97) a *= 1.0 - 0.45 * uLight;
  vec3 k = room(c, l); if (vKind == ${KIND.neon}.0) k = mix(k, c * c * 1.25 + c * 0.12, uUv); color = vec4(k * a, a);
}`;

const TYPE_V = HEAD + PLACE + `
layout(location = 0) in vec4 aAt; layout(location = 1) in vec4 aColor; layout(location = 2) in vec2 aSpot;
out vec2 vUv; out vec4 vColor; out vec3 vN; out vec2 vP; flat out float vKind; flat out vec2 vCell;
uniform float uWords;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); vKind = floor(aSpot.y * 255.0 + 0.5); float spot = floor(aSpot.x * 255.0 + 0.5);
  if (vKind == ${KIND.words}.0 && uWords < 0.01) { gl_Position = vec4(2, 2, 2, 1); return; }
  vec2 u = c * ${BOX.toFixed(2)} - 0.2, p = aAt.xy + aAt.zw * u.x + vec2(-aAt.w, aAt.z) * u.y;
  vCell = vec2(mod(spot, ${COLS}.0), floor(spot / ${COLS}.0)); vUv = c; vColor = aColor; vP = p; vN = facing(aAt.xy); gl_Position = show(place(p));
}`;
const TYPE_F = HEAD + LIGHT + `
in vec2 vUv; in vec4 vColor; in vec3 vN; in vec2 vP; flat in float vKind; flat in vec2 vCell; out vec4 color; uniform sampler2D uType; uniform float uWords;
void main() {
  vec2 u = clamp(vUv, 0.5 / ${CELL}.0, 1.0 - 0.5 / ${CELL}.0); float d = texture(uType, (vCell + u) / vec2(${COLS}.0, ${ROWS}.0)).r - 0.5;
  float px = ${(BOX / (2 * REACH)).toFixed(4)} * fwidth(vUv.x) + 1e-6; px = max(px, ${(BOX / (2 * REACH)).toFixed(4)} * fwidth(vUv.y)); float a = clamp(d / px + 0.5, 0.0, 1.0) * vColor.a; if (vKind == ${KIND.words}.0) a *= uWords;
  vec3 n = normalize(vN), c = vColor.rgb; if (vKind == ${KIND.words}.0 && c.g > c.r * 2.0 && c.g > c.b * 1.3) c = shift(c, n, vP);
  if (vKind == ${KIND.glow}.0) { color = vec4(c * a * uUv, 0.0); return; }
  a *= mix(1.0, uGhost, step(uGhost, 0.999)); color = vec4(room(c, lit(n)) * a, a);
}`;

const PAPER_V = HEAD + PLACE + `
layout(location = 0) in vec2 aP; out vec2 vP; out vec3 vN; void main() { vP = aP * SIZE; vN = facing(vP); gl_Position = show(place(vP)); }`;
const PAPER_F = HEAD + LIGHT + `
in vec2 vP; in vec3 vN; out vec4 color; uniform float uFeet;
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float bar(vec2 p, vec2 a, vec2 b, float r, float s) { vec2 d = b - a; float h = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0); return length(p - a - d * h) - mix(r, s, h); }
float three(vec2 p, vec2 a, vec2 b, vec2 c) { vec2 e0 = b - a, e1 = c - b, e2 = a - c, v0 = p - a, v1 = p - b, v2 = p - c; vec2 q0 = v0 - e0 * clamp(dot(v0, e0) / dot(e0, e0), 0.0, 1.0), q1 = v1 - e1 * clamp(dot(v1, e1) / dot(e1, e1), 0.0, 1.0), q2 = v2 - e2 * clamp(dot(v2, e2) / dot(e2, e2), 0.0, 1.0); float s = sign(e0.x * e2.y - e0.y * e2.x); vec2 d = min(min(vec2(dot(q0, q0), s * (v0.x * e0.y - v0.y * e0.x)), vec2(dot(q1, q1), s * (v1.x * e1.y - v1.y * e1.x))), vec2(dot(q2, q2), s * (v2.x * e2.y - v2.y * e2.x))); return -sqrt(d.x) * sign(d.y); }
// the watermark: his feet, paddling. above 0 the paper is thinner and lets more light through
float foot(vec2 p, float t) {
  p *= 0.78;
  float push = sin(t), open = smoothstep(-0.5, 0.6, cos(t)); vec2 hip = vec2(0.0, -1.0); float a = 0.12 - 0.72 * push; vec2 knee = hip + 5.2 * vec2(sin(a * 0.6 - 0.25), cos(a * 0.6 - 0.25)), heel = knee + 6.6 * vec2(sin(a), cos(a));
  float f = mix(1.25, -0.62, open) + a * 0.35, s = mix(0.10, 0.50, open); vec2 t1 = heel + 8.2 * vec2(sin(f - s), cos(f - s)), t2 = heel + 9.2 * vec2(sin(f), cos(f)), t3 = heel + 8.2 * vec2(sin(f + s), cos(f + s));
  float bones = min(min(bar(p, hip, knee, 1.25, 0.85), bar(p, knee, heel, 0.80, 0.62)), min(bar(p, heel, t2, 0.62, 0.30), min(bar(p, heel, t1, 0.55, 0.28), bar(p, heel, t3, 0.55, 0.28)))), web = min(three(p, heel, t1, t2), three(p, heel, t2, t3));
  return smoothstep(0.45, -0.45, web) * 0.62 - smoothstep(0.42, -0.42, bones) * 1.15;
}
float mark(vec2 p) { if (uFeet < 0.0) return 0.0; if (uSide < 0.0) p.x = SIZE.x - p.x; float far_ = foot(vec2(p.x - 51.5, p.y - POND + 0.5), uFeet + PI); return (abs(far_) > 0.02 ? far_ * 0.75 : 0.0) * (1.0 - smoothstep(0.05, 0.3, abs(foot(vec2(p.x - 33.0, p.y - POND - 0.5), uFeet)))) + foot(vec2(p.x - 33.0, p.y - POND - 0.5), uFeet); }
void main() {
  vec2 p = vP; float px = max(length(dFdx(p)), length(dFdy(p))); vec3 n = normalize(vN);
  // paper is a mat of fibres. only the sizes you can see from here are worked out
  float first = max(0.0, floor(log2(0.5 / px)) - 5.0), g = 0.0, k = 0.5; for (int i = 0; i < 6; i++) { float f = exp2(first + float(i)); g += (noise(p * f + float(i) * 17.3) - 0.5) * k * smoothstep(0.7, 0.25, f * px); k *= 0.82; }
  float hair = 0.0; float hf = exp2(floor(log2(clamp(0.05 / px, 0.5, 64.0)))); vec2 w = p * hf + 2.6 * vec2(noise(p * hf * 0.35), noise(p * hf * 0.35 + 40.0)); hair = pow(1.0 - abs(2.0 * noise(w * vec2(0.5, 2.3)) - 1.0), 14.0) + pow(1.0 - abs(2.0 * noise(w.yx * vec2(0.6, 2.0) + 9.0) - 1.0), 14.0);
  float y = p.y; vec3 sky = mix(vec3(1.0, 0.838, 0.800), vec3(1.0, 0.925, 0.735), smoothstep(0.0, POND, y)), water = mix(vec3(0.800, 0.930, 0.890), vec3(0.690, 0.845, 0.930), smoothstep(POND, SIZE.y, y)); vec3 c = mix(sky, water, smoothstep(-0.05, 0.05, y - POND));
  float m = mark(p); c *= 1.0 + 0.055 * g + 0.020 * hair; c *= 1.0 + 0.045 * m * (1.0 - uUv);
  // the metal thread, which goes in and out of the paper
  float sx = uSide < 0.0 ? SIZE.x - p.x : p.x, th = smoothstep(0.62, 0.62 - px, abs(sx - 47.4)), win = smoothstep(-0.02, 0.02, sin(p.y * 2.0 * PI / 11.0)) * step(uSide, 0.5) + step(0.5, uSide) * smoothstep(-0.02, 0.02, sin(p.y * 2.0 * PI / 11.0));
  vec3 metal = mix(vec3(0.60, 0.64, 0.68), rainbow(0.3 + n.y * 3.0 + n.x * 1.4 + p.y * 0.012), 0.35) * (0.8 + 0.5 * pow(max(dot(n, normalize(LAMP + vec3(0, 0, 1))), 0.0), 30.0));
  float l = lit(n) + 0.05 * g; vec3 day = mix(c * l, metal, th * win * 0.95 * (1.0 - uLight)); day *= 1.0 - 0.06 * th * (1.0 - win);
  // with a lamp behind it
  float thin = 0.86 + 0.09 * g - 0.05 * hair + 0.42 * m; vec3 behind = c * vec3(1.10, 1.03, 0.86) * thin * 1.10; behind *= 1.0 - 0.72 * th; vec2 b = (p / SIZE - 0.5); behind *= 1.0 - 0.25 * dot(b, b);
  vec3 uv = c * vec3(0.105, 0.07, 0.36) * (0.9 + 0.3 * g) + vec3(0.012, 0.006, 0.05); float q = length(p - uEye.xy - vec2(1.5 * uSide, 1.5)); uv += vec3(0.95, 0.40, 0.10) * (0.20 * exp(-pow((q - 17.0) / 7.0, 2.0)) + 0.10 * exp(-q * q / 90.0)) * step(p.y, POND); uv += vec3(0.0, 0.10, 0.16) * smoothstep(POND, SIZE.y, p.y); uv += th * win * vec3(0.0, 0.55, 0.5) * 0.8;
  color = vec4(mix(mix(day, behind, uLight), uv, uUv), 1.0);
}`;
const PHOTO_F = HEAD + `
in vec2 vP; in vec3 vN; out vec4 color; uniform sampler2D uPhoto; void main() { color = texture(uPhoto, vec2(vP.x / SIZE.x, 1.0 - vP.y / SIZE.y)) * uGhost; }`;
const SHADE_V = HEAD + PLACE + `
layout(location = 0) in vec2 aP; out vec2 vP; uniform vec3 uDrop; void main() { vP = (aP - 0.5) * (SIZE + 90.0); vec3 P = place(vP + SIZE * 0.5); gl_Position = show(vec3(P.xy + uDrop.xy, P.z - uDrop.z)); }`;
const SHADE_F = HEAD + `
in vec2 vP; out vec4 color; uniform float uSoft, uShade;
void main() { vec2 q = abs(vP) - SIZE * 0.5 + uSoft * 0.5; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); float a = smoothstep(uSoft, -uSoft * 0.6, d); a = a * a * uShade; color = vec4(vec3(0.05, 0.06, 0.12) * a, a); }`;

export function createPress(canvas, notes) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true }); if (!gl) return null;
  const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const program = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, compile(gl.VERTEX_SHADER, v)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p)); const where = {}; return { p, u: (n) => (where[n] !== undefined ? where[n] : (where[n] = gl.getUniformLocation(p, n))) }; };
  const ink = program(INK_V, INK_F), type = program(TYPE_V, TYPE_F), paper = program(PAPER_V, PAPER_F), shade = program(SHADE_V, SHADE_F), photo = program(PAPER_V, PHOTO_F), flat = program(`#version 300 es\nvoid main() { gl_Position = vec4(gl_VertexID == 1 ? 3 : -1, gl_VertexID == 2 ? 3 : -1, 0, 1); }`, `#version 300 es\nprecision mediump float; uniform vec4 uColor; out vec4 color; void main() { color = uColor; }`);
  let made = []; const buffer = (target, data) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); made.push(b); return b; };
  const array = (set) => { const a = gl.createVertexArray(); gl.bindVertexArray(a); set(); gl.bindVertexArray(null); return a; };
  const attrib = (i, n, t, norm, stride, at, each = 0) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, stride, at); if (each) gl.vertexAttribDivisor(i, each); };
  const inkArray = (points, index) => array(() => { buffer(gl.ARRAY_BUFFER, points); attrib(0, 2, gl.FLOAT, false, 24, 0); attrib(1, 2, gl.SHORT, true, 24, 8); attrib(2, 1, gl.FLOAT, false, 24, 12); attrib(3, 4, gl.UNSIGNED_BYTE, true, 24, 16); attrib(4, 2, gl.UNSIGNED_BYTE, true, 24, 20); buffer(gl.ELEMENT_ARRAY_BUFFER, index); });
  const upload = (n) => { const letters = buffer(gl.ARRAY_BUFFER, n.letters); return { ...n, ink: inkArray(n.points, n.index), letters, from: new Map() }; };
  const typeArray = (s, from) => { if (!s.from.has(from)) s.from.set(from, array(() => { gl.bindBuffer(gl.ARRAY_BUFFER, s.letters); const o = from * 24; attrib(0, 4, gl.FLOAT, false, 24, o, 1); attrib(1, 4, gl.UNSIGNED_BYTE, true, 24, o + 16, 1); attrib(2, 2, gl.UNSIGNED_BYTE, true, 24, o + 20, 1); })); return s.from.get(from); };
  const sides = { front: upload(notes.front), back: upload(notes.back) };
  const NX = 16, NY = 30, grid = [], cells = []; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) grid.push(i / NX, j / NY); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i; cells.push(a, a + 1, a + NX + 1, a + NX + 1, a + 1, a + NX + 2); }
  const sheet = array(() => { buffer(gl.ARRAY_BUFFER, new Float32Array(grid)); attrib(0, 2, gl.FLOAT, false, 8, 0); buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(cells)); });
  const t = atlas(), tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, t.w, t.h, 0, gl.RED, gl.UNSIGNED_BYTE, t.px); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  let extra = { front: null, back: null };

  // s: focus, scale (screen pixels per millimetre), turn (3x3), mid, view, light, uv, time, blink, feet, bend, back
  function use(prog, s, back, ghost = 1) {
    gl.useProgram(prog.p); const u = prog.u; const f = back ? [W - s.focus[0], s.focus[1]] : s.focus;
    gl.uniform2f(u('uFocus'), f[0], f[1]); gl.uniform2f(u('uMid'), s.mid[0], s.mid[1]); gl.uniform2f(u('uView'), s.view[0], s.view[1]); gl.uniform2f(u('uBend'), s.bend[0], s.bend[1]);
    const c = Math.cos(s.spin || 0), q = Math.sin(s.spin || 0); gl.uniformMatrix2fv(u('uBasis'), false, back ? [-c, -q, -q, c] : [c, q, -q, c]); gl.uniformMatrix3fv(u('uTurn'), false, s.turn); gl.uniform1f(u('uScale'), s.scale); gl.uniform1f(u('uFar'), s.far); gl.uniform1f(u('uSide'), back ? -1 : 1);
    gl.uniform1f(u('uLight'), s.light); gl.uniform1f(u('uUv'), s.uv); gl.uniform1f(u('uTime'), s.time); gl.uniform1f(u('uBlink'), s.blink); gl.uniform1f(u('uGhost'), ghost); const e = sides[back ? 'back' : 'front'].eye; gl.uniform3f(u('uEye'), e.x, e.y, e.r);
    const px = s.scale * 0.33; gl.uniform1f(u('uWords'), Math.max(0, Math.min(1, (px - 5.5) / 6))); gl.uniform1f(u('uLine'), s.line ?? 0.34); return u;
  }
  const lines = (s, a, b) => { if (b.index > a.index) { gl.bindVertexArray(s.ink); gl.drawElements(gl.TRIANGLES, b.index - a.index, gl.UNSIGNED_INT, a.index * 4); } };
  const words = (s, a, b) => { if (b.letters > a.letters) { gl.bindVertexArray(typeArray(s, a.letters)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, b.letters - a.letters); } };
  const START = { index: 0, letters: 0 };

  function printed(s, back, ghost) {
    const n = sides[back ? 'back' : 'front'], m = n.marks; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    use(ink, s, back, ghost); lines(n, START, m.bed); use(type, s, back, ghost); words(n, m.bed, m.duck); use(ink, s, back, ghost); lines(n, m.duck, m.glow); use(type, s, back, ghost); words(n, m.duck, m.glow);
    const x = extra[back ? 'back' : 'front']; if (x) { use(ink, s, back, ghost); lines(x, START, x.marks.end); use(type, s, back, ghost); words(x, START, x.marks.end); }
    if (ghost < 1) return;
    use(ink, s, back); if (s.blink > 0.001) lines(n, m.lid, m.end); if (s.uv < 0.002) return; lines(n, m.glow, m.fish0);
    FISH.forEach((f, i) => {
      const room = W + f.s * 4, x = f.x + f.to * f.fast * s.time * 0.9, at = (((x + f.s * 2) % room) + room) % room - f.s * 2, u = ink.u; gl.uniform4f(u('uFish'), f.x, f.y, f.to, f.fast * 2.4); gl.uniform2f(u('uSwim'), at - f.x, 0.5 * Math.sin(s.time * 0.8 + i * 2)); lines(n, m['fish' + i], m['fish' + (i + 1)] ?? m.lid);
    });
    gl.uniform4f(ink.u('uFish'), 0, 0, 0, 0);
  }
  // the note in his eye is this one again, only smaller
  const e = inEye(sides.front.eye), c = Math.cos(e.spin), q = Math.sin(e.spin);
  function inner(s) { const dx = (s.focus[0] - e.x) / e.size, dy = (s.focus[1] - e.y) / e.size; return { ...s, focus: [W / 2 + c * dx + q * dy, H / 2 - q * dx + c * dy], scale: s.scale * e.size, spin: s.spin + e.spin }; }
  function outer(s) { const u = s.focus[0] - W / 2, v = s.focus[1] - H / 2; return { ...s, focus: [e.x + (c * u - q * v) * e.size, e.y + (q * u + c * v) * e.size], scale: s.scale / e.size, spin: s.spin - e.spin }; }
  // a small picture of the note. from far away it looks the same as all the lines, and it's a lot less work
  const SMALL = [W * 6, H * 6], pic = gl.createTexture(), flatTo = gl.createFramebuffer(), smooth = gl.createFramebuffer(), layer = gl.createRenderbuffer(), NEAR = [500, 800]; let last = '', version = 0;
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, pic); gl.texStorage2D(gl.TEXTURE_2D, 9, gl.RGBA8, ...SMALL); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.activeTexture(gl.TEXTURE0);
  gl.bindRenderbuffer(gl.RENDERBUFFER, layer); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.RGBA8, ...SMALL); gl.bindFramebuffer(gl.FRAMEBUFFER, smooth); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, layer); gl.bindFramebuffer(gl.FRAMEBUFFER, flatTo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pic, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  function picture(s) {
    const key = [Math.round(s.light * 8), Math.round(s.uv * 8), version].join(); if (key === last) return; last = key;
    gl.bindFramebuffer(gl.FRAMEBUFFER, smooth); gl.viewport(0, 0, ...SMALL); gl.clear(gl.COLOR_BUFFER_BIT);
    note({ ...s, focus: [W / 2, H / 2], scale: 6, turn: [1, 0, 0, 0, 1, 0, 0, 0, 1], mid: SMALL.map((v) => v / 2), view: SMALL, bend: [0, 0], blink: 0, far: 1e9, back: false, spin: 0 }, 9);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, smooth); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, flatTo); gl.blitFramebuffer(0, 0, ...SMALL, 0, 0, ...SMALL, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE1); gl.generateMipmap(gl.TEXTURE_2D); gl.activeTexture(gl.TEXTURE0); gl.viewport(0, 0, s.view[0], s.view[1]);
  }
  function note(s, deep = 0) {
    const back = s.back; if (!deep && !back) picture(s);
    const u = use(paper, s, back); gl.uniform1f(u('uFeet'), s.feet); gl.bindVertexArray(sheet); gl.drawElements(gl.TRIANGLES, cells.length, gl.UNSIGNED_SHORT, 0);
    if (s.light > 0.01) printed({ ...s, uv: 0 }, !back, 0.30 * s.light); printed(s, back, 1);
    if (back || deep > 1 || s.blink > 0.9) return;
    const i = { ...inner(s), bend: [0, 0], blink: 0 }, tall = i.scale * H, off = Math.hypot(i.focus[0] - W / 2, i.focus[1] - H / 2) * i.scale; if (tall < 3 || off > tall + s.view[0] + s.view[1]) return;
    if (tall > NEAR[0]) note(i, deep + 1);
    if (tall < NEAR[1]) { const v = use(photo, i, false, Math.min(1, (NEAR[1] - tall) / (NEAR[1] - NEAR[0]))); gl.uniform1i(v('uPhoto'), 1); gl.bindVertexArray(sheet); gl.drawElements(gl.TRIANGLES, cells.length, gl.UNSIGNED_SHORT, 0); }
    if (s.blink > 0.001) { use(ink, s, false); lines(sides.front, sides.front.marks.lid, sides.front.marks.end); }
  }
  return {
    gl, sides,
    inner, outer,
    clear(w, h) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); },
    shadow(s, drop, soft, dark) { const u = use(shade, s, false); gl.uniform3f(u('uDrop'), ...drop); gl.uniform1f(u('uSoft'), soft); gl.uniform1f(u('uShade'), dark); gl.bindVertexArray(sheet); gl.drawElements(gl.TRIANGLES, cells.length, gl.UNSIGNED_SHORT, 0); },
    note,
    // lines that aren't printed but written, like the signature
    write(side, m) { version++; const old = extra[side]; if (old) { for (const b of old.all) gl.deleteBuffer(b); gl.deleteVertexArray(old.ink); for (const a of old.from.values()) gl.deleteVertexArray(a); } made = []; extra[side] = m && upload(m); if (m) extra[side].all = made; },
    // a flat colour over everything drawn so far
    veil([r, g, b], a) { gl.useProgram(flat.p); gl.uniform4f(flat.u('uColor'), r * a, g * a, b * a, a); gl.drawArrays(gl.TRIANGLES, 0, 3); },
  };
}
