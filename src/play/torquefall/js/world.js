// Builds the island's shape: land heights, road curves and heights, and ground types. No drawing here.
import { clamp, lerp, smooth, noise, fbm, ridged, spline, nextFrame } from './util.js';
import { SIZE, HALF, WIDE, HX, CX, GX, CELL, GRID, OUTLINES, HILLS, ZONES, ROADS, SAKURA, AUTUMN, CEDAR, BEACH, WASH, HOMES, EAST, WEST, VOLCANO, MESA, KARST, FLATS } from './map.js';
import { layStreams, streamAt, shore } from './streams.js';

export const heights = new Float32Array(GX * GRID);
export const splatA = new Uint8Array(CX * 1024 * 4); // r forest floor, g sand, b paved, a dirt
export const splatB = new Uint8Array(CX * 1024 * 4); // r petals, g autumn leaves, b grass allowed, a tree shade. On Cinder Island r is the glow of lava near by and g is ash; on Mossfall Island r is wet ground by the river
export const roads = [];
export const roadById = {};

/* ---------- coastline distance ---------- */
const SN = 257, SC = SIZE / (SN - 1), SW = (SN - 1) * 2 + 1, sdf = new Float32Array(SW * SN);
function buildCoast() {
  sdf.fill(-1e9);
  for (const o of OUTLINES) {
    const p = spline(o, true, 28).pts, n = p.length;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
    for (let j = 0; j < SN; j++) for (let i = 0; i < SW; i++) {
      const x = i * SC - HX, z = j * SC - HALF;
      const out = Math.max(x0 - x, x - x1, z0 - z, z - z1); if (out > 900) { sdf[j * SW + i] = Math.max(sdf[j * SW + i], -out); continue; }
      let best = 1e12, inside = false;
      for (let a = 0, b = n - 1; a < n; b = a++) {
        const ax = p[a][0], az = p[a][1], bx = p[b][0], bz = p[b][1], ex = bx - ax, ez = bz - az, wx = x - ax, wz = z - az;
        const t = clamp((wx * ex + wz * ez) / (ex * ex + ez * ez), 0, 1), dx = wx - ex * t, dz = wz - ez * t, d = dx * dx + dz * dz; if (d < best) best = d;
        if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
      }
      const d = Math.sqrt(best) * (inside ? 1 : -1); if (d > sdf[j * SW + i]) sdf[j * SW + i] = d;
    }
  }
}
export function coast(x, z) { // metres inland (minus = out at sea)
  const u = clamp((x + HX) / SC, 0, SW - 1.001), v = clamp((z + HALF) / SC, 0, SN - 1.001), i = u | 0, j = v | 0, fx = u - i, fz = v - j, k = j * SW + i;
  return lerp(lerp(sdf[k], sdf[k + 1], fx), lerp(sdf[k + SW], sdf[k + SW + 1], fx), fz);
}
export const blob = (list, x, z) => { let m = 0; for (const b of list) { const d = Math.hypot(x - b[0], z - b[1]) / b[2]; if (d < 1) m = Math.max(m, smooth(1, .55, d)); } return m; };

