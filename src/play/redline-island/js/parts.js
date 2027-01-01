// Parts that come off in a crash: bumpers, bonnet, wing and mirrors. A part is cut out of the body by the graphics card, with a torn edge,
// and the same piece of body is drawn again as a loose thing: first hanging and scraping along the road, then tumbling away
import * as T from 'three';
import { clamp, lerp, smooth, damp, TAU } from './util.js';
import { scene, patch } from './gfx.js';
import { ground } from './world.js';
import { collide } from './solid.js';

export const FRONT = 1, BACK = 2, HOOD = 4, WING = 8, LEFT = 16, RIGHT = 32, ALL = [FRONT, BACK, HOOD, WING, LEFT, RIGHT];
// Where to cut each car, in metres from its middle (z forward, y up from the road). f, b: bumpers from this z outwards and below this height. h: bonnet from z to z, half width, height of its back and front edge
// w: wing above this height, behind this z, half width; its ends (outside this x) hang down to this height. m: mirrors outside this x, between these heights and these z
const CUT = {
  hayatez: { f: [1.68, .5], b: [2.07, .56], h: [1.4, 2.12, .52, .77, .53], m: [.81, .68, .86, .74, 1.06] },
  maddox: { f: [1.8, .45], b: [1.77, .5], h: [1.14, 2, .5, .76, .5], m: [.72, .76, .95, .48, .74] },
  toro: { f: [1.68, .48], b: [1.92, .58], h: [1.24, 2, .55, .78, .6], w: [.95, 1.92, 9], m: [.87, .74, .96, .5, .86] },
  slx: { f: [1.67, .42], b: [1.72, .62], h: [.66, 1.76, .62, .84, .7], w: [1, 1.58, 9, .72, .8], m: [.8, .84, 1.02, -.24, .1] },
  goblin: { f: [1.68, .45], b: [1.89, .5], h: [1.16, 1.96, .5, .81, .64], m: [.77, .77, .92, .5, .76] },
  spyder: { f: [1.64, .41], b: [1.88, .56], h: [1.1, 2, .5, .85, .6], m: [.82, .73, .96, .42, .82] },
  gtx: { f: [1.68, .47], b: [1.91, .5], h: [1.14, 1.98, .5, .82, .63], w: [.93, 1.62, 9, .78, .76], m: [.8, .74, .94, .3, .66] },
  novanta: { f: [1.62, .41], b: [1.67, .6], h: [1.2, 2.08, .66, .73, .57], w: [.9, 1.86, 9, .84, .68], m: [.8, .57, .87, .44, .77] },
  vortice: { f: [1.82, .46], b: [1.83, .52], h: [1.18, 1.96, .5, .67, .54], w: [.93, 1.88, 9, .82, .72], m: [.75, .78, .93, .5, .77] },
  gp8: { f: [1.87, .35], w: [.5, 1.8, 9], m: [.29, .59, .78, .36, .68], race: 1 },
  vercetti: { f: [1.74, .5], b: [1.88, .56], h: [1.12, 1.94, .5, .83, .69], m: [.9, .8, .94, .3, .55] },
  uno: { f: [1.68, .43], b: [1.92, .47], h: [1.12, 1.86, .5, .88, .62], m: [.8, .75, .97, .18, .47] },
  xzero: { f: [2.06, .33], w: [.62, 2.02, .56], race: 1 },
  centuria: { f: [1.78, .46], b: [1.96, .56], h: [1.3, 2.05, .5, .8, .62], w: [.865, 1.98, 9], m: [.9, .7, .92, .42, .76] },
  aperta: { f: [1.78, .46], b: [1.96, .56], h: [1.3, 2.05, .5, .8, .62], w: [.865, 1.98, 9], m: [.9, .7, .92, .42, .76] },
};
const NO = 99, table = {}; // the same numbers, packed for the graphics card
export function cutsOf(id) { return table[id] ||= (() => { const c = CUT[id] || {}, f = c.f || [NO, 0], b = c.b || [NO, 0], h = c.h || [NO, NO, 0, 0, 0], w = c.w || [NO, NO, 0], m = c.m || [NO, 0, 0, 0, 0]; return { value: [new T.Vector4(f[0], f[1], b[0], b[1]), new T.Vector4(h[0], h[1], h[2], 0), new T.Vector4(h[3] - .085, h[4] - .085, w[0], w[1]), new T.Vector4(m[0], m[1], m[2], w[2]), new T.Vector4(m[3], m[4], w[3] ?? NO, w[4] ?? NO)], c }; })(); }

