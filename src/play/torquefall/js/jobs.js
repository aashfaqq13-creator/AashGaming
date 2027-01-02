// Jobs: taxi rides, bus lines and parcels. Passengers are real people who wait, walk to the door, talk to you and rate the ride
import { clamp, lerp, smooth, damp, angDiff } from './util.js';
import { SPOTS, LINES, STOPS, EAST, WEST } from './map.js';
import { roadById, nearestOn, roadAt, ground } from './world.js';
import { routeVia } from './roadnet.js';
import { guest, guestTo, guestGone, guests } from './life.js';
import { stopSpot } from './outer.js';
import { makeBeacon } from './fx.js';
import { job as sign } from './bus.js';
import { save, persist } from './state.js';
import { $, esc, toast, gps } from './hud.js';
import { fx as snd } from './audio.js';
import { GEST } from './people.js';

// on: '' or taxi, bus, van. car: a car that belongs to the job. phase: what is going on right now
export const job = { on: '', phase: '', car: null, t: 0, offer: null, ride: null, line: null, at: null, earned: 0, n: 0, say: '', sayT: 0, stars: 5, streak: 0 };
export const calls = { route: null, reward: null, setCar: null, fade: null, place: null, units: v => Math.round(v * 3.6) + ' km/h' }; // main.js fills these in
const num = n => Math.round(n).toLocaleString('en'), km = m => save.set.units === 'mph' ? (m / 1609.3).toFixed(1) + ' mi' : m < 950 ? Math.round(m / 50) * 50 + ' m' : (m / 1000).toFixed(1) + ' km', clock = s => (s < 0 ? '-' : '') + Math.floor(Math.abs(s) / 60) + ':' + String(Math.floor(Math.abs(s) % 60)).padStart(2, '0'), pick = L => L[Math.floor(Math.random() * L.length)];
const rec = k => { const j = save.jobs ||= {}; return j[k] ||= { n: 0, cr: 0, stars: 0, best: 0 }; };
export const stats = k => rec(k), average = k => { const r = rec(k); return r.n ? r.stars / r.n : 0; };

/* ---------- places ---------- */
// Somewhere beside a road: the kerb on the left of the way you will be driving
const spots = SPOTS.map(([name, r, x, z]) => ({ name, r, x, z })); let ready = false;
function prepare() { if (ready) return; ready = true; for (const s of spots) { const R = roadById[s.r], k = nearestOn(R, s.x, s.z), city = R.kind === 'city' || R.id === 'cA' || R.id === 'cB'; s.R = R; s.k = k; s.side = (k * 7) % 2 ? 1 : -1; const at = o => [R.x[k] - R.tz[k] * s.side * o, R.z[k] + R.tx[k] * s.side * o]; [s.px, s.pz] = at(R.hw + (city ? 1.2 : 1.9)); [s.qx, s.qz] = at(R.hw + 9); [s.lx, s.lz] = at(R.hw * .55); s.y = R.y[k]; } }
const away = (s, c) => Math.hypot(s.lx - c.x, s.lz - c.z), same = (a, x) => EAST(a) === EAST(x) && WEST(a) === WEST(x); // on the same island group
const length = (ax, az, bx, bz) => { try { return routeVia([[ax, az], [bx, bz]], { line: false, step: 12 }).len; } catch (e) { return Math.hypot(ax - bx, az - bz) * 1.5; } };

/* ---------- the marker on the road ---------- */
let beam = null; const COLOR = { taxi: '#ffd23f', bus: '#38d6ff', van: '#ff9a3c' };
function mark(x, z, y, color) { if (!beam) beam = makeBeacon(0, -50, 0, color, 13, 34); beam.material.uniforms.c.value.set(color); beam.position.set(x, y - .3, z); beam.visible = true; } const unmark = () => { if (beam) beam.visible = false; };

