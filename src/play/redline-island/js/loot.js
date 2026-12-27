// Gold coins, boost bottles and boost pads: where they lie, how they look, and what happens when you drive through them
import * as T from 'three';
import { clamp, lerp, smooth, damp, rng, TAU } from './util.js';
import { scene, camera, U, env, GLOW } from './gfx.js';
import { roads, roadById, roadAt, nearestOn } from './world.js';
import { groundAt } from './cars.js';
import { ramps } from './props.js';
import { glow, puff, sparks } from './fx.js';
import { save } from './state.js';
import { game, reward } from './events.js';
import { pick, toast } from './hud.js';
import { fx as snd } from './audio.js';
import { rumble } from './input.js';

export const COIN = 50, BIG = 500, ROW = 250; // credits for a coin, for a big coin, and for taking a whole row
// The boost tank: v 0-1 how full, on 0-1 how hard it pushes, pad seconds left from a boost pad, k 0-1 for the picture and sound
export const nos = { v: .6, on: 0, pad: 0, k: 0, hold: false, dry: false };
const LAST = 5, BACK = 100; // a full tank lasts 5 s; things come back after 100 s, once you are out of sight
const rows = [], tanks = [], pads = []; const lane = (R, dir) => -dir * R.hw * (R.w > 15 ? .26 : .47); // drivers keep left

