// The police: the rules of the road, wanted stars, patrol cars, chases and road blocks
import { clamp, lerp, smooth, angDiff } from './util.js';
import { scene, camera, env, U, Q, readyModel } from './gfx.js';
import { CARS, Vehicle, buildCar, fileOf, setLamps, setSigns, groundAt, kerbAt } from './cars.js';
import { roadAt, land } from './world.js';
import { nodeAt, nodeXZ, shortest, makePath, nearestIndex, wander } from './roadnet.js';
import { collide } from './solid.js';
import { crossings, light, redFor } from './signals.js';
import { traffic, patrol, carsTouch } from './rivals.js';
import { put } from './dents.js';
import { sparks, puff } from './fx.js';
import { livery, addBar, barLight, barGlow } from './copcar.js';
import { save, persist } from './state.js';
import { fx as snd, sirens } from './audio.js';
import { $, txt, show, toast } from './hud.js';

/* ---------- the rules ---------- */
// Speed limits by kind of road, km/h and mph. The numbers painted on the roads are the same (marks.js)
const KMH = { city: 60, pass: 60, road: 80, highway: 100 }, MPH = { city: 40, pass: 40, road: 50, highway: 60 };
const LAW = { // what they say, stars for the first time, how much worse it makes a chase
  speed: ['Speeding', 1, .06], red: ['You ran a red light', 1, .3], path: ['Driving on the pavement', 1, .3], hit: ['You hit a car', .4, .35], cop: ['You hit a police car', 2, .34], block: ['You broke a road block', 0, .3],
};
export const FINE = [0, 500, 1500, 3000, 6000, 10000], PRIZE = [0, 1000, 2500, 5000, 9000, 15000];
// stars: 0-5. heat: the same, with fractions. seen: seconds since a police car last saw you. held: how long they have had you cornered. mode: '', 'chase' or 'search'
export const W = { stars: 0, heat: 0, seen: 99, held: 0, hide: 0, need: 9, mode: '', t: 0, tip: 0, x: 0, z: 0, limit: 0, over: false, best: 0 };
export const calls = { busted: null, escaped: null, started: null }; // main.js fills these in
export const units = []; let car = null, now = 0, last = {}, inside = null, fast = 0, onPath = 0, spawnT = 0, blockT = 20, patrolT = 0, ready = false; // patrolT: when the next patrol car may come along
const log = []; /* the last offences, for testing */ export const active = () => ready && save.set.police !== false;
export const chasing = () => W.stars > 0;
const RH = { road: null, i: 0, t: 0, lat: 0, y: 0, edge: 1e9, s: 0 }, R = Math.random;

/* ---------- police cars ---------- */
class Unit {
  constructor(root, spec) { this.root = root; this.base = spec; this.v = new Vehicle({ ...spec }, root); this.v.cop = this; this.mode = 'off'; this.inp = { steer: 0, thr: 0, brk: 0, hb: false, analog: true }; root.visible = false; }
  // off: put away. patrol: part of the traffic. chase, block: after you. leave: the chase is over
  tune() { const c = car, own = this.base, n = W.stars, d = [.88, 1, 1.07, 1.14][save.set.diff] ?? 1; Object.assign(this.v.spec, { hp: Math.max(own.hp * .8, c.power / c.mass * own.mass / 745.7 * [.8, .82, .9, 1, 1.12, 1.22][n] * d), top: Math.max(own.top * .75, c.top * 3.6 * [.8, .82, .88, .95, 1, 1.05][n] * lerp(1, d, .5)), grip: clamp(c.grip * [.92, .93, .98, 1.03, 1.07, 1.1][n] * lerp(1, d, .5), 1.15, 1.95) }); this.v.setUps({}); } // as quick as your car, a little more with every star
  wake(mode, x, z, yaw, v = 0) { this.tune();
    if (this.mode === 'off') { put(this.root.userData.dents, null); this.hp = 60; } Object.assign(this, { mode, t: 0, clear: false, see: false, look: R() * .2, path: null, plan: 0, stuck: 0, rev: 0, far: 0, ti: -1, ram: R() * 3, dead: 0, tries: 0, went: 0, idle: 0, cap: 99, near: false, told: false }); this.v.place(x, z, yaw, v); this.v.boost = 0; this.root.visible = true; }
  home() { this.mode = 'off'; this.root.visible = false; this.v.boost = 0; setSigns(this.root.userData, 0, 0); }
  get siren() { return this.mode === 'chase' || this.mode === 'block'; }
}
export async function initPolice(progress) {
  const list = Q.name === 'low' ? ['hayatez', 'hayatez', 'hayatez', 'vercetti'] : ['hayatez', 'hayatez', 'hayatez', 'hayatez', 'vercetti', 'vercetti'];
  for (const [i, id] of list.entries()) { const c = CARS.find(q => q.id === id), root = await buildCar(fileOf(c), c.len, c.key, '#f2f3f5', false, livery(id)); addBar(root); await readyModel(root); root.userData.car = c; scene.add(root); units.push(new Unit(root, c)); if (i % 2) await progress?.(); }
  ready = true; patrol.take = (x, z) => { // now and then a car of the traffic is a patrol car
    if (!active() || W.stars || now < patrolT) return null; const n = traffic.filter(t => t.cop).length, city = x > 540 && x < 1180 && z > 460 && z < 1060; if (n >= (city ? 2 : 1) || R() > (n ? .15 : .4)) return null; const u = units.find(q => q.mode === 'off' && q.base.id === 'hayatez'); if (!u) return null; put(u.root.userData.dents, null); u.mode = 'patrol'; u.hp = 60; u.t = 0; patrolT = now + (city ? 35 : 75) + R() * 40; return u; };
}
const free = () => { const L = units.filter(u => u.mode === 'off'); return W.stars > 3 ? L.find(u => u.base.id === 'vercetti') || L[0] : L.find(u => u.base.id === 'hayatez') || L[0]; };
const hunters = () => units.filter(u => u.siren);

