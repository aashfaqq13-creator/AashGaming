// What a crash does: dents the cars, breaks lamps and glass, throws bits about, sparks, dust and steam
import * as T from 'three';
import { clamp, lerp, smooth, TAU } from './util.js';
import { scene, U, env } from './gfx.js';
import { ground } from './world.js';
import { puff, sparks, glow } from './fx.js';
import { fx as snd } from './audio.js';
import { save } from './state.js';
import { dent, pushedIn, keep, put, mend, noseHurt, hurtness } from './dents.js';

/* ---------- flying bits: torn panels and trim, and broken glass ---------- */
const NP = 84, NG = 130, bits = []; let plates, glass, pi = 0, gi = 0; const M = new T.Matrix4(), Q_ = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(), C = new T.Color();
export function initCrash() {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, .16, 0, -.5, 0, -.08, -.14, .07, -.42, .5, .01, -.24, .2, .1, .1, .1, 0, .52, -.32, .05, .22], 3)); g.setIndex([0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 5, 4, 0, 6, 5, 0, 1, 6]); const flat = g.toNonIndexed(); flat.computeVertexNormals();
  plates = new T.InstancedMesh(flat, new T.MeshStandardMaterial({ roughness: .42, metalness: .25, side: T.DoubleSide }), NP); const h = new T.BufferGeometry(); h.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, -.3, .5, .05, -.1, .05, 0, .55], 3)); h.computeVertexNormals(); glass = new T.InstancedMesh(h, new T.MeshStandardMaterial({ roughness: .06, metalness: .55, side: T.DoubleSide }), NG);
  for (const [m, n] of [[plates, NP], [glass, NG]]) { m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); m.instanceMatrix.setUsage(T.DynamicDrawUsage); M.makeScale(0, 0, 0); for (let i = 0; i < n; i++) m.setMatrixAt(i, M); m.frustumCulled = false; m.castShadow = m === plates; m.receiveShadow = true; m.layers.set(1); m.visible = false; scene.add(m); }
}
function bit(isGlass, x, y, z, vx, vy, vz, size, color) {
  const m = isGlass ? glass : plates, i = isGlass ? gi = (gi + 1) % NG : pi = (pi + 1) % NP, r = () => Math.random() - .5; let o = bits.find(b => b.m === m && b.i === i); if (!o) bits.push(o = { m, i });
  Object.assign(o, { x, y, z, vx, vy, vz, a: r() * 6, b: r() * 6, c: r() * 6, wa: r() * 26, wb: r() * 20, wc: r() * 26, sx: size * (.6 + Math.random() * .9), sz: size * (.5 + Math.random() * .8), l: 9 + Math.random() * 5, rest: 0 }); m.setColorAt(i, C.set(color).multiplyScalar(isGlass ? 1 : .75 + Math.random() * .35)); m.instanceColor.needsUpdate = true; m.visible = true;
}
function moveBits(dt) {
  for (let k = bits.length - 1; k >= 0; k--) { const o = bits[k]; o.l -= dt; if (o.l <= 0) { M.makeScale(0, 0, 0); o.m.setMatrixAt(o.i, M); o.m.instanceMatrix.needsUpdate = true; bits.splice(k, 1); continue; } if (o.rest && o.l > .7) continue;
    if (!o.rest) { o.vy -= 9.8 * dt; const d = 1 - dt * (o.m === plates ? .9 : .3); o.vx *= d; o.vz *= d; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.a += o.wa * dt; o.b += o.wb * dt; o.c += o.wc * dt; const g = ground(o.x, o.z, o.y + 1.5) + .02; if (o.y < g) { o.y = g; const v = Math.hypot(o.vx, o.vz); if (o.vy < -1.1) { o.vy *= -(.22 + Math.random() * .2); o.vx *= .7; o.vz *= .7; o.wa *= .6; o.wc *= .6; } else { o.vy = 0; const s = Math.max(0, 1 - dt * 5); o.vx *= s; o.vz *= s; o.wb *= s; o.wa = o.wc = 0; o.a *= s; o.c *= s; if (v < .25) o.rest = 1; } } }
    const f = Math.min(1, o.l / .7); M.compose(P.set(o.x, o.y, o.z), Q_.setFromEuler(E.set(o.a, o.b, o.c)), S.set(o.sx * f, Math.max(o.sx, o.sz) * f, o.sz * f)); o.m.setMatrixAt(o.i, M); o.m.instanceMatrix.needsUpdate = true; }
  if (!bits.length) plates.visible = glass.visible = false;
}

