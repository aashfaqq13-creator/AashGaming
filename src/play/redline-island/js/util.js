// Redline Island: small maths helpers shared by every file
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const TAU = Math.PI * 2;
export const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const pick = (r, list) => list[Math.floor(r() * list.length) % list.length];

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Gradient noise, always the same island for everyone
const P = new Uint8Array(512), GX = new Float32Array(256), GY = new Float32Array(256);
{ const r = rng(20261225); const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255]; for (let i = 0; i < 256; i++) { const a = r() * TAU; GX[i] = Math.cos(a); GY[i] = Math.sin(a); } }
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, X = xi & 255, Y = yi & 255;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = P[P[X] + Y], b = P[P[X + 1] + Y], c = P[P[X] + Y + 1], d = P[P[X + 1] + Y + 1];
  const n0 = GX[a] * fx + GY[a] * fy, n1 = GX[b] * (fx - 1) + GY[b] * fy, n2 = GX[c] * fx + GY[c] * (fy - 1), n3 = GX[d] * (fx - 1) + GY[d] * (fy - 1);
  return (n0 + (n1 - n0) * u + ((n2 + (n3 - n2) * u) - (n0 + (n1 - n0) * u)) * v) * 1.5;
}
export function fbm(x, y, o = 4) { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { s += noise(x * f + i * 17.3, y * f - i * 9.1) * a; a *= .5; f *= 2.03; } return s; }
export function ridged(x, y, o = 5) { let s = 0, a = .55, f = 1, w = 1; for (let i = 0; i < o; i++) { const q = noise(x * f + i * 31.7, y * f + i * 11.9); let n = 1.12 - Math.sqrt(q * q + .015) * 1.35; n = n < 0 ? 0 : n * n * w * .8; s += n * a; w = clamp(n * 1.8, 0, 1); a *= .5; f *= 2.05; } return s; }

// Catmull-Rom curve through points, resampled at an even spacing
export function spline(pts, closed, step) {
  const n = pts.length, at = i => closed ? pts[(i % n + n) % n] : pts[clamp(i, 0, n - 1)], dense = [];
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), len = Math.hypot(c[0] - b[0], c[1] - b[1]), k = Math.max(4, Math.ceil(len / 1.5));
    for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t, o = [];
      for (let q = 0; q < 2; q++) o[q] = .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3);
      dense.push(o); }
  }
  dense.push(closed ? dense[0].slice() : pts[n - 1].slice(0, 2));
  let total = 0; const cum = [0]; for (let i = 1; i < dense.length; i++) { total += Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]); cum.push(total); }
  const m = Math.max(2, Math.round(total / step)), out = []; let k = 0;
  for (let i = 0; i <= m; i++) { if (closed && i === m) break; const s = total * i / m; while (k < cum.length - 2 && cum[k + 1] < s) k++;
    const t = (s - cum[k]) / Math.max(1e-6, cum[k + 1] - cum[k]); out.push([lerp(dense[k][0], dense[k + 1][0], t), lerp(dense[k][1], dense[k + 1][1], t)]); }
  return { pts: out, length: total, step: total / m };
}
export const fmtTime = t => { if (!isFinite(t)) return '--:--.---'; const m = Math.floor(t / 60), s = t - m * 60; return String(m).padStart(2, '0') + ':' + s.toFixed(3).padStart(6, '0'); };
export const nextFrame = () => new Promise(r => { let d = 0; const go = () => { if (!d) { d = 1; r(); } }; requestAnimationFrame(go); setTimeout(go, 30); });
