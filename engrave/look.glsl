// turns every pixel of the picture into a point on the duck: where it is, which way it faces, what it's made of and how dark
uniform vec2 size;      // of the picture, in pixels
uniform vec4 view;      // x, y of the middle in units, units per pixel, unused
uniform float yaw, pitch;
layout(location = 0) out vec4 oPos;   // position, and 1 where there is duck
layout(location = 1) out vec4 oNorm;  // direction, and the material
layout(location = 2) out vec4 oTone;  // darkness, depth, feather edge, light from behind

vec3 normal(vec3 p) { const vec2 e = vec2(0.0012, -0.0012); return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx)); }
float march(vec3 o, vec3 d, float far) { float t = 0.0; for (int i = 0; i < 220; i++) { float s = map(o + d * t); if (s < 0.0006) return t; t += s * 0.7; if (t > far) break; } return -1.0; }
float soft(vec3 o, vec3 d) { float r = 1.0, t = 0.03; for (int i = 0; i < 48; i++) { float s = map(o + d * t); r = min(r, 7.0 * s / t); t += clamp(s, 0.02, 0.2); if (r < 0.0 || t > 4.0) break; } return clamp(r, 0.0, 1.0); }
float hollow(vec3 p, vec3 n) { float a = 0.0, k = 1.0; for (int i = 1; i <= 6; i++) { float h = 0.05 * float(i) * float(i) * 0.45; a += (h - map(p + n * h)) * k; k *= 0.62; } return clamp(1.0 - 1.5 * a, 0.0, 1.0); }

// overlapping feathers. x: 0 at a feather's edge, 1 deep inside. y: a number for each feather. z: -1 left of its shaft, 1 right
vec3 scales(vec2 p, float tall) {
  vec3 best = vec3(0.0); float top = -1e9;
  for (int j = -1; j <= 3; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = floor(p) + vec2(i, j); float odd = mod(c.y, 2.0) * 0.5; vec2 q = p - vec2(c.x + odd + 0.5, c.y); q.x += (hash(c + 3.7) - 0.5) * 0.18; q.y += (hash(c + 9.1) - 0.5) * 0.22;
    float r = length(vec2(q.x * 1.12, q.y < 0.0 ? q.y / tall : q.y * 0.7)); // hangs down from its root and lies on the one below
    if (r < 0.80 && c.y > top) { top = c.y; best = vec3(1.0 - r / 0.80, hash(c), clamp(q.x * 3.0, -1.0, 1.0)); }
  }
  return best;
}
// feathers for each part of him: x edge, y number, z side of the shaft
vec3 feathers(vec3 p, vec3 h, float m) {
  if (m == 2.0 || m == 3.0) return vec3(1.0, 0.5, 0.0);
  if (m == 4.0 || m == 5.0) { float a = atan(p.z, p.x - 0.35); return scales(vec2(a * 5.6, p.y * 5.4 + 0.9 * cos(a)), 1.25); }
  if (m == 6.0 || m == 7.0 || m == 3.5) { vec3 q = p; q.z = abs(q.z); float a = atan(q.y - 0.45, q.z - 0.35); return scales(vec2(a * 3.4 + 0.25 * p.x, p.x * 2.6 + 1.2 * a), 1.7); }
  if (m == 9.0) { float a = p.z * 9.0; return vec3(min(1.0, abs(fract(a) - 0.5) * 2.4), hash(vec2(floor(a), 3.0)), 0.5); }
  return vec3(1.0, 0.5, 0.0);
}

float material(vec3 p, vec3 h) {
  float sm = scene(p).y; if (sm == 10.0 || sm == 8.0 || sm == 1.0) return sm;
  float a = along(h);
  if (a > 1.40 && h.x > 0.2) return 2.0;
  if (a > 1.27 && h.x > 0.2) return 3.0;
  float edge = 0.42 + 0.35 * (p.y - 0.4) * (p.y - 0.4) + 0.05 * sin(p.y * 9.0) + 0.04 * sin(p.y * 23.0 + p.z * 7.0);
  float w = wing(p), b = body(p);
  if (p.x > edge) return 4.0;
  if (w < b - 0.004) {
    vec2 s = p.xy - vec2(-0.56, 0.53); s = rot(-0.10) * s; s.x += s.y * 0.7;
    if (abs(s.y) < 0.165 && abs(s.x) < 0.46) return 7.0;
    if (abs(s.y) < 0.235 && abs(s.x) < 0.53) return 3.5; // its white edge
    return 6.0;
  }
  if (p.x < -1.18 && p.x > -1.86) return 8.0;
  if (p.x <= -1.86) return 9.0;
  return 5.0;
}

void main() {
  vec2 s = view.xy + (gl_FragCoord.xy - 0.5 * size) * view.z;
  vec3 to = vec3(sin(yaw) * cos(pitch), sin(pitch), -cos(yaw) * cos(pitch)), right = normalize(cross(vec3(0, 1, 0), to)), up = cross(to, right);
  vec3 o = right * s.x + up * s.y + vec3(0.0) + to * 6.0, d = -to;
  float t = march(o, d, 12.0);
  oPos = vec4(0); oNorm = vec4(0); oTone = vec4(0, -99.0, 0, 0);
  if (t < 0.0) return;
  vec3 p = o + d * t; if (p.y < 0.0) return;
  vec3 n = normal(p), h = intoHead(p); float m = material(p, h);
  vec3 L = normalize(right * -0.66 + up * 0.58 + to * 0.50), H = normalize(L + to);
  float shade = soft(p + n * 0.02, L), lit = max(dot(n, L), 0.0) * mix(0.30, 1.0, shade), ao = hollow(p, n), rim = pow(1.0 - max(dot(n, to), 0.0), 3.0);
  float back = pow(max(dot(n, normalize(right * 0.95 + up * 0.10 - to * 0.15)), 0.0), 1.5);
  float light = pow(lit, 1.2) * 0.86 + 0.13 * ao * (0.7 + 0.3 * n.y) + 0.26 * back * ao;
  // shine: a lot on the bill and the eye, a little on the head
  float shine = pow(max(dot(n, H), 0.0), m == 10.0 ? 60.0 : m == 1.0 ? 26.0 : 16.0); light += shine * (m == 10.0 ? 1.2 : m == 1.0 ? 0.35 : m == 2.0 ? 0.30 : 0.0) * shade;
  vec3 f = feathers(p, h, m);
  if (m == 4.0) light *= 0.70 + 0.42 * smoothstep(0.42, 0.02, f.x) + 0.16 * (f.y - 0.5);              // pale edges
  if (m == 5.0) light *= 0.86 + 0.16 * sin(p.x * 30.0 + 5.0 * noise(p.xy * vec2(9.0, 26.0)) + p.y * 64.0) - 0.10 * smoothstep(0.12, 0.0, f.x); // fine wavy bars
  if (m == 6.0) light *= 0.74 + 0.50 * smoothstep(0.34, 0.05, f.x) + 0.20 * (f.y - 0.5) - 0.26 * smoothstep(0.10, 0.0, abs(f.z)) * smoothstep(0.1, 0.4, f.x);
  if (m == 7.0) light *= 0.85 + 0.3 * f.y;
  if (m == 9.0) light *= 0.62 + 0.45 * smoothstep(1.0, 0.7, f.x);
  if (m == 2.0) light *= 0.90 + 0.20 * noise(vec2(atan(h.z, h.x - 1.1) * 26.0 + h.y * 6.0, h.y * 9.0 - h.x * 7.0));
  oPos = vec4(p, 1.0); oNorm = vec4(n, m); oTone = vec4(light, dot(p, to), f.x, f.y);
}