/* ---------- natural land ---------- */
function natural(x, z) { return EAST(x) ? cone(x, z, plain(x, z)) : WEST(x) ? karst(x, z, mesa(x, z, plain(x, z))) : plain(x, z); }
function plain(x, z) {
  if (Math.abs(x) > 2620 && coast(x, z) < -420) return -36; /* open sea */ const beach = blob(BEACH, x, z);
  const d = coast(x, z) + fbm(x / 240, z / 240, 3) * 42 * (1 - beach * .6) + noise(x / 46, z / 46) * 7 * (1 - beach);
  let h;
  if (d < 0) { const e = -d; h = -(e < 70 ? e * .055 : 3.85 + (e - 70) * .16); if (h < -34) h = -34 + (h + 34) * .06; h += noise(x / 60, z / 60) * Math.min(1.2, e * .03); return Math.max(h, -44); }
  const rocky = (1 - beach) * smooth(-.15, .35, noise(x / 420 + 40, z / 420 - 12) + (Math.abs(x) > 2620 ? .12 : z < -300 ? .28 : 0));
  h = lerp(d < 34 ? d * .055 : 1.87 + (1 - Math.exp(-(d - 34) / 70)) * 6, Math.min(d * .55, 9 + (1 - Math.exp(-d / 90)) * 5), rocky);
  h += fbm(x / 210 + 9, z / 210 + 4, 4) * 7 * smooth(20, 160, d);
  let hill = 0;
  for (const q of HILLS) { const r = Math.hypot(x - q[0], z - q[1]) / q[2]; if (r >= 1) continue; const f = (1 - r * r) * (1 - r * r);
    hill += q[3] * f * lerp(.75 + .5 * fbm(x / 260, z / 260, 4), .34 + .78 * ridged(x / 720 + 3.7, z / 720 + 1.3, 5) + .3 * fbm(x / 300, z / 300, 4), q[4]); }
  return h + hill * smooth(10, 210, d);
}
// Cinder Island's volcano: a cone that gets steeper towards the top, with gullies down its sides, a level rim and a crater
function cone(x, z, h) {
  const V = VOLCANO, dx = x - V.x, dz = z - V.z, r = Math.hypot(dx, dz); if (r >= V.R) return h; const c = dx / (r || 1), s = dz / (r || 1); let up;
  if (r > V.out) { const p = V.H * Math.pow((V.R - r) / (V.R - V.out), 1.75), k = smooth(V.out, V.out + 150, r); up = p * (1 + (ridged(c * 3.1 + r / 1500 + 7, s * 3.1 - 4, 3) - .32) * .2 * k) + fbm(x / 60, z / 60, 3) * 8 * k * smooth(V.R, V.R - 220, r); }
  else { const q = r + noise(x / 34, z / 34) * 6 * smooth(V.in, V.in - 12, r), t = clamp((q - V.lake + 9) / (V.in - V.lake + 9), 0, 1); up = V.H - (V.deep + 5) * (1 - lerp(t, t * t * (3 - 2 * t), .35)); }
  return lerp(V.foot, h, smooth(V.out, V.out + 260, r)) + up;
}
// Mossfall Island's table mountain, and the steep rocks that stand about like towers
function mesa(x, z, h) { const M = MESA, dx = x - M.x, dz = z - M.z, r = Math.hypot(dx, dz), south = smooth(-.15, .5, dz / (r || 1)), w = lerp(M.wide, M.sheer, south), q = (r - M.r + noise(x / 70, z / 70) * 20 * south + noise(x / 19, z / 19) * 5 * south) / w; return q >= 1 || h < 0 ? h : h + M.H * smooth(1, 0, q); }
function karst(x, z, h) { for (const [kx, kz, R, H] of KARST) { const dx = x - kx, dz = z - kz; if (Math.abs(dx) > R * 1.3 || Math.abs(dz) > R * 1.3) continue; const t = 1 - Math.hypot(dx, dz) / R - noise(x / 15 + kx, z / 15) * .2; if (t <= 0) continue; h = Math.max(h, Math.max(h, -9) + H * (1 - Math.pow(1 - Math.min(1, t * 1.9), 2.7)) * (1 + noise(x / 11, z / 11 + kz) * .12)); } return h; }
function zoned(h, x, z) {
  if (Math.abs(x) > 2620) { for (const id in FLATS) { const q = FLATS[id], d = Math.hypot(Math.max(0, Math.abs(x - q[0]) - q[2]), Math.max(0, Math.abs(z - q[1]) - q[3])); if (d < q[5]) h = lerp(q[4], h, smooth(0, q[5], d)); } return h; }
  for (const id in ZONES) { const q = ZONES[id], dx = Math.max(0, Math.abs(x - q[0]) - q[2]), dz = Math.max(0, Math.abs(z - q[1]) - q[3]), d = Math.hypot(dx, dz);
    if (d < q[5]) { // the quay drops straight into deep water
      if (id === 'port' && x > q[0] + q[2]) { h = lerp(-13, Math.min(h, -13), smooth(20, 260, d)); continue; }
      h = lerp(q[4], h, smooth(0, q[5], d)); } else if (id === 'port' && x > q[0] + q[2] && dz < 60 && d < 260) h = Math.min(h, -13); }
  return h;
}

