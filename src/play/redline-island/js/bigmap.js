// The island map (M): the real island in 3D, or a flat drawing for anyone who likes that better
import { clamp } from './util.js';
import { SIZE, HALF, PLACES, RACES, TRAPS, DRIFTS, JUMPS, WASH, HOMES } from './map.js';
import { save, persist } from './state.js';
import { keys } from './input.js';
import { $, esc, mapImg, roadPath, thinPath, gps } from './hud.js';
import { view, goal, enter, leave, whole, limit, drawView, project, seen, pick, plane, topAt } from './map3d.js';

const V = { x: 0, z: 0, s: .2 }; export const big = { open: false }; let bc, three = true, PL = [], LT = null, sel = null, onPick = null, me = null, time = 0;
const PIN = { race: ['#ff2f4e', '⚑'], trap: ['#ffd23f', 'V'], drift: ['#a77bff', 'D'], jump: ['#38d6ff', 'J'], home: ['#ff8a1f', '★'], wash: ['#25d5ff', '◆'], safe: ['#5be584', '⌂'] }; let U = 1, STEM = 30; // U: markers and names shrink a little on small screens
const up = (x, z) => topAt(x, z) + 2;
function pins() {
  const L = []; for (const r of RACES) L.push({ t: 'race', x: r.px, z: r.pz, name: r.name, sub: r.type, id: r.id, r }); for (const t of TRAPS) L.push({ t: 'trap', x: t.x, z: t.z, name: t.name, sub: 'Speed camera', id: t.id });
  for (const d of DRIFTS) L.push({ t: 'drift', x: d.a[0], z: d.a[1], name: d.name, sub: 'Drift zone', id: d.id }); for (const j of JUMPS) L.push({ t: 'jump', x: j.x, z: j.z, name: j.name, sub: 'Danger sign jump', id: j.id }); L.push({ t: 'home', x: -250, z: 905, name: 'Redline Festival', sub: 'Your garage', id: 'home' }); for (const q of WASH) L.push({ t: 'wash', x: q.x, z: q.z, name: 'Kirei Car Care', sub: 'Cleaning garage, ' + q.name, id: q.id }); for (const q of HOMES) L.push({ t: 'safe', x: q.x, z: q.z, name: 'Safe house', sub: q.name + '. Drive in to hide from the police, sleep or change cars', id: q.id });
  for (const p of L) p.y = up(p.x, p.z); return L;
}
const names = PLACES.map(p => ({ ...p })); let spots = [];
export function openMap(player, cb, loot = null) {
  big.open = true; LT = loot; $('bigmap').hidden = false; me = player; onPick = cb; PL = pins(); sel = null; for (const p of names) p.y = up(p.x, p.z);
  spots = LT ? [[LT.pads, '#27e0ff', 4], [LT.rows, '#ffc933', 4.5], [LT.tanks, '#4a9bff', 4.5]].flatMap(([L, c, r]) => L.map(o => ({ x: o.x, z: o.z, y: up(o.x, o.z), c, r }))) : [];
  V.x = innerWidth > 900 ? -250 : 0; V.z = -30; V.s = Math.min(innerWidth / 5000, innerHeight / 4600); mode(save.set.map3 !== false); side(); draw(0);
}
export function closeMap() { if (view.on) leave(); big.open = false; $('bigmap').hidden = true; drag = two = null; view.held = false; fingers.clear(); }
function mode(on) { three = on; if (on !== view.on) on ? enter(me) : leave(); $('bigmap').classList.toggle('three', on); const b = $('bm-tools').querySelector('[data-m=mode]'); b.textContent = on ? 'Flat' : '3D'; b.setAttribute('aria-label', on ? 'Show the flat map' : 'Show the map in 3D'); }
const TOUCH = matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches;
const hint = () => !three ? 'Click anywhere to set a route, or pick a marker. Drag to move, scroll to zoom.' : TOUCH ? 'Tap anywhere to set a route, or pick a marker. Drag to move. Use two fingers to zoom, turn and tilt.' : 'Click anywhere to set a route, or pick a marker. Drag to move, scroll to zoom, and hold the right mouse button to turn and tilt.';
function side() {
  const s = sel, e = $('bm-side'); if (!s) { e.innerHTML = `<h2>Redline Island</h2><p>${hint()}</p>${spots.length ? '<p class="key"><i style="background:#ffc933"></i>Coins<i style="background:#4a9bff"></i>Boost bottles<i style="background:#27e0ff"></i>Boost pads</p>' : ''}<button class="alt" data-a="close">Back to driving</button>`; return; }
  const st = save.stars[s.id], rc = save.races[s.id]; e.innerHTML = `<h2>${esc(s.name)}</h2><p>${esc(s.sub || '')}${s.r ? '. ' + esc(s.r.blurb) : ''}${st ? '<br>Best: ' + '★'.repeat(st) : ''}${rc ? '<br>Best finish: ' + rc.pos + (rc.pos === 1 ? 'st' : rc.pos === 2 ? 'nd' : rc.pos === 3 ? 'rd' : 'th') : ''}</p><button data-a="route">Set route</button>${s.t ? '<button class="alt" data-a="travel">Fast travel here</button>' : ''}<button class="alt" data-a="close">Back to driving</button>`;
}