/* ---------- drawing the cut ---------- */
// uPt: x = the parts that are gone (added up), y = draw only this part (1 to 6), 0 for the car itself. j makes the edge ragged
export const CUT_GLSL = `uniform vec4 uPc[5]; uniform vec2 uPt; float pF,pB,pH,pW,pM;
float partOf(vec3 p, float j){ float ax=abs(p.x); pF=min(p.z-uPc[0].x,uPc[0].y-p.y)+j; pB=min(-p.z-uPc[0].z,uPc[0].w-p.y)+j; pH=min(min(p.z-uPc[1].x,uPc[1].y-p.z),min(uPc[1].z-ax,(p.y-mix(uPc[2].x,uPc[2].y,clamp((p.z-uPc[1].x)/max(uPc[1].y-uPc[1].x,.01),0.,1.)))*2.)); pW=max(min(min(p.y-uPc[2].z,-p.z-uPc[2].w),uPc[3].w-ax)+j*.4,min(min(ax-uPc[4].z,p.y-uPc[4].w),-p.z-uPc[2].w)); pM=min(min(ax-uPc[3].x,min(p.y-uPc[3].y,uPc[3].z-p.y)),min(p.z-uPc[4].x,uPc[4].y-p.z));
  return pM>0.?(p.x>0.?5.:6.):pW>0.?4.:pF>0.?1.:pB>0.?2.:pH>0.?3.:0.; }
bool lost(float id){ return mod(floor(uPt.x/exp2(id-1.)+.01),2.)>.5; }
bool cutAway(float id){ return uPt.y>.5?abs(id-uPt.y)>.5:id>.5&&lost(id); }`;
export const cutColor = `if(uPt.x+uPt.y>.5){ float id=partOf(vGp,(texture2D(uNoise,vGp.xy*.8+vGp.z*.31).g-.5)*.1+(texture2D(uNoise,vGp.zy*3.3+vGp.x*2.).r-.5)*.035); if(cutAway(id)) discard; float e=9.; /* how far to the nearest torn edge */
  if(uPt.y>.5) e=uPt.y<1.5?pF:uPt.y<2.5?pB:uPt.y>3.5&&uPt.y<4.5?pW:9.; else { if(lost(1.)) e=min(e,-pF); if(lost(2.)) e=min(e,-pB); if(lost(4.)) e=min(e,-pW); }
  if(!gl_FrontFacing) diffuseColor.rgb*=.1; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035),smoothstep(.02,.004,e)*.85); }`;