/* ---------- seeing ---------- */
// is there a clear view from a to b? Hills and buildings block it
function sees(x, y, z, X, Y, Z) { const d = Math.hypot(X - x, Z - z), n = Math.ceil(d / 5); for (let i = 1; i < n; i++) { const f = i / n, px = lerp(x, X, f), pz = lerp(z, Z, f), py = lerp(y, Y, f); if (land(px, pz) > py + .4) return false; let bad = false; collide(px, pz, .2, py, (a, b, c, o) => { if (o.t === 2 && o.hw > 1.2 && o.hd > 1.2) bad = true; }); if (bad) return false; } return true; }
// can a car drive straight there?
function open(x, y, z, X, Z) { const d = Math.hypot(X - x, Z - z), n = Math.ceil(d / 2.4); let h = land(x, z); for (let i = 1; i <= n; i++) { const f = i / n, px = lerp(x, X, f), pz = lerp(z, Z, f), g = groundAt(px, pz, y + 2.5); if (Math.abs(g - h) > 1.5 || g < -.5) return false; h = g; let bad = false; if (i < n) collide(px, pz, 1.12, g + .4, (a, b, c, o) => { if (!o.brk) bad = true; }); if (bad) return false; } return true; }
const dark = () => Math.max(env.night, env.gloom * .7);
function spots(o, yaw) { // does this police car see you? With your engine and lights off at night they have to come close
  const dx = car.x - o.x, dz = car.z - o.z, d = Math.hypot(dx, dz), R0 = car.lights ? 135 : lerp(110, 34, dark()); if (d > R0) return false; if (d > 26 && (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / d < -.1) return false; return sees(o.x, o.y + 1.1, o.z, car.x, car.y + 1, car.z); }
export function witness() { for (const t of traffic) if (t.cop && spots(t, t.yaw)) return t.cop; for (const u of units) if (u.siren && u.see) return u; return null; }

/* ---------- breaking the rules ---------- */
export function offence(kind, seen = witness()) {
  if (!active() || car.speed === undefined) return; const [name, first, more] = LAW[kind]; if (now < (last[kind] || 0)) return;
  if (!W.stars) { if (!seen && kind !== 'hit') return; last[kind] = now + 4; W.heat = Math.min(5.9, seen ? Math.max(first, 1) : W.heat + first); if (W.heat < 1) { if (!save.tips.hit) { save.tips.hit = 1; persist(); toast('Careful', 'Hit a few more cars and somebody calls the police', '', 4600); } return; } begin(name, seen); }
  else { if (!seen && kind !== 'hit') return; last[kind] = now + (kind === 'speed' ? 14 : kind === 'cop' ? 8 : 5); const s = W.stars; log.push([W.t | 0, kind]); if (log.length > 40) log.shift(); W.heat = Math.max(W.heat, Math.min(kind === 'speed' ? 3.95 : 5.95, W.heat + more)); stars(name); if (W.stars === s && kind !== 'speed') toast(name, '', '', 1700); }
}
function begin(why, u) {
  W.stars = clamp(Math.floor(W.heat), 1, 5); W.mode = 'chase'; W.seen = 0; W.tip = u ? 3 : 14; W.held = W.hide = 0; W.t = 0; W.best = W.stars; W.x = car.x; W.z = car.z; spawnT = u ? 3.5 : 1; blockT = 16; trail.length = 0;
  for (const t of [...traffic]) if (t.cop) { const d = Math.hypot(t.x - car.x, t.z - car.z); if (t.cop === u || d < 170) join(t); } snd.wanted(true); toast(why, u ? 'Pull over and pay the fine, or lose them' : 'Somebody called the police. They are on their way', '', 4200); calls.started?.();
}
// a patrol car switches on its lights and turns after you
function join(t) { const i = traffic.indexOf(t), u = t.cop; if (i < 0) return; traffic.splice(i, 1); const dents = u.root.userData.dents.snap; u.wake('chase', t.x, t.z, t.yaw + (t.spinA || 0), t.v); if (dents) put(u.root.userData.dents, dents); u.v.y = t.y; }
function stars(why) { const s = clamp(Math.floor(W.heat), 1, 5); if (s > W.stars) { W.stars = s; W.best = Math.max(W.best, s); snd.wanted(true); toast(why || 'More police are coming', s + ' stars', '', 2400); for (const u of units) if (u.siren) u.tune(); } }
// you ran into another car: was it your doing?
export function struck(e) { const o = e.o; if (!o || !active()) return; const mine = -(car.vx0 * e.nx + car.vz0 * e.nz), theirs = (o.vx || 0) * e.nx + (o.vz || 0) * e.nz; if (o.cop) { const u = o.cop; if (o === u.v) u.hp -= Math.max(0, e.v - 3) * 1.6; if (e.v > 6 && mine > theirs + 3) offence('cop', u); } else if (e.v > 5 && mine > theirs + 1) offence('hit'); } // theirs: how fast they were coming at you

function rules(dt, c) {
  roadAt(c.x, c.z, RH); const r = RH.road && RH.edge < 1 ? RH.road : null, mph = save.set.units === 'mph', lim = r && r.kind !== 'dirt' ? (mph ? MPH : KMH)[r.kind] || 0 : 0; W.limit = lim; const v = c.speed * (mph ? 2.23694 : 3.6); W.over = lim > 0 && v > lim * 1.25 + (mph ? 7 : 12); fast = W.over ? fast + dt : 0; if (fast > .45 && (!W.stars || W.over && v > lim * 1.8)) offence('speed');
  // red lights: only the moment you drive into the crossing counts
  let q = null; for (const k of crossings) if (k.live && Math.abs(c.x - k.x) < k.wx + .5 && Math.abs(c.z - k.z) < k.wz + .5) { q = k; break; } if (q && q !== inside && c.speed > 3.5) { const axis = Math.abs(c.vx) > Math.abs(c.vz) ? 0 : 1; if (light(q, axis) === 2 && redFor(q, axis) > .8) offence('red'); } inside = q;
  onPath = kerbAt(c.x, c.z) > .1 && c.speed > 6 ? onPath + dt : 0; if (onPath > .5) offence('path');
}

/* ---------- finding the way to you ---------- */
const trail = []; let base = 0; // where you have driven: every 3 metres. base: number of the oldest one
function leave(c) { const n = trail.length, l = trail[n - 1]; if (l) { const d = Math.hypot(c.x - l.x, c.z - l.z); if (d < 3) return; if (d > 30) { base += trail.length; trail.length = 0; } } trail.push({ x: c.x, z: c.z, v: c.speed }); if (trail.length > 420) { trail.splice(0, 60); base += 60; } }
function onTrail(u) { // the nearest point of your trail, or -1
  const v = u.v, n = trail.length; let a = 0, b = n; if (u.ti >= base) { a = Math.max(0, u.ti - base - 4); b = Math.min(n, a + 34); } let best = -1, bd = 15 * 15; for (let i = a; i < b; i++) { const d = (trail[i].x - v.x) ** 2 + (trail[i].z - v.z) ** 2; if (d <= bd) { bd = d; best = i; } } u.ti = best < 0 ? -1 : base + best; return best; }
function route(u, x, z) { u.plan = 2 + R(); const a = nodeAt(u.v.x, u.v.z), b = nodeAt(x, z), ids = shortest(a, b, true); u.path = ids.length > 3 ? makePath(ids, { line: false, grip: u.v.grip * .8 }) : null; u.pi = 0; }
const G = 9.81, inp0 = { steer: 0, thr: 0, brk: 0, hb: false, analog: true };
// drive towards a point: steer for it, and no faster than the bend allows
function aim(u, x, z, v, hard = 1) {
  const o = u.v, i = u.inp, dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), a = angDiff(Math.atan2(dx, dz), o.yaw), s = Math.abs(Math.sin(a)); let want = Math.min(v, u.cap ?? 99); if (Math.abs(a) > .06) want = Math.min(want, Math.sqrt(o.grip * 1.25 * G * Math.max(5, d) / (2 * (Math.abs(a) > 1.57 ? 1 : s))) * 1.04); if (Math.abs(a) > 1.2) want = Math.min(want, 9);
  i.steer = clamp(-a * 3.1 * hard, -1, 1); i.hb = Math.abs(a) > 1.35 && o.speed > 9 && o.speed < 26; const e = want - o.vf; i.thr = e > 0 ? clamp(e * .5, 0, 1) : 0; i.brk = e < -1.2 ? clamp(-e * .16, 0, 1) : 0; if (o.gear < 0 && o.vf < -.5) { i.thr = 1; i.brk = 0; } return a;
}
function hold(u) { const i = u.inp; i.steer = 0; i.thr = 0; i.brk = u.v.vf > 1.6 ? 1 : 0; i.hb = true; }
function along(u, lane, top) { // follow the planned way
  const P = u.path, o = u.v; u.pi = nearestIndex(P, o.x, o.z, u.pi, 30); const k = P.w(u.pi + Math.round((6 + o.speed * .4) / P.step)), w = clamp(lane * P.hw[k], -P.hw[k] + 1.4, P.hw[k] - 1.4); let v = top; for (let q = 0; q < 14; q++) { const j = P.w(u.pi + q * 2); v = Math.min(v, Math.sqrt((P.v[j] * .95) ** 2 + 2 * 8 * Math.max(0, q * 2 * P.step - 4))); } aim(u, P.x[k] - P.tz[k] * w, P.z[k] + P.tx[k] * w, v); return u.pi >= P.n - 4;
}
// slots round your car while you drive: x to your left, z ahead. The first one pushes from behind, the others box you in
const DRIVE = [[0, -5.2], [2.5, -1.7], [-2.5, -1.7], [.8, 8.5], [-1.6, -9]], STOP = [[0, 5.9], [2.9, 1.2], [-2.9, 1.2], [1.5, -5.7], [-1.5, -5.7], [0, -9]];
function hunt(u, dt, slot) {
  const o = u.v, c = car, dx = c.x - o.x, dz = c.z - o.z, d = Math.hypot(dx, dz), known = W.mode === 'chase'; u.look -= dt; if (u.look <= 0) { u.look = .16 + R() * .08; u.see = spots(o, o.yaw); u.clear = d < 80 && Math.abs(c.y - o.y) < 5 && open(o.x, o.y, o.z, c.x, c.z); }
  o.boost = o.speed < c.speed + 9 ? [0, 0, 1.5, 4, 7, 9][W.stars] * smooth(55, 150, d) : 0; /* with one or two stars a fast car can simply outrun them */
  { const pv = c.speed; u.cap = known || u.see ? Math.max(pv < 3 ? 2.5 : pv + 7, Math.sqrt(pv * pv + 15 * Math.max(0, d - 9))) : 99; } // in time on the brakes, so it does not shove a car that has stopped down the road
  // stuck against something: back out
  if (u.rev > 0) { u.rev -= dt; const a = angDiff(Math.atan2(dx, dz), o.yaw), i = u.inp; i.thr = 0; i.brk = .85; i.hb = false; i.steer = clamp(a * 3, -1, 1); if (u.rev <= 0) { o.gear = 1; u.stuck = 0; } return; } if (o.speed > 12) u.tries = 0;
  if (known && (u.clear || d < 14)) { u.path = null; u.ti = -1; const pv = c.speed;
    if (pv < 5) { const [a, b] = STOP[slot % STOP.length], s = Math.sin(c.yaw), q = Math.cos(c.yaw), x = c.x + q * a + s * b, z = c.z - s * a + q * b, e = Math.hypot(x - o.x, z - o.z); if (e < 1.7 || d < 5.4 && o.speed < 2) hold(u); else aim(u, x, z, clamp(e * .9, 3, 17)); if (o.speed < 1.2 && e > 3 && d > 7) u.stuck += dt; }
    else { const gentle = W.stars < 2, f = W.stars < 2 ? [0, -8.5] : DRIVE[slot % DRIVE.length], t = clamp(d / (o.speed + 12), .08, .9), s = Math.sin(c.yaw), q = Math.cos(c.yaw); u.ram -= dt; if (u.ram < -1.5) u.ram = 2.5 + R() * 2.5; const go = !gentle && u.ram < 0; /* a push every few seconds */ let a = f[0], b = f[1]; if (go) { a *= slot && slot < 3 ? .35 : .2; b = slot === 0 || slot > 3 ? 0 : b * .8; } const x = c.x + c.vx * t + q * a + s * b, z = c.z + c.vz * t - s * a + q * b, fs = Math.sin(o.yaw), fc = Math.cos(o.yaw), gap = (c.x + q * a + s * b - o.x) * fs + (c.z - s * a + q * b - o.z) * fc, v = c.vx * fs + c.vz * fc + clamp(gap * 1.05, -13, 17) + (go ? 4 : 0); aim(u, x, z, Math.max(3, v), .85); } }
  else if (known || d < 60 && u.see) { const n = onTrail(u); if (n >= 0 && trail.length - n > 2) { const m = trail.length; let k = Math.min(m - 1, n + (u.tries ? 1 : 2) + Math.round(o.speed * .14)), v = 80; for (let j = n; j < Math.min(m, n + 26); j++) { const A = trail[Math.max(0, j - 3)], B = trail[j], C = trail[Math.min(m - 1, j + 3)], ax = B.x - A.x, az = B.z - A.z, bx = C.x - B.x, bz = C.z - B.z, la = Math.hypot(ax, az), lb = Math.hypot(bx, bz); if (la < 1 || lb < 1) continue; const cu = Math.abs(ax * bz - az * bx) / (la * lb) / ((la + lb) / 2), vc = Math.max(Math.sqrt(o.grip * G * 1.15 / Math.max(cu, .0005)), Math.min(B.v * 1.04, 60)); v = Math.min(v, Math.sqrt(vc * vc + 2 * 9 * Math.max(0, (j - n) * 3 - 5))); } u.path = null; const way = j => { const A = trail[Math.max(0, j - 1)], B = trail[Math.min(m - 1, j + 1)]; return Math.atan2(B.x - A.x, B.z - A.z); }, w0 = way(n); while (k > n + 2 && Math.abs(angDiff(way(k), w0)) > .5) k--; /* do not cut the corner */ if (u.tries) for (let j = k; j > Math.max(0, n - 9); j--) if (open(o.x, o.y, o.z, trail[j].x, trail[j].z)) { k = j; break; } aim(u, trail[k].x, trail[k].z, v); }
    else { u.plan -= dt; if (!u.path || u.plan <= 0) route(u, c.x, c.z); if (u.path) along(u, 0, 70); else aim(u, c.x, c.z, 13); } }
  else { // lost you: to the last place you were seen, then round the streets near it
    u.plan -= dt; if (!u.path) { if (!u.went) { u.went = 1; route(u, W.x, W.z); } else { const id = nodeAt(o.x, o.z), ids = wander(id, R() < .5 ? 1 : -1, 260, R); u.path = ids.length > 6 ? makePath(ids, { line: false, grip: 1 }) : null; u.pi = 0; } if (!u.path) aim(u, W.x, W.z, 10); } if (u.path && along(u, -.4, u.went > 1 ? 15 : 30)) { u.path = null; u.went = 2; } }
  if (known) u.went = 0; if (o.speed < 1 && u.inp.thr > .5) u.stuck += dt; else if (o.speed > 3) u.stuck = 0; if (u.stuck > .9) { u.rev = 1.3 + Math.min(u.tries, 4) * .5; u.stuck = 0; if (++u.tries > 4 && hidden(o.x, o.z)) return u.home(); } dodge(u);
}
function dodge(u) { // steer round other cars, posts and trees in the way
  const o = u.v, s = Math.sin(o.yaw), q = Math.cos(o.yaw), v = o.speed; if (v < 1.5) return; let push = 0, slow = 0; const see = (x, z, r) => { const dx = x - o.x, dz = z - o.z, f = dx * s + dz * q, l = dx * q - dz * s; if (f < 2 || f > 6 + v * .8 || Math.abs(l) > r + 1.1) return; const k = (1 - f / (6 + v * .8)) * (1 - Math.abs(l) / (r + 1.1)) + .25; push += (l >= 0 ? 1 : -1) * k; if (f < 3 + v * .3 && Math.abs(l) < r) slow = 1; }; // l above 0: it is on the left, so go right
  for (const t of traffic) if (Math.abs(t.x - o.x) < 50 && Math.abs(t.z - o.z) < 50) see(t.x, t.z, 1.7); for (const w of units) if (w !== u && w.root.visible && w.mode !== 'patrol' && Math.abs(w.v.x - o.x) < 25 && Math.abs(w.v.z - o.z) < 25 && w.v.speed < v + 1) see(w.v.x, w.v.z, 1.3);
  for (const d of v < 5 ? [3.2, 4.6] : [5 + v * .18, 6 + v * .42]) { const x = o.x + s * d, z = o.z + q * d; collide(x, z, 1.05, o.y + .5, (nx, nz, dep, t) => { if (t.brk || t.t === 0) return; const l = nx * q - nz * s; push -= (l >= 0 ? 1 : -1) * .7; if (d < 9) slow = Math.max(slow, .5); }); }
  if (push) u.inp.steer = clamp(u.inp.steer + clamp(push, -1, 1) * .75, -1, 1); if (slow && !u.clear) { u.inp.thr = 0; u.inp.brk = Math.max(u.inp.brk, .5 * slow); }
}