/* ---------- passengers ---------- */
const NAMES = ['Maya', 'Leo', 'Nina', 'Oscar', 'Ruby', 'Theo', 'Ivy', 'Max', 'Zoe', 'Finn', 'Lily', 'Sam', 'Ella', 'Noah', 'Ada', 'Hugo', 'Mila', 'Ben', 'Cleo', 'Jude'];
const MOODS = {
  rush: { tag: 'In a hurry', tip: 'Be quick. The clock is running', hi: ['I am so late. Please hurry!', 'Quick, my ferry leaves soon!', 'Step on it!'], good: ['We might just make it!', 'Yes! Keep going!'], bad: ['Mind the car!', 'Fast, not crashed!'], bye: ['Right on time. Thank you!', 'You saved my day!'], sad: ['I missed it. Oh well.'] },
  calm: { tag: 'Nervous passenger', tip: 'Drive gently and do not hit anything', hi: ['Hello. Not too fast, please.', 'I get car sick. Gently, please.', 'Slow is fine with me.'], good: ['This is lovely.', 'Nice and smooth.'], bad: ['Aah! Careful!', 'Please slow down!', 'My stomach...'], bye: ['So relaxing. Thank you!', 'The best driver on the islands.'], sad: ['I think I will walk home.'] },
  thrill: { tag: 'Thrill seeker', tip: 'Drift, jump and drive fast. They hate being bored', hi: ['Show me what this thing can do!', 'Make it exciting!', 'I want to feel the corners!'], good: ['WOOO!', 'Again! Again!', 'Ha! That was brilliant!'], bad: ['Is that all?', 'My grandma drives faster.'], bye: ['That was insane! Thank you!', 'I am telling everyone!'], sad: ['A bit boring, to be honest.'] },
  chat: { tag: 'Happy traveller', tip: 'Just get them there in one piece', hi: ['Hi! Lovely day for a drive.', 'Wow, what a car!', 'First time in a car like this!'], good: ['Look at that view!', 'I love these islands.'], bad: ['Oh! That was close.', 'Ouch!'], bye: ['Thanks, that was fun!', 'See you again!'], sad: ['That was... something.'] },
};
const say = (s, t = 4.5) => { job.say = s; job.sayT = t; };
const door = (c, side, along) => { const s = Math.sin(c.yaw), q = Math.cos(c.yaw); return [c.x + q * side + s * along, c.z - s * side + q * along]; }; // side: metres to the left

/* ---------- starting and stopping ---------- */
export async function start(kind, arg) {
  if (job.on) await quit(true); prepare(); Object.assign(job, { on: kind, phase: 'wait', t: 1.6, offer: null, ride: null, line: null, at: null, earned: 0, n: 0, say: '', stars: 5, streak: 0, car: null, done: false });
  if (kind === 'bus') return startBus(LINES.find(l => l.id === arg) || LINES[0]); toast(kind === 'taxi' ? 'Taxi shift started' : 'Parcel shift started', kind === 'taxi' ? 'Ride requests will come in as you drive' : 'Collect the parcels, then deliver them before time runs out', 'gold', 3800);
}
export async function quit(quiet) {
  if (!job.on) return; const k = job.on, own = job.car, c = job.earned; for (const g of guests.slice()) guestGone(g); unmark(); Object.assign(job, { on: '', phase: '', offer: null, ride: null, line: null, at: null }); calls.route(null); draw(); if (own) { job.car = null; await calls.setCar(save.car); } if (!quiet) toast('Shift over', c ? 'You earned ' + num(c) + ' CR' : 'Come back any time', c ? 'gold' : '', 3600); persist(); return k; }
function pay(cr, xp, k, stars) { job.earned += cr; job.n++; const r = rec(k); r.n++; r.cr += cr; r.stars += stars; calls.reward(cr, xp); }

/* ---------- taxi ---------- */
function offer(c) { // somebody not too far away wants to go somewhere worth the drive
  const near = spots.filter(s => same(s.x, c.x)).map(s => [away(s, c), s]).filter(([d]) => d > 90 && d < 2600).sort((a, b) => a[0] - b[0]).slice(0, 7), from = near.length ? pick(near)[1] : spots.slice().sort((a, b) => away(a, c) - away(b, c))[1]; const far = spots.filter(s => { const d = Math.hypot(s.x - from.x, s.z - from.z); return s !== from && d > 700 && d < (Math.random() < .25 ? 9000 : 3300) && (same(s.x, from.x) || Math.random() < .5); }), to = pick(far.length ? far : spots.filter(s => s !== from));
  const len = length(from.lx, from.lz, to.lx, to.lz), mood = pick(['rush', 'calm', 'thrill', 'chat', 'chat']); return { from, to, len, mood, name: pick(NAMES), fare: Math.round((650 + len * 1.2) / 10) * 10, t: 15 }; }
