// a quack, made from a buzz and two resonances
let ctx;
export function quack(times = 1 + (Math.random() < 0.35)) {
  try { ctx ??= new AudioContext(); ctx.resume?.(); } catch { return; }
  for (let k = 0; k < times; k++) {
    const t = ctx.currentTime + 0.02 + k * 0.27, long = 0.19 + Math.random() * 0.04, base = 236 + Math.random() * 26, buzz = ctx.createOscillator(), rough = ctx.createOscillator(), amount = ctx.createGain(), out = ctx.createGain();
    buzz.type = 'sawtooth'; buzz.frequency.setValueAtTime(base * 0.82, t); buzz.frequency.linearRampToValueAtTime(base * 1.12, t + 0.045); buzz.frequency.exponentialRampToValueAtTime(base * 0.66, t + long);
    rough.frequency.value = 47; amount.gain.value = 34; rough.connect(amount).connect(buzz.frequency);
    out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.5, t + 0.018); out.gain.setValueAtTime(0.5, t + long * 0.55); out.gain.exponentialRampToValueAtTime(0.0001, t + long);
    for (const [from, to, q, g] of [[720, 1180, 5, 1.0], [1500, 2350, 7, 0.75], [3300, 3000, 8, 0.22]]) { const f = ctx.createBiquadFilter(), v = ctx.createGain(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.linearRampToValueAtTime(to, t + 0.06); f.frequency.linearRampToValueAtTime(from * 1.05, t + long); v.gain.value = g; buzz.connect(f).connect(v).connect(out); }
    out.connect(ctx.destination); buzz.start(t); rough.start(t); buzz.stop(t + long + 0.05); rough.stop(t + long + 0.05);
  }
}
