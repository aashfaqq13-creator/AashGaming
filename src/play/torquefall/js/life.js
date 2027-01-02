// Life on the island: people walking in the city, waiting at the lights and stepping out of your way, and crowds at the races and the festival
import * as T from 'three';
import { clamp, lerp, smooth, damp, rng, angDiff, TAU } from './util.js';
import { scene, camera, U, Q, env } from './gfx.js';
import { CITY, RACES, VOLCANO } from './map.js';
import { streamAt } from './streams.js';
import { ground, land, roadAt, roadById, nearestOn } from './world.js';
import { liftAt } from './cars.js';
import { collide, addCircle } from './solid.js';
import { routeVia } from './roadnet.js';
import { crossingAt, walkSign, tickSignals, onRoad } from './signals.js';
import * as P from './people.js';
import { save } from './state.js';
import { traffic } from './rivals.js';
import { fx as snd, crowdSound } from './audio.js';

const { X, Z, half } = CITY, PAVE = 7.16, IN = 4.2, walkers = [], free = []; let live = false, now = 0;
const r = Math.random, sr = rng(911), LIGHT = ['#ffffff', '#cfe0f2', '#f3d3d6', '#dbe8d2', '#f2e6c4', '#d9d2ee', '#ffffff', '#c9d6e8', '#efe0d2'].map(c => new T.Color(c)), tintOf = q => { const c = LIGHT[Math.floor(q() * LIGHT.length)]; return [c.r, c.g, c.b, q() < .4 ? 0 : q() * TAU]; };
const WOMAN = m => P.WOMEN.includes(m), tall = (m, q) => (WOMAN(m) ? .865 : .93) + q() * .06;
// a block of the city: its edges at the kerb
const blk = (a, b) => ({ x0: X[a] + half(a), x1: X[a + 1] - half(a + 1), z0: Z[b] + half(b), z1: Z[b + 1] - half(b + 1) }), BL = [...Array(16)].map((_, i) => blk(i >> 2, i & 3)), B_ = (a, b) => BL[a * 4 + b];
const corner = (q, c, l) => [c === 0 || c === 3 ? q.x0 + l : q.x1 - l, c < 2 ? q.z0 + l : q.z1 - l], isPark = (a, b) => a === 1 && b === 2 || a === 3 && b === 0;
const lane = d => (d > 0 ? 2.2 : 2.85) + (r() - .5) * .3, RH = {};
const footY = (x, z) => { for (const q of BL) if (x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1) return PAVE; return ground(x, z, 12) + liftAt(x, z); };
const onPave = (x, z) => { for (const q of BL) if (x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1) return q; return null; };

/* ---------- one person on foot ---------- */
function born(w) { // a new person: who they are
  const m = Math.floor(r() * 14); Object.assign(w, { m, s: tall(m, r), tint: tintOf(r), col: Math.floor(r() * 10), pace: (WOMAN(m) ? 1.18 : 1.3) + r() * .3, A: 'walk', B: 'walk', tA: r() * 9, tB: 0, k: 0, g: 0, gk: 0, gt: r() * 9, want: 0, hy: 0, hp: 0, ty: 0, v: 0, vx: 0, vz: 0, open: 0, dry: r() < .13, gait: r() < .55 ? 'walk' : 'stroll', seed: r(), t: 0, look: 0, st: 'walk', cr: null, cr0: null, goal: null, was0: null, hop: 0, sx: 0, sz: 0, side: 0, block: 0, ghost: 0, chk: 1, lx: 1e9, lz: 0, halt: 0, bored: 0, rt: undefined, posed: 0 }); return w;
}
const goCorner = (w, c, dir) => { w.c = c; w.dir = dir; w.l = lane(dir); [w.gx, w.gz] = corner(B_(w.a, w.b), c, w.l); w.st = 'walk'; w.cr = null; };
// carry on from wherever they are now: along the nearest side of the nearest block
function onAgain(w) { let k = 0, bd = 1e9; BL.forEach((q, i) => { const d = Math.max(q.x0 - w.x, w.x - q.x1, q.z0 - w.z, w.z - q.z1, 0); if (d < bd) { bd = d; k = i; } }); const q = BL[k], D = [w.z - q.z0, q.x1 - w.x, q.z1 - w.z, w.x - q.x0]; let e = 0; for (let i = 1; i < 4; i++) if (D[i] < D[e]) e = i; w.a = k >> 2; w.b = k & 3; const dir = r() < .5 ? 1 : -1; goCorner(w, dir > 0 ? (e + 1) % 4 : e, dir); }
function place(w, a, b, e, t) { // somewhere along one side of a block
  const q = B_(a, b), dir = r() < .5 ? 1 : -1; w.a = a; w.b = b; const c = dir > 0 ? (e + 1) % 4 : e; goCorner(w, c, dir); const [ax, az] = corner(q, e, w.l), [bx, bz] = corner(q, (e + 1) % 4, w.l); w.x = lerp(ax, bx, t); w.z = lerp(az, bz, t); w.y = PAVE; w.yaw = Math.atan2(w.gx - w.x, w.gz - w.z); w.v = w.pace;
}
// the way across: which lights, where to wait and where to arrive
function crossFrom(w) {
  const { a, b, c } = w, o = []; const we = c === 0 || c === 3, no = c < 2; if (we ? a > 0 : a < 3) o.push(0); if (no ? b > 0 : b < 3) o.push(1); if (!o.length) return null; const ax = o[Math.floor(r() * o.length)], q = B_(a, b), u = .5 + r() * 1.1, v = (r() - .5) * 1.9;
  if (!ax) { const n = we ? a - 1 : a + 1, p = B_(n, b), z = no ? q.z0 + 3.2 + v : q.z1 - 3.2 + v; return { sg: crossingAt(we ? a : a + 1, no ? b : b + 1), ax: 0, wx: we ? q.x0 + u : q.x1 - u, wz: z, tx: we ? p.x1 - .9 : p.x0 + .9, tz: z, na: n, nb: b, nc: c === 0 ? 1 : c === 1 ? 0 : c === 2 ? 3 : 2 }; }
  const n = no ? b - 1 : b + 1, p = B_(a, n), x = we ? q.x0 + 2.35 + v * .3 : q.x1 - 3.2 + v; return { sg: crossingAt(we ? a : a + 1, no ? b : b + 1), ax: 1, wx: x, wz: no ? q.z0 + u : q.z1 - u, tx: x, tz: no ? p.z1 - .9 : p.z0 + .9, na: a, nb: n, nc: c === 0 ? 3 : c === 3 ? 0 : c === 1 ? 2 : 1 };
}
const move = (w, clip) => { if (w.A !== clip) { w.B = w.A; w.tB = w.tA; w.A = clip; w.k = 1; if (clip === 'idle' || clip === 'talk') w.tA = r() * 5; } }, hands = (w, g) => { w.want = g; };
let car = null, carV = 0, carS = 0, carC = 0, watching = 0, raceOn = null, horn = 0, hornT = 0;
// will your car come past this spot very soon? gives the seconds, and how far to the side (it follows the bend you are steering)
function danger(x, z, reach) { if (carV < 2.6) return 9; const dx = x - car.x, dz = z - car.z, d2 = dx * dx + dz * dz; if (d2 > 3600) return 9; const f = car.vf < 0 ? -1 : 1, a = (dx * carS + dz * carC) * f; if (a < -1.5 || a > carV * reach + 4) return 9; const k = clamp((car.r || 0) / carV, -.12, .12); side = (dx * carC - dz * carS) * f - k * a * a / 2; return Math.abs(side) < car.hw + .85 ? Math.max(0, a - car.hl) / carV : 9; } let side = 0;