export function accept() { const o = job.offer; if (!o || job.phase !== 'offer') return; job.offer = null; job.ride = { ...o, time: o.len / (o.mood === 'rush' ? 25 : 17) + 20, r: o.mood === 'thrill' ? 3.4 : 5, knocks: 0, g: null }; job.phase = 'pickup'; job.t = 0; snd.star(1); mark(o.from.lx, o.from.lz, o.from.y, COLOR.taxi); calls.route({ x: o.from.lx, z: o.from.lz }); say(''); draw(); }
function taxi(dt, c) {
  const R = job.ride; if (job.phase === 'wait') { if ((job.t -= dt) <= 0) { job.offer = offer(c); job.phase = 'offer'; snd.bell(); draw(); } return; }
  if (job.phase === 'offer') { if ((job.offer.t -= dt) <= 0) { job.offer = null; job.phase = 'wait'; job.t = 5; draw(); } return; }
  const near = s => Math.hypot(s.lx - c.x, s.lz - c.z), fits = !c.spec.bus;
  if (job.phase === 'pickup') { const s = R.from, d = near(s); job.t += dt; if (!R.g && d < 230) { R.g = guest(s.px, s.pz, Math.atan2(c.x - s.px, c.z - s.pz)); } const g = R.g; if (g) { g.face = Math.atan2(c.x - g.x, c.z - g.z); g.want = d < 70 && c.speed > 1 ? GEST.wave : 0; if (d < 9 && c.speed < 1.1 && fits) { const side = (g.x - c.x) * Math.cos(c.yaw) - (g.z - c.z) * Math.sin(c.yaw) < 0 ? -1 : 1, [x, z] = door(c, side * (c.hw + .55), -.25); /* the door on their side */ if (guestTo(g, x, z, 1.9, dt) < .6) { guestGone(g); R.g = null; snd.door(); job.phase = 'ride'; job.t = 0; R.left = R.time; say(pick(MOODS[R.mood].hi), 5); mark(R.to.lx, R.to.lz, R.to.y, COLOR.taxi); calls.route({ x: R.to.lx, z: R.to.lz }); } } else guestTo(g, s.px, s.pz, 1.5, dt); } if (d < 9 && !fits && !job.tip) { job.tip = 1; toast('Take a car for taxi rides', 'Change it in the menu, under Garage'); } return; }
  if (job.phase === 'ride') { const s = R.to, d = near(s), M = MOODS[R.mood]; R.left -= dt; job.t += dt; const v = c.speed * 3.6, side = Math.hypot(c.axS || 0, c.ayS || 0); if (R.mood === 'calm') { if (side > 7.5) R.r -= (side - 7.5) * .016 * dt; if (v > 180) R.r -= .05 * dt; if (side > 10 && job.sayT < 1) say(pick(M.bad), 3); } if (R.mood === 'thrill') { R.r -= .012 * dt; if (v > 170) R.r += .022 * dt; if (c.on > 1 && c.speed > 9 && Math.abs(c.beta || 0) > .24) { R.r += .2 * dt; if (job.sayT <= 0) say(pick(M.good), 3); } } if (R.mood === 'rush' && R.left < 0) R.r -= .03 * dt; else if (R.mood !== 'thrill' && c.speed > 6 && side < 6) R.r += .014 * dt; /* smooth driving slowly wins them back */ R.r = clamp(R.r, .6, 5); if (job.sayT <= 0 && job.t > 14 && Math.random() < dt * .05 && R.r > 3.6) say(pick(M.good), 4);
    if (d < 10 && c.speed < 1) { snd.door(); const side = (s.px - c.x) * Math.cos(c.yaw) - (s.pz - c.z) * Math.sin(c.yaw) < 0 ? -1 : 1, g = guest(...door(c, side * (c.hw + .6), -.25), c.yaw); g.free = { x: s.px, z: s.pz, x2: s.qx, z2: s.qz, t: 0 }; const stars = clamp(Math.round(R.r), 1, 5), tip = [0, 0, 0, .1, .25, .5][stars], ok = R.mood !== 'rush' || R.left >= 0; job.streak = stars === 5 ? job.streak + 1 : 0; const k = Math.min(job.streak, 10) * .05, sum = Math.round(R.fare * (1 + tip + k) * (ok ? 1 : .7) / 10) * 10; pay(sum, sum * .3, 'taxi', stars); const rc = rec('taxi'); rc.best = Math.max(rc.best, job.streak); toast('★'.repeat(stars) + '☆'.repeat(5 - stars) + '  +' + num(sum) + ' CR', R.name + ': ' + pick(stars > 3 ? M.bye : M.sad) + (job.streak > 1 ? ' ' + job.streak + ' perfect rides in a row' : ''), stars > 3 ? 'gold' : '', 5200); stars > 3 ? snd.win() : snd.bank(); job.ride = null; unmark(); calls.route(null); job.phase = 'wait'; job.t = 6; say(''); draw(); } }
}

