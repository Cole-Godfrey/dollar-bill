// the duck, as a distance function. one unit is 10 cm. he faces +x, up is +y, the water is at y = 0
uniform float headTurn; // how far he looks to the side, in radians

const float TAU = 6.2831853;
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * h * k / 6.0; }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }

float ellipsoid(vec3 p, vec3 r) { float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.0) / b; }
const vec3 NECK = vec3(1.18, 2.1, 0.0); // the head turns around this
vec3 intoHead(vec3 p) { vec3 q = p - NECK; float k = smoothstep(-0.9, 0.35, q.y); q.xz = rot(-headTurn * k) * q.xz; return q + NECK; }

// the bill: x runs from its root (0) to its tip
const vec3 BILL = vec3(1.66, 2.665, 0.0);
const float BILLLEN = 0.94;
vec3 intoBill(vec3 h) { vec3 q = h - BILL; q.xy = rot(0.24) * q.xy; return q; }
float bill(vec3 h) {
  vec3 q = intoBill(h); float x = clamp(q.x, 0.0, BILLLEN - 0.004), u = x / BILLLEN;
  float wide = mix(0.185, 0.138, smoothstep(0.05, 0.52, u)) + 0.052 * smoothstep(0.45, 0.86, u);
  float top = mix(0.225, 0.062, pow(smoothstep(0.0, 1.0, u * 0.92 + 0.08), 0.62)) + 0.012 * smoothstep(0.7, 0.95, u);
  float low = mix(0.115, 0.036, smoothstep(0.05, 0.85, u));
  float e = max(x - (BILLLEN - 0.21), 0.0) / 0.21, r = sqrt(max(1.0 - e * e, 0.0)); // the round end
  wide = max(wide * r, 0.012); top = max(top * sqrt(r), 0.010); low = max(low * sqrt(r), 0.010);
  float tall = q.y > 0.0 ? top : low; vec2 c = abs(vec2(q.z / wide, q.y / tall));
  float n = pow(pow(c.x, 2.5) + pow(c.y, 2.1), 1.0 / 2.3);
  float d = (n - 1.0) * min(wide, tall) * 0.8; float past = q.x - x; d = past != 0.0 ? length(vec2(max(d, 0.0), past)) : d;
  // the line of the mouth, which turns up at the end like a smile
  float mouth = q.y + 0.034 + 0.018 * sin(u * 5.0) - 0.075 * smoothstep(0.30, 0.02, u);
  d += 0.018 * exp(-pow(mouth / 0.0095, 2.0)) * smoothstep(0.97, 0.88, u);
  // nostril, with a rim
  vec3 o = q - vec3(0.355, 0.080, sign(q.z) * 0.088); o.xy = rot(0.22) * o.xy; float g = dot(o * vec3(17.0, 38.0, 13.0), o * vec3(17.0, 38.0, 13.0));
  d += 0.030 * exp(-g) - 0.008 * exp(-g * 0.25);
  // the nail at the tip
  float nail = length((q.xz - vec2(BILLLEN - 0.055, 0.0)) * vec2(1.0, 1.25)); d -= 0.007 * smoothstep(0.075, 0.055, nail) * step(0.0, q.y);
  return d;
}

const vec3 EYE = vec3(1.500, 2.880, 0.255);
float head(vec3 h) {
  vec3 q = h - vec3(1.20, 2.81, 0.0); q.xy = rot(0.16) * q.xy;
  float d = ellipsoid(q, vec3(0.55, 0.385, 0.335));                                                // skull
  vec3 f = h - vec3(1.52, 2.73, 0.0); f.xy = rot(0.42) * f.xy;
  d = smin(d, ellipsoid(f, vec3(0.42, 0.25, 0.235)), 0.20);                                        // forehead and face
  d = smin(d, ellipsoid(h - vec3(1.30, 2.58, sign(h.z) * 0.12), vec3(0.42, 0.27, 0.225)), 0.18);   // cheeks
  vec3 e = vec3(h.xy, abs(h.z)) - EYE - vec3(0.0, 0.0, 0.02); d += 0.020 * exp(-dot(e, e) * 90.0); // the eye sits in a dent
  vec3 w = vec3(h.xy, abs(h.z)) - EYE - vec3(-0.01, 0.085, 0.0); d -= 0.016 * exp(-dot(w * vec3(5.0, 16.0, 6.0), w * vec3(5.0, 16.0, 6.0))); // brow
  return d;
}