export const cutUniforms = (cuts, D, part, off) => ({ uPc: { value: cuts.value }, uPt: off ? { value: new T.Vector2(0, 0) } : part ? { value: new T.Vector2(0, part) } : D.gone });
// what is behind them: crash beams, radiator, boxes, an engine bay. Only drawn once something is missing
export function makeGuts(id, u) {
  const c = CUT[id], out = []; if (!c || c.race) return out; let P = [], N = [], C = [], I = []; const col = new T.Color(), done = k => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); out.push([k, g]); P = []; N = []; C = []; I = []; }, add = (g, k) => { const o = P.length / 3; P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); col.set(k); for (let i = 0; i < g.attributes.position.count; i++) C.push(col.r, col.g, col.b); for (const i of g.index.array) I.push(i + o); }, box = (w, h, d, x, y, z, k) => add(new T.BoxGeometry(w, h, d).translate(x, y, z), k), pipe = (r, l, x, y, z, k, ax) => { const g = new T.CylinderGeometry(r, r, l, 10); if (ax === 'x') g.rotateZ(Math.PI / 2); if (ax === 'z') g.rotateX(Math.PI / 2); add(g.translate(x, y, z), k); }; const W = Math.min(u.w, 2.06), L = u.len / 2, BLACK = '#08090a', DARK = '#1a1c1f', GREY = '#6f7479', ALU = '#a5abb0';
  { const [z, y] = c.f, d = L - z, q = z + d * .34; box(W * .8, y - .13, .02, 0, (y + .13) / 2, z - .01, BLACK); box(W * .66, .08, .06, 0, y - .07, q, '#7e8489'); for (const s of [-1, 1]) { box(.09, .09, d * .36, s * W * .27, y - .07, z + d * .17, GREY); box(W * .15, (y - .16) * .8, .06, s * W * .33, y * .5 + .02, z + .06, '#25282c'); pipe(.02, W * .1, s * W * .2, y * .45, z + .1, GREY, 'x'); } box(W * .4, (y - .16) * .9, .05, 0, y * .5 + .03, z + .06, '#2d3135'); for (let i = 0; i < 6; i++) box(W * .39, .008, .012, 0, .16 + i * (y - .2) / 6, z + .09, GREY); done(FRONT); }
  if (c.b) { const [z, y] = c.b, d = L - z, q = -z - d * .36; box(W * .8, y - .15, .02, 0, (y + .15) / 2, -z + .01, BLACK); box(W * .6, .075, .055, 0, y - .1, q, '#757a7f'); for (const s of [-1, 1]) { box(.08, .08, d * .36, s * W * .26, y - .1, -z - d * .17, GREY); pipe(.075, W * .19, s * W * .2, y * .44, -z - .085, '#3d3f41', 'x'); pipe(.024, .14, s * W * .13, y * .44, -z - .18, GREY, 'z'); pipe(.02, W * .16, s * W * .2, y * .72, -z - .05, '#2a2c2e', 'x'); } box(.26, .2, .16, 0, y * .48, -z - .08, DARK); done(BACK); }
  if (c.h) { const [z0, z1, hx, y0, y1] = c.h, m = (z0 + z1) / 2, d = z1 - z0, top = t => lerp(y0, y1, t) - .13, lo = Math.max(.24, Math.min(y0, y1) - .36); box(hx * 2, .02, d, 0, lo, m, BLACK); for (const s of [-1, 1]) box(.02, .3, d, s * hx, lo + .15, m, BLACK); box(hx * 2, .3, .02, 0, lo + .15, z0, BLACK); box(hx * 2, .24, .02, 0, lo + .12, z1, BLACK);
    const e = top(.4); box(hx * .95, e - lo - .05, d * .5, 0, (e + lo - .05) / 2, m - d * .06, '#202327'); box(hx * .7, .035, d * .42, 0, e - .035, m - d * .06, '#8c1d18'); for (let i = -2; i <= 2; i++) box(.012, .012, d * .4, i * hx * .14, e - .012, m - d * .06, GREY); pipe(.016, hx * 1.9, 0, top(.1), z0 + d * .1, ALU, 'x'); box(hx * .34, .15, d * .2, hx * .72, lo + .1, m + d * .28, DARK); pipe(.045, .12, -hx * .74, lo + .16, m + d * .26, '#d9d9d2', 'y'); pipe(.04, .1, -hx * .74, lo + .14, m - d * .1, '#c9a227', 'y'); pipe(.03, d * .6, hx * .7, e - .11, m - d * .08, '#17181a', 'z'); done(HOOD); }
  return out;
}

export const showGuts = D => { for (const [k, m] of D.guts || []) m.visible = !!(D.gone.value.x & k); };

