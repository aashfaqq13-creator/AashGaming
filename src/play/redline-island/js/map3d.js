// The maps in 3D. The big map is the real island seen from the air; the corner map is a small, light model of it
import * as T from 'three';
import { clamp, lerp, smooth, damp, angDiff } from './util.js';
import { SIZE, HALF, CELL, GRID, OUTLINES, HILLS } from './map.js';
import { roads, land, roadAt } from './world.js';
import { renderer, scene, env, U, Q, look, probe, updateSky, aimMap, renderFrame, cutCamera } from './gfx.js';
import { heightTex, updateTerrain, sea } from './land.js';
import { updateFlora, uLean, farTrees, billTex } from './flora.js';
import { updateProps } from './props.js';

const under = { road: null, i: 0, t: 0, lat: 0, y: 0, edge: 1e9, s: 0 };
export function topAt(x, z) { roadAt(x, z, under); const l = Math.max(0, land(x, z)); return under.road && under.edge < 2 ? Math.max(l, under.y) : l; } // bridges count

/* ---------- roads and routes as ribbons that never get too thin to see ---------- */
// rb: across x and z, half width in metres, distance along. sk: side, kind (0 main road, 1 city street, 2 dirt)
function ribbon(L) {
  const p = [], rb = [], sk = [], ix = [];
  for (const { P, st, kind } of L) { const m = P.closed ? P.n : P.n - 1, N = Math.max(2, Math.round(m / st)); let s = 0, lx = 0, lz = 0;
    for (let k = 0; k <= N; k++) { const i = Math.round(k * m / N) % P.n, x = P.x[i], z = P.z[i], hw = P.hw.length ? P.hw[i] : P.hw; if (k) s += Math.hypot(x - lx, z - lz); lx = x; lz = z;
      for (const e of [-1, 1]) { p.push(x, P.y[i] + .3, z); rb.push(-P.tz[i] * e, P.tx[i] * e, hw, s); sk.push(e, kind); } const v = p.length / 3; if (k) ix.push(v - 4, v - 3, v - 2, v - 3, v - 1, v - 2); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('rb', new T.Float32BufferAttribute(rb, 4)); g.setAttribute('sk', new T.Float32BufferAttribute(sk, 2)); g.setIndex(ix); return g;
}
const RIB_V = `attribute vec4 rb; attribute vec2 sk; uniform float uPx,uMin,uK,uLift; varying vec4 vR; varying float vPx;
void main(){ float D=distance(cameraPosition,position), px=uMin*(sk.y>1.5?.8:sk.y>.5?.66:1.), w=max(rb.z*uK,D*uPx*px); vec3 p=position+vec3(rb.x,0.,rb.y)*w, v=p-cameraPosition; float L=length(v);
  p-=v/L*min(L*.4,uLift+L*.011); /* a little nearer the eye, so the ground never cuts into it */ vR=vec4(sk,rb.w,w); vPx=w/(D*uPx); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const RIB_F = `varying vec4 vR; varying float vPx; uniform float uTime,uStep,uGain,uAl; void main(){ float e=abs(vR.x), aa=min(1.3/vPx,.7), a=smoothstep(1.,1.-aa,e); vec3 c;
  #ifdef ROUTE
  float g=fract(vR.z/uStep-uTime*.55+e*vR.w/uStep*.8), q=smoothstep(.02,.12,g)*smoothstep(.42,.3,g); 
  #ifdef FLAT
  c=mix(vec3(.0,.42,1.),vec3(.45,.95,1.),q);
  #else
  c=mix(vec3(.0,.2,1.),vec3(.05,.62,1.),q);
  #endif
  c=mix(vec3(.0,.06,.16),c,smoothstep(.86,.86-aa,e));
  #else
  float r=smoothstep(.74,.74-aa*.8,e); vec3 k=vR.y>1.5?vec3(.86,.55,.25):vR.y>.5?vec3(.86,.86,.88):vec3(1.,.93,.78); c=mix(vec3(.025,.03,.045),k,r); if(vR.y>1.5) a*=mix(.45,1.,step(.32,fract(vR.z/uStep)));
  #endif
  gl_FragColor=vec4(c*uGain,a*uAl);
  #ifdef FLAT
  gl_FragColor.rgb=sqrt(gl_FragColor.rgb);
  #endif
}`;
const ribMat = (route, flat, o = {}) => new T.ShaderMaterial({ vertexShader: RIB_V, fragmentShader: RIB_F, defines: { ...(route ? { ROUTE: '' } : {}), ...(flat ? { FLAT: '' } : {}) }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
  uniforms: { uPx: { value: .001 }, uMin: { value: 2 }, uK: { value: .5 }, uLift: { value: 1 }, uTime: U.uTime, uStep: { value: 60 }, uGain: { value: 1 }, uAl: { value: 1 } }, ...o });
let roadM, roadG, routeM, ghostM, miniRoad, miniFaint, miniRoute; const none = new T.BufferGeometry(); none.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0], 3));
// The blue line: P is a route from roadnet.js, or null
export function setPath(P) { if (!routeM) return; const old = routeM.geometry, g = P ? ribbon([{ P, st: 2, kind: 0 }]) : none; for (const m of [routeM, ghostM, miniRoute]) { m.geometry = g; m.userData.on = !!P; } if (old !== none) old.dispose(); }

/* ---------- the big map: a camera over the real island ---------- */
export const view = { on: false, held: false, x: 0, z: 0, y: 0, d: 4000, yaw: 0, pit: .8 }, goal = { ...view }; let wires = [], tiny = [], kept = null, intro = 1; const from = {}, CALM = matchMedia('(prefers-reduced-motion: reduce)');
const cam = new T.PerspectiveCamera(34, 1, 10, 20000), vp = new T.Matrix4(), inv = new T.Matrix4(), v = new T.Vector3(), dir = new T.Vector3(), still = new T.Vector3(); cam.layers.enable(2); // layer 2: only on the map
// Draw heights taller than they are, so hills stand out from far up. It is done in the camera, so everything stretches together
const eye = new T.Vector3(), sq = new T.Matrix4(); function stretchy(c) { c.tall = 1; c.updateMatrixWorld = function (f) { T.Object3D.prototype.updateMatrixWorld.call(this, f); this.matrixWorld.premultiply(sq.makeScale(1, 1 / this.tall, 1)); this.matrixWorldInverse.copy(this.matrixWorld).invert(); }; return c; } stretchy(cam);
let EDGE = []; const SHOT = 9.4; // the hour the map is lit for
const tallAt = d => lerp(1, 1.75, smooth(700, 4200, d));
function pose(c, o) { const s = Math.cos(o.pit) * o.d, t = c.tall = tallAt(o.d), y = (o.y || 0) * t; c.aspect = innerWidth / Math.max(1, innerHeight); c.near = Math.max(4, o.d * .06); c.far = o.d * 3 + 9000; c.position.set(o.x + Math.sin(o.yaw) * s, y + Math.sin(o.pit) * o.d, o.z + Math.cos(o.yaw) * s); c.lookAt(o.x, y, o.z); c.updateProjectionMatrix(); c.updateMatrixWorld(); }
// far enough away to see both islands, clear of the panel on wide windows
const lens = stretchy(new T.PerspectiveCamera(cam.fov));
export function whole() { const wide = innerWidth > 900, o = { x: wide ? -170 : 60, z: 0, y: 0, yaw: 0, pit: innerWidth < innerHeight ? .85 : .66, d: 3000 }; for (; o.d < 16000; o.d *= 1.025) { let x = 0, a = 9, b = -9; for (let k = 0; k < 3; k++) { pose(lens, o); x = 0; a = 9; b = -9; for (const [X, Z, Y] of EDGE) { v.set(X, Y, Z).project(lens); x = Math.max(x, Math.abs(v.x)); a = Math.min(a, v.y); b = Math.max(b, v.y); } o.z -= (a + b - .02) * o.d * .3; } if (x < .96 && a > -.94 && b < .93) break; } return o; }
let most = 7000; const tilt = d => lerp(.3, .5, smooth(1200, 5000, d));
export function limit() { goal.x = clamp(goal.x, -HALF * .95, HALF * .95); goal.z = clamp(goal.z, -HALF * .95, HALF * .95); goal.d = clamp(goal.d, 170, most); goal.pit = clamp(goal.pit, tilt(goal.d), 1.36); }
export function enter(car) {
  kept = {}; for (const k of ['hour', 'rain', 'wet', 'snow', 'haze', 'dark', 'flash', 'lightning', 'cover']) kept[k] = env[k]; kept.u = [U.uStorm.value, U.uBow.value, U.uBolt.value.w];
  Object.assign(env, { hour: SHOT, rain: 0, wet: 0, snow: 0, haze: 0, dark: 0, flash: 0, lightning: 0, cover: .3 }); U.uStorm.value = U.uBow.value = U.uBolt.value.w = U.uHp.value.w = 0; updateSky(true); U.uFogP.value[0] = 0; // always a clear morning up here, with no haze; snow on the ground stays
  for (const w of wires) w.visible = false; roadM.visible = roadG.visible = true; routeM.visible = ghostM.visible = !!routeM.userData.on;
  const w = whole(); most = w.d * 1.15; Object.assign(goal, w); intro = CALM.matches ? 1 : 0; Object.assign(from, { x: car.x, z: car.z, d: 420, yaw: car.yaw + Math.PI, pit: .5 }); from.yaw = angDiff(from.yaw, 0); Object.assign(view, intro ? goal : from); view.y = topAt(view.x, view.z); view.on = true; cutCamera();
}
export function leave() { view.on = false; const { u, ...e } = kept; Object.assign(env, e); [U.uStorm.value, U.uBow.value, U.uBolt.value.w] = u; for (const w of [...wires, ...tiny]) w.visible = true; roadM.visible = roadG.visible = routeM.visible = ghostM.visible = false; uLean.value = 0; aimMap(0, 0, 0); updateSky(true); cutCamera(); }
export function drawView(dt) {
  limit(); const o = view, k = 11;
  if (intro < 1) { intro = Math.min(1, intro + dt / 1.15); const t = intro * intro * (3 - 2 * intro), s = smooth(0, .8, intro); for (const q of ['x', 'z', 'yaw', 'pit']) o[q] = lerp(from[q], goal[q], q === 'pit' ? s : t); o.d = Math.exp(lerp(Math.log(from.d), Math.log(goal.d), s)); }
  else { for (const q of ['x', 'z', 'pit', 'yaw']) o[q] = damp(o[q], goal[q], k, dt); o.d = Math.exp(damp(Math.log(o.d), Math.log(goal.d), k, dt)); }
  if (!o.held) o.y = damp(o.y, Math.max(0, land(o.x, o.z)), intro < 1 ? 6 : 3, dt); /* keeps still while you drag, so the ground stays under the pointer */ pose(cam, o); const g = (Math.max(0, land(cam.position.x, cam.position.z)) + 30) * cam.tall; if (cam.position.y < g) { cam.position.y = g; cam.lookAt(o.x, o.y * cam.tall, o.z); cam.updateMatrixWorld(); } eye.setFromMatrixPosition(cam.matrixWorld);
  vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); inv.copy(vp).invert();
  const px = 2 * Math.tan(cam.fov * Math.PI / 360) / innerHeight, step = 2 ** Math.round(Math.log2(o.d * .055)); for (const m of [roadM, roadG, routeM, ghostM]) { const u = m.material.uniforms; u.uPx.value = px; u.uStep.value = step; } roadM.material.uniforms.uAl.value = lerp(.5, 1, smooth(350, 1300, o.d)); roadG.material.uniforms.uAl.value = .34 * smooth(1700, 3200, o.d); // roads behind a hill show through it faintly
  const trees = Q.trees; Q.trees = 10; updateTerrain(cam.position, cam.position.y - o.y, 1e9); updateFlora(cam.position, still); Q.trees = trees; uLean.value = smooth(.45, 1.3, o.pit) * 1.5; updateProps(dt, U.uTime.value, cam.position.x, cam.position.z);
  const fine = o.d < 1700; if (tiny[0].visible !== fine) for (const m of tiny) m.visible = fine; sea.position.set(o.x, 0, o.z); const R = o.d > 2300 ? 2900 : o.d > 900 ? 1500 : 700; aimMap(R > 2000 ? 0 : o.x, R > 2000 ? 0 : o.z, R); probe.set(0, 0, 0); look.blur = look.dof = 0; look.vignette = .16; renderFrame(dt, cam);
}
// Where a place shows on screen: [x, y, how near]. near 0 = behind the camera
export function project(x, y, z, o) { const e = vp.elements, w = e[3] * x + e[7] * y + e[11] * z + e[15]; if (w <= 0) { o[2] = 0; return o; } o[0] = ((e[0] * x + e[4] * y + e[8] * z + e[12]) / w * .5 + .5) * innerWidth; o[1] = (.5 - (e[1] * x + e[5] * y + e[9] * z + e[13]) / w * .5) * innerHeight; o[2] = 1; return o; }
// Is a place in view, or is there a hill in front of it?
export function seen(x, y, z) { const c = eye, dx = c.x - x, dy = c.y - y, dz = c.z - z, m = Math.min(1, 345 / Math.max(dy, 1)); for (let i = 1; i <= 26; i++) { const t = m * i / 26 * (i / 26 * .6 + .4); if (land(x + dx * t, z + dz * t) > y + dy * t + 3) return false; } return true; }
const ray = (px, py) => { v.set(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2, .5).applyMatrix4(inv); return dir.copy(v).sub(eye).normalize(); };
// The spot on the ground under the pointer, or null for the sky
export function pick(px, py) { const d = ray(px, py), c = eye; if (d.y > -.02) return null; let t = Math.max(0, (c.y - 350) / -d.y); const end = c.y / -d.y, st = Math.max(2, (end - t) / 260); for (; t < end; t += st) if (c.y + d.y * t < land(c.x + d.x * t, c.z + d.z * t)) { let a = t - st, b = t; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; c.y + d.y * m < land(c.x + d.x * m, c.z + d.z * m) ? b = m : a = m; } t = b; return { x: c.x + d.x * t, z: c.z + d.z * t }; } return { x: c.x + d.x * end, z: c.z + d.z * end }; }
// The same on a level plane, for dragging the map about
export function plane(px, py, y) { const d = ray(px, py), c = eye, t = d.y < -.03 ? (c.y - y) / -d.y : 1e9; return t < view.d * 4 ? { x: c.x + d.x * t, z: c.z + d.z * t } : null; }

/* ---------- the corner map: a model of the land round the car ---------- */
const mini = { scene: null, cam: stretchy(new T.PerspectiveCamera(50, 1.6, 8, 2600)), lift: 0, sky: new T.Color(), rt: null, vp: new T.Matrix4(), box: null, t: 0, land: null, x: 0, y: 0, z: 0 }; const CELLS2 = 168, C2 = 10;
export function initMap3(img) {
  scene.traverse(o => { if (o.isLineSegments) wires.push(o); else if (o.userData.tiny || o.isMesh && ['marks', 'glow'].includes(o.material.customProgramCacheKey?.())) tiny.push(o); }); // tiny: rails, low walls and paint, too small to see from high up
  EDGE = [...OUTLINES[0], ...OUTLINES[1], ...HILLS.slice(0, 5)].map(([x, z]) => [x, z, Math.max(0, land(x, z))]);
  const g = ribbon(roads.map(P => ({ P, st: 3, kind: P.kind === 'dirt' ? 2 : P.kind === 'city' ? 1 : 0 }))), mesh = (geo, mat, order, to) => { const m = new T.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; m.matrixAutoUpdate = false; to.add(m); return m; };
  roadM = mesh(g, ribMat(0, 0), 6, scene); routeM = mesh(none, ribMat(1, 0), 8, scene); ghostM = mesh(none, ribMat(1, 0, { depthTest: false }), 7, scene); roadG = mesh(g, ribMat(0, 0, { depthTest: false }), 6, scene); for (const m of [roadM, roadG, routeM, ghostM]) { m.layers.set(2); m.visible = false; }
  for (const m of [roadM, roadG]) { m.material.uniforms.uMin.value = 2.3; m.material.uniforms.uGain.value = 1.25; } for (const m of [routeM, ghostM]) { m.material.uniforms.uMin.value = 4.2; m.material.uniforms.uK.value = .8; m.material.uniforms.uGain.value = 1.15; } ghostM.material.uniforms.uAl.value = .42;
  // the small model: land, water, buildings and roads
  const S = mini.scene = new T.Scene(), tex = new T.CanvasTexture(img); tex.flipY = false; tex.generateMipmaps = true; tex.minFilter = T.LinearMipmapLinearFilter; tex.anisotropy = 4;
  const n = CELLS2, pos = [], ix = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) pos.push((i - n / 2) * C2, 0, (j - n / 2) * C2); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; ix.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
  const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); lg.setIndex(ix); const FADE = 'uniform vec3 uEye,uSky; uniform float uNight; uniform vec4 uSno; vec3 fade(vec3 c,vec3 p){ c*=mix(1.,.6,uNight); return mix(c,uSky,smoothstep(330.,900.,distance(p.xz,uEye.xz))*.92); }', eye2 = mini.eye = { value: new T.Vector3() }, air = { uEye: eye2, uSky: { value: mini.sky }, uNight: U.uNight, uSno: U.uSno };
  mini.land = mesh(lg, new T.ShaderMaterial({ uniforms: { uH: { value: heightTex }, uMap: { value: tex }, uAt: { value: new T.Vector2() }, ...air },
    vertexShader: `uniform sampler2D uH; uniform vec2 uAt; varying vec3 vP; varying float vH; void main(){ vec2 p=position.xz+uAt; vH=texture2D(uH,((p+${HALF.toFixed(1)})/${CELL.toFixed(1)}+.5)/${GRID.toFixed(1)}).r; vP=vec3(p.x,max(vH,0.),p.y); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    fragmentShader: `varying vec3 vP; varying float vH; uniform sampler2D uMap,uH; ${FADE} float ht(vec2 p){ return max(texture2D(uH,((p+${HALF.toFixed(1)})/${CELL.toFixed(1)}+.5)/${GRID.toFixed(1)}).r,0.); } void main(){ vec3 c=texture2D(uMap,(vP.xz+${HALF.toFixed(1)})/${SIZE.toFixed(1)}).rgb; float l=dot(c,vec3(.3,.6,.1)); if(vH>0.){ vec3 n=normalize(vec3(ht(vP.xz-vec2(6.,0.))-ht(vP.xz+vec2(6.,0.)),7.,ht(vP.xz-vec2(0.,6.))-ht(vP.xz+vec2(0.,6.)))); c=mix(vec3(l),c,1.05); c=mix(c,vec3(.8,.85,.92),uSno.x*.85*smoothstep(.45,.8,n.y)); c*=.46+.8*max(dot(n,vec3(-.5,.62,-.6)),0.); } else c*=.82; gl_FragColor=vec4(fade(c,vP),1.); }` }), 0, S);
  const bp = [], bn = [], bc = [], bi = [], bm = []; /* bm: middle of the building, and the ground under it */ scene.traverse(o => { if (!o.isMesh || o.isInstancedMesh) return; const k = o.material.customProgramCacheKey?.() + '', a = o.geometry.attributes; if (!(a.bp && k.startsWith('build') || k === 'roof') || !a.color) return; const s = bp.length / 3; for (let i = 0; i < a.position.count; i++) { const x = a.position.getX(i), z = a.position.getZ(i), y = land(x, z), h = a.position.getY(i) - y; bp.push(x, y + (h < 9 ? h : 9 + (h - 9) * .62), z); if (a.bp && i % 20 === 0) { let mx = 0, mz = 0; for (let j = 0; j < 20; j++) { mx += a.position.getX(i + j) / 20; mz += a.position.getZ(i + j) / 20; } for (let j = 0; j < 20; j++) bm.push(mx, mz, y); } else if (!a.bp) bm.push(x, z, y); bn.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)); bc.push(a.color.getX(i), a.color.getY(i), a.color.getZ(i)); } const I = o.geometry.index; for (let i = 0; i < I.count; i++) bi.push(s + I.getX(i)); });
  const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(bp, 3)); bg.setAttribute('normal', new T.Float32BufferAttribute(bn, 3)); bg.setAttribute('color', new T.Float32BufferAttribute(bc, 3)); bg.setAttribute('mid', new T.Float32BufferAttribute(bm, 3)); bg.setIndex(bi);
  mesh(bg, new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, uniforms: air, vertexShader: 'attribute vec3 color,mid; uniform vec3 uEye; varying vec3 vC,vN,vP; void main(){ vC=color; vN=normal; vP=position; vec2 a=cameraPosition.xz-uEye.xz, b=mid.xy-uEye.xz; float t=clamp(dot(a,b)/dot(a,a),0.,1.), k=smoothstep(30.,130.,length(b-a*t)); vP.y=mid.z+(position.y-mid.z)*mix(.14,1.,k); /* buildings sink where they would hide the car */ gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
    fragmentShader: `varying vec3 vC,vN,vP; ${FADE} void main(){ vec3 c=sqrt(vC); c=mix(vec3(dot(c,vec3(.33))),c,.7); c=mix(c,vec3(.86,.9,.96),uSno.x*.8*max(vN.y,0.)); c*=.5+.55*max(vN.y,0.)+.2*vN.x+.12*vN.z; float a=vP.y/5.5, b=(vP.x+vP.z)/7., f=max(fwidth(a),fwidth(b)), id=fract(sin(dot(floor(vec2(a,b)),vec2(12.9,78.2)))*437.5), wl=uNight*(1.-abs(vN.y))*mix(.3,step(.42,id)*step(.3,fract(a))*step(.3,fract(b)),smoothstep(.7,.3,f)); /* lit windows at night */ c=fade(c*vec3(.94,.98,1.05),vP)+vec3(.85,.62,.3)*wl*.75*smoothstep(900.,300.,distance(vP.xz,uEye.xz)); gl_FragColor=vec4(c,.96); }` }), 6, S);
  mini.trees = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { tB: { value: billTex }, uSz: { value: farTrees.size }, ...air }, vertexShader: `attribute vec4 ip,it; uniform vec2 uSz[${farTrees.cols}]; varying vec2 vU; varying vec3 vC,vP; varying float vY; void main(){ int k=int(it.w+.5); vec2 sz=uSz[k]*ip.w*1.4, d=normalize(cameraPosition.xz-ip.xz); vec3 p=ip.xyz+vec3(d.y,0.,-d.x)*position.x*sz.x+normalize(vec3(-d.x*.3,1.,-d.y*.3))*position.y*sz.y; vU=vec2((it.w+position.x*.5+.5)/${farTrees.cols}.,position.y*.5); vC=it.rgb; vY=position.y; vP=ip.xyz; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform sampler2D tB; varying vec2 vU; varying vec3 vC,vP; varying float vY; ${FADE} void main(){ vec4 c=texture2D(tB,vU,-1.); if(c.a<.4) discard; vec3 k=c.rgb/c.a*sqrt(vC)*(.55+.9*vY); k=mix(k,vec3(.82,.87,.94),uSno.x*.75*vY); gl_FragColor=vec4(fade(k,vP),1.); }` });
  mini.groves = farTrees.list.map(q => { const m = new T.Mesh(q.geometry, mini.trees); m.renderOrder = 1; m.matrixAutoUpdate = false; S.add(m); return m; });
  miniFaint = mesh(g, ribMat(0, 1, { depthTest: false }), 3, S); Object.assign(miniFaint.material.uniforms, { uMin: { value: 2 }, uK: { value: .62 }, uLift: { value: 5 }, uGain: { value: .9 }, uAl: { value: .42 } }); /* roads show faintly through trees */
  miniRoad = mesh(g, ribMat(0, 1), 4, S); miniRoute = mesh(none, ribMat(1, 1, { depthTest: false }), 8, S); /* the way to go shows through buildings and hills */ Object.assign(miniRoad.material.uniforms, { uMin: { value: 2.2 }, uK: { value: .62 }, uLift: { value: 34 }, uGain: { value: .95 } }); Object.assign(miniRoute.material.uniforms, { uMin: { value: 3.4 }, uK: { value: .7 }, uLift: { value: 5 }, uGain: { value: 1.1 }, uStep: { value: 46 } });
  mini.quad = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0], 3)).setIndex([0, 1, 2, 1, 3, 2]), new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { t: { value: null }, r: { value: new T.Vector4() }, sz: { value: new T.Vector2(1, 1) } }, vertexShader: 'uniform vec4 r; varying vec2 q; void main(){ q=position.xy; gl_Position=vec4(mix(r.xy,r.zw,position.xy),0.,1.); }', fragmentShader: 'uniform sampler2D t; uniform vec2 sz; varying vec2 q; void main(){ vec2 e=min(q,1.-q)*sz; float d=min(e.x,e.y)/sz.y; vec3 c=texture2D(t,q).rgb; c*=1.-.3*smoothstep(.1,.0,d); gl_FragColor=vec4(c,1.); }' }));
  mini.quad.frustumCulled = false; mini.top = new T.Scene(); mini.top.add(mini.quad); addEventListener('resize', () => { mini.box = null; });
}
// Point the corner map's camera: low behind the car, looking ahead to the horizon, and higher when a hill is in the way
export function aimMini(x, y, z, yaw, speed) {
  const m = mini, c = m.cam, k = lerp(1, 1.55, smooth(10, 80, speed)), T1 = c.tall = 1.6, H = y * T1, s = Math.sin(yaw), q = Math.cos(yaw), B = 185 * k, F = 160 * k; let up = 140 * k; m.x = x; m.y = y; m.z = z; m.fx = s; m.fz = q;
  for (let i = 1; i <= 8; i++) { const t = i / 7; up = Math.max(up, (Math.max(0, land(x - s * B * t, z - q * B * t)) * T1 + 26 - H) / t); } m.lift = Math.abs(up - m.lift) > 400 ? up : m.lift + (up - m.lift) * .07; // eases, so bumps never shake it
  c.position.set(x - s * B, H + m.lift, z - q * B); c.lookAt(x + s * F, H, z + q * F); c.updateMatrixWorld(); m.vp.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
}
// Where a place shows on the corner map, 0 to 1 each way
export const miniScale = w => 2 * Math.tan(mini.cam.fov * Math.PI / 360) * w; // metres from top to bottom of the corner map at that distance
export function onMini(x, y, z, o) { const e = mini.vp.elements, w = e[3] * x + e[7] * y + e[11] * z + e[15]; if (w <= 1) { o[2] = 0; return o; } o[0] = (e[0] * x + e[4] * y + e[8] * z + e[12]) / w * .5 + .5; o[1] = .5 - (e[1] * x + e[5] * y + e[9] * z + e[13]) / w * .5; o[2] = w; return o; }
export function drawMini(el) { // after the main picture
  const m = mini, W = renderer.domElement.width; if (!m.box || ++m.t > 45) { m.t = 0; const b = el.getBoundingClientRect(); if (!b.width) return; m.css = b.height; m.box = [b.left / innerWidth, 1 - b.bottom / innerHeight, b.right / innerWidth, 1 - b.top / innerHeight]; const n = Math.max(2, Math.round(b.width / innerWidth * W)), h = Math.max(2, Math.round(n * b.height / b.width)); m.quad.material.uniforms.sz.value.set(n, h); if (!m.rt || m.rt.width !== n || m.rt.height !== h) { m.rt?.dispose(); m.rt = new T.WebGLRenderTarget(n, h, { samples: 4, minFilter: T.LinearFilter, generateMipmaps: false }); } }
  miniRoad.material.uniforms.uPx.value = miniFaint.material.uniforms.uPx.value = miniRoute.material.uniforms.uPx.value = 2 * Math.tan(m.cam.fov * Math.PI / 360) / m.css; miniRoute.visible = !!miniRoute.userData.on; m.land.material.uniforms.uAt.value.set(Math.round((m.x + m.fx * 400) / C2) * C2, Math.round((m.z + m.fz * 400) / C2) * C2); m.eye.value.set(m.x, m.y, m.z); for (const q of m.groves) { const b = q.geometry.boundingSphere, r = b.radius + 600; q.visible = (b.center.x - m.x - m.fx * 330) ** 2 + (b.center.z - m.z - m.fz * 330) ** 2 < r * r; }
  const sm = renderer.shadowMap, was = sm.autoUpdate; sm.autoUpdate = false; const n = U.uNight.value, g = Math.min(1, env.gloom); m.sky.setRGB(lerp(lerp(.6, .5, g), .06, n), lerp(lerp(.76, .55, g), .1, n), lerp(lerp(.9, .6, g), .2, n)); renderer.setRenderTarget(m.rt); renderer.setClearColor(m.sky, 1); renderer.clear(); renderer.render(m.scene, m.cam); const u = m.quad.material.uniforms; u.t.value = m.rt.texture; u.r.value.set(m.box[0] * 2 - 1, m.box[1] * 2 - 1, m.box[2] * 2 - 1, m.box[3] * 2 - 1); renderer.setRenderTarget(null); renderer.render(m.top, m.cam); sm.autoUpdate = was;
}
// Prepare the corner map's materials while the loading screen is up
export function warmMaps() { const t = new T.WebGLRenderTarget(4, 4, { samples: 4 }); renderer.setRenderTarget(t); renderer.compile(mini.scene, mini.cam); renderer.setRenderTarget(null); renderer.compile(mini.top, mini.cam); t.dispose(); }