/* ---------- roads ---------- */
const RC = 16, RN = SIZE / RC, RW = WIDE / RC; let cells;
export function nearestOn(r, x, z) { let b = 0, bd = 1e12; for (let i = 0; i < r.n; i++) { const d = (r.x[i] - x) ** 2 + (r.z[i] - z) ** 2; if (d < bd) { bd = d; b = i; } } return b; }
function buildRoads(base, list) {
  for (const R of list) {
    const pts = R.pts.map(p => p.slice());
    pts.forEach((p, i) => { if (typeof p[2] === 'string') { const o = roadById[p[2]], k = nearestOn(o, p[0], p[1]); p[0] = o.x[k]; p[1] = o.z[k]; p.jn = o; p.k = k; } });
    const sp = spline(pts, !!R.closed, 3), n = sp.pts.length, r = { ...R, n, step: sp.step, len: sp.length, hw: R.w / 2, idx: roads.length };
    for (const k of ['x', 'y', 'z', 'tx', 'tz', 'k', 'bank']) r[k] = new Float32Array(n);
    for (const k of ['bridge', 'railL', 'railR', 'wallL', 'wallR', 'cross']) r[k] = new Uint8Array(n);
    sp.pts.forEach((p, i) => { r.x[i] = p[0]; r.z[i] = p[1]; });
    const w = i => R.closed ? (i + n) % n : clamp(i, 0, n - 1); r.w_ = w;
    for (let i = 0; i < n; i++) { const a = w(i - 1), b = w(i + 1), dx = r.x[b] - r.x[a], dz = r.z[b] - r.z[a], l = Math.hypot(dx, dz) || 1; r.tx[i] = dx / l; r.tz[i] = dz / l; }
    for (let i = 0; i < n; i++) { const a = w(i - 4), b = w(i + 4), c = r.tx[a] * r.tz[b] - r.tz[a] * r.tx[b]; r.k[i] = Math.asin(clamp(c, -1, 1)) / (((R.closed ? 8 : b - a) || 1) * r.step); }
    // heights: follow the land, smoothed, never too steep
    let y = new Float32Array(n), t = new Float32Array(n);
    for (let i = 0; i < n; i++) y[i] = Math.max(base(r.x[i], r.z[i]), R.kind === 'dirt' ? 6 : 5.2);
    if (R.bridge) for (let i = 0; i < n; i++) y[i] = Math.max(y[i], 6);
    pts.forEach(p => { if (typeof p[2] === 'number') { const k = nearestOn(r, p[0], p[1]); for (let i = 0; i < n; i++) { const d = Math.abs(i - k) * r.step; y[i] = Math.max(y[i], lerp(p[2], 6, smooth(60, 330, d))); } } });
    const blur = (rad, times) => { for (let q = 0; q < times; q++) { for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let j = -rad; j <= rad; j += 2) { s += y[w(i + j)]; c++; } t[i] = s / c; } [y, t] = [t, y]; } };
    const rad = Math.round((R.kind === 'pass' || R.kind === 'dirt' ? 32 : 85) / r.step);
    blur(rad, 2);
    const g = R.grade * r.step, laps = R.closed ? 2 : 1;
    const fix = []; pts.forEach((p, i) => { if (p.jn) fix.push([i ? n - 1 : 0, p.jn.y[p.k]]); });
    for (const [i, h] of fix) y[i] = h;
    for (let q = 0; q < laps; q++) { for (let i = 1; i < n; i++) y[i] = Math.min(y[i], y[i - 1] + g); if (R.closed) y[0] = Math.min(y[0], y[n - 1] + g); for (let i = n - 2; i >= 0; i--) y[i] = Math.min(y[i], y[i + 1] + g); if (R.closed) y[n - 1] = Math.min(y[n - 1], y[0] + g); }
    for (const [i, h] of fix) { y[i] = h; if (i === 0) for (let j = 1; j < n; j++) y[j] = clamp(y[j], y[j - 1] - g, y[j - 1] + g); else for (let j = n - 2; j >= 0; j--) y[j] = clamp(y[j], y[j + 1] - g, y[j + 1] + g); }
    blur(Math.round(rad / 1.7), 2);
    // meet the roads already built at the same height
    const cons = fix.slice();
    for (const o of roads) { let last = -99; const q = o.box; for (let i = 0; i < n; i++) { if (r.x[i] < q[0] || r.x[i] > q[1] || r.z[i] < q[2] || r.z[i] > q[3]) continue; let bd = 1e9, bk = 0; for (let j = 0; j < o.n; j += 1) { const d = (o.x[j] - r.x[i]) ** 2 + (o.z[j] - r.z[i]) ** 2; if (d < bd) { bd = d; bk = j; } else if (d > 40000) j += 20; }
      if (bd < 5 && i - last > 12) { let bi = i, bb = bd; for (let q = i; q < Math.min(n, i + 6); q++) { const d = (o.x[bk] - r.x[q]) ** 2 + (o.z[bk] - r.z[q]) ** 2; if (d < bb) { bb = d; bi = q; } } cons.push([bi, o.y[bk]]); last = i; } } }
    for (let q = 0; q < 6; q++) for (const [i, h] of cons) { const e = h - y[i]; if (Math.abs(e) < .002) continue; for (let j = 0; j < n; j++) { let d = Math.abs(j - i); if (R.closed) d = Math.min(d, n - d); d *= r.step; const flat = 9; if (d < 130) y[j] += e * smooth(130, flat, d); } }
    r.y.set(y);
    for (let i = 0; i < n; i++) { let s = 0; for (let j = -6; j <= 6; j++) s += r.k[w(i + j)]; r.bank[i] = R.kind === 'city' ? 0 : clamp(s / 13 * 5.5, -.06, .06); }
    for (const [i] of cons) for (let j = Math.max(0, i - 16); j < Math.min(n, i + 17); j++) r.bank[j] *= smooth(4, 16, Math.abs(j - i));
    for (let i = 0; i < n; i++) r.bridge[i] = R.bridge && base(r.x[i], r.z[i]) < r.y[i] - 3.2 ? 1 : 0;
    { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < n; i++) { a = Math.min(a, r.x[i]); b = Math.max(b, r.x[i]); c = Math.min(c, r.z[i]); d = Math.max(d, r.z[i]); } r.box = [a - 4, b + 4, c - 4, d + 4]; } // where the road is, to skip the far ones quickly
    roads.push(r); roadById[R.id] = r;
  }
}
function indexRoads() {
  cells = Array.from({ length: RW * RN }, () => null);
  for (const r of roads) for (let i = 0; i < r.n; i++) { const m = r.hw + 10, a = Math.floor((r.x[i] - m + HX) / RC), b = Math.floor((r.x[i] + m + HX) / RC), c = Math.floor((r.z[i] - m + HALF) / RC), d = Math.floor((r.z[i] + m + HALF) / RC);
    for (let v = c; v <= d; v++) for (let u = a; u <= b; u++) { if (u < 0 || v < 0 || u >= RW || v >= RN) continue; const k = v * RW + u; (cells[k] ||= []).push(r.idx, i); } }
}
// The road under or beside a point. lat = metres from the centre (plus = right of travel). skip = ignore one road.
const hit = { road: null, i: 0, t: 0, lat: 0, y: 0, edge: 1e9, s: 0 };
export function roadAt(x, z, out = hit, skip = -1) {
  out.road = null; out.edge = 1e9;
  const u = Math.floor((x + HX) / RC), v = Math.floor((z + HALF) / RC); if (u < 0 || v < 0 || u >= RW || v >= RN) return out;
  const c = cells[v * RW + u]; if (!c) return out;
  for (let q = 0; q < c.length; q += 2) { if (c[q] === skip) continue; const r = roads[c[q]], i = c[q + 1], dx = x - r.x[i], dz = z - r.z[i], f = dx * r.tx[i] + dz * r.tz[i];
    if (Math.abs(f) > r.step * 1.6) { if (!(!r.closed && (i === 0 && f < 0 && f > -r.hw || i === r.n - 1 && f > 0 && f < r.hw))) continue; }
    const lat = -dx * r.tz[i] + dz * r.tx[i], e = Math.abs(lat) - r.hw + Math.abs(f) * .002; // right of travel = (-tz, tx)
    if (e < out.edge) { out.edge = e; out.road = r; out.i = i; out.lat = lat; out.t = f; } }
  if (out.road) { const r = out.road, i = out.i, d = out.t >= 0 ? 1 : -1, u = Math.min(Math.abs(out.t) / r.step, 1.999), j = Math.floor(u), f = u - j, a = r.w_(i + d * j), n = r.w_(i + d * (j + 1)); /* on a bend the point can lie past the next one along */ out.y = lerp(r.y[a], r.y[n], f) - lerp(r.bank[a], r.bank[n], f) * clamp(out.lat, -r.hw - 2, r.hw + 2); out.s = i * r.step + out.t; out.edge = Math.abs(out.lat) - r.hw; }
  return out;
}