/* ---------- the pieces: a short list of triangles for every part of every model, made once ---------- */
const pieces = new Map(), boxes = {}; // geometry -> [six geometries], and how big each part is
const inside = (c, k, x, y, z, e) => { const a = Math.abs(x); if (k === FRONT) return c.f && z > c.f[0] - e && y < c.f[1] + e; if (k === BACK) return c.b && -z > c.b[0] - e && y < c.b[1] + e; if (k === HOOD) { if (!c.h) return false; const [z0, z1, hx, y0, y1] = c.h; return z > z0 - e && z < z1 + e && a < hx + e && y > lerp(y0, y1, clamp((z - z0) / (z1 - z0), 0, 1)) - .085 - e; } if (k === WING) return c.w && -z > c.w[1] - e && (y > c.w[0] - e && a < c.w[2] + e || c.w[3] && a > c.w[3] - e && y > c.w[4] - e); const m = c.m; return m && (k === LEFT ? x > m[0] - e : -x > m[0] - e) && y > m[1] - e && y < m[2] + e && z > m[3] - e && z < m[4] + e; };
export function readyPieces(id, meshes) { // meshes: the parts of the body, already in the car's own space
  const c = CUT[id]; if (!c) return; const key = id + (meshes.length ? meshes[0].geometry.uuid : ''); if (boxes[key]) return key; const B = boxes[key] = ALL.map(() => [9, 9, 9, -9, -9, -9]), v = new T.Vector3();
  for (const m of meshes) { const g = m.geometry, p = g.attributes.position, ix = g.index.array, n = p.count, X = new Float32Array(n * 3); for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrix); X[i * 3] = v.x; X[i * 3 + 1] = v.y; X[i * 3 + 2] = v.z; }
    const flag = new Uint8Array(n), core = new Uint8Array(n); for (let i = 0; i < n; i++) ALL.forEach(k => { const x = X[i * 3], y = X[i * 3 + 1], z = X[i * 3 + 2]; if (inside(c, k, x, y, z, .09)) flag[i] |= k; if (inside(c, k, x, y, z, 0)) core[i] |= k; }); const out = ALL.map(() => []);
    for (let i = 0; i < ix.length; i += 3) { const f = flag[ix[i]] | flag[ix[i + 1]] | flag[ix[i + 2]]; if (f) for (let q = 0; q < 6; q++) if (f & 1 << q) out[q].push(ix[i], ix[i + 1], ix[i + 2]); }
    for (let i = 0; i < n; i++) if (core[i]) for (let q = 0; q < 6; q++) if (core[i] & 1 << q) for (let e = 0; e < 3; e++) { B[q][e] = Math.min(B[q][e], X[i * 3 + e]); B[q][3 + e] = Math.max(B[q][3 + e], X[i * 3 + e]); }
    pieces.set(g, out.map(L => { if (!L.length) return null; const o = new T.BufferGeometry(); for (const a in g.attributes) o.setAttribute(a, g.attributes[a]); o.setIndex(new T.BufferAttribute(n > 65535 ? new Uint32Array(L) : new Uint16Array(L), 1)); return o; })); }
  return key;
}
export const hasPart = (u, k) => { const b = boxes[u.pieces]?.[ALL.indexOf(k)]; return !!b && b[3] > b[0]; };
const partBox = (u, k) => { const b = boxes[u.pieces][ALL.indexOf(k)]; return { c: [0, 1, 2].map(i => (b[i] + b[3 + i]) / 2), h: [0, 1, 2].map(i => Math.max(.03, (b[3 + i] - b[i]) / 2)) }; };
function pieceOf(root, k) { // the part itself, in the car's own space, bent the way it is right now
  const u = root.userData, q = ALL.indexOf(k), g = new T.Group(), D = u.dents, F = { ...D, a: { value: D.a.value.map(v => v.clone()) }, b: { value: D.b.value.map(v => v.clone()) }, n: { value: D.n.value }, out: { value: D.out.value.clone() }, web: { value: D.web.value.clone() } };
  for (const m of u.shell) { const geo = pieces.get(m.geometry)?.[q]; if (!geo) continue; const o = new T.Mesh(geo, m.userData.again(F, q + 1)); o.matrixAutoUpdate = false; o.matrix.copy(m.matrix); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.layers.set(1); m.userData.shade?.(o, F, q + 1); g.add(o); } return g.children.length ? g : null;
}