/* ---------- where things are ---------- */
const other = { road: null, i: 0, t: 0, lat: 0, y: 0, edge: 1e9, s: 0 };
const spot = (R, f, v) => { const a = R.w_(Math.floor(f)), b = R.w_(a + 1), t = f - Math.floor(f); return [lerp(R.x[a], R.x[b], t) - lerp(R.tz[a], R.tz[b], t) * v, lerp(R.y[a], R.y[b], t) - lerp(R.bank[a], R.bank[b], t) * v, lerp(R.z[a], R.z[b], t) + lerp(R.tx[a], R.tx[b], t) * v]; };
const busy = (R, x, z) => { roadAt(x, z, other, R.idx); return other.road && other.edge < 4; };
function addRow(list, bonus = ROW) { const x = list.reduce((a, c) => a + c.x, 0) / list.length, z = list.reduce((a, c) => a + c.z, 0) / list.length; rows.push({ x, z, r: Math.max(...list.map(c => Math.hypot(c.x - x, c.z - z))), t: 0, bonus, L: list.map((c, i) => ({ on: true, k: 0, i, cr: COIN, air: 0, ...c })) }); }
function rowOn(R, s, n, gap, shape, side) { // n coins along road R from s metres. false if a junction is in the way
  const L = []; for (let i = 0; i < n; i++) { const f = (s + i * gap) / R.step; if (!R.closed && (f < 12 || f > R.n - 12)) return false; const t = i / (n - 1), w = R.hw * .47, v = shape === 'weave' ? Math.sin(t * TAU) * w * side : shape === 'over' ? lerp(w, -w, smooth(.2, .8, t)) * side : lane(R, side), p = spot(R, f, v); if (busy(R, p[0], p[2])) return false; L.push({ x: p[0], y: p[1] + .95, z: p[2] }); }
  addRow(L); return true;
}
function addTank(R, s, v) { const f = s / R.step; if (!R.closed && (f < 8 || f > R.n - 8)) return false; const p = spot(R, f, v); if (busy(R, p[0], p[2])) return false; const G = (x, z) => groundAt(x, z, p[1] + 2); tanks.push({ x: p[0], y: p[1], z: p[2], gx: (G(p[0] + 1, p[2]) - G(p[0] - 1, p[2])) / 2, gz: (G(p[0], p[2] + 1) - G(p[0], p[2] - 1)) / 2, on: true, t: 0, k: 0 }); return true; }
function addPad(at, x, y, z, yaw) { pads.push({ x, y, z, yaw, at, t: 0 }); } // at(u, v) = a point on the pad, u along, v across
function padOn(R, s, dir) { const f = s / R.step, v0 = lane(R, dir), p = spot(R, f, v0), a = R.w_(Math.round(f)); if (busy(R, p[0], p[2])) return false; addPad((u, v) => spot(R, f + u * dir / R.step, v0 + v * dir), ...p, Math.atan2(R.tx[a] * dir, R.tz[a] * dir)); return true; }
function layout() {
  const r = rng(2027), GAP = { highway: 430, road: 330, pass: 300, city: 185, dirt: 260 };
  { const R = roadById.cross, i = nearestOn(R, -430, 770), s = i * R.step; rowOn(R, s + 62, 8, 7.5, 'lane', 1); addTank(R, s + 138, lane(R, 1)); } // a first taste right after you set off
  for (const R of roads) {
    // boost pads on the long straights, taking turns in each direction
    if (R.kind === 'highway' || R.kind === 'road') { let dir = r() < .5 ? 1 : -1, last = -900; for (let s = 120; s < R.len - 120; s += 12) { if (s - last < 760) continue; let ok = true; for (let d = -20; d < 270 && ok; d += 9) { const q = (s + d * dir) / R.step; if (!R.closed && (q < 4 || q > R.n - 4)) ok = false; else ok = Math.abs(R.k[R.w_(Math.round(q))]) < .0034; } if (ok && padOn(R, s, dir)) { last = s; const n = 9; rowOn(R, dir > 0 ? s + 70 : s - 70 - (n - 1) * 15, n, 15, 'lane', dir); dir = -dir; } } }
    let s = 70 + r() * 90; while (s < R.len - 60) {
      const x = R.x[R.w_(Math.round(s / R.step))], z = R.z[R.w_(Math.round(s / R.step))], close = rows.some(q => Math.hypot(q.x - x, q.z - z) < 120 + q.r) || pads.some(q => Math.hypot(q.x - x, q.z - z) < 90); if (close) { s += 45; continue; }
      const city = R.kind === 'city', side = r() < .5 ? 1 : -1, q = r(), gap = city ? 6.5 : R.kind === 'highway' ? 12 : R.kind === 'pass' ? 7 : 8.5, n = city ? 6 : 7 + Math.floor(r() * 3), shape = city || R.kind === 'pass' ? (q < .7 ? 'lane' : 'over') : q < .5 ? 'lane' : q < .78 ? 'weave' : 'over';
      if (r() < .3) { if (!addTank(R, s, lane(R, side))) { s += 25; continue; } s += GAP[R.kind] * .55; continue; }
      if (!rowOn(R, s, n, gap, shape, side)) { s += 25; continue; } if (r() < .16) addTank(R, s + (n + 1.5) * gap, lane(R, r() < .5 ? 1 : -1)); s += n * gap + GAP[R.kind] * (.7 + r() * .6);
    }
  }
  for (const [x, z] of [[620, 1795], [1590, 1102], [-1640, 1340]]) { const L = []; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, X = x + Math.cos(a) * 12, Z = z + Math.sin(a) * 12; L.push({ x: X, z: Z, y: groundAt(X, Z, 1e9) + .95 }); } addRow(L, 750); } // rings to drift round: airfield, port and beach
  // jumps: a pad on the run-up and an arc of coins to fly through
  for (const j of ramps) { const P = (u, v) => { const x = j.x + j.fx * u - j.fz * v, z = j.z + j.fz * u + j.fx * v; return [x, groundAt(x, z, 1e9), z]; }, m = P(-62, 0); addPad((u, v) => P(-62 + u, v), ...m, Math.atan2(j.fx, j.fz));
const [a, b, far_] = j.id === 'dj3' ? [.19, .002, 62] : [.287, .00186, 88], L = []; /* the path a car takes at about 190 km/h */ for (let i = 0; i < 7; i++) { const u = 10 + i * (far_ - 10) / 6, p = P(u, 0); L.push({ x: p[0], z: p[2], y: Math.max(j.y + j.H + u * a - u * u * b + .8, p[1] + 1), air: 1, ...(i === 6 ? { big: 1, cr: BIG } : {}) }); } addRow(L, 500); }
}