/* ---------- where they come from ---------- */
const hidden = (x, z) => { const y = groundAt(x, z, 1e9) + 1, e = camera.matrixWorld.elements, p = camera.position, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d > 260) return true; if ((-e[8] * dx - e[10] * dz) / d < .35) return d > 70; return !sees(p.x, p.y, p.z, x, y, z); }, clearAt = (x, z) => !traffic.some(t => Math.hypot(t.x - x, t.z - z) < 9) && !units.some(u => u.root.visible && Math.hypot(u.v.x - x, u.v.z - z) < 9);
function send() { // one more police car, from behind you or from a road ahead, where you cannot see it appear
  const u = free(); if (!u) return false; for (let k = 0; k < 14; k++) { let x, z, yaw, v; if (R() < .55 && trail.length > 60 && W.mode === 'chase') { const i = trail.length - 45 - Math.floor(R() * 34); if (i < 3) continue; const a = trail[i], b = trail[i + 2]; x = a.x; z = a.z; yaw = Math.atan2(b.x - a.x, b.z - a.z); v = Math.min(55, a.v); }
    else { const th = car.yaw + (R() - .5) * (trail.length > 60 && k < 7 ? 3 : 6.28), d = 130 + R() * 130, [nx, nz, r, i] = nodeXZ(nodeAt(car.x + Math.sin(th) * d, car.z + Math.cos(th) * d)); if (r.kind === 'dirt') continue; const f = (car.x - nx) * r.tx[i] + (car.z - nz) * r.tz[i] > 0 ? 1 : -1; x = nx + r.tz[i] * f * r.hw * .45; z = nz - r.tx[i] * f * r.hw * .45; yaw = Math.atan2(r.tx[i] * f, r.tz[i] * f); v = 15; }
    const D = Math.hypot(x - car.x, z - car.z); if (D < 90 || D > 320 || !hidden(x, z) || !clearAt(x, z)) continue; u.wake('chase', x, z, yaw, v); return true; } return false;
}
function roadBlock() { // two cars across the road ahead, with a gap you can just get through
  if (car.speed < 16 || !RH.road || RH.edge > 1 || RH.road.kind === 'dirt') return false; const L = units.filter(u => u.mode === 'off' || u.mode === 'chase' && !u.dead && u.d > 110 && hidden(u.v.x, u.v.z)).sort((a, b) => (b.mode === 'off') - (a.mode === 'off') || b.d - a.d); /* those who are far behind drive ahead */ if (L.length < 2) return false; const f = Math.sin(car.yaw) * RH.road.tx[RH.i] + Math.cos(car.yaw) * RH.road.tz[RH.i] > 0 ? 1 : -1, r = RH.road, i = RH.i + f * Math.round((240 + R() * 50) / r.step), n = r.closed ? r.w_(i) : i; if (n < 12 || n > r.n - 12 || r.cross[n]) return false; const x = r.x[n], z = r.z[n], D = Math.hypot(x - car.x, z - car.z); if (D < 170 || !hidden(x, z) || !clearAt(x, z)) return false;
  const yaw = Math.atan2(r.tx[n], r.tz[n]), side = R() < .5 ? 1 : -1; [-1, 1].forEach((q, j) => { const u = L[j], o = q * (r.hw * .5 + .25) + side * .3; u.wake('block', x - r.tz[n] * o + r.tx[n] * q * 1.4, z + r.tx[n] * o + r.tz[n] * q * 1.4, yaw + Math.PI / 2 + q * .22 + (R() < .5 ? Math.PI : 0)); u.v.dead = false; }); return true;
}

