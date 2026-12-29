// The safe houses: drive in and the police lose you. Sleep, change cars, repair, and drive out again
import * as T from 'three';
import { clamp, lerp, smooth } from './util.js';
import { HOMES } from './map.js';
import { scene, camera, look, patch } from './gfx.js';
import { treesNear, dropTree } from './flora.js';
import { fx as snd } from './audio.js';
import { W, D, H, DU, DW, DH, furnish } from './den.js';
import { loadModel } from './cars.js';

const spot = (q, u, v) => { const c = Math.cos(q.ry), s = Math.sin(q.ry); return [q.x + u * c + v * s, q.z - u * s + v * c]; };
const local = (q, x, z) => { const dx = x - q.x, dz = z - q.z, c = Math.cos(q.ry), s = Math.sin(q.ry); return [dx * c - dz * s, dx * s + dz * c]; };
export const inHome = (x, z) => { for (const q of HOMES) { if (Math.abs(x - q.x) + Math.abs(z - q.z) > 30) continue; const [u, v] = local(q, x, z); if (Math.abs(u) < W && Math.abs(v) < D) return q; } return null; };
export const nearestHome = (x, z) => HOMES.slice().sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
export const outside = q => [...spot(q, DU, D + 7.5), q.ry]; // in front of the door, looking at the road
export const bay = (q, back) => [...spot(q, DU, -.5), q.ry + (back ? 0 : Math.PI)];
export const houseById = id => HOMES.find(q => q.id === id);