/* ---------- ground height ---------- */
export function land(x, z) {
  const u = clamp((x + HX) / CELL, 0, GX - 1.001), v = clamp((z + HALF) / CELL, 0, GRID - 1.001), i = u | 0, j = v | 0, fx = u - i, fz = v - j, k = j * GX + i;
  const a = heights[k], b = heights[k + 1], c = heights[k + GX], d = heights[k + GX + 1];
  return fx + fz < 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}
export function landSlope(x, z) { const e = 5; return Math.hypot(land(x + e, z) - land(x - e, z), land(x, z + e) - land(x, z - e)) / (2 * e); }
const gh = { road: null, i: 0, t: 0, lat: 0, y: 0, edge: 1e9, s: 0 };
// Height to drive on. Fills gInfo with the road (if any).
export const gInfo = gh;
export function ground(x, z, y = 1e9) { roadAt(x, z, gh); const l = land(x, z); if (gh.road && gh.edge < 1.2 && y > gh.y - 2.5) return gh.road.bridge[gh.i] ? gh.y : lerp(gh.y, Math.max(l, gh.y - .35), smooth(.1, 1.2, gh.edge)); if (gh.road && gh.edge >= 1.2) gh.off = 1; return l; }

/* ---------- build everything ---------- */
// First the two old islands exactly as they always were, then the outer ones. What the new roads change on the old islands is kept in `then`, so asBefore() can put it back while trees and houses are placed there
const then = []; let cellsOld, cellsAll, nOld = 0; const all = [], KEEP = ['cross', 'mark', 'railL', 'railR', 'wallL', 'wallR', 'bridge'];
export function asBefore(on) { roads.length = 0; roads.push(...(on ? all.slice(0, nOld) : all)); cells = on ? cellsOld : cellsAll; for (const [a, i, was, is] of then) a[i] = on ? was : is; for (const r of all.slice(0, nOld)) Object.assign(r, on ? r.was : r.now); }
export const isNew = r => r.idx >= nOld;
export async function buildWorld(progress) {
  buildCoast(); await progress(.05, 'Raising the islands');
  const base = (x, z) => zoned(natural(x, z), x, z), N = GX * GRID, lo = new Float32Array(N).fill(-1e9), hi = new Float32Array(N).fill(1e9), nd = new Float32Array(N).fill(1e9), nh = new Float32Array(N), I0 = (GX - GRID) / 2, I1 = I0 + GRID - 1; // columns I0 to I1 are the old map
  // carve cuttings and embankments, one short piece of road at a time. hit: the squares it changed
  const carve = (list, hit) => { for (const r of list) { const P = 40;
    for (let s = 0; s < r.n; s += P) { const e = Math.min(r.n - 1 + (r.closed ? 1 : 0), s + P), idx = []; for (let i = s; i <= e; i++) if (!r.bridge[i % r.n]) idx.push(i % r.n); if (!idx.length) continue;
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const i of idx) { x0 = Math.min(x0, r.x[i]); x1 = Math.max(x1, r.x[i]); z0 = Math.min(z0, r.z[i]); z1 = Math.max(z1, r.z[i]); }
      const M = 88, E = r.hw + 4.5, a = Math.max(0, Math.floor((x0 - M + HX) / CELL)), b = Math.min(GX - 1, Math.ceil((x1 + M + HX) / CELL)), c = Math.max(0, Math.floor((z0 - M + HALF) / CELL)), d = Math.min(GRID - 1, Math.ceil((z1 + M + HALF) / CELL));
      const first = s > 0 || r.closed, last = e < r.n - 1 || r.closed;
      for (let j = c; j <= d; j++) { const z = j * CELL - HALF; for (let i = a; i <= b; i++) { const x = i * CELL - HX; let bd = 1e12, bi = 0, bq = 0; for (let q = 0; q < idx.length; q++) { const k = idx[q], D = (r.x[k] - x) ** 2 + (r.z[k] - z) ** 2; if (D < bd) { bd = D; bi = k; bq = q; } }
        if (bd > M * M) continue; const f = (x - r.x[bi]) * r.tx[bi] + (z - r.z[bi]) * r.tz[bi], lat = -(x - r.x[bi]) * r.tz[bi] + (z - r.z[bi]) * r.tx[bi];
        const past = bq === 0 && f < -r.step && first || bq === idx.length - 1 && f > r.step && last; const D = Math.sqrt(bd); if (past && D < E + 6) continue;
        const nx = f >= 0 ? r.w_(bi + 1) : r.w_(bi - 1), H = lerp(r.y[bi], r.y[nx], clamp(Math.abs(f) / r.step, 0, 1)) - r.bank[bi] * clamp(lat, -E, E), k = j * GX + i, o = Math.max(0, D - E);
        const L = H - o * (r.sheer ? .95 : .55) - o * o * (r.sheer ? .009 : .004), U = H + o * (r.sheer ? 1.05 : .62) + o * o * .012; if (L > lo[k]) lo[k] = L; if (U < hi[k]) hi[k] = U; if (D - r.hw < nd[k]) { nd[k] = D - r.hw; nh[k] = H; } if (hit) hit.add(k); } } } } };
  const level = (i, j) => { const x = i * CELL - HX, z = j * CELL - HALF, k = j * GX + i, L = lo[k], U = hi[k]; let h = base(x, z);
    if (nd[k] < 1e8) { const raw = h; h = L > U ? (L + U) / 2 : clamp(h, L, U); if (Math.abs(raw - h) > 2 && nd[k] > 6) h += noise(x / 11, z / 11) * Math.min(1.6, (nd[k] - 6) * .12); h = lerp(nh[k] - .16, h, smooth(4.2, 9, nd[k])); }
    if (Math.abs(x) < 2620 || h < -30) return h; h = shore(x, z, h); roadAt(x, z, ph); if (ph.road && ph.edge < 10) h = Math.min(h, ph.road.bridge[ph.i] ? ph.y - 1 + Math.max(0, ph.edge - 2.5) * 1.3 : ph.y - .16 + Math.max(0, ph.edge - 3.4) * 1.35); /* a river bank never buries a road, and there is room under every bridge */ return h; };
  buildRoads(base, ROADS.filter(R => !R.far)); nOld = roads.length; indexRoads(); cellsOld = cells; await progress(.14, 'Laying the roads'); carve(roads); await progress(.2, 'Carving the hillsides');
  for (let j = 0; j < GRID; j++) { for (let i = I0; i <= I1; i++) heights[j * GX + i] = level(i, j); if (j % 128 === 127) await progress(.2 + .18 * j / GRID, 'Carving the hillsides'); }
  await buildSplat(I0, I1 - 1, async t => progress(.38 + .12 * t, 'Planting the forests')); markRoads(); for (const r of roads) { r.was = {}; for (const k of KEEP) r.was[k] = r[k].slice(); }
  // the outer islands
  buildRoads(base, ROADS.filter(R => R.far)); const far = roads.slice(nOld); layStreams(base, far); indexRoads(); cellsAll = cells; all.push(...roads); await progress(.55, 'Waking the volcano'); const hit = new Set(); carve(far, hit); await progress(.62, 'Waking the volcano');
  const swap = (a, i, v) => { if (a[i] !== v) { then.push([a, i, a[i], v]); a[i] = v; } }, near = []; for (const k of hit) { const i = k % GX, j = (k - i) / GX; if (i >= I0 && i <= I1) { swap(heights, k, Math.fround(level(i, j))); near.push(i, j); } }
  for (let j = 0; j < GRID; j++) { for (let i = 0; i < GX; i++) { if (i === I0) i = I1 + 1; heights[j * GX + i] = level(i, j); } if (j % 128 === 127) await progress(.62 + .2 * j / GRID, 'Waking the volcano'); }
  { const was = [0, 0, 0, 0, 0, 0, 0, 0]; for (let q = 0; q < near.length; q += 2) { const i = near[q], j = near[q + 1]; if (i > I1 - 1 || j > 1023) continue; const k = j * CX + i, f = forest[k]; for (let c = 0; c < 4; c++) { was[c] = splatA[k * 4 + c]; was[c + 4] = splatB[k * 4 + c]; } pixel(i, j); for (let c = 0; c < 4; c++) { if (splatA[k * 4 + c] !== was[c]) then.push([splatA, k * 4 + c, was[c], splatA[k * 4 + c]]); if (splatB[k * 4 + c] !== was[c + 4]) then.push([splatB, k * 4 + c, was[c + 4], splatB[k * 4 + c]]); } if (forest[k] !== f) then.push([forest, k, f, forest[k]]); } }
  await buildSplat(0, I0 - 1); await progress(.88, 'Growing the jungle'); await buildSplat(I1, CX - 1); await progress(.94, 'Growing the jungle'); markRoads(); for (const r of all.slice(0, nOld)) { r.now = {}; for (const k of KEEP) r.now[k] = r[k]; }
}