/* ---------- how they look ---------- */
let near, far, can, halo, ha, hc, hg, padM, flame, fa, fd; const NEAR = 48, FAR = 260, CANS = 16, HALO = 48, FL = 64;
// Turn a list of [radius, along] into a solid spun round the z axis, with crisp edges
function lathe(P, n) { const p = [], N = [], uv = [], c = [], ix = []; for (let i = 0; i < P.length - 1; i++) { const [r0, z0, k0 = 1] = P[i], [r1, z1, k1 = k0] = P[i + 1], l = Math.hypot(r1 - r0, z1 - z0) || 1, nr = (z1 - z0) / l, nz = (r0 - r1) / l; for (let j = 0; j <= n; j++) { const a = j / n * TAU, C = Math.cos(a), S = Math.sin(a); for (const [r, z, k, v] of [[r0, z0, k0, i], [r1, z1, k0, i + 1]]) { p.push(C * r, S * r, z); N.push(C * nr, S * nr, nz); c.push(k, k, k); uv.push(j / n, v / (P.length - 1)); } if (j) { const o = p.length / 3; ix.push(o - 4, o - 2, o - 3, o - 3, o - 2, o - 1); } } } return { p, N, uv, c, ix }; }
const geo = m => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(m.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(m.N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(m.uv, 2)); if (m.c) g.setAttribute('color', new T.Float32BufferAttribute(m.c, 3)); g.setIndex(m.ix); return g; };
function coinGeo(fine) { // a gold coin with a raised rim and the island's cherry flower on both sides
  const m = lathe([[0, -.03, .7], [.3, -.03, 1], [.32, -.052], [.395, -.052], [.42, -.034], [.42, .034], [.395, .052], [.32, .052], [.3, .03, .7], [0, .03, .7]], fine ? 44 : 18); if (!fine) return geo(m);
  const S = .0033, shapes = []; for (let k = 0; k < 5; k++) { const a = k / 5 * TAU, C = Math.cos(a) * S, s = Math.sin(a) * S, q = (x, y) => [x * C - y * s, x * s + y * C], h = new T.Shape(); h.moveTo(...q(0, 13)); h.bezierCurveTo(...q(44, 34), ...q(32, 84), ...q(9, 76)); h.lineTo(...q(0, 62)); h.lineTo(...q(-9, 76)); h.bezierCurveTo(...q(-32, 84), ...q(-44, 34), ...q(0, 13)); shapes.push(h); }
  const e = new T.ExtrudeGeometry(shapes, { depth: .008, bevelEnabled: true, bevelThickness: .013, bevelSize: .011, bevelOffset: -.008, bevelSegments: 1, curveSegments: 5 }), p = e.attributes.position, n = e.attributes.normal;
  for (const f of [1, -1]) { const o = m.p.length / 3; for (let i = 0; i < p.count; i++) { m.p.push(p.getX(i) * f, p.getY(i), (p.getZ(i) + .03) * f); m.N.push(n.getX(i) * f, n.getY(i), n.getZ(i) * f); m.c.push(1, 1, 1); m.uv.push(0, 0); } for (let i = 0; i < p.count; i++) m.ix.push(o + i); } return geo(m);
}
function canTex() { // the label round the bottle: blue with a white band and a lightning bolt
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), b = g.createLinearGradient(0, 512, 0, 0); b.addColorStop(0, '#0a3fae'); b.addColorStop(.6, '#0f6cf0'); b.addColorStop(1, '#1b8bff'); g.fillStyle = b; g.fillRect(0, 0, 1024, 512); g.fillStyle = '#f4f7ff'; g.fillRect(0, 120, 1024, 262); g.fillStyle = '#ff7a1f'; g.fillRect(0, 104, 1024, 16); g.fillRect(0, 382, 1024, 16);
  for (const x of [256, 768]) { g.fillStyle = '#0d56d8'; g.beginPath(); for (const [i, [a, y]] of [[34, 132], [-62, 262], [-8, 262], [-34, 372], [66, 228], [8, 228]].entries()) i ? g.lineTo(x + a, y) : g.moveTo(x + a, y); g.fill(); g.save(); g.translate(x + 256, 251); g.fillStyle = '#0d2a6b'; g.font = 'italic 800 104px "Barlow Condensed","Arial Narrow",Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BOOST', 0, 0); g.restore(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
const quad = () => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); return g; }; const inst = (g, name, n, s) => { const a = new T.InstancedBufferAttribute(new Float32Array(n * s), s).setUsage(T.DynamicDrawUsage); g.setAttribute(name, a); return a; };
const KEEP = { blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }; // see-through, but keeps the label of what is behind
const FAR_LIFT = 'max(0.,length(cameraPosition-p)-60.)*.0036'; // roads are drawn a little higher far away, so follow them
let gold, tin;
export function initLoot() {
  layout(); const add = (m, o) => { m.frustumCulled = false; m.renderOrder = o || 0; m.layers.set(1); scene.add(m); return m; };
  gold = new T.MeshStandardMaterial({ color: '#ffbf47', metalness: 1, roughness: .2, vertexColors: true, emissive: '#ff8a10', emissiveIntensity: .1, envMapIntensity: 1.7 }); gold.defines = { ...gold.defines, NO_SNOW: '' };
  const im = (g, m, n, cast) => { const q = new T.InstancedMesh(g, m, n); q.instanceMatrix.setUsage(T.DynamicDrawUsage); q.count = 0; q.castShadow = cast; q.receiveShadow = false; return add(q); }; near = im(coinGeo(true), gold, NEAR, true); far = im(coinGeo(false), gold, FAR, false);
  const map = canTex(); tin = new T.MeshStandardMaterial({ map, metalness: .55, roughness: .28, vertexColors: true, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .1 }); tin.defines = { ...tin.defines, NO_SNOW: '' };
  // the bottle: a rounded cylinder with its label, and a steel neck and valve
  const body = lathe([[0, -.5], [.1, -.5], [.165, -.475], [.2, -.42], [.2, .22], [.19, .29], [.155, .35], [.1, .39], [.062, .41]], 28); { let k = 0; for (let i = 0; i < 8; i++) for (let j = 0; j <= 28; j++) for (const z of [0, 1]) { const Z = body.p[k * 3 + 2]; body.uv[k * 2 + 1] = clamp((Z + .5) / .9, 0, 1); k++; } }
  const valve = lathe([[.062, .41, .5], [.062, .47, .5], [.1, .47, .5], [.1, .53, .5], [.05, .53, .5], [.05, .6, .5], [0, .6, .5]], 16); { const o = body.p.length / 3; body.p.push(...valve.p); body.N.push(...valve.N); for (let i = 0; i < valve.c.length; i += 3) body.c.push(.42, .44, .48); for (let i = 0; i < valve.uv.length / 2; i++) body.uv.push(.01, .5); body.ix.push(...valve.ix.map(i => i + o)); }
  can = im(geo(body), tin, CANS, true);
  // rings of light on the road under bottles and big coins
  { const g = quad(); ha = inst(g, 'a', HALO, 4); hc = inst(g, 'c', HALO, 3); hg = inst(g, 'g', HALO, 2); halo = add(new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, ...GLOW, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10, uniforms: { uTime: U.uTime }, vertexShader: `attribute vec4 a; attribute vec3 c; attribute vec2 g; varying vec2 q; varying vec3 vc; void main(){ q=position.xy; vc=c; vec3 p=a.xyz+vec3(q.x,dot(q,g),q.y)*a.w; p.y+=${FAR_LIFT}; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: 'varying vec2 q; varying vec3 vc; uniform float uTime; void main(){ float r=length(q); if(r>1.) discard; float w=fract(uTime*.7), e=smoothstep(.09,.0,abs(r-.62))*.9+smoothstep(.07,.0,abs(r-w))*(1.-w)*.6+pow(1.-r,2.)*.5; gl_FragColor=vec4(vc*e,1.); }' })), 8); }
  makePads(add);
  // exhaust flames: a long plume, and (length below 0) a flickering ball at the pipe that always faces you. They take the car's label, so they stay sharp over the rushing road
  { const g = quad(); fa = inst(g, 'a', FL, 4); fd = inst(g, 'd', FL, 4); flame = add(new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor, uniforms: { uTime: U.uTime, uNoise: U.uNoise },
    vertexShader: 'attribute vec4 a,d; varying vec2 q; varying float k,b; void main(){ k=a.w; b=step(d.w,0.); if(b>.5){ q=position.xy; vec4 v=viewMatrix*vec4(a.xyz,1.); v.xy+=q*-d.w; v.z+=.12; gl_Position=projectionMatrix*v; return; } q=vec2(position.x,position.y*.5+.5); vec3 s=normalize(cross(d.xyz,a.xyz-cameraPosition)); gl_Position=projectionMatrix*viewMatrix*vec4(a.xyz+d.xyz*q.y*d.w+s*position.x*.19,1.); }',
    fragmentShader: `varying vec2 q; varying float k,b; uniform float uTime; uniform sampler2D uNoise; void main(){ vec3 c; if(b>.5){ float r=length(q), n=texture2D(uNoise,q*.16+vec2(uTime*1.7,-uTime*2.9)).r; float s=1.-smoothstep(.25,1.,r+(n-.5)*.7); c=vec3(.16,.5,2.8)*s*s*1.3+vec3(2.4,3.2,5.)*smoothstep(.42,.1,r+(n-.5)*.25); }
      else { float n=texture2D(uNoise,vec2(q.x*.12+k*3.1,q.y*.22-uTime*2.3)).r, n2=texture2D(uNoise,vec2(q.x*.3,q.y*.6-uTime*4.1)).g; float y=q.y+(n-.5)*.35, w=mix(.36,.04,smoothstep(.0,1.,y))+.3*smoothstep(.0,.16,q.y)*(1.-smoothstep(.16,.75,y)); float s=smoothstep(w,w*.15,abs(q.x))*(1.-smoothstep(.45,1.,y+n2*.18)); float core=smoothstep(w*.5,.0,abs(q.x))*(1.-smoothstep(.1,.55,y)); c=mix(vec3(.12,.42,2.6),vec3(.9,.28,1.5),smoothstep(.35,.9,y))*s*1.5+vec3(2.6,3.4,5.)*core; }
      c*=k; gl_FragColor=vec4(c,clamp(max(c.b,c.r)*.9,0.,1.)); }` })), 944); }
}
function makePads(add) { // glowing arrows laid on the road, with a low curtain of light down each side
  const P = [], A = [], ix = [], W = 1.75, H = 6; pads.forEach((q, n) => { for (const kind of [0, 1, -1]) { const o = P.length / 3; for (let i = 0; i <= 10; i++) { const t = i / 10; for (const s of [-1, 1]) { const p = q.at((t - .5) * 2 * H, kind ? kind * W : s * W); P.push(p[0], p[1] + (kind ? .02 + (s + 1) * .5 : .035), p[2]); A.push(kind ? (s + 1) / 2 : s, t, kind ? 1 : 0); } if (i) ix.push(o + i * 2 - 2, o + i * 2 - 1, o + i * 2, o + i * 2, o + i * 2 - 1, o + i * 2 + 1); } } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('a', new T.Float32BufferAttribute(A, 3)); g.setIndex(ix);
  padM = add(new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, ...KEEP, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10, uniforms: { uTime: U.uTime, k: { value: 1 } }, vertexShader: `attribute vec3 a; varying vec3 v; varying float D; void main(){ v=a; vec3 p=position; D=length(cameraPosition-p); p.y+=${FAR_LIFT}; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `varying vec3 v; varying float D; uniform float uTime,k; void main(){ float out_=smoothstep(900.,500.,D), t=uTime*1.5; if(v.z>.5){ float f=pow(max(1.-v.x,0.),2.2)*(.6+.4*sin((v.y*3.-t)*6.283))*smoothstep(0.,.08,v.y)*smoothstep(1.,.92,v.y); gl_FragColor=vec4(vec3(.05,.75,1.)*2.6*k,f*.8*out_); return; }
      float x=abs(v.x), c=fract(v.y*3.+x*.42-t), aa=fwidth(v.y*3.+x*.42)+.02, band=smoothstep(.0,aa,c)*smoothstep(.46+aa,.46,c)*smoothstep(.84,.8,x), edge=smoothstep(.9,.93,x)*smoothstep(1.,.97,x); float in_=smoothstep(0.,.06,v.y)*smoothstep(1.,.94,v.y);
      vec3 col=mix(vec3(.0,.42,1.),vec3(.25,1.,.95),v.y)*2.6*k; float a=max(band*.92,edge*.9); gl_FragColor=vec4(mix(vec3(.004,.012,.03),col,a),max(a,.62)*in_*out_); }` })), 7);
}