/* ---------- parcels ---------- */
function load(c) { const near = spots.filter(s => same(s.x, c.x) && !['dirt', 'pass'].includes(s.R.kind)).map(s => [away(s, c), s]).filter(([d]) => d > 150).sort((a, b) => a[0] - b[0]), from = pick(near.slice(0, 4))[1], L = [], pool = spots.filter(s => s !== from && same(s.x, from.x) && Math.hypot(s.x - from.x, s.z - from.z) > 350); let at = from; while (L.length < 3 && pool.length) { const c3 = pool.sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z)).slice(0, 4), s = pick(c3); pool.splice(pool.indexOf(s), 1); L.push(s); at = s; }
  let len = 0, x = from.lx, z = from.lz; const legs = L.map(s => { const l = length(x, z, s.lx, s.lz); x = s.lx; z = s.lz; len += l; return l; }); return { from, L, legs, len, i: -1, hp: 100, left: 0, sum: 0, late: 0 }; }
function van(dt, c) {
  if (job.phase === 'wait') { if ((job.t -= dt) <= 0) { const R = job.ride = load(c); job.phase = 'collect'; snd.bell(); mark(R.from.lx, R.from.lz, R.from.y, COLOR.van); calls.route({ x: R.from.lx, z: R.from.lz }); draw(); } return; }
  const R = job.ride, s = job.phase === 'collect' ? R.from : R.L[R.i]; if (job.phase === 'deliver') R.left -= dt; if (Math.hypot(s.lx - c.x, s.lz - c.z) > Math.max(8, c.hl + 4) || c.speed > 17) return;
  const next = () => { const n = R.L[R.i]; mark(n.lx, n.lz, n.y, COLOR.van); calls.route({ x: n.lx, z: n.lz }); };
  if (job.phase === 'collect') { job.phase = 'deliver'; R.i = 0; R.left = R.legs[0] / 24 + 16; snd.parcel(); toast('Three parcels on board', 'Glass inside. Do not crash', 'gold'); next(); draw(); return; }
  const late = R.left < 0, cr = Math.round((550 + R.legs[R.i] * 1.1 + (late ? 0 : R.left * 9)) * (.35 + .65 * R.hp / 100) * (late ? .6 : 1) / 10) * 10; R.sum += cr; if (late) R.late++; snd.parcel(); calls.reward(cr, cr * .3); job.earned += cr; R.i++;
  if (R.i < R.L.length) { toast('Parcel ' + R.i + ' of 3 delivered', '+' + num(cr) + ' CR' + (late ? '. Late' : ''), 'good', 2600); R.left = Math.max(0, R.left) * .5 + R.legs[R.i] / 24 + 14; next(); } else { const stars = clamp(5 - R.late - Math.round((100 - R.hp) / 22), 1, 5); const bonus = stars === 5 ? 1500 : 0; pay(bonus, bonus * .3, 'van', stars); rec('van').cr += R.sum; toast('★'.repeat(stars) + '☆'.repeat(5 - stars) + '  All delivered', 'Parcels ' + Math.round(R.hp) + '% fine. +' + num(R.sum + bonus) + ' CR in all', 'gold', 5200); snd.win(); job.ride = null; unmark(); calls.route(null); job.phase = 'wait'; job.t = 7; } draw(); }

/* ---------- buses ---------- */
async function startBus(L) {
  const stops = L.stops.map(id => ({ s: STOPS.find(q => q.id === id) })); stops.forEach(o => Object.assign(o, stopSpot(o.s))); const legs = stops.map((o, i) => i ? length(...stops[i - 1].lane, ...o.lane) : 0); job.line = { L, stops, legs, i: 0, riders: 0, carried: 0, comfort: 100, left: 40, late: 0, people: [], off: 0, on: 0, sum: 0 }; job.phase = 'busy'; job.car = 'citybus';
  await calls.fade(true); sign.line = [L.id, stops[stops.length - 1].s.name.toUpperCase()]; await calls.setCar('citybus'); sign.line = null; const a = stops[0], R = a.R, back = Math.round(34 / R.step) * (a.s.d > 0 ? -1 : 1); let k = R.closed ? R.w_(a.k + back) : clamp(a.k + back, 3, R.n - 4); const o = R.hw - 2; calls.place(R.x[k] - R.tz[k] * a.side * o, R.z[k] + R.tx[k] * a.side * o, Math.atan2(R.tx[k] * a.s.d, R.tz[k] * a.s.d)); job.phase = 'drive'; aim(); await calls.fade(false); toast('Line ' + L.id + ': ' + L.name, 'Stop inside the yellow box at every stop', 'gold', 4600); draw(); }