// Ground types, one pixel per 5 m
export const forest = new Float32Array(CX * 1024);
async function buildSplat(i0, i1, progress) { for (let j = 0; j < 1024; j++) { for (let i = i0; i <= i1; i++) pixel(i, j); if (progress && j % 128 === 127) await progress(j / 1024); } }
const ph = { road: null, i: 0, t: 0, lat: 0, y: 0, edge: 1e9, s: 0 };
function pixel(i, j) {
  const h = ph, x = (i + .5) * CELL - HX, z = (j + .5) * CELL - HALF, k = j * CX + i, y = land(x, z); if (y < -9) return; if (Math.abs(x) > 2620) return outer(x, z, k, y);
  const sl = landSlope(x, z), beach = blob(BEACH, x, z), d = coast(x, z), sak = blob(SAKURA, x, z), aut = blob(AUTUMN, x, z), ced = blob(CEDAR, x, z);
  let paved = 0; for (const id in ZONES) { const q = ZONES[id]; if (id === 'festival') continue; const m = Math.max(Math.abs(x - q[0]) - q[2], Math.abs(z - q[1]) - q[3]); if (id === 'airfield') continue; paved = Math.max(paved, smooth(6, -4, m)); } for (const q of WASH) { const dx = x - q.x, dz = z - q.z; if (Math.abs(dx) > 40 || Math.abs(dz) > 40) continue; const c = Math.cos(q.ry), s = Math.sin(q.ry); paved = Math.max(paved, smooth(3.5, -1.5, Math.max(Math.abs(dx * c - dz * s) - 8, Math.abs(dx * s + dz * c - 5) - 14))); }
  const sand = clamp(smooth(3.4 + beach * 3.5, 1.2 + beach * 2, y + noise(x / 18, z / 18) * 1.1) * smooth(.5, .25, sl) + beach * smooth(9, 5, y) * smooth(.3, .12, sl) * smooth(-.1, .3, noise(x / 60, z / 60) + .35), 0, 1) * (1 - paved);
  roadAt(x, z, h); const edge = h.road ? h.edge : 40;
  let f = 0; if (y > 3) { const n = fbm(x / 170 + 5, z / 170 - 3, 3); const north = z < -150; f = smooth(north ? -.22 : .12, north ? .12 : .3, n + (ced + aut) * .25 + sak * .1 + smooth(40, 140, y) * .2); f *= smooth(1.15, .75, sl) * (1 - paved) * (1 - sand);
    for (const id in ZONES) { const q = ZONES[id], m = Math.max(Math.abs(x - q[0]) - q[2], Math.abs(z - q[1]) - q[3]); f *= smooth(5, 45, m); } }
  forest[k] = f; const fr = f * smooth(3, 9, edge);
  splatA[k * 4] = 255 * clamp(f * .9 + noise(x / 9, z / 9) * .25 * f, 0, 1); splatA[k * 4 + 1] = 255 * sand; splatA[k * 4 + 2] = 255 * paved;
  splatA[k * 4 + 3] = 255 * clamp(h.road ? (h.road.kind === 'dirt' ? smooth(7, 0, edge) : smooth(3.5, .5, edge) * .75) : 0, 0, 1);
  splatB[k * 4] = 255 * sak; splatB[k * 4 + 1] = 255 * aut; const tar = x > -565 && x < 945 && Math.abs(z - 1795) < 28 || x > -445 && x < 905 && z > 1696 && z < 1776 ? 0 : 1; if (!tar) splatA[k * 4 + 3] = 0;
  splatB[k * 4 + 2] = 255 * tar * clamp((1 - sand) * (1 - paved) * smooth(.9, .55, sl) * smooth(1.5, 4, y), 0, 1); splatB[k * 4 + 3] = 255 * fr * .8; }