/* ---------- the building ---------- */
let paneGeo = null, paneMat = null; const doors = [], WOOD = ['#7a5234', '#8a6040', '#6b472c', '#94694a'];
export function safeHouses({ B, board, pools, lamp, addBox, tv }) {
  const near = []; for (const q of HOMES) {
    for (let v = -4; v <= 16; v += 5) for (const t of treesNear(...spot(q, 0, v), 13.5, near)) dropTree(t); // room for the house and a view of it
    const { y, ry } = q, box = (b, u, v, y0, w, h, d, col, o) => { const [x, z] = spot(q, u, v); b.box(x, y + y0, z, w, h, d, ry, col, o); }, cyl = (b, u, v, y0, r0, r1, h, col, n = 14) => { const [x, z] = spot(q, u, v); b.cyl(x, y + y0, z, r0, r1, h, col, n); }, line = (u0, v0, h0, u1, v1, h1, t, col) => { const a = spot(q, u0, v0), b = spot(q, u1, v1); B.led.beam([a[0], y + h0, a[1]], [b[0], y + h1, b[1]], t, col, t * .6); }, wall = (u, v, hw, hd) => addBox(...spot(q, u, v), hw, hd, ry, y + 7);
    // walls and roof. What you see inside is in den.js
    const PLASTER = '#d9d4c8', DARK = '#2b2f34', CONC = '#a9a59b', WIN = [2.77, 6.63, .92, 2.8]; for (const [u, v, w, d] of [[0, -D - .2, W * 2 + .8, .4], [-W - .2, 0, .4, D * 2 + .8], [W + .2, 0, .4, D * 2 + .8], [-6.4, D + .2, 1.6, .4], [1.335, D + .2, 2.87, .4], [7.12, D + .2, .98, .4]]) box(B.paint, u, v, -1, w, H + 1, d, w > d ? CONC : '#b9b4a9'); box(B.paint, DU, D + .2, DH, 5.7, H - DH, .4, CONC, { under: true }); box(B.paint, 4.7, D + .2, -1, 3.86, 1.92, .4, CONC); box(B.paint, 4.7, D + .2, WIN[3], 3.86, H - WIN[3], .4, CONC, { under: true });
    box(B.paint, 0, 0, H, W * 2 + 2, .42, D * 2 + 2, DARK, { under: true }); furnish({ B, q, spot, line, tv: (...a) => tv(q, ...a) });
    // light: a frame above the car, warm strips above the lounge
    for (const s of [-1, 1]) { line(DU + s * 2.1, -4.3, H - .08, DU + s * 2.1, 4.3, H - .08, .06, '#f2f6ff'); line(DU - 2.1, s * 4.3, H - .08, DU + 2.1, s * 4.3, H - .08, .06, '#f2f6ff'); } line(1.1, -D + .2, H - .1, W - .1, -D + .2, H - .1, .045, '#ff8a3c'); line(W - .14, -D + .1, H - .1, W - .14, D - .1, H - .1, .045, '#ff8a3c'); line(1.0, -6, .05, 1.0, 3.35, .05, .025, '#ff6a24');
    // upstairs: a white box on top with its own windows, and a terrace
    B.build.box(...(([x, z]) => [x, y + H + .42, z])(spot(q, 2.3, -.7)), 10.4, 3.1, 9.6, ry, '#ece7dc', { e: [6, -.63] }); box(B.paint, 2.3, -.7, H + 3.52, 11.8, .34, 11, DARK, { under: true }); box(B.paint, 2.3, -.7, H + 3.86, 10.6, .1, 9.8, '#6f726f'); line(-2.9, 4.72, H + 3.46, 7.5, 4.72, H + 3.46, .06, '#ffb066');
    for (let u = -7.9; u <= -3.3; u += .92) box(B.steel, u, D + .75, H + .42, .05, .95, .05, '#8d9499'); box(B.steel, -5.6, D + .75, H + 1.34, 4.75, .06, .07, '#8d9499'); for (let v = -6.6; v <= 6.9; v += .96) box(B.steel, -7.95, v, H + .42, .05, .95, .05, '#8d9499'); box(B.steel, -7.95, .1, H + 1.34, .07, .06, 13.4, '#8d9499'); box(B.paint, -5.4, 2.4, H + .42, 1.9, .42, .75, '#8a6040'); box(B.paint, -5.4, 1.2, H + .42, .8, .4, .8, '#5d646b');
    // the front: wooden slats, a wide window, a door, light on both sides of the garage
    for (let u = .06, i = 0; u < 7.4; u += .235, i++) { const win = u > 2.68 && u < 6.74, dr = u > .7 && u < 1.95; if (dr) continue; if (!win) box(B.paint, u, D + .47, 0, .15, H, .1, WOOD[i * 5 % 4]); else { box(B.paint, u, D + .47, 0, .15, .8, .1, WOOD[i * 5 % 4]); box(B.paint, u, D + .47, 2.85, .15, H - 2.85, .1, WOOD[i * 5 % 4]); } }
    for (let i = 0; i <= 3; i++) box(B.paint, 2.78 + i * 1.28, D + .34, .84, .07, 1.98, .16, DARK); for (const h of [.82, 2.78]) box(B.paint, 4.7, D + .4, h, 3.95, .07, .3, DARK, { under: true }); { const g = new T.Mesh(paneGeo ||= new T.PlaneGeometry(3.86, 1.94), paneMat ||= new T.MeshStandardMaterial({ color: 0, roughness: .04, metalness: 0, envMapIntensity: 1.5, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor })), [x, z] = spot(q, 4.7, D + .33); g.position.set(x, y + 1.83, z); g.rotation.y = ry; g.layers.set(1); scene.add(g); }
    box(B.paint, 1.32, D + .44, 0, 1.12, 2.35, .1, '#23272c'); box(B.steel, .95, D + .53, .95, .05, .5, .05, '#c9ced2'); box(B.glow, 1.32, D + .5, 2.5, .5, .1, .08, '#ffd9a0'); box(B.paint, 1.32, D + 1.15, -.3, 1.9, .42, 1.3, '#8f8c85');
    for (const s of [-1, 1]) line(DU + s * 2.95, D + .46, .1, DU + s * 2.95, D + .46, DH, .06, '#ffb066'); line(DU - 2.95, D + .46, DH + .06, DU + 2.95, D + .46, DH + .06, .06, '#ffb066'); { const [x, z] = spot(q, DU, D + .44); board('safe', x, y + DH + .13, z, 3.1, .56, ry); }
    // garden: hedges, planters, stepping stones
    for (const s of [-1, 1]) { box(B.lawn, s * 9.6, 2.6, -.3, 1.05, 1.45, 15, '#fff'); addBox(...spot(q, s * 9.6, 2.6), .6, 7.5, ry, y + 1.2); } for (const [u, v] of [[.45, D + 2.1], [6.9, D + 1.6], [3.1, D + 1.6]]) { box(B.paint, u, v, -.1, .78, .6, .78, '#6d6a64'); box(B.lawn, u, v, .45, .66, .72, .66, '#fff'); } for (let i = 0; i < 4; i++) box(B.paint, 1.35 + (i % 2) * .12, D + 2.6 + i * 1.25, -.2, 1.15, .235, .8, '#9a968d');
    // what stops a car
    wall(0, -D - .2, W + .4, .25); wall(-W - .2, 0, .25, D + .4); wall(W + .2, 0, .25, D + .4); wall(-6.4, D + .2, .85, .3); wall(3.65, D + .2, 3.8, .35); wall(4.2, 0, 3.15, D); wall(-4.2, -5.7, 2.6, .5); const gate = addBox(...spot(q, DU, D + .2), DW, .2, ry, y + 6);
    for (const [v, r] of [[D + 3.2, 6], [D + 9, 6.5]]) pools.push([spot(q, DU + 1, v)[0], y, spot(q, DU + 1, v)[1], r, 1]); { const [x, z] = spot(q, 8.3, D + 9.5); lamp(x, y, z, ry - Math.PI / 2, 5.2, 1.4, 1); }
    // the door: slats that roll up into the ceiling
    const g = door(), m = new T.Mesh(g, doorMat ||= patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .35 }), { key: 'gate' })); const [dx, dz] = spot(q, DU, D + .16); m.position.set(dx, y + DH, dz); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m); doors.push({ q, m, gate, k: 0 }); }
}
let doorMat = null, doorGeo = null; function door() {
  if (doorGeo) return doorGeo; const P = [], N = [], C = [], I = [], n = 13, add = (w, h, d, x, y, z, c) => { const g = new T.BoxGeometry(w, h, d).translate(x, y, z), o = P.length / 3; P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) C.push(...c); for (const k of g.index.array) I.push(k + o); };
  for (let i = 0; i < n; i++) { const h = DH / n; add(DW * 2 + .06, h * .9, .07, 0, -h * (i + .5), 0, i === n - 1 ? [.5, .3, .05] : [.075, .085, .1]); add(DW * 2 + .06, h * .12, .045, 0, -h * (i + 1), 0, [.02, .022, .026]); } add(.5, .06, .05, 0, -DH + .32, .06, [.6, .62, .65]);
  const g = doorGeo = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