function aim() { const B = job.line, o = B.stops[B.i]; mark(...o.lane, o.y, B.L.color); calls.route({ x: o.lane[0], z: o.lane[1] }); queue(o); }
function queue(o) { o.out = o.out || (o.n = B0(job.line) ? 2 + Math.floor(Math.random() * 5) : 0); } const B0 = B => B.i < B.stops.length - 1;
function bus(dt, c) {
  const B = job.line; if (!B || job.phase === 'busy') return; const o = B.stops[B.i], d = Math.hypot(o.lane[0] - c.x, o.lane[1] - c.z), fx = Math.sin(o.yaw), fz = Math.cos(o.yaw), along = (c.x - o.lane[0]) * fx + (c.z - o.lane[1]) * fz, lat = Math.abs((c.x - o.lane[0]) * fz - (c.z - o.lane[1]) * fx); B.left -= dt; const g = Math.hypot(c.axS || 0, c.ayS || 0); if (job.phase === 'drive' && B.riders) B.comfort = Math.min(100, B.comfort + (g < 2.6 && c.speed > 4 ? .5 * dt : 0)); if (g > 5.2 && job.phase === 'drive') { B.comfort = Math.max(0, B.comfort - (g - 5.2) * dt * 1.5); if (g > 7 && job.sayT <= 0 && B.riders) say(pick(['Hold on tight!', 'Easy, driver!', 'My shopping!']), 3); }
  if (!o.made && d < 170) { o.made = 1; const n = Math.min(o.n || 0, 7); for (let i = 0; i < n; i++) { const a = 2.6 - i * 1.15, w = 1.5 + (i % 2) * .5, [x, z] = o.at(o.R.hw + w), p = guest(x + fx * a, z + fz * a, Math.atan2(o.lane[0] - x, o.lane[1] - z) + (Math.random() - .5) * .7); p.home = [x + fx * a, z + fz * a]; B.people.push(p); } }
  if (job.phase === 'drive') { for (const p of B.people) { if (!p.free) { p.face = d < 60 ? Math.atan2(c.x - p.x, c.z - p.z) : null; guestTo(p, ...p.home, 1, dt); } } if (d < 7 && Math.abs(along) < 5.4 && lat < 2.6 && c.speed < .45 && Math.cos(c.yaw - o.yaw) > .8) { job.phase = 'doors'; job.t = 0; snd.doors(); const late = B.i && B.left < -4; if (late) B.late++; B.off = B0(B) ? Math.min(B.riders, Math.round(B.riders * (.2 + Math.random() * .4))) : B.riders; B.outT = .5; B.note = B.i ? late ? 'Late by ' + clock(-B.left) : 'On time' : 'Boarding'; draw(); } return; }
  if (job.phase === 'doors') { job.t += dt; const dr = door(c, c.hw + .45, c.hl - 1.9); if (c.speed > 1.3) { job.phase = 'drive'; snd.doors(); say('Wait! The doors are open!', 3); B.comfort -= 4; return; }
    if (B.off > 0 && (B.outT -= dt) <= 0) { B.outT = .85; B.off--; B.riders--; const p = guest(...door(c, c.hw + .5, c.hl - 1.9 - (B.off % 2) * 3.4), c.yaw + Math.PI / 2), [x, z] = o.at(o.R.hw + 2.4), e = Math.random() < .5 ? 1 : -1; p.free = { x: x + fx * e * 3, z: z + fz * e * 3, x2: x + fx * e * 26, z2: z + fz * e * 26, t: 0 }; }
    let wait = 0; for (const p of B.people.slice()) { if (p.free) continue; wait++; if (B.off > 1) continue; if (wait > 2) { continue; } p.want = 0; if (guestTo(p, ...dr, 1.7, dt) < .5) { guestGone(p); B.people.splice(B.people.indexOf(p), 1); B.riders++; B.carried++; const t = 45 + Math.round(B.L.pay / 220); B.sum += t; snd.ticket(); } } if (job.t > 24) for (const p of B.people.slice()) if (!p.free) { guestGone(p); B.people.splice(B.people.indexOf(p), 1); B.riders++; B.carried++; wait = 0; }
    if (!wait && B.off <= 0 && job.t > 2) { snd.doors(); B.i++; if (B.i >= B.stops.length) return finish(); B.left = Math.max(B.left, 0) * .3 + B.legs[B.i] / 13.5 + 12; job.phase = 'drive'; aim(); say('Next stop: ' + B.stops[B.i].s.name, 4); draw(); } }
}
async function finish() { const B = job.line, stars = clamp(Math.round(5 - B.late * .7 - (100 - B.comfort) / 24), 1, 5), cr = Math.round((B.L.pay * (.4 + .6 * B.comfort / 100) * (1 - Math.min(.4, B.late * .1)) + B.sum) / 10) * 10; job.phase = 'busy'; pay(cr, cr * .3, 'bus', stars); unmark(); calls.route(null); snd.win(); toast('★'.repeat(stars) + '☆'.repeat(5 - stars) + '  Line ' + B.L.id + ' finished', B.carried + ' passengers, comfort ' + Math.round(B.comfort) + '%. +' + num(cr) + ' CR', 'gold', 6000); const done = job.line; setTimeout(async () => { if (job.line !== done) return; await calls.fade(true); await quit(true); await calls.fade(false); }, 3600); draw(); }