// the neck: a round column whose middle and width change smoothly on the way up
float neck(vec3 h) {
  float y = clamp(h.y, 0.3, 2.7), a = smoothstep(0.30, 1.75, y), b = smoothstep(1.75, 2.7, y);
  float mid = mix(0.80, 1.25, smoothstep(0.3, 1.5, y)) - 0.10 * b, r = mix(0.70, 0.262, pow(a, 0.80)) + 0.045 * b;
  float d = length(vec2((h.x - mid) * 0.94, h.z)) - r; d *= mix(0.66, 0.95, a);
  return smax(d, abs(h.y - 1.50) - 1.12, 0.30);
}

float wing(vec3 p) {
  vec3 q = p; q.z = abs(q.z);
  vec3 w = q - vec3(-0.42, 0.66, 0.60); w.xy = rot(-0.10) * w.xy; w.xz = rot(0.13) * w.xz;
  return ellipsoid(w, vec3(1.45, 0.50, 0.33));
}
float body(vec3 p) {
  float d = ellipsoid(p - vec3(-0.12, 0.24, 0.0), vec3(1.72, 0.80, 0.86));
  d = smin(d, ellipsoid(p - vec3(0.86, 0.36, 0.0), vec3(0.86, 0.80, 0.78)), 0.45); // breast
  vec3 t = p - vec3(-1.80, 0.62, 0.0); t.xy = rot(-0.36) * t.xy; t.y += 0.35 * t.z * t.z; d = smin(d, ellipsoid(t, vec3(0.88, 0.085, 0.44)), 0.30); // tail
  return d;
}
// the two curled feathers above the tail: hooks that start on his back and bend forwards
float curls(vec3 p) {
  float best = 1e9;
  for (int i = 0; i < 2; i++) {
    float k = float(i); vec3 q = p - vec3(-1.50 - 0.13 * k, 1.03 + 0.03 * k, 0.17 * k - 0.085); q.z += 0.10 * q.y; float a = atan(q.y, q.x); a = a < -2.0 ? 3.14159 : max(a, -0.9); float r = 0.185 - 0.022 * a;
    vec3 on = vec3(cos(a) * r, sin(a) * r, 0.0); on.y -= a > 3.1 ? clamp(-q.y, 0.0, 0.4) : 0.0;
    best = min(best, length((q - on) * vec3(1.0, 1.0, 0.75)) - mix(0.030, 0.062, smoothstep(-0.9, 1.2, a)));
  }
  return best;
}

// material: 1 bill, 2 head, 3 ring, 4 breast, 5 flank, 6 wing, 7 the shiny patch, 8 rump and curls, 9 tail, 10 eye
struct Hit { float d; float m; };
float along(vec3 h) { return h.y - 0.10 * (h.x - 1.2); } // height on the neck, following its lean

vec2 scene(vec3 p) {
  vec3 h = intoHead(p);
  float b = body(p), w = wing(p), n = neck(h), k = head(h), l = bill(h), c = curls(p);
  float all = smin(b, w, 0.10); all = smin(all, n, 0.42); float up = smin(n, k, 0.20); all = min(all, smin(all, k, 0.20));
  all = min(all, up);
  float eye = length(vec3(h.xy, abs(h.z)) - EYE) - 0.074;
  // the feathers end in a point on the sides of the bill
  float d = smin(all, l, 0.03), m = l < all ? 1.0 : 2.0;
  if (eye < d - 0.004) { d = eye; m = 10.0; }
  if (c < d) { d = c; m = 8.0; }
  return vec2(d, m);
}
float map(vec3 p) { return scene(p).x; }
