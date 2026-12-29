// Hoshino City's traffic lights: when they change, how they look, and how other drivers obey them
import * as T from 'three';
import { clamp } from './util.js';
import { U, patch, scene } from './gfx.js';
import { addCircle } from './solid.js';
import { CITY } from './map.js';

// One turn takes 40 seconds. Traffic along x: green 0-15, amber to 18, red. Traffic along z: the same, 20 seconds later. People cross with the traffic that goes their way
const TURN = 40, GO = 15, AMBER = 18, uSig = { value: 0 };
export const crossings = []; // x, z, half widths of the two streets, arms: which streets really meet here
export const onRoad = []; // people who are on the road right now (life.js fills this in)
{ const { X, Z, half } = CITY; X.forEach((x, i) => Z.forEach((z, j) => { const arms = { w: i > 0 || j === 2, e: i < 4 || j === 2, n: j > 0 || i === 2, s: j < 4 || i === 2 }; crossings.push({ x, z, i, j, wx: half(i), wz: half(j), arms, live: arms.w + arms.e + arms.n + arms.s > 2, off: (i * 7 + j * 11) % TURN }); })); }
export const crossingAt = (i, j) => crossings[i * 5 + j];
export const tickSignals = dt => { uSig.value = (uSig.value + dt) % (TURN * 90); };
const at = (c, axis) => (uSig.value + c.off + axis * 20) % TURN;
export const light = (c, axis) => { const u = at(c, axis); return u < GO ? 0 : u < AMBER ? 1 : 2; }; // 0 green, 1 amber, 2 red. axis 0: driving along x, 1: along z
export const redFor = (c, axis) => Math.max(0, at(c, axis) - AMBER); // seconds it has been red already
export const walkSign = (c, axis) => { const u = at(c, axis); return u > .8 && u < 7 ? 2 : u <= 14 && u > .8 ? 1 : 0; }; // 2: go, 1: finish crossing, 0: wait