/* ---------- hanging on ---------- */
const hangs = [], loose = []; let noise = 0; export const _parts = { hangs, loose };
const mark = (D, k, on) => { const v = D.gone.value; v.x = on ? v.x | k : v.x & ~k; D.snap = null; D.ver++; showGuts(D); };
export const missing = (root, k) => !!(root.userData.dents.gone.value.x & k), hanging = (root, k) => hangs.find(h => h.root === root && h.k === k);
export function loosen(o, k, side, up = 0) { // comes loose on one side. o: the car, side: the loose end, +1 left, -1 right
  const root = o.root, u = root.userData; if (missing(root, k) || !hasPart(u, k)) return false; const g = pieceOf(root, k); if (!g) return false; const { c, h } = partBox(u, k), piv = k === HOOD ? [0, c[1] + h[1], c[2] - h[2]] : k === WING ? [-side * h[0] * .55, c[1] - h[1], c[2] + h[2]] : [-side * h[0] * .86, c[1] + h[1] * .7, k === FRONT ? c[2] - h[2] : c[2] + h[2]]; const p = new T.Group(); p.position.set(...piv); g.position.set(-piv[0], -piv[1], -piv[2]); p.add(g); u.body.add(p); mark(u.dents, k, true);
  hangs.push({ root, o, k, p, side, c, h, piv, t: 0, a: 0, v: k === HOOD ? 5 : 3, end: k === HOOD ? 2.5 + Math.random() * 6 : 3 + Math.random() * 7, w: Math.random() * 9, sp: 0, up: k === HOOD ? up : 0 }); return true;
}
const M4 = new T.Matrix4(), V = new T.Vector3(), Qt = new T.Quaternion(), S1 = new T.Vector3();
export function tearOff(o, k, push = [0, 0, 0]) { // off it goes. push: extra speed in the world
  const root = o.root, u = root.userData, i = hangs.findIndex(h => h.root === root && h.k === k); let g; if (i >= 0) { const H = hangs[i]; hangs.splice(i, 1); g = H.p.children[0]; H.p.updateWorldMatrix(true, true); M4.copy(g.matrixWorld); H.p.removeFromParent(); } else { if (missing(root, k) || !hasPart(u, k)) return false; g = pieceOf(root, k); if (!g) return false; u.body.updateWorldMatrix(true, false); M4.copy(u.body.matrixWorld); mark(u.dents, k, true); }
  const { c, h } = partBox(u, k); M4.decompose(V, Qt, S1); const obj = new T.Group(), at = new T.Vector3(...c).applyMatrix4(M4); g.position.set(-c[0], -c[1], -c[2]); g.quaternion.identity(); obj.add(g); obj.position.copy(at); obj.quaternion.copy(Qt); scene.add(obj); obj.traverse(m => m.layers.set(1));
  const r = () => Math.random() - .5, up = k === HOOD ? 4.5 + Math.random() * 3 : k === LEFT || k === RIGHT ? 1.5 + Math.random() * 2 : 1.4 + Math.random() * 2.2; loose.push({ obj, k, D: u.dents, p: at, q: obj.quaternion, h, v: new T.Vector3((o.vx || 0) * (k === HOOD ? .55 : .7) + push[0] + r() * 2, up + push[1], (o.vz || 0) * (k === HOOD ? .55 : .7) + push[2] + r() * 2), w: new T.Vector3(r() * 9, r() * 7, r() * 9), life: 26 + Math.random() * 10, rest: 0, sp: 0, kick: 0 }); while (loose.length > 14) { loose[0].obj.removeFromParent(); loose.shift(); } return true;
}
// what a knock at x, z (in the car's space), pushing towards dx, dz, does to the parts. Returns how many things broke
export function breakParts(o, x, z, dx, dz, v) {
  const root = o.root, u = root.userData; if (!u.pieces) return 0; const side = Math.abs(x) < .22 ? (Math.random() < .5 ? 1 : -1) : Math.sign(x), race = CUT[u.id]?.race, s = Math.sin(o.yaw + (o.spinA || 0)), c = Math.cos(o.yaw + (o.spinA || 0)), out = k => [(dx * c + dz * s) * k, 0, (-dx * s + dz * c) * k]; let n = 0;
  const hit = (k, hang, off, push) => { if (!hasPart(u, k)) return; const h = hanging(root, k); if (h ? v > hang * .75 && h.t > .25 : !missing(root, k) && v > off) n += tearOff(o, k, push) ? 1 : 0; else if (!h && !missing(root, k) && v > hang) n += loosen(o, k, side, k === HOOD ? smooth(8, 15, v) * (.62 + Math.random() * .3) : 0) ? 1 : 0; };
  if (dz < -.5 && z > .2) { hit(FRONT, race ? 90 : 7, race ? 5 : 13, out(1.5)); hit(HOOD, 8, 25, [0, 2, 0]); } else if (dz > .5 && z < -.2) { hit(BACK, 7, 12.5, out(1.5)); hit(WING, 9, race ? 7 : 15, out(1)); }
  if (Math.abs(dx) > .45) { const k = dx < 0 ? LEFT : RIGHT; if (z > -.9 && z < 1.5) hit(k, 90, 4.5, out(2)); if (z > 1.1) hit(FRONT, race ? 90 : 8, race ? 6 : 16, out(1)); if (z < -1.2) hit(BACK, 8, 16, out(1)); }
  if (v > 15 && Math.abs(dz) > .5) hit(Math.random() < .5 ? LEFT : RIGHT, 90, 15, out(-1)); return n;
}