// Doors open for you, but not while a police car is watching
export function tickDoors(dt, c, may) { for (const o of doors) { const dx = c.x - o.q.x, dz = c.z - o.q.z; if (Math.abs(dx) > 60 || Math.abs(dz) > 60) { if (o.k > 0) set(o, 0); continue; } const [u, v] = local(o.q, c.x, c.z), in_ = Math.abs(u) < W && v > -D && v < D + 3.4, want = S.on && S.house === o.q ? 0 : in_ || may && Math.hypot(u - DU, v - D) < 23 ? 1 : 0; if (want !== o.want) { if (Math.abs(want - o.k) > .2) snd.gate(); o.want = want; } if (o.k !== want) set(o, clamp(o.k + Math.sign(want - o.k) * dt / 1.05, 0, 1)); } }
function set(o, k) { o.k = k; o.m.scale.y = Math.max(.05, 1 - smooth(0, 1, k) * .95); o.gate.off = k > .72 ? 1 : 0; }
export const shutDoors = () => { for (const o of doors) { o.want = 0; set(o, 0); } };

/* ---------- inside ---------- */
export const S = { on: false, house: null, t: 0, fix: 0 };
const lids = new Map(); async function helmets(q) { if (lids.has(q)) return; lids.set(q, 1); for (const [i, id] of ['ruby', 'night', 'metro', 'cyber'].entries()) try { const src = (await loadModel('crew/' + id + '_lo')).clone(true), box = new T.Box3().setFromObject(src), [x, z] = spot(q, -5.35 + i * .84, -5.95), g = new T.Group(); src.position.y = -box.min.y; g.add(src); g.position.set(x, q.y + 2.665, z); g.rotation.y = q.ry + (i - 1.5) * .22 - .5; src.traverse(m => { if (m.isMesh) { m.layers.set(1); m.material = m.material.clone(); m.material.envMapIntensity = .8; m.material.defines = { ...m.material.defines, NO_SNOW: '' }; } }); scene.add(g); } catch (e) {} }
export function openHome(q) { helmets(q); S.on = true; S.house = q; S.t = 0; S.fix = 0; look.vignette = .24; for (const o of doors) if (o.q === q) { o.want = 0; set(o, 0); } }
export function closeHome() { S.on = false; S.fix = 0; for (const o of doors) if (o.q === S.house) { o.want = 1; set(o, 1); } }
const V = new T.Vector3(); export function homeCam(dt, c) { // a slow walk along the side wall and back, with the room behind the car
  S.t += dt; const q = S.house, a = Math.sin(S.t * .11) * .5 + .5, u = lerp(-6.75, -5.7, smooth(0, 1, a)), v = lerp(2.3, 5.5, smooth(0, 1, a)), [x, z] = spot(q, u, v), y = q.y + 1.32 + .22 * Math.sin(S.t * .13 + 1); camera.position.set(x, y, z); camera.up.set(0, 1, 0); const wide = innerWidth > 900 ? 1 : .25, [tx, tz] = spot(q, DU + .75 - .75 * wide, -1.1 - .5 * wide); V.set(tx, q.y + .92, tz); camera.lookAt(V); const f = innerWidth > innerHeight ? 58 : 72; if (camera.fov !== f) { camera.fov = f; camera.updateProjectionMatrix(); } look.focus = Math.hypot(x - c.x, z - c.z); }