/* ---------- driving ---------- */
export const fill = n => { nos.v = Math.min(1, nos.v + n); };
const SKILL = { 'Near Miss': .09, Air: .05, 'Great Air': .1, 'Sky High': .16, 'Board Smash': .25, 'Sky Rider': .5 }; game.onSkill = n => { if (SKILL[n]) fill(SKILL[n]); };
export function boostStep(dt, c, want) { // before the car moves: is the tank open?
  const n = nos, can = save.set.loot && want && !n.dry && n.v > 0 && c.gear > 0 && c.vf > -1; if (can && !n.hold && n.v < .06) { n.dry = true; return boostStep(dt, c, want); } if (!want) n.dry = false;
  if (can && !n.hold) { snd.nos(); rumble(.35, .6, 220); } n.hold = can; if (can) { n.v -= dt / LAST; if (n.v <= 0) { n.v = 0; n.dry = true; } } else n.v = Math.min(1, n.v + dt * (.012 + (c.on > 1 && c.vf > 0 && c.speed > 9 && Math.abs(c.beta || 0) > .2 ? .075 : 0)));
  n.on = damp(n.on, can ? 1 : 0, can ? 14 : 7, dt); if (n.on < .002) n.on = 0; n.pad = Math.max(0, n.pad - dt); const p = smooth(0, .4, n.pad); n.k = Math.max(n.on, p); c.boost = n.on * 7 + p * 13;
}
const run = { n: 0, cr: 0, t: 0 }; let tipT = 0;
const hitAt = (o, px, pz, c, R) => { const ex = c.x - px, ez = c.z - pz, l = ex * ex + ez * ez, t = l && l < 400 ? clamp(((o.x - px) * ex + (o.z - pz) * ez) / l, 0, 1) : 1; return Math.hypot(o.x - px - ex * t, o.z - pz - ez * t) < R; };
export function updateLoot(dt, c, px, pz) {
  if (!save.set.loot) return; run.t -= dt; if (run.t <= 0) run.n = run.cr = 0; const reach = 1.25 + c.hw;
  for (const q of rows) { const d = Math.hypot(q.x - c.x, q.z - c.z); if (q.t > 0 && (q.t -= dt) <= 0) { if (d < 330) q.t = 4; else for (const o of q.L) { o.on = true; o.k = 0; } } if (d > q.r + 12) continue;
    for (const o of q.L) { if (!o.on || Math.abs(c.y + .8 - o.y) > (o.air ? 3.6 : 2.2) || !hitAt(o, px, pz, c, reach + (o.air ? 1.6 : 0) + (o.big ? .8 : 0))) continue; o.on = false; o.k = .001; q.t ||= BACK; run.n++; run.t = 2.4; let cr = o.cr, note = ''; save.coins = (save.coins || 0) + 1; snd.coin(run.n - 1, o.big); rumble(.05, .25, 45); sparks(o.x, o.y, o.z, 0, 0, o.big ? 26 : 5, c.vx * .9, c.vz * .9); if (q.L.every(w => !w.on)) { cr += q.bonus; note = 'Full row'; snd.bank(); } run.cr += cr; reward(cr, cr * .12); pick(run.n, run.cr, note); if (!save.tips.coin) { save.tips.coin = 1; toast('Coins are worth ' + COIN + ' CR each', 'Take a whole row for ' + ROW + ' CR more', 'gold', 4200); } } }
  for (const o of tanks) { const d = Math.hypot(o.x - c.x, o.z - c.z); if (o.t > 0 && (o.t -= dt) <= 0) { if (d < 330) o.t = 4; else { o.on = true; o.k = 0; } } if (d > 14 || !o.on || Math.abs(c.y - o.y) > 2.4 || !hitAt(o, px, pz, c, reach + .3)) continue; o.on = false; o.k = .001; o.t = BACK * .7; fill(.4); snd.bottle(); rumble(.2, .4, 120); for (let i = 0; i < 9; i++) puff(o.x, o.y + .7, o.z, c.vx * .75 + (Math.random() - .5) * 5, 1 + Math.random() * 2, c.vz * .75 + (Math.random() - .5) * 5, .15, 1.1, .5, .25, .65, 1, .4); if (!save.tips.nos) { save.tips.nos = 1; toast('Boost bottle', matchMedia('(pointer:coarse)').matches ? 'Hold BOOST to use it' : 'Hold Shift to use it', 'good', 4200); } }
  for (const q of pads) { q.t -= dt; if (q.t > 0 || Math.abs(q.x - c.x) > 14 || Math.abs(q.z - c.z) > 14 || Math.abs(c.y - q.y) > 1.6 || c.on < 1) continue; const s = Math.sin(q.yaw), k = Math.cos(q.yaw), ex = c.x - px, ez = c.z - pz, m = Math.min(4, Math.hypot(ex, ez)), hitP = [0, .5, 1].some(t => { const dx = px + ex * t - q.x, dz = pz + ez * t - q.z; return Math.abs(dx * s + dz * k) < 6 + m * .3 && Math.abs(dx * k - dz * s) < 1.75 + c.hw * .7; }); if (!hitP || c.vx * s + c.vz * k < 3) continue; q.t = 2.5; nos.pad = 1.35; snd.pad(); rumble(.7, .7, 320); }
}
export function resetLoot() { for (const q of rows) { q.t = 0; for (const o of q.L) { o.on = true; o.k = 0; } } for (const o of tanks) { o.t = 0; o.on = true; o.k = 0; } run.n = run.cr = 0; }
// dots for the small map: what is still there to take nearby
export function dots(x, z, out) { if (!save.set.loot) return; for (const q of pads) if (Math.abs(q.x - x) < 420 && Math.abs(q.z - z) < 420) out.push([q.x, q.z, '#27e0ff', 7]); for (const q of rows) if (Math.abs(q.x - x) < 460 && Math.abs(q.z - z) < 460) for (const o of q.L) if (o.on) out.push([o.x, o.z, '#ffc933', o.big ? 7 : 4]); for (const o of tanks) if (o.on && Math.abs(o.x - x) < 420 && Math.abs(o.z - z) < 420) out.push([o.x, o.z, '#4a9bff', 7, 1]); }
export const spots = () => save.set.loot ? { rows: rows.filter(q => q.L.some(o => o.on)), tanks: tanks.filter(o => o.on), pads } : { rows: [], tanks: [], pads: [] };