function step(w, dt) {
  const q = B_(w.a, w.b), away = Math.hypot(w.x - car.x, w.z - car.z); let tx = w.gx, tz = w.gz, sp = w.pace, face = null; w.t -= dt; const wet = Math.max(env.rain, env.snow * .7);
  // your car
  if (away < 62 && w.st !== 'flee') { const t = danger(w.x, w.z, 1.35); if (t < 1.25) { const d = Math.sign(side) || 1, f = car.vf < 0 ? -1 : 1; w.fx = carC * d * f; w.fz = -carS * d * f; w.was = w.st; w.st = 'flee'; w.t = .75 + r() * .3; w.cr0 = w.cr; } else if (t < 3 && w.st === 'cross' && Math.abs(side) > car.hw + .3) w.halt = .3; }
  w.halt = Math.max(0, (w.halt || 0) - dt); w.ghost = Math.max(0, (w.ghost || 0) - dt); if ((w.chk = (w.chk ?? 1) - dt) <= 0) { w.chk = 1; if ((w.st === 'walk' || w.st === 'cross') && w.v > .5 && Math.hypot(w.x - (w.lx ?? 1e9), w.z - w.lz) < .45) w.ghost = 2.2; w.lx = w.x; w.lz = w.z; } // nobody stays blocked: after a second they squeeze past
  if (w.st === 'walk') { const d = Math.hypot(tx - w.x, tz - w.z); if (d < .55) { if (w.goal) { w.st = w.goal; w.goal = null; w.t = 5 + r() * 9; } else { const x = !raceOn && r() < .46 ? crossFrom(w) : null; if (x) { w.cr = x; w.gx = x.wx; w.gz = x.wz; w.st = 'kerb'; } else if (r() < .07 && !isPark(w.a, w.b)) { w.st = 'phone'; w.t = 5 + r() * 9; } else goCorner(w, (w.c + w.dir + 4) % 4, w.dir); } } }
  else if (w.st === 'kerb') { if (Math.hypot(tx - w.x, tz - w.z) < .3) w.st = 'wait'; }
  else if (w.st === 'wait') { sp = 0; face = Math.atan2(w.cr.tx - w.x, w.cr.tz - w.z); if (raceOn) onAgain(w); else if (walkSign(w.cr.sg, w.cr.ax) === 2 && danger(w.x + Math.sin(face) * 4, w.z + Math.cos(face) * 4, 2.6) > 2.6) { w.rt = (w.rt ?? r() * 1.1) - dt; if (w.rt <= 0) { w.rt = undefined; w.st = 'cross'; w.gx = w.cr.tx; w.gz = w.cr.tz; } } }
  else if (w.st === 'cross') { sp = w.pace * 1.14; if (walkSign(w.cr.sg, w.cr.ax) < 2) sp = Math.max(sp, walkSign(w.cr.sg, w.cr.ax) ? 1.75 : 2.9); if (hornT > 0 && away < 24) sp = Math.max(sp, 2.7); if (w.halt > 0) sp = 0; if (Math.hypot(tx - w.x, tz - w.z) < .4) { const c = w.cr; w.a = c.na; w.b = c.nb; const d = r() < .5 ? 1 : -1; goCorner(w, (c.nc + d + 4) % 4, d); } }
  else if (w.st === 'phone') { sp = 0; hands(w, P.GEST.phone); if (w.t <= 0) onAgain(w); }
  else if (w.st === 'chat') { sp = 0; face = w.fa; }
  else if (w.st === 'look') { sp = 0; face = Math.atan2(car.x - w.x, car.z - w.z); watching++; hands(w, w.seed < .6 ? P.GEST.film : w.seed < .75 ? P.GEST.wave : 0); if (w.t <= 0 || carV > 7 || away > 15) { if (w.was0) w.st = w.was0; else onAgain(w); w.was0 = null; w.bored = 25 + r() * 30; } }
  else if (w.st === 'fan') { sp = 0; face = w.fa; const hot = raceOn && near(w.x, w.z, 34); hands(w, hot ? [P.GEST.clap, P.GEST.up, P.GEST.film, P.GEST.wave, P.GEST.pump][Math.floor(w.seed * 5)] : w.seed < .4 ? P.GEST.film : 0); if (!raceOn) { w.fa = null; onAgain(w); } }
  else if (w.st === 'flee') { tx = w.x + w.fx * 4; tz = w.z + w.fz * 4; sp = 5.6; if (w.t <= 0) { w.st = 'shock'; w.t = 1 + r() * 1.3; } }
  else if (w.st === 'shock') { sp = 0; face = Math.atan2(car.x - w.x, car.z - w.z); hands(w, P.GEST.scare); if (w.t <= 0) { const c = w.cr0; w.cr0 = null; const p = onPave(w.x, w.z); if (c && !p) { w.cr = c; w.st = 'cross'; w.gx = c.tx; w.gz = c.tz; } else onAgain(w); } }
  else if (w.st === 'gasp') { sp = 0; face = Math.atan2(w.bx - w.x, w.bz - w.z); if (w.t > w.film) { if (w.t > w.film + .8 + w.seed) hands(w, P.GEST.scare); else hands(w, 0); if (w.t > w.film + 1.1) { sp = .9; tx = w.x + (w.x - w.bx); tz = w.z + (w.z - w.bz); } } else hands(w, w.seed < .62 ? P.GEST.film : w.seed < .8 ? P.GEST.phone : 0); if (w.t <= 0 || away > 75 && w.t < w.film) onAgain(w); }
  // a parked supercar draws a small audience
  w.bored = Math.max(0, (w.bored || 0) - dt); if ((w.st === 'walk' || w.st === 'chat') && !w.goal && carV < 2 && away < 10 && away > 2.4 && watching < 6 && !w.bored && r() < dt * .5 && !raceOn) { w.was0 = w.st === 'chat' ? 'chat' : null; w.st = 'look'; w.t = 5 + r() * 9; }
  if (w.st === 'walk' || w.st === 'kerb' || w.st === 'wait' || w.st === 'cross' || w.st === 'chat') hands(w, w.st === 'wait' && w.seed < .3 ? P.GEST.phone : w.st === 'wait' && w.seed < .55 ? P.GEST.front : w.st === 'walk' && w.seed > .93 ? P.GEST.call : w.st === 'walk' && w.seed > .87 ? P.GEST.phone : 0);
  const um = wet > .1 + w.seed * .12 && !w.dry; w.open = damp(w.open, um ? 1 : 0, 5, dt); if (w.open > .15) { if (w.want !== P.GEST.scare || w.st !== 'shock') w.want = P.GEST.umb; } else if (w.dry && wet > .2 && (w.st === 'walk' || w.st === 'kerb')) sp = Math.max(sp, 2.6);
  // walking
  let dx = tx - w.x, dz = tz - w.z; const d = Math.hypot(dx, dz) || 1; if (w.st === 'walk' && d > 1.5) { w.side = damp(w.side || 0, w.block > 0 ? 1 : 0, 3, dt); w.block = Math.max(0, (w.block || 0) - dt); if (w.side > .02) { const e = Math.min(w.x - q.x0, q.x1 - w.x), f = Math.min(w.z - q.z0, q.z1 - w.z), kx = f < e ? 0 : w.x - q.x0 < q.x1 - w.x ? -1 : 1, kz = f < e ? (w.z - q.z0 < q.z1 - w.z ? -1 : 1) : 0, room = Math.min(e, f) - 1.95; if (room > 0) { dx += kx * w.side * d * .5 * Math.min(1, room * 2); dz += kz * w.side * d * .5 * Math.min(1, room * 2); } } } // round people who stand talking, on the side of the road
  if (sp > 0) { face = Math.atan2(dx, dz); if (w.st !== 'flee' && d < 1 && w.st === 'kerb') sp = Math.min(sp, .5 + d); } w.v = damp(w.v, sp, w.st === 'flee' ? 11 : 6, dt); if (w.v < .03) w.v = 0; const ox = w.x, oz = w.z; if (sp > 0 || w.v > .1) { const s = w.v * dt; w.x += (sp > 0 ? dx / d : Math.sin(w.yaw)) * Math.min(s, d); w.z += (sp > 0 ? dz / d : Math.cos(w.yaw)) * Math.min(s, d); }
  if (w.sx || w.sz) { w.x += w.sx * dt; w.z += w.sz * dt; w.sx = damp(w.sx, 0, 6, dt); w.sz = damp(w.sz, 0, 6, dt); }
  // never through a wall, and never into a car
  const p = onPave(w.x, w.z); if (p && !isPark(BL.indexOf(p) >> 2, BL.indexOf(p) & 3)) { const L = IN - .35, a = w.x - p.x0, b = p.x1 - w.x, c = w.z - p.z0, e = p.z1 - w.z, m = Math.min(a, b, c, e); if (m > L) { if (m === a) w.x = p.x0 + L; else if (m === b) w.x = p.x1 - L; else if (m === c) w.z = p.z0 + L; else w.z = p.z1 - L; } }
  if (away < 9) clearOf(w, car, 1); if (!p) for (const o of traffic) if (Math.abs(o.x - w.x) < 5 && Math.abs(o.z - w.z) < 5) clearOf(w, o, 0);
  w.vx = dt > 0 ? (w.x - ox) / dt : 0; w.vz = dt > 0 ? (w.z - oz) / dt : 0; if (face !== null) w.yaw += angDiff(face, w.yaw) * (1 - Math.exp(-(w.st === 'flee' ? 14 : 7) * dt)); const fy = p ? PAVE : footY(w.x, w.z); w.y = Math.abs(fy - w.y) > 1.5 ? fy : damp(w.y, fy, 16, dt); w.hop = Math.max(0, w.hop - dt * 2.4);
  // which way the head looks: at your car when it is loud, fast or close
  let hy = 0, hp = 0; if (away < 20 && w.st !== 'look' && (carV > 13 || hornT > 0 || away < 7 && w.seed < .7) && w.want !== P.GEST.phone) { hy = angDiff(Math.atan2(car.x - w.x, car.z - w.z), w.yaw); if (Math.abs(hy) > 1.9) hy = 0; else hy = clamp(hy, -1.15, 1.15); } else if (w.st === 'chat') hy = Math.sin(now * .4 + w.seed * 20) * .35; else if (w.st === 'wait') hy = Math.sin(now * .55 + w.seed * 30) * .5; w.hy = damp(w.hy, hy, 5, dt); w.hp = hp;
  // legs and arms
  move(w, w.v > 2.15 ? 'run' : w.v > .25 ? w.gait : w.st === 'chat' && Math.sin(now * .37 + w.seed * 40) > .1 ? 'talk' : w.st === 'chat' && w.seed > .5 ? 'shift' : 'idle'); const c = P.clips[w.A]; w.tA += dt * (c.v > .5 ? clamp(w.v / (c.v * w.s), .4, 1.9) : 1); w.tB += dt; w.k = Math.max(0, w.k - dt * 4.2);
  if (w.g !== w.want) { w.gk -= dt * 5; if (w.gk <= 0) { w.gk = 0; w.g = w.want; } } else if (w.g) w.gk = Math.min(1, w.gk + dt * 3.6); w.gt += dt;
}
// push somebody out of the outline of a car. They hop aside; a car never touches anyone
function clearOf(w, o, mine) { const s = Math.sin(o.yaw), c = Math.cos(o.yaw), dx = w.x - o.x, dz = w.z - o.z, u = dx * c - dz * s, v = dx * s + dz * c, hw = o.hw + .42, hl = o.hl + .42; if (Math.abs(u) > hw || Math.abs(v) > hl) return; const e = hw - Math.abs(u), n = (Math.sign(u) || 1) * e; w.x += c * n; w.z -= s * n; w.hop = .5; if (mine && w.st !== 'flee' && w.st !== 'shock') { w.cr0 = w.cr; w.st = 'flee'; w.t = .5; w.fx = c * Math.sign(n); w.fz = -s * Math.sign(n); } }
const near = (x, z, R) => { for (const o of racers) if (Math.abs(o.x - x) < R && Math.abs(o.z - z) < R && Math.hypot(o.vx, o.vz) > 5) return true; return false; }; let racers = [];