/* ---------- once a frame ---------- */
// c: your car. lights: are its lamps on? Gives back true while the police are after you
export function updatePolice(dt, c, lights) {
  now += dt; car = c; c.lights = lights; if (!active()) { if (W.stars || units.some(u => u.mode !== 'off')) clearPolice(); hud(); return false; } leave(c); rules(dt, c); if (!W.stars) { W.heat = Math.max(0, W.heat - dt * .025); meet(c); }
  const L = hunters(); L.sort((a, b) => (a.d || 0) - (b.d || 0)); let slot = 0; W.seen += dt;
  for (const u of units) { if (u.mode === 'off' || u.mode === 'patrol') continue; const o = u.v; u.t += dt; u.d = Math.hypot(o.x - c.x, o.z - c.z); o.hits.length = 0; Object.assign(u.inp, inp0);
    if (u.mode === 'chase') { if (u.dead > 0 || u.hp <= 0) { if (!u.dead) { u.dead = .01; toast('Police car wrecked', '+500 CR', 'gold', 2200); calls.wrecked?.(); W.heat = Math.min(5.95, W.heat + .35); stars(); } u.dead += dt; hold(u); steam(u, dt); } else hunt(u, dt, L.indexOf(u)); }
    else if (u.mode === 'block') { hold(u); u.look -= dt; if (u.look <= 0) { u.look = .2; u.see = spots(o, Math.atan2(c.x - o.x, c.z - o.z)); } const ahead = (o.x - c.x) * Math.sin(c.yaw) + (o.z - c.z) * Math.cos(c.yaw); if (u.d < 40) u.near = true; if (u.hp < 50 && !u.told) { u.told = true; offence('block', u); } if (u.near && ahead < -6 && u.d > 12 || u.t > 4 && c.speed < 4 && u.d < 120) { u.mode = 'chase'; u.near = u.told = false; } }
    else if (u.mode === 'leave') { u.cap = 99; if (!u.path) { const ids = wander(nodeAt(o.x, o.z), Math.sin(o.yaw) + Math.cos(o.yaw) > 0 ? 1 : -1, 700, R); u.path = ids.length > 8 ? makePath(ids, { line: false, grip: 1 }) : null; u.pi = 0; if (!u.path) { hold(u); } } if (u.path && along(u, -.45, 13)) u.path = null; dodge(u); if (u.d > 130 && u.t > 5 || u.t > 40 && hidden(o.x, o.z)) { u.home(); continue; } }
    // move it: finer steps when it is close
    const n = Math.max(1, Math.ceil(dt * (u.d < 90 ? 120 : 60) - .001)); for (let i = 0; i < n; i++) o.step(dt / n, u.inp); if (!isFinite(o.x + o.z + o.yaw + o.y)) { u.home(); continue; } o.v = Math.abs(o.vf); o.acc = o.axS || 0; if (u.d < 260) for (const t of traffic) if (Math.abs(t.x - o.x) < 7 && Math.abs(t.z - o.z) < 7) carsTouch(o, t);
    for (const w of units) if (w !== u && w.root.visible && w.mode !== 'patrol' && Math.abs(w.v.x - o.x) < 7 && Math.abs(w.v.z - o.z) < 7) carsTouch(o, w.v); for (const e of o.hits) if (e.x !== undefined && e.v > 3 && u.d < 90) { sparks(e.x, e.y - .1, e.z, e.nx, e.nz, Math.min(14, 3 + e.v | 0), o.vx, o.vz); if (e.v > 5) { u.hp -= (e.v - 4) * (e.kind === 'car' ? .8 : 1.3); snd.thud(clamp(e.v / 16, .1, 1) * smooth(95, 12, u.d)); } }
    if (u.d < 320) { o.pose(dt); setLamps(u.root.userData, o.brk); } else o.pose(dt);
    if (u.siren && u.see) { W.seen = 0; W.x = c.x; W.z = c.z; } if (u.siren) { if (u.mode === 'chase' && u.d > 60 && o.speed < 1.5 && !u.dead) { if ((u.idle = (u.idle || 0) + dt) > 5 && hidden(o.x, o.z)) { u.idle = 0; u.home(); continue; } } else u.idle = 0; u.far = u.d > 380 || o.y < -3 || land(o.x, o.z) < -1.5 && o.y < 1 ? u.far + dt : 0; if (u.far > 2 || u.dead > 9 && hidden(o.x, o.z) || u.dead > 25) { u.home(); if (W.stars < 3) spawnT = Math.max(spawnT, 7); } } }
  // other drivers pull over for the siren
  for (const u of L) if (u.v.speed > 4) for (const t of traffic) { const dx = t.x - u.v.x, dz = t.z - u.v.z; if (Math.abs(dx) < 62 && Math.abs(dz) < 62 && (dx * u.v.vx + dz * u.v.vz) / u.v.speed > -4) t.pullIn = 2.4; }
  if (W.stars) chase(dt, c, L); lights_(c); hud(); return W.stars > 0;
}
// draw them once while loading, so the first chase does not stutter
export function prime(on, c) { for (const u of units) { u.root.visible = on; if (on) { u.root.position.set(c.x, c.y - 3, c.z); barLight(u.root, true, .03); } } }
export const nearby = () => units.filter(u => u.root.visible && u.mode !== 'patrol' && u.mode !== 'off').map(u => u.v);
function chase(dt, c, L) {
  W.t += dt; W.heat = Math.max(W.heat, Math.min(3.95, W.heat + dt / (W.mode === 'chase' ? 95 : 600))); if (W.mode === 'chase') stars(); // the longer it lasts, the more of them come, up to three stars. Four and five you get for what you do
  const want = Math.min(W.stars, Q.name === 'low' ? 3 : 5); if ((spawnT -= dt) <= 0) spawnT = L.length < want && (W.mode === 'chase' || W.stars > 3 || W.t < W.tip) ? (send() ? [0, 9, 6, 3.4, 2.4, 1.8][W.stars] * (.7 + R() * .6) : .6) : 1; /* while they search for you, no new ones come before four stars */ if (W.stars > 2 && W.mode === 'chase' && (blockT -= dt) <= 0) blockT = roadBlock() ? 24 + R() * 14 : 2;
  // out of sight. In the first seconds the caller still tells them where you are
  if (W.t < W.tip) { W.seen = Math.min(W.seen, .5); W.x = c.x; W.z = c.z; }
  W.need = 6 + W.stars * 3; if (W.mode === 'chase' && W.seen > 2.6) { W.mode = 'search'; W.hide = 0; for (const u of L) { u.path = null; u.went = 0; } } else if (W.mode === 'search' && W.seen < .1) { W.mode = 'chase'; W.hide = 0; snd.wanted(false); } if (W.mode === 'search') { W.hide += dt * (c.lights ? 1 : 1.35); if (W.hide > W.need) return escaped(); }
  // cornered: they are next to you and you do not move
  const near = L.filter(u => u.d < 9 && u.dead <= 0).length; W.held = c.speed < 1.8 && near && W.mode === 'chase' ? W.held + dt * (near > 1 ? 1.35 : 1) : Math.max(0, W.held - dt * 1.6); if (W.held > 3 && calls.busted) { const s = W.stars; W.held = 3; calls.busted(s); }
}
function escaped() { const s = W.best, t = W.t; calm(); snd.escaped(); calls.escaped?.(s, t); }
// the chase is over: the police cars drive off
export function calm() { W.stars = W.heat = W.held = W.hide = 0; W.mode = ''; W.seen = 99; last.speed = now + 15; patrolT = Math.max(patrolT, now + 45); for (const u of units) if (u.siren) { if (u.dead > 0 || u.d > 150) u.home(); else { u.mode = 'leave'; u.t = 0; u.path = null; u.v.boost = 0; } } sirens(null); }
// everything away at once, for races, travelling and new starts
export function clearPolice() { calm(); for (const u of units) if (u.mode !== 'patrol') u.home(); trail.length = 0; inside = null; U.uCop.value[0].w = U.uCop.value[2].w = 0; W.limit = 0; near2.length = 0; hud(); }
let steamT = 0; function steam(u, dt) { if ((steamT -= dt) > 0) return; steamT = .07; const o = u.v, s = Math.sin(o.yaw), q = Math.cos(o.yaw), k = .3 + R() * .5; puff(o.x + s * 1.6 + (R() - .5) * .6, o.y + .8, o.z + q * 1.6 + (R() - .5) * .6, (R() - .5) * .5, 1.2 + R(), (R() - .5) * .5, .2, 1.3, 1.6, k, k, k, .3); }
function meet(c) { if (save.tips.cop) return; for (const t of traffic) if (t.cop && Math.hypot(t.x - c.x, t.z - c.z) < 85) { save.tips.cop = 1; persist(); toast('Police patrol', 'They chase you if they see you speeding, running a red light or driving on the pavement', 'gold', 7500); return; } }