/* ---------- things that happen while you drive ---------- */
let sore = 0, soreK = 0; export function knock(v) { if (!job.on || v < 2.5) return; const k = smooth(2, 15, v); if (sore > 0 && k <= soreK + .15) return; sore = 1.2; soreK = k; /* one crash counts once, however long the cars keep touching */ if (job.ride?.r && job.phase === 'ride') { const M = MOODS[job.ride.mood]; job.ride.r = Math.max(.6, job.ride.r - (job.ride.mood === 'thrill' ? .7 : 1.5) * k - .12); if (job.sayT < 2) say(pick(job.ride.mood === 'thrill' ? ['Whoa! Careful!', 'Ouch!'] : M.bad), 3); } if (job.on === 'van' && job.phase === 'deliver') { job.ride.hp = Math.max(0, job.ride.hp - 5 - 30 * k); snd.glass(k); } if (job.line) { job.line.comfort = Math.max(0, job.line.comfort - 4 - 16 * k); if (job.sayT < 1) say(pick(['Hey!', 'What was that?', 'Careful!']), 2.5); } }
export function skill(name) { const R = job.ride; if (job.phase !== 'ride') return; if (R.mood === 'thrill') { R.r = Math.min(5, R.r + .28); if (job.sayT < 1.5) say(pick(MOODS.thrill.good), 3); } else if (R.mood === 'calm') R.r = Math.max(.6, R.r - .12); }
export function chased() { if (job.phase === 'ride') { say(pick(['Is that the police?!', 'What did you do?!']), 4); if (job.ride.mood !== 'thrill') job.ride.r -= .6; } else if (job.line) say('Driver! The police!', 4); }
export function update(dt, c) {
  for (const g of guests.slice()) if (g.free) { const f = g.free; f.t += dt; const to = f.on ? [f.x2, f.z2] : [f.x, f.z]; if (guestTo(g, ...to, 1.4, dt) < .7) { if (f.on) f.t = 99; f.on = 1; } if (f.t > 26 || f.t > 5 && Math.hypot(g.x - c.x, g.z - c.z) > 90) { guestGone(g); const B = job.line; if (B && B.people.includes(g)) B.people.splice(B.people.indexOf(g), 1); } }
  if (!job.on) return; sore -= dt; job.sayT = Math.max(0, job.sayT - dt); if (beam?.visible && !gps.path && Math.hypot(beam.position.x - c.x, beam.position.z - c.z) > 150 && (againT -= dt) <= 0) { againT = 4; calls.route({ x: beam.position.x, z: beam.position.z }); } /* the way again, if you drove past */ if (job.on === 'taxi') taxi(dt, c); else if (job.on === 'van') van(dt, c); else bus(dt, c); if ((hudT -= dt) <= 0) { hudT = .25; draw(); }
}
export const busy = () => job.on && !['wait', 'offer', ''].includes(job.phase); // is somebody or something on board, or waiting for you?
export const act = () => { if (job.phase === 'offer') { accept(); return true; } return false; };
export function dots(out) { if (beam?.visible) out.push([beam.position.x, beam.position.z, COLOR[job.on] || '#fff', 15, 1]); }

