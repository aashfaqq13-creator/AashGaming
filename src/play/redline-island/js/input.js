// Keyboard, gamepad and touch
import { clamp } from './util.js';
export const keys = {}; const pressed = new Set(); export const inp = { steer: 0, thr: 0, brk: 0, hb: false, analog: false, look: 0, back: false, camX: 0, camY: 0, horn: false, nitro: false }; export const touch = { on: false, l: 0, r: 0, g: 0, b: 0, h: 0, n: 0 }; export let pad = false;
const typing = e => /INPUT|SELECT|TEXTAREA/.test(e.target?.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox';
addEventListener('keydown', e => { if (typing(e)) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Enter'].includes(e.code)) e.preventDefault(); if (!e.repeat) pressed.add(e.code); keys[e.code] = true; pad = false; });
addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
let prev = []; const MAP = { 0: 'PadA', 1: 'PadB', 2: 'PadX', 3: 'PadY', 4: 'PadLB', 5: 'PadRB', 8: 'PadView', 9: 'PadMenu', 12: 'PadUp', 13: 'PadDown', 14: 'PadLeft', 15: 'PadRight', 10: 'PadLS', 11: 'PadRS' };
export function hit(...codes) { for (const c of codes) if (pressed.has(c)) { pressed.delete(c); return true; } return false; }
export const clearHits = () => pressed.clear(); export const anyHit = () => { const a = pressed.size > 0; return a; };
const dz = v => Math.abs(v) < .12 ? 0 : (v - Math.sign(v) * .12) / .88; let gpRef = null;
export function pollPad() { const g = [...(navigator.getGamepads?.() || [])].find(p => p && p.connected && p.mapping === 'standard'); gpRef = g; if (!g) { prev = []; return; } g.buttons.forEach((b, i) => { if (b.pressed && !prev[i]) { if (MAP[i]) pressed.add(MAP[i]); pad = true; } prev[i] = b.pressed; }); if (Math.abs(g.axes[0]) > .3 || g.buttons[7].value > .2) pad = true; }
export function readDrive() {
  const L = keys.KeyA || keys.ArrowLeft, R = keys.KeyD || keys.ArrowRight; inp.steer = (R ? 1 : 0) - (L ? 1 : 0); inp.thr = keys.KeyW || keys.ArrowUp ? 1 : 0; inp.brk = keys.KeyS || keys.ArrowDown ? 1 : 0; inp.hb = !!keys.Space; inp.analog = false; inp.back = !!keys.KeyX; inp.horn = !!keys.KeyH; inp.nitro = !!(keys.ShiftLeft || keys.ShiftRight || keys.KeyB); inp.camX = inp.camY = 0;
  if (gpRef) { const a = dz(gpRef.axes[0]); if (a) { inp.steer = Math.sign(a) * Math.pow(Math.abs(a), 1.35); inp.analog = true; } inp.thr = Math.max(inp.thr, gpRef.buttons[7].value); inp.brk = Math.max(inp.brk, gpRef.buttons[6].value); inp.hb ||= gpRef.buttons[0].pressed; inp.camX = dz(gpRef.axes[2]); inp.camY = dz(gpRef.axes[3]); inp.horn ||= gpRef.buttons[10].pressed; inp.nitro ||= gpRef.buttons[4].pressed; }
  if (touch.on) { inp.steer = clamp(inp.steer + touch.r - touch.l, -1, 1); inp.thr = Math.max(inp.thr, touch.g); inp.brk = Math.max(inp.brk, touch.b); inp.hb ||= !!touch.h; inp.nitro ||= !!touch.n; }
}
export function rumble(s, w, ms) { try { gpRef?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: clamp(s, 0, 1), weakMagnitude: clamp(w, 0, 1) }); } catch (e) {} }
export function bindTouch(el) { el.querySelectorAll('[data-t]').forEach(b => { const k = b.dataset.t, on = v => e => { e.preventDefault(); touch[k] = v; b.classList.toggle('on', !!v); }; b.addEventListener('pointerdown', on(1)); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, on(0)); }); }