// The ground of the outer islands: black rock, ash and black sand in the east, moss and thick jungle in the west
function outer(x, z, k, y) {
  const east = x > 0, sl = landSlope(x, z), h = ph, q = streamAt(x, z), lava = q && q.kind === 'lava' ? q.d : 99, wet = q && q.kind === 'water' ? q.d : 99; roadAt(x, z, h); const edge = h.road ? h.edge : 40, n = fbm(x / 170 + 5, z / 170 - 3, 3); let flat = 99; for (const id in FLATS) { const f = FLATS[id]; flat = Math.min(flat, Math.max(Math.abs(x - f[0]) - f[2], Math.abs(z - f[1]) - f[3])); }
  const sand = clamp(smooth(4.6, 2, y + noise(x / 18, z / 18) * 1.3) * smooth(.5, .25, sl) * smooth(.8, 3, Math.min(wet, 9) + 2), 0, 1), high = east ? smooth(95, 30, y) : 1;
  let f = y > 3 ? (east ? smooth(.14, .4, n + noise(x / 48, z / 48) * .2) * high * smooth(12, 40, lava) * .75 : smooth(-.55, -.12, n + noise(x / 40, z / 40) * .14)) * smooth(east ? 1 : 1.5, east ? .5 : 1, sl) * (1 - sand) * smooth(4, 26, flat) * smooth(0, 5, wet) : 0; forest[k] = f;
  const a = k * 4; splatA[a] = 255 * clamp(f * .9 + noise(x / 9, z / 9) * .25 * f, 0, 1); splatA[a + 1] = 255 * sand; splatA[a + 2] = 0; const sq = east ? 0 : Math.max(smooth(3, -5, Math.max(Math.abs(x - FLATS.cove[0]) - 24, Math.abs(z - FLATS.cove[1]) - 52)), smooth(3, -4, Math.max(Math.abs(x - FLATS.temple[0]) - 11, Math.abs(z - 150) - 48)) * .9) * (.75 + noise(x / 14, z / 14) * .5); splatA[a + 3] = 255 * clamp(h.road ? Math.max(sq, h.road.kind === 'dirt' ? smooth(7, 0, edge) : smooth(3.5, .5, edge) * .75) : sq, 0, 1);
  const t = Math.hypot(x - VOLCANO.x, z - VOLCANO.z); splatB[a] = 255 * (east ? smooth(q && q.s.id === 'crater' ? 58 : 20, 0, lava) : smooth(9, 0, wet)); splatB[a + 1] = east ? 255 * clamp(smooth(900, 420, t) + noise(x / 60, z / 60) * .3, 0, 1) : 0;
  splatB[a + 2] = 255 * clamp((1 - sand) * smooth(.9, .55, sl) * smooth(1.5, 4, y) * smooth(1.5, 5, wet) * (east ? high * smooth(14, 40, lava) * smooth(.06, .34, n + noise(x / 31, z / 31) * .22) * .85 : 1), 0, 1); splatB[a + 3] = 255 * f * smooth(3, 9, edge) * .8;
}

