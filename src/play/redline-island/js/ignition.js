// Turning the engine on and off, and working out what every engine nearby sounds like
import { clamp, lerp, smooth } from './util.js';
import { setEngine, engines, engineShift, engineRoom, starter, fx as snd } from './audio.js';
import { env, camera, Q } from './gfx.js';

const CATCH = .64, READY = 1; // seconds into the starter recording: the engine fires, the car can drive off
const PACE = { hayatez: 1.1, maddox: .92, toro: 1.04, slx: .9, goblin: 1.07, spyder: 1.03, gtx: 1.05, novanta: 1.02, vortice: 1.08, gp8: 1.22, vercetti: .86, uno: .97, xzero: 1.2, centuria: 1.05, aperta: 1.05 }; // small engines spin up quicker than big ones
export const key = { s: 'off', t: 0, lights: 0 }; // s: off, start or on. lights: 0-1, the lamps go out with the engine
let stop = null; const pace = c => PACE[c.spec.id] || 1;
export function turnOn(c, quick = false) { if (key.s === 'on' || key.s === 'start' && !quick) return; stop?.(); stop = null; key.t = 0; if (c.spec.ev && !quick) { key.s = 'on'; c.dead = false; snd.evOn(); } else if (quick) { key.s = 'on'; c.rpm = Math.max(c.rpm, 950); c.dead = false; } else { key.s = 'start'; stop = starter(pace(c), .85); } }
export function turnOff(quiet = false) { if (key.s === 'off') return; stop?.(); stop = null; key.s = 'off'; key.t = 0; if (!quiet) snd.ticks(); }
// Before the car moves: no engine, no push. auto: the gas pedal starts the car by itself
export function ignite(dt, c, inp, auto) {
  key.t += dt; key.lights = clamp(key.lights + (key.s === 'off' ? -dt * 3 : dt * 5), 0, 1); if (key.s === 'off' && auto && inp.thr > .3) turnOn(c);
  if (key.s === 'start' && key.t * pace(c) > 2.3) { key.s = 'on'; stop = null; } c.dead = key.s === 'off' || key.s === 'start' && key.t * pace(c) < READY; if (c.dead) { inp.thr = 0; inp.nitro = false; }
}
// After the car moved: the rev counter while the starter turns, and the little flare when it fires
export function flare(c) { if (key.s !== 'start') return; const t = key.t * pace(c); if (t < CATCH) c.rpm = t < .1 ? 0 : 200 + 70 * Math.sin(t * 40); else c.rpm = Math.max(t < READY ? 0 : c.rpm, lerp(950, Math.min(2600, c.spec.red * .32), smooth(CATCH, CATCH + .15, t) * smooth(1.8, CATCH + .3, t))); }

/* ---------- what you hear ---------- */
const near = [null, null], box = new WeakMap();
function gears(p, i) { // rivals have no gearbox of their own, so work one out from how fast they go
  const s = p.spec || p.root.userData.car, top = s.top / 3.6, v1 = clamp(top * .23, 14, 24), ratio = g => s.red / (v1 * Math.pow(top * 1.03 / v1, g / (s.gears - 1))), v = Math.max(0, p.v); let b = box.get(p); if (!b) box.set(p, b = { g: 0 });
  const up = p.traffic ? .46 : .95, down = p.traffic ? .26 : .6; if (v * ratio(b.g) > s.red * up && b.g < s.gears - 1) { b.g++; if (i) engineShift(i, true); } else if (b.g > 0 && v * ratio(b.g - 1) < s.red * down) b.g--;
  if (p.hold) { const k = Math.max(0, Math.sin(p.t * 2.3 + p.wob)) ** 6; p.t += 1 / 60; return [950 + s.red * .5 * k, k]; } // revving on the start line
  const pull = p.acc > .2; return [Math.max(950, v * ratio(b.g), pull && v < 14 && !p.traffic ? s.red * .42 : 0), pull ? clamp(.35 + p.acc * .16, 0, 1) : 0];
}
export function hear(c, others, first, mute, show = 0) { // first: seen from the bonnet or bumper. show: 0-1, a rev in the garage
  const v = [], off = key.s === 'off', t = key.t * pace(c); let rpm = c.rpm, thr = c.thr, run = off ? smooth(70, 800, rpm) : key.s === 'start' && t < CATCH ? 0 : 1, g = key.s === 'start' ? Math.max(smooth(CATCH, 1.7, t), c.thr) : run;
  if (show > 0) { const q = 1 - show; rpm = 950 + (c.spec.red * .8 - 950) * smooth(.04, .34, q) * smooth(.86, .36, q); thr = q > .03 && q < .34 ? 1 : 0; run = 1; g = .8 * smooth(1, .9, q); } else if (mute) g = 0;
  v.push(0, rpm, thr, run, g * lerp(.68, .36, smooth(900, 3200, rpm)), 0, first ? 1 : 0); engineRoom(lerp(.09, .28, env.city || 0));
  const slots = Q.name === 'low' ? 1 : 2, e = camera.matrixWorld.elements, P = camera.position, L = mute ? [] : others.filter(p => p.root.visible !== false).map(p => ({ p, d: Math.hypot(p.x - P.x, p.y - P.y, p.z - P.z) })).filter(o => o.d < 120).sort((a, b) => a.d - b.d);
  for (let i = 0; i < slots; i++) { let o = L.find(q => q.p === near[i]); const best = L.slice(0, slots).find(q => !near.includes(q.p)); if (best && (!o || L.indexOf(o) >= slots && best.d < o.d * .8)) { o = best; near[i] = o.p; const s = o.p.spec || o.p.root.userData.car; setEngine(i + 1, s.id, s.red, gears(o.p, 0)[0], true); }
    if (!o) { near[i] = null; v.push(i + 1, 950, 0, 0, 0, 0, 0); continue; } const p = o.p, d = Math.max(1, o.d), dx = (p.x - P.x) / d, dz = (p.z - P.z) / d, [r, a] = gears(p, i + 1), away = (p.vx - c.vx) * dx + (p.vz - c.vz) * dz, tail = Math.sin(p.yaw) * dx + Math.cos(p.yaw) * dz; // tail: 1 when we look at its exhausts
    v.push(i + 1, r * clamp(340 / (340 + away), .78, 1.3), a, 1, .34 * Math.pow(9 / (9 + d), 1.35) * (.75 + .3 * tail) * (p.traffic ? .6 : 1), clamp(dx * e[0] + dz * e[2], -1, 1) * .85, tail < -.2 ? .6 : 0); }
  engines(v);
}
