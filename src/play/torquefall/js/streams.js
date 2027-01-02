// Rivers and lakes of lava and water on the two outer islands: where they run, how high they stand and how they cut into the land. No drawing here
import { clamp, lerp, smooth, spline } from './util.js';
import { STREAMS, LAKES, HX, HALF } from './map.js';

export const streams = [], lakes = [];
const C = 32, cells = new Map(), key = (i, j) => j * 1024 + i, cell = v => Math.floor(v / C), REACH = 46;
const DEPTH = { lava: 1, water: .62 };
// base: height of the land before any river. roads: the roads on the outer islands; where one crosses, it becomes a bridge and the river dives under it
export function layStreams(base, roads) {
  for (const S of STREAMS) {
    const sp = spline(S.pts, false, 3), n = sp.pts.length, o = { ...S, n, step: sp.step, len: sp.length }; for (const k of ['x', 'y', 'z', 'tx', 'tz', 'hw', 'fall']) o[k] = new Float32Array(n);
    sp.pts.forEach((p, i) => { o.x[i] = p[0]; o.z[i] = p[1]; o.hw[i] = lerp(S.w[0], S.w[1], i / n) / 2; }); for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = o.x[b] - o.x[a], dz = o.z[b] - o.z[a], l = Math.hypot(dx, dz) || 1; o.tx[i] = dx / l; o.tz[i] = dz / l; }
    const y = o.y; for (let i = 0; i < n; i++) y[i] = base(o.x[i], o.z[i]) - 1.1;
    const R0 = roads.filter(r => r.box[1] > Math.min(...o.x) - 60 && r.box[0] < Math.max(...o.x) + 60); for (const r of R0) for (let i = 0; i < n; i++) { let m = 1e9, k = 0; for (let j = 0; j < r.n; j++) { const d = (r.x[j] - o.x[i]) ** 2 + (r.z[j] - o.z[i]) ** 2; if (d < m) { m = d; k = j; } else if (d > 90000) j += 30; } if (m < (r.hw + 4) ** 2) y[i] = Math.min(y[i], r.y[k] - 4.3); }
    const down = () => { for (let i = 1; i < n; i++) y[i] = Math.min(y[i], y[i - 1] - .006 * o.step); }; down();
    for (const L of LAKES) if (L.of === S.id) { let lo = 1e9; const I = []; for (let i = 0; i < n; i++) if (Math.hypot(o.x[i] - L.x, o.z[i] - L.z) < L.r) { I.push(i); lo = Math.min(lo, y[i]); } for (const i of I) y[i] = lo; L.lvl = lo; } down();
    for (let i = 0; i < n; i++) y[i] = Math.max(y[i], S.kind === 'lava' ? .35 : .06); for (let i = 0; i < n; i++) { const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2); o.fall[i] = (y[a] - y[b]) / ((b - a) * o.step); }
    for (let i = 0; i < n; i++) { const R = o.hw[i] + REACH; for (let v = cell(o.z[i] - R); v <= cell(o.z[i] + R); v++) for (let u = cell(o.x[i] - R); u <= cell(o.x[i] + R); u++) { const k = key(u + 512, v + 512); let c = cells.get(k); if (!c) cells.set(k, c = []); c.push(streams.length, i); } } streams.push(o);
    for (const r of R0) for (let j = 0; j < r.n; j++) for (let i = 0; i < n; i++) { const d = Math.hypot(r.x[j] - o.x[i], r.z[j] - o.z[i]); if (d < o.hw[i] + 7.5) { r.bridge[j] = 1; break; } else if (d > 200) i += 20; }
  }
  for (const L of LAKES) lakes.push(L);
}
// The river nearest to a spot: d = metres past its edge (minus = in it), lvl = height of its surface. null if there is none near
const H = { s: null, i: 0, d: 0, lvl: 0, kind: '' };
export function streamAt(x, z) {
  const c = cells.get(key(cell(x) + 512, cell(z) + 512)); let b = null, bd = 1e9, bi = 0; if (c) for (let q = 0; q < c.length; q += 2) { const o = streams[c[q]], i = c[q + 1], d = Math.hypot(o.x[i] - x, o.z[i] - z) - o.hw[i]; if (d < bd) { bd = d; b = o; bi = i; } }
  if (b) { const f = (x - b.x[bi]) * b.tx[bi] + (z - b.z[bi]) * b.tz[bi], j = clamp(bi + Math.sign(f), 0, b.n - 1); H.s = b; H.i = bi; H.d = bd; H.kind = b.kind; H.lvl = lerp(b.y[bi], b.y[j], Math.min(1, Math.abs(f) / b.step)); }
  for (const L of lakes) { const d = Math.hypot(x - L.x, z - L.z) - L.r; if (d < bd && d < REACH) { bd = d; b = L; H.s = L; H.i = -1; H.d = d; H.kind = L.kind; H.lvl = L.lvl; } } return b ? H : null;
}
// How a river shapes the ground beside it: a bed, banks that are never too steep, and a low rim where the ground would fall away
export function shore(x, z, h) {
  const q = streamAt(x, z); if (!q || q.d > REACH) return h; if (q.s.id === 'crater') return q.d < 0 ? Math.min(h, q.lvl - 3) : h;
  const o = q.d, lake = q.i < 0, dep = DEPTH[q.kind] + (lake ? 2.2 * smooth(0, -16, o) : 0); if (o < 2.4) return q.lvl - (o < -.4 ? dep * smooth(-.4, -2.4, o) + .3 : .3); const k = q.kind === 'lava' ? 1.25 : .4, /* you can drive in and out of the jungle river */ rim = o < 4.6 ? -1e9 : q.lvl + .5 - (o - 4.6) * .62;
  return Math.max(Math.min(h, q.lvl - .3 + (o - 2.4) * k + o * o * .012), rim);
}