/* ---------- guests: passengers of the jobs, led by jobs.js ---------- */
export const guests = []; const SPARE = 12, rows = [...Array(SPARE)].map((_, i) => P.MAX - 1 - i);
export function guest(x, z, yaw) { const w = born({ row: rows.pop() ?? P.MAX - 1 }); Object.assign(w, { x, z, y: footY(x, z), yaw, face: null, free: null, A: 'idle', B: 'idle', st: 'guest' }); guests.push(w); return w; }
export function guestGone(w) { const i = guests.indexOf(w); if (i < 0) return; guests.splice(i, 1); if (!rows.includes(w.row)) rows.push(w.row); }
// walk to a spot, or stand there and look where face says. Gives back the distance that is left
export function guestTo(w, x, z, sp, dt) {
  const dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz), go = d > .25 ? Math.min(sp, d * 3) : 0; w.v = damp(w.v, go, 7, dt); if (go) { const s = Math.min(d, w.v * dt); w.x += dx / d * s; w.z += dz / d * s; } const face = go > .3 ? Math.atan2(dx, dz) : w.face; if (face !== null && face !== undefined) w.yaw += angDiff(face, w.yaw) * (1 - Math.exp(-7 * dt)); if (car) clearOf(w, car, 0); w.hop = 0;
  const y = footY(w.x, w.z); w.y = Math.abs(y - w.y) > 1.5 ? y : damp(w.y, y, 16, dt); const um = Math.max(env.rain, env.snow * .7) > .12 + w.seed * .1; w.open = damp(w.open, um ? 1 : 0, 5, dt); const want = w.open > .15 ? P.GEST.umb : w.want === P.GEST.umb ? 0 : w.want; if (P.ready) { move(w, w.v > 2.15 ? 'run' : w.v > .25 ? w.gait : 'idle'); const c = P.clips[w.A]; w.tA += dt * (c.v > .5 ? clamp(w.v / (c.v * w.s), .4, 1.9) : 1); } w.tB += dt; w.k = Math.max(0, w.k - dt * 4.2); if (w.g !== want) { w.gk -= dt * 5; if (w.gk <= 0) { w.gk = 0; w.g = want; } } else if (w.g) w.gk = Math.min(1, w.gk + dt * 3.6); w.gt += dt; return d;
}