/* ---------- a knock ---------- */
const flashes = []; let sndT = 0;
// Which way round is the car? World to car: right (+x is its left side in the model), up, forward
const into = (o, x, z) => { const dx = x - o.x, dz = z - o.z, s = Math.sin(o.yaw + (o.spinA || 0)), c = Math.cos(o.yaw + (o.spinA || 0)); return [dx * c - dz * s, dx * s + dz * c]; }, turn = (o, x, z) => { const s = Math.sin(o.yaw + (o.spinA || 0)), c = Math.cos(o.yaw + (o.spinA || 0)); return [x * c - z * s, x * s + z * c]; };
function wound(o, e, sign, mine) { // dent car o where it was hit. The push goes along the hit's own direction (sign -1 for the other car)
  const u = o.root.userData, D = u.dents; if (!D) return 0; let [x, z] = into(o, e.x, e.z); const [dx, dz] = turn(o, e.nx * sign, e.nz * sign); x = clamp(x, -u.w / 2, u.w / 2); z = clamp(z, -u.len / 2, u.len / 2); const y = clamp(u.h * .42 + (Math.random() - .5) * .16, .3, .75), deep = dent(D, x, y, z, dx, dz, e.v, e.flat);
  // lamps go when the corner they sit in is pushed in far enough
  const lamps = [[u.head, 0], [u.tail, 2]]; let broke = 0; for (const [L, k] of lamps) if (L) for (const s of [0, 1]) { const q = D.out.value, i = k + s; if (q.getComponent(i)) continue; if (pushedIn(D, L[0] * (s ? -1 : 1), L[1], L[2]) > (e.v > 11 ? .02 : .05)) { q.setComponent(i, 1); broke++; D.snap = null; shatter(o, L[0] * (s ? -1 : 1), L[1], L[2], 10, k ? '#ff3a2a' : '#e8f4ff'); } }
  if (mine) u.wheels.forEach((w, i) => { const k = pushedIn(D, w.x + (w.left ? .1 : -.1), w.r, w.z); D.bend[i] = clamp((k - .03) * .9, 0, .11) * (w.left ? 1 : -1); }); if (broke && mine) snd.glass(.5); return deep;
}
function shatter(o, x, y, z, n, color) { const s = Math.sin(o.yaw), c = Math.cos(o.yaw), X = o.x + x * c + z * s, Z = o.z - x * s + z * c; for (let i = 0; i < n; i++) bit(true, X, o.y + y, Z, (o.vx || 0) * .55 + (Math.random() - .5) * 5, 1 + Math.random() * 3.4, (o.vz || 0) * .55 + (Math.random() - .5) * 5, .035 + Math.random() * .05, color); }
export function crash(c, root, e) { // your car. e: what it hit, where, and how hard
  if (e.x === undefined) return; const v = e.v, hard = smooth(5, 22, v), on = save.set.dmg !== false; let deep = 0;
  if (on) { deep = wound(c, e, 1, true); if (e.o) wound(e.o, e, -1, false); }
  if (v < 2.2) return; sparks(e.x, e.y - .1, e.z, e.nx, e.nz, Math.round(lerp(4, 46, hard)), c.vx, c.vz); if (v > 5) flashes.push({ x: e.x, y: e.y, z: e.z, l: .09, k: hard }); 
  // dust from a wall, leaves out of a tree
  const wall = e.kind === 'wall', tree = e.kind === 'tree', n = Math.round(lerp(2, 12, hard)); if (v > 3.5) for (let i = 0; i < n; i++) puff(e.x + (Math.random() - .5) * .8, e.y + Math.random() * .4, e.z + (Math.random() - .5) * .8, c.vx * .15 + e.nx * 2 + (Math.random() - .5) * 3, .6 + Math.random() * 1.6, c.vz * .15 + e.nz * 2 + (Math.random() - .5) * 3, .22, 1.9, 1.1, ...(wall ? [.6, .58, .55] : [.42, .38, .33]), .1 + .2 * hard);
  if (tree && v > 5) for (let i = 0; i < 16; i++) puff(e.x + (Math.random() - .5) * 4, e.y + 2.5 + Math.random() * 3, e.z + (Math.random() - .5) * 4, (Math.random() - .5) * 1.5, -.6 - Math.random(), (Math.random() - .5) * 1.5, .07, .02, 2.2, .3, .36, .12, .9);
  if (!on) return; const paint = root.userData.color || '#888';
  if (v > 6) { const k = Math.round(lerp(2, 17, hard)); for (let i = 0; i < k; i++) { const other = e.o && i % 2, col = Math.random() < .5 ? '#15171a' : other ? e.o.root.userData.color || '#999' : paint; bit(false, e.x + (Math.random() - .5) * .7, e.y + (Math.random() - .5) * .5, e.z + (Math.random() - .5) * .7, c.vx * .5 + e.nx * 3 + (Math.random() - .5) * 7, 1.2 + Math.random() * 4.5, c.vz * .5 + e.nz * 3 + (Math.random() - .5) * 7, (i ? lerp(.05, .23, Math.random() ** 1.6 * hard + .1) : .2 + .16 * hard), i ? col : '#15171a'); } }
  if (v > 12) { const [x, z] = into(c, e.x, e.z), [dx] = turn(c, e.nx, e.nz), u = root.userData, side = Math.abs(dx) > .7, w = u.dents.web.value; if (!w.w || v > 17) { w.set(x * (side ? .8 : .7), u.h * .82, side ? z * .7 : z > 0 ? u.len * .1 : -u.len * .16, Math.max(w.w, lerp(.45, 1.15, smooth(11, 24, v)))); u.dents.snap = null; } shatter(c, 0, root.userData.h * .8, .3, Math.round(8 + 26 * hard), '#cfe6ea'); snd.glass(hard); } if (v > 7 && sndT <= 0) { snd.crunch(hard); sndT = .25; }
  return deep;
}