/* ---------- drawing ---------- */
// Names step out of the way of the markers, and stay put as long as nothing is in the way
const TRY = [18, 40, -52, 62, -74]; function clear(p, x, y, g) { const w = (p.w ||= g.measureText(p.name).width) / 2 + 13 * U, bad = e => { const d = e * U; return y + d < 15 || PL.some(q => q.on && Math.abs(q.sx - x) < w && y + d > q.sy - 26 * U && y + d < q.gy + (three ? 15 : 26) * U); }; if (p.dy === undefined || bad(p.dy)) p.dy = TRY.find(d => !bad(d)) ?? 18; return p.dy * U; }
const o = [0, 0, 0], X = x => innerWidth / 2 + (x - V.x) * V.s, Y = z => innerHeight / 2 + (z - V.z) * V.s;
const spot = p => { if (three) return project(p.x, p.y, p.z, o); o[0] = X(p.x); o[1] = Y(p.z); o[2] = 1; return o; };
function draw(dt) {
  if (!big.open) return; time += dt; U = clamp(Math.min(innerWidth, innerHeight) / 620, .72, 1); STEM = 30 * U; const c = $('bm'), d = Math.min(devicePixelRatio || 1, 2), w = Math.round(innerWidth * d), h = Math.round(innerHeight * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const g = bc ||= c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0);
  if (three) { drawView(dt); g.clearRect(0, 0, w, h); $('bm-needle').style.transform = `rotate(${view.yaw}rad)`; } else flat(g, d, w, h);
  g.setTransform(d, 0, 0, d, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle'; const M = 40, out = () => !o[2] || o[0] < -M || o[1] < -M || o[0] > innerWidth + M || o[1] > innerHeight + M * 2, dim = p => three && !seen(p.x, p.y, p.z);
  for (const p of spots) { spot(p); if (out()) continue; const [x, y] = o; if (dim(p)) continue; const r = p.r * (three ? clamp(2600 / view.d, .56, 1.5) : 1) * Math.max(U, .8); g.fillStyle = 'rgba(8,9,16,.7)'; g.beginPath(); g.arc(x, y, r + 1.8, 0, 7); g.fill(); g.fillStyle = p.c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  const L = PL.map(p => { spot(p); p.sx = o[0]; p.sy = o[1] - (three ? STEM : 0); p.on = !out(); p.gy = o[1]; return p; }).filter(p => p.on).sort((a, b) => a.gy - b.gy || (a === sel) - (b === sel));
  g.font = `italic 800 ${Math.round(21 * U)}px "Barlow Condensed",Arial`; g.lineJoin = 'round'; for (const p of names) { spot(p); if (out()) continue; const y = o[1] + clear(p, o[0], o[1], g); g.globalAlpha = dim(p) ? .4 : 1; g.lineWidth = 5; g.strokeStyle = 'rgba(8,9,16,.75)'; g.strokeText(p.name, o[0], y); g.fillStyle = '#fff'; g.fillText(p.name, o[0], y); } g.globalAlpha = 1;
  if (sel && !sel.t) pin(g, sel, '#38d6ff', '⚑', '#0b0d14', 14 * U);
  for (const p of L) { const [c1, i] = PIN[p.t], done = p.t === 'race' ? save.races[p.id]?.pos === 1 : save.stars[p.id] === 3; g.globalAlpha = p !== sel && dim(p) ? .45 : 1; pin(g, p, c1, done ? '✓' : i, p.t === 'trap' || p.t === 'jump' || p.t === 'safe' ? '#12141c' : '#fff', (sel === p ? 18 : 14) * U); } g.globalAlpha = 1;
  you(g);
}
function pin(g, p, c, t, ink, R) { // in 3D the marker stands on a stem, so you can see the exact spot it is about
  spot(p); if (!o[2]) return; let [x, y] = o; if (three) { g.lineCap = 'round'; g.strokeStyle = 'rgba(8,9,16,.85)'; g.lineWidth = 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - STEM); g.stroke(); g.fillStyle = 'rgba(8,9,16,.85)'; g.beginPath(); g.ellipse(x, y, 6, 4, 0, 0, 7); g.fill(); g.strokeStyle = c; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - STEM); g.stroke(); y -= STEM; }
  g.fillStyle = 'rgba(8,9,16,.85)'; g.beginPath(); g.arc(x, y, R + 3, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.fillStyle = ink; g.font = `800 ${Math.round(17 * U)}px "Barlow Condensed",Arial`; g.fillText(t, x, y + 1);
}
const NOSE = [[0, 16], [-11, -12], [0, -5], [11, -12]]; // the player's arrow, in points on screen
function you(g) {
  const s = Math.sin(me.yaw), k = Math.cos(me.yaw), y = me.y + 2, m = three ? view.d * 2 * Math.tan(17 * Math.PI / 180) / innerHeight * 1.2 * U : 1 / V.s, at = (a, b) => three ? project(me.x + (k * a + s * b) * m, y, me.z + (-s * a + k * b) * m, o) : (o[0] = X(me.x + (k * a + s * b) * m), o[1] = Y(me.z + (-s * a + k * b) * m), o[2] = 1, o);
  if (three) { const q = time * .7 % 1; g.strokeStyle = `rgba(255,47,78,${(1 - q) * .9})`; g.lineWidth = 3; g.beginPath(); for (let i = 0; i <= 28; i++) { const a = i / 28 * 6.2832, r = 12 + q * 26; at(Math.cos(a) * r, Math.sin(a) * r); if (!o[2]) return; i ? g.lineTo(o[0], o[1]) : g.moveTo(o[0], o[1]); } g.stroke(); }
  g.fillStyle = '#fff'; g.strokeStyle = '#ff2f4e'; g.lineWidth = 4; g.beginPath(); NOSE.forEach(([a, b], i) => { at(a, b); i ? g.lineTo(o[0], o[1]) : g.moveTo(o[0], o[1]); }); g.closePath(); g.stroke(); g.fill();
}
function flat(g, d, w, h) {
  g.fillStyle = '#0e2c5c'; g.fillRect(0, 0, w, h); const S = V.s * d; g.setTransform(S, 0, 0, S, w / 2 - V.x * S, h / 2 - V.z * S); g.imageSmoothingQuality = 'high'; g.drawImage(mapImg, -HALF, -HALF, SIZE, SIZE);
  g.strokeStyle = 'rgba(140,190,255,.12)'; g.lineWidth = 1 / S; for (let i = -4000; i <= 4000; i += 400) { g.beginPath(); g.moveTo(i, -4000); g.lineTo(i, 4000); g.moveTo(-4000, i); g.lineTo(4000, i); g.stroke(); } g.lineJoin = g.lineCap = 'round'; const lw = Math.max(13, 2.6 / V.s); g.strokeStyle = 'rgba(10,12,20,.75)'; g.lineWidth = lw * 1.6; g.stroke(roadPath); g.strokeStyle = '#f0ede2'; g.lineWidth = lw; g.stroke(roadPath); g.strokeStyle = '#d8b27a'; g.lineWidth = lw * .7; g.setLineDash([24, 18]); g.stroke(thinPath); g.setLineDash([]); if (gps.p2) { g.strokeStyle = '#38d6ff'; g.lineWidth = lw * 1.25; g.stroke(gps.p2); }
}
// Once per picture while the map is open
export function mapTick(dt) {
  if (!big.open) return; const k = n => keys[n] ? 1 : 0, ax = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'), az = k('KeyS') + k('ArrowDown') - k('KeyW') - k('ArrowUp'), tw = k('KeyE') - k('KeyQ'), zm = k('Minus') + k('NumpadSubtract') - k('Equal') - k('NumpadAdd'); let moved = ax || az || tw || zm;
  if (three) { if (moved) { const s = Math.sin(goal.yaw), c = Math.cos(goal.yaw), v = goal.d * .75 * dt; goal.x += (c * ax + s * az) * v; goal.z += (-s * ax + c * az) * v; goal.yaw += tw * dt * 1.5; goal.d *= Math.exp(zm * dt * 1.6); } draw(dt); }
  else if (moved) { V.x = clamp(V.x + ax * 700 * dt / V.s, -HALF, HALF); V.z = clamp(V.z + az * 700 * dt / V.s, -HALF, HALF); V.s = clamp(V.s * Math.exp(-zm * dt * 1.6), .1, 1.6); draw(dt); }
}

/* ---------- mouse and touch ---------- */
const fingers = new Map(); let drag = null, two = null;
function choose(px, py) {
  let b = null, bd = 24; for (const p of PL) { spot(p); if (!o[2]) continue; const y = o[1] - (three ? STEM : 0), e = Math.min(Math.hypot(o[0] - px, y - py), three ? Math.hypot(o[0] - px, o[1] - py) + 9 : 99); if (e < bd) { bd = e; b = p; } }
  if (!b) { const q = three ? pick(px, py) : { x: V.x + (px - innerWidth / 2) / V.s, z: V.z + (py - innerHeight / 2) / V.s }; if (!q || Math.abs(q.x) > HALF * 1.2 || Math.abs(q.z) > HALF * 1.2) return; b = { ...q, y: up(q.x, q.z), name: 'Custom route', sub: 'Follow the blue line' }; }
  sel = b; side(); if (!three) draw(0);
}
function zoom(k, px = innerWidth / 2, py = innerHeight / 2) {
  if (three) { const d = goal.d; goal.d = d * k; limit(); const r = goal.d / d, q = r < 1 && pick(px, py); if (q) { goal.x = q.x + (goal.x - q.x) * r; goal.z = q.z + (goal.z - q.z) * r; } return; }
  const x = V.x + (px - innerWidth / 2) / V.s, z = V.z + (py - innerHeight / 2) / V.s; V.s = clamp(V.s / k, .1, 1.6); V.x = x - (px - innerWidth / 2) / V.s; V.z = z - (py - innerHeight / 2) / V.s; draw(0);
}
const grip = (x, y, turn) => { view.held = true; drag = { x, y, turn, moved: 0, vx: V.x, vz: V.z, y0: view.y, at: three && !turn ? plane(x, y, view.y) : null, yaw: goal.yaw, pit: goal.pit }; };
const pair = () => { const [a, b] = [...fingers.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, l: Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])), a: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
{ const c = $('bm');
  c.addEventListener('contextmenu', e => e.preventDefault());
  c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 2) { two = { ...pair(), d: goal.d, yaw: goal.yaw, pit: goal.pit, s: V.s, vx: V.x, vz: V.z }; drag = null; } else if (fingers.size === 1) { two = null; grip(e.clientX, e.clientY, three && (e.button === 2 || e.button === 1 || e.shiftKey || e.ctrlKey)); } });
  c.addEventListener('pointermove', e => { if (!fingers.has(e.pointerId)) return; fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (two && fingers.size === 2) { const q = pair(); if (three) { let t = q.a - two.a; t = Math.atan2(Math.sin(t), Math.cos(t)); goal.yaw = two.yaw + t; goal.d = two.d * two.l / q.l; goal.pit = two.pit + (q.y - two.y) * .005; } else { V.s = clamp(two.s * q.l / two.l, .1, 1.6); V.x = clamp(two.vx - (q.x - two.x) / V.s, -HALF, HALF); V.z = clamp(two.vz - (q.y - two.y) / V.s, -HALF, HALF); draw(0); } return; }
    if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > 5) drag.moved = 1; if (!drag.moved) return;
    if (!three) { V.x = clamp(drag.vx - dx / V.s, -HALF, HALF); V.z = clamp(drag.vz - dy / V.s, -HALF, HALF); draw(0); } else if (drag.turn) { goal.yaw = drag.yaw - dx * .006; goal.pit = drag.pit + dy * .005; } else { const q = drag.at && plane(e.clientX, e.clientY, drag.y0); if (q) { goal.x = view.x + drag.at.x - q.x; goal.z = view.z + drag.at.z - q.z; } } });
  const end = e => { if (!fingers.delete(e.pointerId)) return; if (e.type === 'pointerup' && drag && !drag.moved && !drag.turn && !two) choose(e.clientX, e.clientY); drag = null; view.held = false; if (!fingers.size) two = null; else if (two && fingers.size === 1) { const [p] = fingers.values(); grip(p[0], p[1], false); drag.moved = 1; } };
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
  c.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(clamp(e.deltaY * (e.deltaMode === 1 ? 32 : 1), -240, 240) * .0014), e.clientX, e.clientY); }, { passive: false });
  $('bm-side').addEventListener('click', e => { const a = e.target.dataset?.a; if (a) onPick(a, sel); });
  $('bm-tools').addEventListener('click', e => { const m = e.target.closest('button')?.dataset.m; if (m === 'in') zoom(.62); if (m === 'out') zoom(1 / .62); if (m === 'north') { goal.yaw = Math.round(goal.yaw / 6.2831853) * 6.2831853; if (Math.abs(view.yaw - goal.yaw) < .02) Object.assign(goal, whole()); } if (m === 'mode') { save.set.map3 = !three; persist(); mode(!three); side(); draw(0); } });
  addEventListener('resize', () => { if (big.open && !three) draw(0); }); }