/* ---------- drawing ---------- */
const M = new T.Matrix4(), Qn = new T.Quaternion(), E = new T.Euler(), P3 = new T.Vector3(), S3 = new T.Vector3(), dir = new T.Vector3(), v = new T.Vector3();
function flames(x, y, z, yaw, pitch, len, w, ex, k, f, root) { const s = Math.sin(yaw), q = Math.cos(yaw), t = U.uTime.value, B = root?.userData.body, L = ex || [[w * .24, .34, -len * .49]]; for (const [ax, ay, az, one] of L) for (const u of one ? [0] : [-1, 1]) { if (f.n >= FL - 1) return; const a = ax * u; if (B) { v.set(a, ay, az).applyMatrix4(B.matrixWorld); } else v.set(x + q * a + s * az, y + ay + Math.sin(pitch) * az, z - s * a + q * az); const l = k * (1.35 + .16 * Math.sin(t * 47 + u * 2 + ay * 9) + .1 * Math.sin(t * 83 + u)); fa.array.set([v.x, v.y, v.z, Math.min(1, k * 1.1)], f.n * 4); fd.array.set([-s, -.05 - Math.sin(pitch) * .9, -q, l], f.n * 4); f.n++; fa.array.set([v.x - s * .06, v.y, v.z - q * .06, k], f.n * 4); fd.array.set([0, 0, 0, -(L.length > 1 ? .13 : .19) * (.85 + l * .15)], f.n * 4); f.n++; glow(v.x - s * .2, v.y, v.z - q * .2, L.length > 1 ? .2 : .34, .03 * k, .12 * k, .5 * k); } }
export function drawLoot(dt) { // call between beginLights and endLights
  const on = save.set.loot && game.state !== 'title' && game.state !== 'photo', c = game.car, t = U.uTime.value, cam = camera.position; near.visible = far.visible = can.visible = halo.visible = padM.visible = on; const f = { n: 0 }; let a = 0, b = 0, d = 0, h = 0;
  if (on) { camera.getWorldDirection(dir); gold.emissiveIntensity = lerp(.1, .42, Math.max(env.night, env.gloom)); tin.emissiveIntensity = lerp(.06, .34, Math.max(env.night, env.gloom)); padM.material.uniforms.k.value = lerp(1.15, .72, env.night);
    const ring = (o, r, R, G, B, e) => { if (h < HALO) { ha.array.set([o.x, o.y + .05, o.z, r], h * 4); hc.array.set([R * e, G * e, B * e], h * 3); hg.array.set([o.gx, o.gz], h * 2); h++; } }, bright = lerp(1.1, .6, env.night);
    for (const q of rows) { const D = Math.hypot(q.x - cam.x, q.z - cam.z); if (D > 620 + q.r) continue; for (const o of q.L) { if (!o.on && !o.k) continue; const dx = o.x - cam.x, dz = o.z - cam.z, e = Math.hypot(dx, dz); if (o.on && (e > 620 || e > 12 && dx * dir.x + dz * dir.z < -e * .2)) continue; let s = o.big ? 2.3 : 1.15; P3.set(o.x, o.y + Math.sin(t * 2.2 + o.i * .7) * .07, o.z); if (!o.on) { o.k += dt / .17; if (o.k >= 1) { o.k = 0; continue; } P3.lerp(v.set(c.x, c.y + .9, c.z), o.k * o.k); s *= 1 - o.k * .85; } else s *= 1 + smooth(60, 420, e) * .45; Qn.setFromEuler(E.set(0, t * 2.5 + o.i * .42 + o.k * 6, 0)); M.compose(P3, Qn, S3.setScalar(s)); if ((e < 75 || o.big && e < 200) && a < NEAR) near.setMatrixAt(a++, M); else if (b < FAR) far.setMatrixAt(b++, M); } }
    for (const o of tanks) { if (!o.on && !o.k) continue; const dx = o.x - cam.x, dz = o.z - cam.z, e = Math.hypot(dx, dz); if (e > 520 || e > 12 && dx * dir.x + dz * dir.z < -e * .2 || d >= CANS) continue; let s = 1.15; P3.set(o.x, o.y + .92 + Math.sin(t * 2) * .07, o.z); if (!o.on) { o.k += dt / .17; if (o.k >= 1) { o.k = 0; continue; } P3.lerp(v.set(c.x, c.y + .6, c.z), o.k * o.k); s *= 1 - o.k * .85; } else { s *= 1 + smooth(60, 400, e) * .4; ring(o, 1.6, .08, .45, 1.6, bright); } Qn.setFromEuler(E.set(-Math.PI / 2 + .3, t * 1.7, 0, 'YXZ')); E.order = 'XYZ'; M.compose(P3, Qn, S3.setScalar(s)); can.setMatrixAt(d++, M); }
    if (nos.k > .03 && c && (game.state === 'drive' || game.state === 'race')) { const u = game.root.userData; flames(c.x, c.y, c.z, c.yaw, c.pitch, u.len, u.w, game.spec.ex, nos.k, f, game.root); }
    if (game.race) for (const p of game.race.rivals) if (p.nosK > .03 && Math.hypot(p.x - cam.x, p.z - cam.z) < 240) flames(p.x, p.y, p.z, p.yaw, p.pitch, p.root.userData.len, p.root.userData.w, p.spec.ex, p.nosK, f, p.root); }
  near.count = a; far.count = b; can.count = d; near.instanceMatrix.needsUpdate = far.instanceMatrix.needsUpdate = can.instanceMatrix.needsUpdate = true; halo.geometry.instanceCount = h; halo.visible = on && h > 0; ha.needsUpdate = hc.needsUpdate = hg.needsUpdate = true; flame.geometry.instanceCount = f.n; flame.visible = f.n > 0; fa.needsUpdate = fd.needsUpdate = true;
}
export const _loot = { rows, tanks, pads }; // for testing