/* ---------- lights, sirens and the screen ---------- */
const near2 = []; function lights_(c) { near2.length = 0; for (const u of units) { if (!u.root.visible) continue; const o = u.mode === 'patrol' ? traffic.find(t => t.cop === u) : u.v; if (!o) continue; const b = barLight(u.root, u.siren && !(u.dead > 3), now + units.indexOf(u) * .173); if (u.siren && !(u.dead > 3)) near2.push([Math.hypot(o.x - camera.position.x, o.z - camera.position.z), u, b, o]); } near2.sort((a, b) => a[0] - b[0]); const C = U.uCop.value, n = lerp(.1, 2.1, Math.max(env.night, env.gloom * .6)); for (const i of [0, 1]) { const q = near2[i], a = C[i * 2], d = C[i * 2 + 1]; if (!q || q[0] > 190) { a.w = 0; continue; } const o = q[3]; a.set(o.x, o.y + 1.2, o.z, n); d.set(Math.cos(o.yaw), -Math.sin(o.yaw), q[2].r, q[2].l); } }
export function drawPolice() { for (const [, u] of near2) if (u.root.visible) barGlow(u.root, camera.position); }
export function policeSound(mute) { if (mute || !near2.length) { sirens(null); return; } const e = camera.matrixWorld.elements, L = []; for (const [d, u, , o] of near2.slice(0, 2)) { if (d > 300) continue; const dx = (o.x - camera.position.x) / Math.max(d, 1), dz = (o.z - camera.position.z) / Math.max(d, 1), away = (o.vx - car.vx) * dx + (o.vz - car.vz) * dz; L.push({ id: units.indexOf(u), v: Math.pow(30 / (30 + d), 1.1), pan: clamp(dx * e[0] + dz * e[2], -1, 1) * smooth(2, 12, d), bend: clamp(340 / (340 + away), .8, 1.25), yelp: d < 45 && W.mode === 'chase' && W.stars > 1 }); } sirens(L); }
export function dotsOf(out) { const f = Math.floor(now * 4) & 1; for (const u of units) { if (!u.siren || u.dead > 3) continue; out.push([u.v.x, u.v.z, f ? '#ff2f4e' : '#2f7dff', 10, 1]); } for (const t of traffic) if (t.cop) out.push([t.x, t.z, '#4aa3ff', 8, 1]); }
const STAR = '<svg viewBox="0 0 24 24"><path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3l-5.3-5 7.2-.9z"/></svg>';
let cls = ''; export function hud() { const on = W.stars > 0; show('heat', on); show('limit', active() && W.limit > 0); if (W.limit) { txt('limit', String(W.limit)); $('limit').classList.toggle('over', W.over); } if (!on) return; txt('ht-stars', [1, 2, 3, 4, 5].map(i => `<i class="${i <= W.stars ? 'on' : ''}">${STAR}</i>`).join('')); const s = W.mode === 'search', h = W.held > .25; const k = h ? 'held' : s ? 'search' : 'chase'; if (k !== cls) $('heat').className = cls = k; txt('ht-text', h ? 'They have you cornered. Drive!' : s ? 'Out of sight. Stay hidden, or drive into a safe house' : W.t < 6 ? 'Stop to pay the fine, or lose them' : 'The police see you'); $('ht-bar').firstElementChild.style.width = (h ? W.held / 3 : s ? W.hide / W.need : 0) * 100 + '%'; }