/* ---------- who is about ---------- */
const crowded = () => { const h = env.hour, night = h < 5 ? .25 : h < 7 ? lerp(.25, .9, (h - 5) / 2) : h > 22 ? .5 : 1; return night * (1 - .45 * Math.max(env.rain, env.snow * .8)); };
function spawn(first) { // somewhere near you, but not in front of your eyes
  const w = born(free.pop() || { row: walkers.length }), k = first ? 0 : 1; for (let n = 0; n < 14; n++) { const i = Math.floor(r() * 16), a = i >> 2, b = i & 3, e = Math.floor(r() * 4), t = r(); place(w, a, b, e, t); const d = Math.hypot(w.x - car.x, w.z - car.z); if (d > RANGE || d < (k ? 38 : 5)) continue; if (d > 45 && (w.x - car.x) * carS + (w.z - car.z) * carC < 0 && r() < .6) continue; /* mostly where you are heading */ if (k && d < 95 && P.inView(w.x, w.y + 1, w.z, 1.5)) continue;
    const u = r(); walkers.push(w); if (u < .17 && !isPark(a, b) && walkers.length < cap - 1) group(w, q => q); else if (u < .23) { w.st = 'phone'; w.t = 6 + r() * 12; } else if (raceOn) watch(w); return true; }
  free.push(w); return false;
}
function group(w) { // two or three people talking by the shops
  const q = B_(w.a, w.b), n = r() < .68 ? 2 : 3, e = w.c, cx = w.x, cz = w.z, all = [w]; const nz = Math.min(cz - q.z0, q.z1 - cz) < Math.min(cx - q.x0, q.x1 - cx); let gx = cx, gz = cz; if (nz) gz = cz - q.z0 < q.z1 - cz ? q.z0 + 3.25 : q.z1 - 3.25; else gx = cx - q.x0 < q.x1 - cx ? q.x0 + 3.25 : q.x1 - 3.25; if (walkers.some(o => o !== w && o.st === 'chat' && Math.hypot(o.x - gx, o.z - gz) < 6)) { w.st = 'walk'; return; } // one group at a time in one place
  for (let i = 1; i < n && walkers.length < cap; i++) { const o = born(free.pop() || { row: walkers.length }); o.a = w.a; o.b = w.b; goCorner(o, e, w.dir); walkers.push(o); all.push(o); } const a0 = r() * TAU; all.forEach((o, i) => { const a = a0 + i / all.length * TAU; o.x = gx + Math.sin(a) * .44; o.z = gz + Math.cos(a) * .44; o.y = PAVE; o.yaw = o.fa = a + Math.PI + (r() - .5) * .3; o.st = 'chat'; o.v = 0; o.A = o.B = 'idle'; });
}
function watch(w) { // during a street race everybody stops to look
  const q = B_(w.a, w.b), a = w.x - q.x0, b = q.x1 - w.x, c = w.z - q.z0, d = q.z1 - w.z, m = Math.min(a, b, c, d), l = 2 + r() * 1.2; if (m === a) { w.gx = q.x0 + l; w.gz = w.z; w.fa = -Math.PI / 2; } else if (m === b) { w.gx = q.x1 - l; w.gz = w.z; w.fa = Math.PI / 2; } else if (m === c) { w.gz = q.z0 + l; w.gx = w.x; w.fa = Math.PI; } else { w.gz = q.z1 - l; w.gx = w.x; w.fa = 0; } w.fa += (r() - .5) * .5; w.st = 'walk'; w.goal = 'fan'; w.cr = null; }