// Level, paved ground for the safe houses. The trees and houses of the island are placed as if it was not there, so everything else stays where it was
const pads = []; function makePads() {
  const h = { road: null, i: 0, t: 0, lat: 0, y: 0, edge: 1e9, s: 0 }, put = (a, i, v) => pads.push([a, i, a[i], v]); for (const q of HOMES) { const c = Math.cos(q.ry), s = Math.sin(q.ry), at = (x, z) => [(x - q.x) * c - (z - q.z) * s, (x - q.x) * s + (z - q.z) * c];
    for (let j = Math.floor((q.z - 42 + HALF) / CELL); j <= (q.z + 42 + HALF) / CELL; j++) for (let i = Math.floor((q.x - 42 + HX) / CELL); i <= (q.x + 42 + HX) / CELL; i++) { const x = i * CELL - HX, z = j * CELL - HALF, [u, v] = at(x, z), d = Math.max(Math.abs(u) - 13, v - 21, -12 - v), k = j * GX + i; if (d > 12) continue; roadAt(x, z, h); if (h.road && h.edge < 1.6 || v > 19.5) continue; put(heights, k, lerp(q.y - .02, heights[k], smooth(0, 12, d))); }
    for (let j = Math.floor((q.z - 34 + HALF) / CELL); j <= (q.z + 34 + HALF) / CELL; j++) for (let i = Math.floor((q.x - 34 + HX) / CELL); i <= (q.x + 34 + HX) / CELL; i++) { const [u, v] = at((i + .5) * CELL - HX, (j + .5) * CELL - HALF), d = Math.max(Math.abs(u) - 8.4, v - 21, -8 - v), k = j * CX + i, p = smooth(3.5, -1.5, d); if (p <= 0) continue; put(splatA, k * 4 + 2, Math.max(splatA[k * 4 + 2], 255 * p)); put(splatA, k * 4, splatA[k * 4] * (1 - p)); put(splatA, k * 4 + 1, splatA[k * 4 + 1] * (1 - p)); put(splatB, k * 4 + 2, splatB[k * 4 + 2] * (1 - p)); put(forest, k, forest[k] * (1 - p)); } }
}
export function setPads(on) { if (!pads.length) makePads(); for (const [a, i, was, is] of pads) a[i] = on ? is : was; }

