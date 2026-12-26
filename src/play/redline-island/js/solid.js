// What cars can hit: walls, buildings, trees and things that break
import { clamp } from './util.js';
import { SIZE, HALF } from './map.js';
const C = 20, N = SIZE / C, grid = new Map();
const put = (x0, z0, x1, z1, o) => { for (let j = Math.floor((z0 + HALF) / C); j <= Math.floor((z1 + HALF) / C); j++) for (let i = Math.floor((x0 + HALF) / C); i <= Math.floor((x1 + HALF) / C); i++) { const k = j * N + i; let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(o); } };
export const addSeg = (ax, az, bx, bz, top = 1e9, soft = 0) => put(Math.min(ax, bx) - 2, Math.min(az, bz) - 2, Math.max(ax, bx) + 2, Math.max(az, bz) + 2, { t: 0, ax, az, bx, bz, top, soft });
export const addCircle = (x, z, r, top = 1e9, ref = null, brk = 0) => { const o = { t: 1, x, z, r, top, ref, brk, off: 0 }; put(x - r - 2, z - r - 2, x + r + 2, z + r + 2, o); return o; };
export function addBox(x, z, hw, hd, ry = 0, top = 1e9) { const c = Math.cos(ry), s = Math.sin(ry), e = Math.abs(hw * c) + Math.abs(hd * s) + 2, f = Math.abs(hw * s) + Math.abs(hd * c) + 2; const o = { t: 2, x, z, hw, hd, c, s, top }; put(x - e, z - f, x + e, z + f, o); return o; }
const seen = new Set();
// Calls hit(nx, nz, depth, thing) for everything a circle at x, z touches
export function collide(x, z, r, y, hit) {
  const a = grid.get(Math.floor((z + HALF) / C) * N + Math.floor((x + HALF) / C)); if (!a) return;
  for (const o of a) { if (o.off || y > o.top) continue;
    if (o.t === 0) { const ex = o.bx - o.ax, ez = o.bz - o.az, l = ex * ex + ez * ez, t = l ? clamp(((x - o.ax) * ex + (z - o.az) * ez) / l, 0, 1) : 0, dx = x - o.ax - ex * t, dz = z - o.az - ez * t, d = Math.hypot(dx, dz); if (d < r && d > 1e-4) hit(dx / d, dz / d, r - d, o); }
    else if (o.t === 1) { const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), m = r + o.r; if (d < m && d > 1e-4) hit(dx / d, dz / d, m - d, o); }
    else { const dx = x - o.x, dz = z - o.z, u = dx * o.c - dz * o.s, v = dx * o.s + dz * o.c, cu = clamp(u, -o.hw, o.hw), cv = clamp(v, -o.hd, o.hd); let nu = u - cu, nv = v - cv, d = Math.hypot(nu, nv), dep;
      if (d > r) continue; if (d < 1e-5) { const pu = o.hw - Math.abs(u), pv = o.hd - Math.abs(v); if (pu < pv) { nu = Math.sign(u) || 1; nv = 0; dep = pu + r; } else { nu = 0; nv = Math.sign(v) || 1; dep = pv + r; } } else { nu /= d; nv /= d; dep = r - d; } hit(nu * o.c + nv * o.s, -nu * o.s + nv * o.c, dep, o); } }
}