let cap = 0, wait = 0, filled = false; const RANGE = 112, inCity = (x, z) => x > X[0] - 150 && x < X[4] + 150 && z > Z[0] - 150 && z < Z[4] + 150;
function citizens(dt) {
  const on = save.set.people !== false && inCity(car.x, car.z); cap = on ? Math.min(P.MAX - SPARE, Math.round(Q.ppl.walk * crowded())) : 0; wait -= dt; watching = 0; onRoad.length = 0; if (save.set.people === false || Math.hypot(car.x - wasX, car.z - wasZ) > 45) clear(); /* switched off, or you travelled: start afresh where you are */ wasX = car.x; wasZ = car.z;
  if (!on && !walkers.length) { filled = false; return; } if (on && !filled) { filled = true; for (let i = 0; i < cap * 3 && walkers.length < cap; i++) spawn(true); } else if (walkers.length < cap && wait <= 0) { wait = .12; spawn(false); }
  if (!!raceOn !== wasRace) { wasRace = !!raceOn; if (raceOn) for (const w of walkers) if (w.st !== 'cross' && w.st !== 'flee') watch(w); }
  for (let i = walkers.length - 1; i >= 0; i--) { const w = walkers[i]; step(w, dt); if (raceOn && w.st === 'walk' && !w.goal) watch(w); const d = Math.hypot(w.x - car.x, w.z - car.z); if (d > RANGE + 22 || d > 60 && (w.x - car.x) * carS + (w.z - car.z) * carC < -50 && carV > 6 || walkers.length > cap && d > 45 && !P.inView(w.x, w.y + 1, w.z, 1.5)) { walkers.splice(i, 1); free.push(w); continue; } if (w.st === 'cross' || w.st === 'flee' || w.st === 'shock') if (!onPave(w.x, w.z)) onRoad.push(w); }
  for (let i = 0; i < walkers.length; i++) { const a = walkers[i]; for (let j = i + 1; j < walkers.length; j++) { const b = walkers[j], dx = b.x - a.x, dz = b.z - a.z; if (dx > 2.6 || dx < -2.6 || dz > 2.6 || dz < -2.6) continue; if (a.st === 'walk' && b.v < .3 && dx * a.vx + dz * a.vz > 0) a.block = .5; else if (b.st === 'walk' && a.v < .3 && dx * b.vx + dz * b.vz < 0) b.block = .5; if (dx > .7 || dx < -.7 || dz > .7 || dz < -.7) continue; const d = Math.hypot(dx, dz) || .01; if (a.st === 'chat' && b.st === 'chat') continue; if (d > .68 || a.ghost > 0 || b.ghost > 0) continue; const f = (.68 - d) * 3.2 / d, still = o => o.v < .3 && o.st !== 'walk'; if (still(a) && still(b)) continue; if (still(a) || still(b)) { const w = still(a) ? b : a, q = B_(w.a, w.b), e = Math.min(w.x - q.x0, q.x1 - w.x), g = Math.min(w.z - q.z0, q.z1 - w.z); /* past somebody who stands: on the side of the road */ if (g < e) w.sz = (w.sz || 0) * .8 + (w.z - q.z0 < q.z1 - w.z ? -1 : 1) * f * d; else w.sx = (w.sx || 0) * .8 + (w.x - q.x0 < q.x1 - w.x ? -1 : 1) * f * d; continue; } a.sx = (a.sx || 0) * .8 - (dx * f + dz * f * .5); a.sz = (a.sz || 0) * .8 - (dz * f - dx * f * .5); b.sx = (b.sx || 0) * .8 + (dx * f + dz * f * .5); b.sz = (b.sz || 0) * .8 + (dz * f - dx * f * .5); } }
}
let wasRace = false, wasX = 0, wasZ = 0; const clear = () => { while (walkers.length) free.push(walkers.pop()); filled = false; };