/* ---------- poles, lamps and the little figures for people on foot ---------- */
export function makeSignals(B) {
  const y = 7, L = [], RY = { e: Math.PI / 2, w: -Math.PI / 2, s: 0, n: Math.PI }; // the way each lamp looks
  const lens = (x, yy, z, ry, r, c, axis, kind) => L.push([x, yy, z, ry, r, c.off, axis, kind]);
  // a housing with three lamps. ry: the way it looks. Green is on the left as the driver sees it, red on the right
  const head = (c, x, yy, z, ry, axis) => { const s = Math.sin(ry), k = Math.cos(ry); B.paint.box(x, yy, z, 1.92, .6, .22, ry, '#3d4448', { under: true }); B.paint.box(x - s * .125, yy - .08, z - k * .125, 2.2, .76, .03, ry, '#23282b', { under: true }); [-.6, 0, .6].forEach((o, i) => { const px = x + k * o + s * .116, pz = z - s * o + k * .116; lens(px, yy + .3, pz, ry, .225, c, axis, i); B.paint.box(px + s * .13, yy + .53, pz + k * .13, .48, .035, .3, ry, '#23282b', { under: true }); }); };
  const foot = (c, x, yy, z, ry, axis) => { const s = Math.sin(ry), k = Math.cos(ry); B.paint.box(x, yy, z, .34, .64, .16, ry, '#3d4448'); lens(x + s * .085, yy + .47, z + k * .085, ry, .11, c, axis, 4); lens(x + s * .085, yy + .17, z + k * .085, ry, .11, c, axis, 3); };
  for (const c of crossings) for (const q of [-1, 1]) { // one pole on each of two corners, as before
    const px = c.x + q * (c.wx + 1.3), pz = c.z + q * (c.wz + 1.3); B.steel.cyl(px, y, pz, .1, .08, 6.4, '#7e8589', 8); addCircle(px, pz, .15, y + 6); B.paint.box(px, y + .16, pz, .34, .5, .34, 0, '#8d9396');
    // over the street that runs along z: for drivers coming the other way. Over the street along x: on the near side of the crossing
    const ax = c.wx * .5 + 1.3, az = c.wz * .5 + 1.3; B.steel.beam([px, y + 6.2, pz], [px - q * (ax + .75), y + 6.2, pz], .1, '#7e8589'); B.steel.beam([px, y + 5.95, pz], [px, y + 5.95, pz - q * (az + .75)], .1, '#7e8589');
    if (!c.live) { lens(px - q * ax, y + 5.95, pz - q * .06, q > 0 ? Math.PI : 0, .17, c, 0, 5); lens(px - q * ax, y + 5.95, pz + q * .06, q > 0 ? 0 : Math.PI, .17, c, 0, 5); continue; }
    if (q > 0 ? c.arms.n : c.arms.s) head(c, px - q * ax, y + 5.52, pz, q > 0 ? RY.n : RY.s, 1); if (q > 0 ? c.arms.e : c.arms.w) head(c, px, y + 5.25, pz - q * az, q > 0 ? RY.e : RY.w, 0);
    if (q > 0 ? c.arms.w : c.arms.e) foot(c, px - q * .16, y + 2.5, pz + q * .14, q > 0 ? RY.w : RY.e, 0); if (q > 0 ? c.arms.n : c.arms.s) foot(c, px + q * .14, y + 2.5, pz - q * .16, q > 0 ? RY.n : RY.s, 1); }
  const g = new T.CircleGeometry(1, 14), sg = new Float32Array(L.length * 3), im = new T.InstancedMesh(g, patch(new T.MeshBasicMaterial(), { key: 'signal', uniforms: { uSig, uNight: U.uNight }, vHead: 'attribute vec3 sg; varying vec3 vS; varying vec2 vQ;', vPos: 'vS=sg; vQ=position.xy;', fHead: 'uniform float uSig,uNight; varying vec3 vS; varying vec2 vQ;',
    fColor: `{ float u=mod(uSig+vS.x+vS.y*20.,${TURN}.), k=vS.z, w=step(.8,u)*step(u,14.), on; vec3 c; if(k<.5){ on=step(u,${GO}.); c=vec3(.03,1.,.5); } else if(k<1.5){ on=step(${GO}.,u)*step(u,${AMBER}.); c=vec3(1.,.5,.03); } else if(k<2.5){ on=step(${AMBER}.,u); c=vec3(1.,.05,.025); } else if(k<3.5){ on=w*(u>7.?step(.45,fract(u)):1.); c=vec3(.03,1.,.5); } else if(k<4.5){ on=1.-w; c=vec3(1.,.05,.025); } else { on=step(.5,fract(uSig*.55)); c=vec3(1.,.5,.03); }
      float d=length(vQ); diffuseColor.rgb=c*mix(.035,mix(2.6,5.2,uNight)*(1.15-.45*d*d),on); }` }), L.length), M = new T.Matrix4();
  L.forEach(([x, yy, z, ry, r, off, axis, kind], i) => { M.makeRotationY(ry); M.scale(new T.Vector3(r, r, r)); M.setPosition(x, yy, z); im.setMatrixAt(i, M); sg.set([off, axis, kind], i * 3); }); g.setAttribute('sg', new T.InstancedBufferAttribute(sg, 3)); im.computeBoundingSphere(); scene.add(im);
}

/* ---------- drivers ---------- */
// where along its way a car has to stop when the light is red
export function stopsOn(P) {
  const out = []; for (const c of crossings) { if (!c.live) continue; let b = -1, bd = 72; for (let i = 0; i < P.n; i++) { const d = (P.x[i] - c.x) ** 2 + (P.z[i] - c.z) ** 2; if (d < bd) { bd = d; b = i; } else if (d > 40000) i += 8; } if (b < 0) continue;
    for (let i = b, again = 0; again < 2; again++) { const a = P.w(i - Math.round(20 / P.step)), axis = Math.abs(P.tx[a]) > Math.abs(P.tz[a]) ? 0 : 1; out.push({ c, axis, s: i * P.step - (axis ? c.wz : c.wx) - 7 }); if (again) break; let e = -1, ed = 72; for (let k = i + 30; k < P.n; k++) { const d = (P.x[k] - c.x) ** 2 + (P.z[k] - c.z) ** 2; if (d < ed) { ed = d; e = k; } } if (e < 0) break; i = e; } } // some ways lead through the same crossing twice
  return out.sort((a, b) => a.s - b.s);
}
// how fast this car may go: it stops for red lights, for people, and for whatever is on its own way through the next few metres
const px = [], pz = [], tx = [], tz = [];
function goRound(p, you, i, sp, d, red, cars) { // you have parked in the road: once nobody is coming the other way, they drive round you
  if (p.around || sp > .8 || (p.mad || 0) < 5 || red < d + 16) return; const P = p.path, at = o => -(o.x - P.x[i]) * P.tz[i] + (o.z - P.z[i]) * P.tx[i], L = at(you), room = P.hw[i] - 1; let to = L + 3.35; if (to > room) to = L - 3.35; if (to < -room) return;
  for (const o of cars) { if (o === p || !o.path) continue; const a = (o.x - p.x) * P.tx[i] + (o.z - p.z) * P.tz[i]; if (a > -6 && a < 62 && Math.abs(at(o) - to) < 2.4) return; } p.around = { s: p.s + d + 7.5, lat: to }; p.mad = 0; }
