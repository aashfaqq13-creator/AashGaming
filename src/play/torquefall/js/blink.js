// Indicators: yours, with the click on the dashboard, and those of the other drivers
import { clamp, angDiff } from './util.js';
import { setSigns } from './cars.js';
import { fx as snd } from './audio.js';

// one blink: lit for .4 s, dark for .36 s. The strip fills up in the first fifth of a second
const BEAT = .76, LIT = .4, FILL = .2; const beat = t => t % BEAT, on = t => beat(t) < LIT, fill = t => clamp(beat(t) / FILL, 0, 1);
export const sig = { side: 0, t: 0, lit: false, turned: 0, go: 0, yaw: 0, x: 0, z: 0, done: null }; // side: 1 left, 2 right, 3 both
export function signal(side) { if (sig.side === side) { sig.side = 0; snd.stalk(); return; } Object.assign(sig, { side, t: 0, lit: false, turned: 0, go: 0, yaw: null }); snd.stalk(); }
export const signalOff = () => { sig.side = 0; sig.lit = false; };
// Your car, once a frame. Like in a real car, the lever jumps back by itself when you have come out of the turn
export function updateSignals(dt, c, u, quiet) {
  if (!sig.side) { setSigns(u, 0, 0); sig.lit = false; return; } sig.t += dt; const lit = on(sig.t); if (lit !== sig.lit) { sig.lit = lit; if (!quiet) snd.tick(lit); } setSigns(u, lit && sig.side & 1 ? 1 : 0, lit && sig.side & 2 ? 1 : 0, sig.side === 3 ? 1 : fill(sig.t));
  if (sig.side === 3) return; if (sig.yaw === null) { sig.yaw = c.yaw; sig.x = c.x; sig.z = c.z; } const d = angDiff(c.yaw, sig.yaw); sig.yaw = c.yaw; sig.turned += d; const way = sig.turned * (sig.side === 1 ? 1 : -1); if (way < -.5) sig.turned = 0; sig.go = way > .55 && Math.abs(c.steer) < .05 ? sig.go + dt : 0;
  if (sig.go > .25) { const far = Math.hypot(c.x - sig.x, c.z - sig.z); sig.side = 0; snd.stalk(); if (way > .9 && far < 220) sig.done?.(); } else if (c.speed > 12 && sig.t > 25) sig.side = 0;
}
// what the dashboard shows: is the left arrow lit, is the right one
export const arrows = () => [sig.lit && sig.side & 1, sig.lit && sig.side & 2];

/* ---------- other drivers ---------- */
// They know their way, so they signal before every turn. After a knock, or when they stop to let the police past, both sides blink
export function trafficSigns(p, dt) {
  let s = 0; if (p.haz > 0) { p.haz -= dt; s = 3; } else if (p.around) s = p.around.lat > p.lat ? 2 : 1; else if (p.pullIn > 0) s = 1; else for (const q of p.path.turns || []) { const d = q.s - p.s; if (d < -9) continue; if (d < 16 + p.v * 2.4) s = q.side; break; }
  if (s !== p.sgn) { p.sgn = s; p.st = 0; } if (!s) return setSigns(p.root.userData, 0, 0); p.st += dt; const l = on(p.st); setSigns(p.root.userData, l && s & 1 ? 1 : 0, l && s & 2 ? 1 : 0, s === 3 ? 1 : fill(p.st));
}