/* ---------- rewinding ---------- */
const KEYS = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'yaw', 'r', 'pitch', 'roll', 'wp', 'wr', 'gear', 'rpm', 'steer'];
export const snapPolice = () => W.stars ? { w: { ...W }, u: units.map(u => u.siren ? [u.mode, u.hp, ...KEYS.map(k => u.v[k])] : null) } : null;
export function backPolice(s) { // s: a snapshot, or null when nobody was after you then
  if (!s) { if (W.stars) calm(); return; } Object.assign(W, s.w); units.forEach((u, i) => { const q = s.u[i]; if (u.mode === 'patrol') return; if (!q) { if (u.siren) u.home(); return; } if (u.mode === 'off') { u.wake(q[0], q[2], q[4], q[8]); } u.mode = q[0]; u.hp = q[1]; u.dead = 0; KEYS.forEach((k, n) => { u.v[k] = q[n + 2]; }); u.v.lg = null; u.v.speed = Math.hypot(u.v.vx, u.v.vz); u.v.shift = 0; u.v.pose(1 / 60); u.path = null; u.ti = -1; }); trail.length = 0;
}
export const _police = { log, W, units, trail, sees, open, send, roadBlock, forget() { last = {}; patrolT = 0; }, witness, offence, get now() { return now; } };