export function manners(p, dt, cars) {
  const P = p.path, v = p.v, reach = 9 + v * 1.7 + v * v * .09, n = Math.min(24, Math.ceil(reach / P.step) + 1), i0 = Math.floor(p.s / P.step); let best = 1e3, by = null, red = 1e3; const hold = (d, k, who) => { const q = d <= 0 ? Math.max(0, k + d * 1.2) : Math.sqrt(k * k + 5.6 * d); if (q < best) { best = q; by = who; } };
  for (const q of P.stops || []) { const d = q.s - p.s - p.hl; if (d < -1.2) continue; red = d; if (d < reach + 6) { const l = light(q.c, q.axis); if (l === 2 || l === 1 && (v * v < 7.5 * (d + .5) || d > v * (AMBER - at(q.c, q.axis)) && v * v < 18 * (d + 1))) hold(d - .3, 0, 'light'); } break; }
  for (let k = 0; k <= n; k++) { const i = P.w(i0 + k); tx[k] = P.tx[i]; tz[k] = P.tz[i]; const l = k && p.around ? p.around.lat : p.lat; px[k] = P.x[i] - tz[k] * l; pz[k] = P.z[i] + tx[k] * l; }
  const base = p.s - i0 * P.step, R2 = (reach + 6) ** 2; // is this point on my way? gives the distance to it, or -1
  const ahead = (x, z, w) => { for (let k = 0; k <= n; k++) { const dx = x - px[k], dz = z - pz[k], a = dx * tx[k] + dz * tz[k]; if (Math.abs(a) > P.step * .55 || Math.abs(-dx * tz[k] + dz * tx[k]) > w) continue; const d = k * P.step + a - base; if (d > .3) return hit = k, d; } return -1; }; let hit = 0;
  const free = p.push > 0; if (free) p.push -= dt;
  for (const o of cars) { if (o === p) continue; const dx = o.x - p.x, dz = o.z - p.z; if (dx * dx + dz * dz > R2) continue; const you = !o.path && !o.cop, sp = Math.hypot(o.vx, o.vz), same = !you && Math.cos(o.yaw - p.yaw) > .75; /* a queue is not a deadlock */ if (free && !you && !same && dx * dx + dz * dz > 14) continue;
    let d = ahead(o.x, o.z, 2.05); if (d >= 0) { const along = Math.max(0, o.vx * tx[hit] + o.vz * tz[hit]); hold(d - p.hl - (o.hl || 2.3) - (you ? 2.9 : 1.7), along, you ? 'you' : same ? 'queue' : 'car'); if (you) goRound(p, o, P.w(i0 + hit), sp, d, red, cars); continue; }
    if (sp > 1.5) { d = ahead(o.x + o.vx * .9, o.z + o.vz * .9, 1.9); if (d >= 0) { const along = o.vx * tx[hit] + o.vz * tz[hit]; if (along < sp * .5) hold(d - p.hl - 4.4, 0, you ? 'you' : 'car'); } } }
  for (const h of onRoad) { const dx = h.x - p.x, dz = h.z - p.z; if (dx * dx + dz * dz > R2) continue; let d = ahead(h.x, h.z, 1.75); if (d < 0) d = ahead(h.x + h.vx * 1.1, h.z + h.vz * 1.1, 1.5); if (d >= 0) hold(d - p.hl - 1.7, 0, 'person'); }
  // two cars that politely wait for each other: after a while one of them goes
  if (v < .5 && by === 'car') { p.wait = (p.wait || 0) + dt; if (p.wait > (p.calm ??= 3 + Math.random() * 3)) { p.push = 2.4; p.wait = 0; p.calm = 3 + Math.random() * 4; } } else if (v > 1) p.wait = 0;
  // stuck behind you, or you cut in: they let you know
  p.quiet = (p.quiet ?? 2) - dt; if (by === 'you') { p.mad = (p.mad || 0) + (v < .8 ? dt : 0); if (p.quiet <= 0 && (p.mad > 2.8 || best < v - 6.5 && v > 6)) { p.toot = p.mad > 6 ? 2 : 1; p.quiet = 4.5 + Math.random() * 6; p.mad = 1; } } else if (v > 2) p.mad = 0;
  if (p.around) { if (p.s > p.around.s) p.around = null; else best = Math.min(best, Math.abs(p.lat - p.around.lat) > 1 ? .7 : 5); }
  p.by = by; return best;
}