/* ---------- crowds ---------- */
// a crowd person: place, figure, what they do when it is quiet and when cars come past
const sites = [], fences = {}; let fenced = null; // barriers, race by race: they only stand there while that race is on
const DAYOFF = [2, 5, 6, 8, 9, 10, 11, 12, 13, 1], one = (x, y, z, yaw, calm, hot, lit, q = sr) => { const m = q() < .86 ? DAYOFF[Math.floor(q() * 10)] : Math.floor(q() * 14); /* few people wear a suit to a race */ return { x, y, z, yaw, y0: yaw, m, s: tall(m, q), tint: tintOf(q), col: Math.floor(q() * 4), calm: P.STYLE[calm], hot: P.STYLE[hot], k: 0, seed: q(), lit, ox: 0, oz: 0, late: q() * .8, hop: 0 }; };
const HOT = ['clap', 'up', 'wave', 'flag', 'pump', 'film', 'up', 'clap', 'flag'], CALM = ['idle', 'idle', 'talk', 'film', 'idle', 'clap'];
const pickOf = (L, q = sr) => L[Math.floor(q() * L.length)], add = (id, people, o = {}) => { let x = 0, z = 0; for (const p of people) { x += p.x / people.length; z += p.z / people.length; } let R = 0; for (const p of people) R = Math.max(R, Math.hypot(p.x - x, p.z - z)); if (people.length) sites.push({ id, people, x, z, R, heat: 0, ...o }); };
function besideRoute(def) { // rows of people along the start, the finish and one good corner of a race
  const way = def.circuit ? routeVia(def.circuit.concat([def.circuit[0]]), { closed: true, line: false }) : routeVia([def.from, ...def.via, def.to], { line: false, dirt: def.dirt }), n = def.rivals, s0 = 6 + 8 * (n + 1) + 6, zones = [[0, s0 + 34, 'start']]; if (!way.closed) zones.push([way.len - 92, way.len - 4, 'end']);
  { let b = -1, bk = 0; for (let i = Math.round(260 / way.step); i < way.n - Math.round(300 / way.step); i++) { const k = Math.abs(way.k[i]); if (k > bk && k < .05) { bk = k; b = i; } } if (b > 0) zones.push([b * way.step - 6, b * way.step + 46, 'bend', Math.sign(way.k[b])]); }
  for (const [a, e, part, only] of zones) for (const sd of [-1, 1]) { if (part === 'bend' && sd === only) continue; const L = [], city = def.id === 'city'; let run = 0;
    for (let s = a; s < e; s += .74) { const i = way.w(Math.round(s / way.step)), f = s / way.step - Math.round(s / way.step), tx = way.tx[i], tz = way.tz[i], hw = way.hw[i], bx = way.x[i] + tx * f * way.step, bz = way.z[i] + tz * f * way.step, py = way.y[i], P0 = o => [bx - tz * sd * (hw + o), bz + tx * sd * (hw + o)];
      const ok = (x, z, rad) => { if (city && X.some((q, a) => Math.abs(x - q) < half(a) + 5.6) && Z.some((q, a) => Math.abs(z - q) < half(a) + 5.6)) return false; /* keep the zebra crossings free */ roadAt(x, z, RH); if (RH.road && RH.edge < (city ? .3 : 1.3)) return false; let bad = false; collide(x, z, rad, footY(x, z) + .5, () => { bad = true; }); if (bad) return false; const y = footY(x, z); return y > 1.4 && y - py < 2.4 && py - y < 1.3; };
      run += .74; if (run > 2.4) { run = 0; const o = city ? .45 : 2.25, [fx, fz] = P0(o); if (ok(fx, fz, .3) && ok(fx + tx * 1.1, fz + tz * 1.1, .2) && ok(fx - tx * 1.1, fz - tz * 1.1, .2)) (fences[def.id] ||= []).push([fx, footY(fx, fz), fz, Math.atan2(tx, tz) + (sd > 0 ? -Math.PI / 2 : Math.PI / 2)]); }
      for (let row = 0; row < (city ? 2 : 3); row++) { if (sr() > .82 - row * .14) continue; const [x, z] = P0((city ? 1.1 : 2.95) + row * .82 + (sr() - .5) * .22), X1 = x + tx * (sr() - .5) * .3, Z1 = z + tz * (sr() - .5) * .3; if (!ok(X1, Z1, .34)) continue; L.push(one(X1, footY(X1, Z1), Z1, Math.atan2(tz * sd, -tx * sd) + (sr() - .5) * .5, pickOf(CALM), pickOf(HOT), .8)); } }
    // a few people hang about at the start all day; the rest come for the race
    const few = L.filter((_, i) => part === 'start' && sd < 0 && i % 9 < 2).slice(0, 16), rest = L.filter(p => !few.includes(p)); add(def.id, few, { always: true, race: def.id }); add(def.id, rest, { race: def.id }); }
}
export function initLife() {
  if (!P.ready) return;
  // the airfield's grandstands and the festival stage
  for (let g = 0; g < 5; g++) { const L = [], x = -440 + g * 34, y = 6, z = 1842; for (let i = 0; i < 5; i++) for (let k = 0; k < 22; k++) if (sr() < .72) L.push(one(x - 15 + k * 1.4 + sr() * .4, y + .8 + i * .75, z + i * 1.3 + (sr() - .5) * .2, Math.PI + (sr() - .5) * .4, pickOf(CALM), pickOf(HOT), 1)); add('stand' + g, L, { always: true, race: 'drag', stand: true }); }
  { const L = [], x = -250, y = 17, z = 1008; for (let n = 0; n < 900 && L.length < 130; n++) { const a = Math.PI + sr() * Math.PI, d = 7 + sr() * 23, X1 = x + Math.cos(a) * d * 1.1, Z1 = z + Math.sin(a) * d * .5; if (Z1 < 991 || Math.abs(X1 - x) > 26 || L.some(p => Math.hypot(p.x - X1, p.z - Z1) < .62)) continue; L.push(one(X1, y, Z1, (sr() - .5) * .5, 'dance', pickOf(['up', 'clap', 'dance', 'wave', 'film', 'pump']), 1)); } add('stage', L, { always: true, stage: true }); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, tx = -250 + 78 * Math.cos(a), tz = 960 + 48 * Math.sin(a); if (Math.sin(a) > .5 && Math.abs(Math.cos(a)) < .7 || Math.sin(a) < -.8) continue; const L = [], n = 3 + Math.floor(sr() * 4); for (let k = 0; k < n; k++) { const s = sr() < .5 ? -1 : 1, X1 = tx + (sr() - .5) * 4.6, Z1 = tz + s * (3.7 + sr() * 1.5); L.push(one(X1, footY(X1, Z1), Z1, (s > 0 ? Math.PI : 0) + (sr() - .5) * 1.7, pickOf(['idle', 'talk', 'idle', 'film']), pickOf(['wave', 'film', 'clap']), 1)); } add('tent' + i, L, { always: true }); }
  // visitors on the outer islands: at the crater's edge, the hot springs, the harbour, the temple, the village square and the waterfall lookout. Each: place, how many, how wide they spread, which way they look
  for (const [n, x, z, c, rx, rz, yaw, calm] of [['rim', VOLCANO.x - 166, VOLCANO.z - 30, 9, 2.4, 9, Math.PI / 2, ['film', 'film', 'idle', 'talk']], ['rim2', VOLCANO.x + 20, VOLCANO.z + 166, 7, 9, 2, Math.PI, ['film', 'idle', 'talk']], ['springs', 3548, 906, 9, 9, 6, null, ['talk', 'idle', 'film']], ['harbour', 3910, 1292, 10, 30, 6, null, ['talk', 'idle']], ['street', 3918, 905, 6, 4, 26, null, ['talk', 'idle']], ['temple', -3558, 158, 10, 8, 14, Math.PI, ['film', 'idle', 'talk']], ['square', -3548, 888, 22, 15, 34, null, ['talk', 'idle', 'talk', 'dance']], ['falls', -4090, -126, 5, 3, 1.5, .5, ['film', 'idle']]]) { const L = []; for (let t = 0; t < c * 14 && L.length < c; t++) { const X1 = x + (sr() - .5) * 2 * rx, Z1 = z + (sr() - .5) * 2 * rz; roadAt(X1, Z1, RH); if (RH.road && RH.edge < 2 || L.some(p => Math.hypot(p.x - X1, p.z - Z1) < .7)) continue; let bad = false; collide(X1, Z1, .4, land(X1, Z1) + .5, () => { bad = true; }); const q = streamAt(X1, Z1); if (bad || q && q.d < 1.2) continue; L.push(one(X1, footY(X1, Z1), Z1, yaw === null ? sr() * TAU : yaw + (sr() - .5) * .7, pickOf(calm), pickOf(['wave', 'film', 'up']), 1)); } add(n, L, { always: true }); }
  for (const d of RACES) if (!d.drag) besideRoute(d); buildFences();
}
function buildFences() { // crowd barriers: they fly like the road posts if you drive through them
  const Ps = [], N = [], I = [], bar = (w, h, d, x, y, z) => { const g = new T.BoxGeometry(w, h, d).translate(x, y, z), o = Ps.length / 3; Ps.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); for (const k of g.index.array) I.push(k + o); }; bar(2.3, .04, .04, 0, 1.06, 0); bar(2.3, .035, .035, 0, .2, 0); for (const s of [-1, 1]) { bar(.04, 1.06, .04, s * 1.13, .53, 0); bar(.05, .03, .56, s * .86, .015, 0); bar(.03, .2, .03, s * .86, .1, 0); } for (let i = -8; i <= 8; i++) bar(.016, .86, .016, i * .131, .63, 0); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(Ps, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(I);
  const mat = new T.MeshStandardMaterial({ color: 0xaeb5ba, roughness: .4, metalness: .6 }); for (const id in fences) { const L = fences[id], im = new T.InstancedMesh(g, mat, L.length); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.visible = false; scene.add(im); fences[id] = { im, L: L.map(([x, y, z, ry], i) => { const o = { kind: 'post', mesh: im, i, x, y, z, ry }; o.col = addCircle(x, z, .8, y + 1.2, o, 1); o.col.off = 1; return o; }) }; }
}
function setFences(id) { const M = new T.Matrix4(); if (fences[fenced]) { fences[fenced].im.visible = false; for (const o of fences[fenced].L) o.col.off = 1; } fenced = id; const F = fences[id]; if (!F) return; for (const o of F.L) { M.makeRotationY(o.ry); M.setPosition(o.x, o.y, o.z); F.im.setMatrixAt(o.i, M); o.col.off = 0; } F.im.instanceMatrix.needsUpdate = true; F.im.visible = true; }
let cheer = 0;
function crowds(dt, R) {
  { const id = R && save.set.people !== false ? R.def.id : null; if (id !== fenced) setFences(id); }
  let best = 0, hotNow = 0; const on = save.set.people !== false, F = Q.ppl.far + 30;
  for (const s of sites) { const dc = Math.hypot(s.x - camera.position.x, s.z - camera.position.z) - s.R; s.on = on && dc < F && (s.always || R && R.def.id === s.race); if (!s.on) continue; best = 1; const mine = R && R.def.id === s.race; let hot = s.stage ? 1 : 0; if (mine) { if (R.phase === 'grid') hot = .75; for (const o of racers) if (Math.hypot(o.vx, o.vz) > 6 && Math.hypot(o.x - s.x, o.z - s.z) < s.R + 42) hot = 1; if (R.fin) hot = 1; } else if (!s.stage && carV > 14 && Math.hypot(car.x - s.x, car.z - s.z) < s.R + 26) hot = .8; s.heat = damp(s.heat, hot, hot > s.heat ? 3 : .7, dt); const loud = s.heat * (s.stage ? .35 : 1) * Math.min(1, s.people.length / 45) * smooth(95, 8, dc); hotNow = Math.max(hotNow, loud);
    for (const p of s.people) { const h = s.heat > p.seed * .7 + .12 ? 1 : 0; p.w = (p.w ?? 0) + (h !== p.h ? dt : 0); if (h !== p.h && p.w > p.late) { p.h = h; p.w = 0; } p.k = clamp(p.k + (p.h ? 1 : -1) * dt * 3.4, 0, 1); let ty = p.y0, bx = 1e9; if (!s.stage) for (const o of racers) { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < 55 && d < bx) { bx = d; ty = Math.atan2(o.x - p.x, o.z - p.z); } } p.yaw += angDiff(p.y0 + clamp(angDiff(ty, p.y0), -.95, .95), p.yaw) * (1 - Math.exp(-4 * dt));
      // your car leaves the road here: they scatter
      const dx = p.x + p.ox - car.x, dz = p.z + p.oz - car.z; let gx = 0, gz = 0; if (dx * dx + dz * dz < 500 && !s.stand) { const t = danger(p.x + p.ox, p.z + p.oz, 1.1), v = dx * carS + dz * carC, u = dx * carC - dz * carS; if (t < 1.05 || Math.abs(u) < car.hw + .7 && Math.abs(v) < car.hl + 1) { const d = Math.sign(t < 1.05 ? side * (car.vf < 0 ? -1 : 1) : u) || 1, m = car.hw + 2.1 - Math.abs(u) + p.seed; if (m > 0) { gx = p.ox + carC * d * m; gz = p.oz - carS * d * m; } p.run = .8; } } p.run = Math.max(0, (p.run || 0) - dt * .6); if (p.run > .25 && !gx && !gz) { gx = p.ox; gz = p.oz; }
      const q = gx || gz ? 9 : 1.2; if (gx || gz || p.ox || p.oz) { p.ox = damp(p.ox, gx, q, dt); p.oz = damp(p.oz, gz, q, dt); if (Math.abs(p.ox) + Math.abs(p.oz) < .01) p.ox = p.oz = 0; const u = (p.x + p.ox - car.x) * carC - (p.z + p.oz - car.z) * carS, v = (p.x + p.ox - car.x) * carS + (p.z + p.oz - car.z) * carC; if (Math.abs(u) < car.hw + .4 && Math.abs(v) < car.hl + .4 && !s.stand) { const n = (car.hw + .42 - Math.abs(u)) * (Math.sign(u) || 1); p.ox += carC * n; p.oz -= carS * n; } } } }
  cheer = damp(cheer, hotNow, 2.4, dt); return best;
}