/* ---------- moving ---------- */
const R1 = new T.Vector3(), R2 = new T.Vector3(), R3 = new T.Vector3(), iq = new T.Quaternion(), dq = new T.Quaternion();
// mine: your car (loose things get kicked away by it). fx: sparks, sound
export function updateParts(dt, mine, fx) {
  noise += dt; let drag = 0;
  for (let i = hangs.length - 1; i >= 0; i--) { const h = hangs[i], o = h.o, u = h.root.userData; if (!(u.dents.gone.value.x & h.k) || !h.root.parent || !h.root.visible) { h.p.removeFromParent(); hangs.splice(i, 1); continue; } h.t += dt; const v = o.speed ?? Math.abs(o.v || 0), f = smooth(2, 26, v), wob = Math.sin(noise * (9 + f * 17) + h.w) * .6 + Math.sin(noise * (15 + f * 23) + h.w * 2) * .4; h.v += (-h.a * 90 + (h.k === HOOD ? 13 + f * 20 + (h.up || 0) * 90 * (1 - f * .8) : 26)) * dt - h.v * dt * 7; h.a = Math.max(0, h.a + h.v * dt); const a = h.a;
    if (h.k === HOOD) h.p.rotation.x = -(a * 1.1 + f * (.12 + .12 * wob)); else if (h.k === WING) { h.p.rotation.set(-a * .3, 0, -h.side * (a * .75 + f * .05 * wob)); } else { const s = h.k === FRONT ? -1 : 1; h.p.rotation.set(s * -(.05 + .05 * f * wob), s * h.side * (a * .8 + f * .06 * wob), -h.side * Math.min(.09, a * .3) + .012 * wob * f, 'YXZ'); }
    if ((h.k === FRONT || h.k === BACK) && v > 4) { drag = Math.max(drag, o === mine ? smooth(4, 20, v) : 0); if ((h.sp -= dt) <= 0) { h.sp = .03; V.set(h.piv[0] + h.side * h.h[0] * 1.6, .02, h.c[2]).applyMatrix4(u.body.matrixWorld); const g = ground(V.x, V.z, V.y + 1) + .03; fx.sparks(V.x, g, V.z, 0, 0, 1 + (v > 14 ? 1 : 0), (o.vx || 0) * .8, (o.vz || 0) * .8); } }
    if (v > (h.k === HOOD ? 17 : 6) && (h.end -= dt * (v > 25 ? 2 : 1)) <= 0) { tearOff(o, h.k, h.k === HOOD ? [0, 3, 0] : [0, .5, 0]); fx.clank(.8, V.x, V.z); } }
  for (let i = loose.length - 1; i >= 0; i--) { const b = loose[i]; b.life -= dt; if (b.life <= 0 || !(b.D.gone.value.x & b.k)) { b.obj.removeFromParent(); loose.splice(i, 1); continue; } b.kick -= dt; if (b.life < .6) b.obj.scale.setScalar(Math.max(.01, b.life / .6)); const near = Math.abs(b.p.x - mine.x) < 4 && Math.abs(b.p.z - mine.z) < 4 && mine.speed > 2.5;
    if (near && b.kick <= 0) { const s = Math.sin(mine.yaw), c = Math.cos(mine.yaw), dx = b.p.x - mine.x, dz = b.p.z - mine.z, x = dx * c - dz * s, z = dx * s + dz * c; if (Math.abs(x) < mine.hw + .15 && Math.abs(z) < mine.hl + .2 && b.p.y < mine.y + .9 && b.life < 25) { b.kick = .5; b.rest = 0; const q = Math.sign(x) || 1; b.v.set(mine.vx * .8 + c * q * 2.5, 2 + mine.speed * .06, mine.vz * .8 - s * q * 2.5); b.w.set((Math.random() - .5) * 12, (Math.random() - .5) * 8, (Math.random() - .5) * 12); fx.clank(.6, b.p.x, b.p.z); } }
    if (b.rest > .5) continue; const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let k = 0; k < n; k++) step(b, h, fx); b.obj.position.copy(b.p); }
  return drag;
}
function step(b, dt, fx) { // one box with weight, bouncing on its corners
  b.v.y -= 9.8 * dt; b.v.multiplyScalar(1 - dt * (b.k === HOOD ? .55 : .12)); b.w.multiplyScalar(1 - dt * .5); b.p.addScaledVector(b.v, dt); const wl = b.w.length(); if (wl > 1e-3) { dq.setFromAxisAngle(R1.copy(b.w).multiplyScalar(1 / wl), wl * dt); b.q.premultiply(dq).normalize(); }
  const [hx, hy, hz] = b.h, Ix = (hy * hy + hz * hz) / 3, Iy = (hx * hx + hz * hz) / 3, Iz = (hx * hx + hy * hy) / 3; iq.copy(b.q).invert(); const inv = v => { v.applyQuaternion(iq); v.set(v.x / Ix, v.y / Iy, v.z / Iz); return v.applyQuaternion(b.q); }; let touch = 0, deep = 0;
  for (let i = 0; i < 8; i++) { R1.set(i & 1 ? hx : -hx, i & 2 ? hy : -hy, i & 4 ? hz : -hz).multiplyScalar(.92).applyQuaternion(b.q); const x = b.p.x + R1.x, z = b.p.z + R1.z, y = b.p.y + R1.y, g = ground(x, z, y + 1.2) + .02; if (y > g) continue; touch++; deep = Math.max(deep, g - y); R2.copy(b.w).cross(R1).add(b.v); // how fast this corner moves
    if (R2.y < 0) { const hard = -R2.y; R3.set(0, 1, 0).cross(R1).negate(); /* r x n */ inv(R3); const k = 1 + R3.cross(R1).y, j = (1 + (hard > .9 ? .28 : 0)) * hard / k; push(b, R1, 0, j, 0, inv); const t = Math.hypot(R2.x, R2.z); if (t > .02) { const m = Math.min(.42 * j, t * .35); push(b, R1, -R2.x / t * m, 0, -R2.z / t * m, inv); if (t > 5 && (b.sp -= dt) <= 0) { b.sp = .035; fx.sparks(x, g + .02, z, 0, 0, 1, R2.x * .7, R2.z * .7); } } if (hard > 1.6) fx.clank(clamp(hard / 7, .15, 1), b.p.x, b.p.z); } }
  if (deep) b.p.y += Math.min(deep, .1) * .6; collide(b.p.x, b.p.z, Math.max(.18, Math.min(hx, hz)), b.p.y - .1, (nx, nz, d, t) => { if (t.brk) return; b.p.x += nx * d; b.p.z += nz * d; const vn = b.v.x * nx + b.v.z * nz; if (vn < 0) { b.v.x -= nx * vn * 1.35; b.v.z -= nz * vn * 1.35; b.w.y += (Math.random() - .5) * 5; if (vn < -2) fx.clank(clamp(-vn / 9, .2, 1), b.p.x, b.p.z); } });
  if (touch) { b.w.multiplyScalar(1 - dt * 3); if (b.v.lengthSq() < .06 && b.w.lengthSq() < .25) b.rest += dt; else b.rest = 0; }
}
const J = new T.Vector3(), K_ = new T.Vector3(); function push(b, r, x, y, z, inv) { J.set(x, y, z); b.v.add(J); K_.copy(r).cross(J); b.w.add(inv(K_)); }
export const clearLoose = () => { for (const b of loose) b.obj.removeFromParent(); loose.length = 0; };
export const forget = root => { for (let i = hangs.length - 1; i >= 0; i--) if (hangs[i].root === root) { hangs[i].p.removeFromParent(); hangs.splice(i, 1); } };
