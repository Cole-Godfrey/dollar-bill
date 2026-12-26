// where we look at the note from. x, y: the spot in the middle, in millimetres. z: 1 shows the whole note. spin: turned, in radians
const { log, exp, sqrt, cosh, sinh, tanh, hypot, abs, cos, sin } = Math;

// a smooth flight between two views, after van wijk and nuij. room is how much of the note fits on the screen at z = 1
export function flight(a, b, room) {
  const w0 = room / a.z, w1 = room / b.z, dx = b.x - a.x, dy = b.y - a.y, d = hypot(dx, dy), R = 1.42, R2 = R * R; let S, at;
  if (d < 1e-7 * room) { const s = log(w1 / w0); S = abs(s) / R; at = (t) => [0, w0 * exp(s * t)]; } else {
    const b0 = (w1 * w1 - w0 * w0 + R2 * R2 * d * d) / (2 * w0 * R2 * d), b1 = (w1 * w1 - w0 * w0 - R2 * R2 * d * d) / (2 * w1 * R2 * d), r0 = log(sqrt(b0 * b0 + 1) - b0), r1 = log(sqrt(b1 * b1 + 1) - b1); S = (r1 - r0) / R;
    at = (t) => { const s = t * S; return [(w0 / (R2 * d)) * (cosh(r0) * tanh(R * s + r0) - sinh(r0)), (w0 * cosh(r0)) / cosh(R * s + r0)]; };
  }
  return { long: S, at: (t) => { const [u, w] = at(t); return { x: a.x + dx * u, y: a.y + dy * u, z: room / w, spin: a.spin + (b.spin - a.spin) * t }; } };
}

// from an offset on the screen to a spot on the note, when it lies flat
export const toNote = (c, fit, dx, dy) => { const k = fit * c.z, q = cos(c.spin), s = sin(c.spin); return [c.x + (q * dx + s * dy) / k, c.y + (-s * dx + q * dy) / k]; };
// keeps the spot under the finger where it is while zooming
export function zoomAt(c, fit, dx, dy, by) { const [x, y] = toNote(c, fit, dx, dy); const z = c.z * by, n = { ...c, z }, [u, v] = toNote({ ...n, x: 0, y: 0 }, fit, dx, dy); n.x = x - u; n.y = y - v; return n; }