/* ---------- every frame ---------- */
let show = false;
export function updateLife(dt, c, R) {
  tickSignals(dt); if (!P.ready) return; now += dt; car = c; car.hw ||= .95; carV = c.speed; carS = Math.sin(c.yaw); carC = Math.cos(c.yaw); raceOn = R && R.def.id === 'city' ? R : null; racers = R ? [...R.rivals, c] : [c]; hornT = horn ? 1.2 : Math.max(0, hornT - dt); citizens(dt); show = crowds(dt, R); let toots = 0; for (const t of traffic) if (t.toot) { const d = Math.hypot(t.x - camera.position.x, t.z - camera.position.z); if (toots++ < 1 && d < 90) { const e = camera.matrixWorld.elements; snd.toot(clamp(1.15 - d / 85, .1, 1), clamp(((t.x - camera.position.x) * e[0] + (t.z - camera.position.z) * e[2]) / Math.max(d, 4), -1, 1), t.wob, t.toot > 1); } t.toot = 0; }
}
export const honk = on => { horn = on; };
// a crash: everybody near looks round, jumps back a step, and most of them start filming
export function gasp(x, z, k) { let n = 0; if (!P.ready || save.set.people === false) return 0; for (const w of walkers) { const d = Math.hypot(w.x - x, w.z - z); if (d > 16 + 30 * k || w.st === 'flee' || w.st === 'cross' || w.st === 'shock') continue; n++; if (w.st !== 'gasp') w.goal = null; w.st = 'gasp'; w.bx = x; w.bz = z; w.film = 5 + r() * 8; w.t = w.film + 1.6 + r() * .5 - d * .008; w.cr = null; } for (const s of sites) if (s.on && !s.stage) for (const p of s.people) { const d = Math.hypot(p.x - x, p.z - z); if (d < 45) { n++; p.run = Math.max(p.run || 0, .5 * k + .2); } } return n; }
export const lifeSound = mute => crowdSound(mute ? 0 : cheer, dtS); let dtS = 1 / 60;
let fr = 0;
export function drawLife(dt) { // after the camera has moved
  dtS = dt; if (!P.ready) return; fr++; P.begin(); if (show) P.poseCrowd(now); const cx = camera.position.x, cz = camera.position.z, lift = Q.ppl.crowd;
  for (const L of [walkers, guests]) for (const w of L) { const d = Math.hypot(w.x - cx, w.z - cz); if (d > Math.max(Q.ppl.far, L === guests ? 130 : 0)) continue; if (d < 42 || (fr + w.row) % (d < 80 ? 2 : 3) === 0 || !w.posed) { w.posed = 1; P.pose(w.row, w.m, w); } const h = w.hop > 0 ? Math.sin((.5 - w.hop) / .5 * Math.PI) * .28 : 0; P.draw(w.m, w.x, w.y + Math.max(0, h), w.z, w.yaw, w.s, w.row, w.row, 0, w.tint, 0, w.open > .15 ? 3 : w.gk > .6 ? w.g === P.GEST.phone || w.g === P.GEST.call ? 1 : w.g === P.GEST.film ? 2 : 0 : 0, w.open, w.col); }
  for (const s of sites) if (s.on) for (const p of s.people) { if (p.seed > lift) continue; const st = p.k > .5 ? p.hot : p.calm, y = p.y + (p.run > 0 ? Math.abs(Math.sin(p.run * 9)) * .1 : 0); P.draw(p.m, p.x + p.ox, p.ox || p.oz ? footY(p.x + p.ox, p.z + p.oz) + (y - p.y) : y, p.z + p.oz, p.yaw, p.s, P.rowOf(p.m, p.calm), P.rowOf(p.m, p.run > 0 ? P.STYLE.up : p.hot), p.run > 0 ? 1 : p.k, p.tint, p.lit, st === P.STYLE.film ? 2 : st === P.STYLE.flag ? 4 : 0, 1, p.col); }
  P.end();
}
export const _life = { walkers, sites, get cheer() { return cheer; }, get fences() { return fences; }, reset: clear, P, onRoad };