/* ---------- every frame ---------- */
let steam = 0;
export function updateCrash(dt, c, root, running) {
  sndT -= dt; moveBits(dt); for (let i = flashes.length - 1; i >= 0; i--) if ((flashes[i].l -= dt) <= 0) flashes.splice(i, 1);
  // a smashed nose steams, and smokes darker when it is really bad
  const D = root.userData.dents, u = root.userData, k = D ? smooth(.6, 1.5, noseHurt(D)) : 0; if (k > .02 && running && (steam -= dt) <= 0) { steam = lerp(.12, .04, k); const fast = smooth(4, 26, c.speed), s = Math.sin(c.yaw), q = Math.cos(c.yaw), a = (Math.random() - .5) * u.w * .5, b = u.len * (.33 + Math.random() * .09), dark = smooth(.55, 1, k) * Math.random(), l = lerp(.86, .13, dark); puff(c.x + a * q + b * s, c.y + u.hood * .92, c.z - a * s + b * q, c.vx * .72 + (Math.random() - .5) * .5, 1.1 + Math.random() * .9, c.vz * .72 + (Math.random() - .5) * .5, .14, lerp(1, 1.5, fast), lerp(1.3 + k * .7, .62, fast), l, l, l * 1.02, lerp(.09, .24, k) * lerp(1, .5, fast)); /* thin at speed, so it never hides the road */ }
}
export function drawCrash() { const e = 1 / (env.exposure || 1); for (const f of flashes) { const k = f.l / .09 * (1 + f.k * 3) * e; glow(f.x, f.y, f.z, .5 + f.k * .9, k * 1.6, k * 1.1, k * .55); } }

/* ---------- mending, rewinding and the save file ---------- */
const mineD = root => root.userData.dents;
export const damaged = root => { const D = mineD(root); return !!D && (D.n.value > 0); }, damage = root => clamp(hurtness(mineD(root)) / 4, 0, 1);
export const asNew = root => { const D = root && mineD(root); if (D) put(D, null); }, hammer = (root, dt) => mend(mineD(root), Math.exp(-dt * 1.7));
export const snapOf = root => { const D = mineD(root); return D ? keep(D) : null; }, backTo = (root, s) => { const D = mineD(root); if (D && s) put(D, s); };
export const saveDents = (own, root) => { if (!own || !root) return; const D = mineD(root); if (D && D.n.value) own.dents = keep(D); else delete own.dents; }, loadDents = (own, root) => { const D = mineD(root); if (D) put(D, save.set.dmg !== false && Array.isArray(own?.dents) ? own.dents : null); };
export const clearBits = () => { for (const o of bits) o.l = 0; };