// Decide where roads need rails, walls and gaps in their painted lines
function markRoads() {
  const h = { road: null, i: 0, t: 0, lat: 0, y: 0, edge: 1e9, s: 0 };
  for (const r of roads) {
    r.mark = new Uint8Array(r.n * 5).fill(255); for (const k of ['cross', 'railL', 'railR', 'wallL', 'wallR']) r[k] = new Uint8Array(r.n);
    for (let i = 0; i < r.n; i++) for (let q = 0; q < 5; q++) { const lat = (q - 2) / 2 * (r.hw + (q === 0 || q === 4 ? .8 : 0)), x = r.x[i] - r.tz[i] * lat, z = r.z[i] + r.tx[i] * lat; roadAt(x, z, h, r.idx); if (h.road && h.edge < .4 && h.road !== r) { r.mark[i * 5 + q] = 0; r.cross[i] = 1; } }
    if (r.kind === 'city') continue;
    for (const side of [-1, 1]) { const rail = side < 0 ? r.railL : r.railR, wall = side < 0 ? r.wallL : r.wallR, raw = new Float32Array(r.n), up = new Float32Array(r.n);
      for (let i = 0; i < r.n; i++) { const p = o => land(r.x[i] - r.tz[i] * side * (r.hw + o), r.z[i] + r.tx[i] * side * (r.hw + o)) - r.y[i]; raw[i] = Math.min(p(9), p(15)); up[i] = Math.max(p(9), p(12)); }
      const sak = i => blob(SAKURA, r.x[i], r.z[i]) > .3 && r.kind !== 'dirt';
      for (let i = 0; i < r.n; i++) { if (r.bridge[i]) { rail[i] = 2; continue; } let drop = 0, rise = 0; for (let j = -8; j <= 8; j += 2) { drop = Math.min(drop, raw[r.w_(i + j)]); rise = Math.max(rise, up[r.w_(i + j)]); }
        if (r.kind === 'dirt') continue; const outer = r.k[i] * side < -.006;
        if (drop < -2.2 || outer && Math.abs(r.k[i]) > .012 && rise < 1.2 || sak(i) && side > 0 && rise < 1.6 && noise(i * r.step / 130, r.idx * 7.3) > -.12) rail[i] = 1; else if (rise > (r.kind === 'pass' ? 3 : 2) && drop > -1 && noise(i * r.step / 90 + side * 5, r.idx * 3.1) > (r.kind === 'pass' ? .02 : -.2)) wall[i] = 1; }
      // open them up at junctions, then drop scraps too short to look right
      for (let i = 0; i < r.n; i++) if (r.cross[i] && r.mark[i * 5 + (side < 0 ? 0 : 4)] === 0) for (let j = -7; j <= 7; j++) { const k = r.w_(i + j); if (rail[k] !== 2) rail[k] = 0; wall[k] = 0; }
      if (!r.closed) for (let i = 0; i < 5; i++) { if (rail[i] !== 2) rail[i] = 0; wall[i] = 0; if (rail[r.n - 1 - i] !== 2) rail[r.n - 1 - i] = 0; wall[r.n - 1 - i] = 0; }
      for (const a of [rail, wall]) { let s = -1; for (let i = 0; i <= r.n; i++) { const on = i < r.n && a[i] === 1; if (on && s < 0) s = i; if (!on && s >= 0) { if (i - s < 9) for (let j = s; j < i; j++) a[j] = 0; s = -1; } } }
    }
  }
}