/* ---------- the panel ---------- */
let hudT = 0, againT = 0, last = ''; const starRow = r => `<div class="jst">${[1, 2, 3, 4, 5].map(i => `<i style="--f:${clamp(r - i + 1, 0, 1) * 100}%">★</i>`).join('')}</div>`, bar = (f, c) => `<div class="jbar"><i style="width:${clamp(f, 0, 1) * 100}%;background:${c}"></i></div>`;
const left = () => gps.path ? km(Math.max(0, (gps.path.n - gps.i) * gps.path.step)) : '';
function draw() {
  const e = $('job'); let h = ''; if (job.on) { const R = job.ride, B = job.line, col = job.on === 'bus' && B ? B.L.color : COLOR[job.on];
    if (job.phase === 'offer') { const o = job.offer; h = `<b class="jt">Ride request</b><h4>${esc(o.name)}<small>${MOODS[o.mood].tag}</small></h4><p>${esc(o.from.name)} <em>to</em> ${esc(o.to.name)}</p><p class="jr"><span>${km(o.len)}</span><span class="cr">${num(o.fare)} CR</span></p>${bar(o.t / 15, col)}<button data-j="yes"><kbd>F</kbd>Accept</button>`; }
    else if (job.phase === 'pickup') h = `<b class="jt">Pick up</b><h4>${esc(R.name)}<small>${esc(R.from.name)}</small></h4><p>${left() ? left() + ' away. ' : ''}Stop next to them</p>`;
    else if (job.phase === 'ride') h = `<b class="jt">Taxi</b><h4>${esc(R.to.name)}<small>${left()}${R.mood === 'rush' ? ', <span class="' + (R.left < 12 ? 'low' : '') + '">' + clock(R.left) + '</span>' : ''}</small></h4>${starRow(R.r)}<p>${MOODS[R.mood].tip}</p>`;
    else if (job.phase === 'collect') h = `<b class="jt">Parcels</b><h4>${esc(R.from.name)}<small>${left()}</small></h4><p>Drive through the light to load up</p>`;
    else if (job.phase === 'deliver') h = `<b class="jt">Parcel ${R.i + 1} of 3</b><h4>${esc(R.L[R.i].name)}<small>${left()}, <span class="${R.left < 12 ? 'low' : ''}">${clock(R.left)}</span></small></h4><p class="jr"><span>Condition</span><span>${Math.round(R.hp)}%</span></p>${bar(R.hp / 100, R.hp > 60 ? '#5be584' : R.hp > 30 ? '#ffd23f' : '#ff2f4e')}`;
    else if (job.on === 'bus' && B) { const o = B.stops[Math.min(B.i, B.stops.length - 1)], doors = job.phase === 'doors'; h = `<b class="jt" style="background:${col}">Line ${B.L.id}</b><h4>${esc(o.s.name)}<small>${doors ? 'Doors open, wait' : left() + (B.i ? ', <span class="' + (B.left < 0 ? 'low' : '') + '">' + (B.left < 0 ? 'late ' : '') + clock(Math.abs(B.left)) + '</span>' : '')}</small></h4><p class="jr"><span>Stop ${Math.min(B.i + 1, B.stops.length)} of ${B.stops.length}</span><span>${B.riders} on board</span></p><p class="jr"><span>Comfort</span><span>${Math.round(B.comfort)}%</span></p>${bar(B.comfort / 100, B.comfort > 60 ? '#5be584' : B.comfort > 30 ? '#ffd23f' : '#ff2f4e')}`; }
    else h = `<b class="jt">${job.on === 'taxi' ? 'Taxi' : job.on === 'van' ? 'Parcels' : 'Bus'}</b><p>${job.on === 'taxi' ? 'Waiting for a ride request' : 'Getting the next job'}</p>`;
    if (job.sayT > 0 && job.say) h += `<p class="jsay">${esc(job.say)}</p>`; h = `<div style="--c:${col}">${h}</div>`; }
  if (h === last) return; last = h; e.innerHTML = h; e.hidden = !h; }
$('job').addEventListener('click', e => { if (e.target.closest('[data-j]')) accept(); });
export { LINES };
