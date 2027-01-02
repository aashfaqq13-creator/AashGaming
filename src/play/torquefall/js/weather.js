// Weather: what the sky is doing, how it changes, and everything that falls, blows or flashes
import * as T from 'three';
import { clamp, lerp, smooth, damp, noise, TAU } from './util.js';
import { scene, camera, U, env, Q, GLOW, updateSky, LIGHT_GLSL, FOG_GLSL } from './gfx.js';
import { land } from './world.js';
import { WASH, HOMES } from './map.js';

/* ---------- kinds of weather ---------- */
// rain, snow 0-1. haze: extra fog per metre. cover: clouds. dark: how black the sky gets. gale: wind in m/s. bolt: strikes a second. cold: snow stays. t: temperature change
export const KINDS = {
  clear:    { name: 'Clear',        cover: .3,  gale: 2,  t: 2,   secs: [110, 210] },
  cloud:    { name: 'Cloudy',       cover: .82, gale: 5,  t: -1,  secs: [80, 150], dark: .06 },
  fog:      { name: 'Fog',          cover: .5,  gale: .6, t: -4,  secs: [90, 150], haze: .0092 },
  rain:     { name: 'Rain',         cover: .88, gale: 7,  t: -3,  secs: [90, 170], rain: .62, dark: .16 },
  storm:    { name: 'Thunderstorm', cover: 1,   gale: 13, t: -5,  secs: [90, 150], rain: 1, haze: .0007, dark: .72, bolt: .17 },
  cyclone:  { name: 'Cyclone',      cover: 1,   gale: 25, t: -5,  secs: [120, 160], rain: .75, dark: .8, bolt: .1, cyc: 1 },
  snow:     { name: 'Snow',         cover: .88, gale: 3,  t: -17, secs: [140, 220], snow: .6, haze: .0016, dark: .05, cold: 1 },
  blizzard: { name: 'Blizzard',     cover: 1,   gale: 19, t: -23, secs: [75, 115], snow: 1, haze: .0155, dark: .24, cold: 1 },
};
// What usually follows what
const NEXT = {
  clear: { cloud: 5, fog: 1.4 }, cloud: { clear: 2.8, rain: 3, snow: 2.2, storm: 1.5 }, fog: { clear: 3, cloud: 2 }, rain: { clear: 2.6, cloud: 2, storm: 2.4 },
  storm: { rain: 2, cloud: 1, cyclone: 2.6 }, cyclone: { rain: 3, cloud: 1 }, snow: { clear: 1.4, cloud: 1.2, blizzard: 2.6 }, blizzard: { snow: 3, cloud: 1 },
};
const NEWS = { fog: ['Fog rolling in', 'Slow down, you cannot see far'], rain: ['Here comes the rain', 'Wet roads have less grip'], storm: ['Thunderstorm', 'Heavy rain and lightning'], cyclone: ['Cyclone warning', 'Strong wind. Watch out for the twister'], snow: ['It is snowing', 'Snowy roads are slippery'], blizzard: ['Blizzard', 'Deep snow and hard to see'] };
export const weather = { kind: 'clear', auto: true, next: 95, news: null, rate: 1 };
const V = { rain: 0, snow: 0, haze: 0, cover: .42, dark: 0, gale: 2, bolt: 0, cyc: 0 }; // where things are right now
const want = k => KINDS[weather.kind][k] || 0;

export function setWeather(kind, now) {
  weather.auto = kind === 'auto'; if (weather.auto) { weather.next = Math.min(weather.next, 60); return; } if (!KINDS[kind]) return; weather.kind = kind;
  if (now) { for (const k in V) V[k] = want(k); env.white = want('cold') ? (kind === 'snow' ? .8 : 1) : 0; env.wet = want('rain') ? Math.max(env.wet, .85) : want('cold') ? 0 : Math.min(env.wet, .1); if (V.cyc) spawn(); apply(0); updateSky(true); }
}
function pickNext() {
  const o = NEXT[weather.kind], h = env.hour, dawn = h > 3.5 && h < 8, L = Object.entries(o).map(([k, w]) => [k, w * (k === 'fog' ? dawn ? 4 : .4 : k === 'snow' ? h > 19 || h < 8 ? 1.6 : 1 : 1)]); let s = Math.random() * L.reduce((a, b) => a + b[1], 0);
  for (const [k, w] of L) if ((s -= w) <= 0) return k; return L[0][0];
}
const near = (a, b, up, down) => a + clamp(b - a, -down, up);
export function updateWeather(dt, racing) {
  const W = weather, warm = Math.abs(player.x) > 2620; if (W.auto) { if (warm && KINDS[W.kind].cold) { W.kind = 'rain'; W.next = 70; } // it never snows on the volcano or in the jungle, unless you ask for it
    if (racing) { if (W.kind === 'cyclone') W.kind = 'rain'; if (W.kind === 'blizzard') W.kind = 'snow'; } // no monsters during a race unless they were asked for
    else if ((W.next -= dt) <= 0) { W.kind = pickNext(); if (warm && KINDS[W.kind].cold) W.kind = 'rain'; const [a, b] = KINDS[W.kind].secs; W.next = a + Math.random() * (b - a); W.news = NEWS[W.kind] || null; if (W.kind === 'cyclone') tw.paid = false; } }
  V.rain = near(V.rain, want('rain'), dt / 11, dt / 14); V.snow = near(V.snow, want('snow'), dt / 11, dt / 12); V.haze = damp(V.haze, want('haze'), .16, dt); V.cover = damp(V.cover, want('cover'), .14, dt); V.dark = damp(V.dark, want('dark'), .16, dt); V.gale = damp(V.gale, want('gale'), .2, dt); V.bolt = want('bolt') * V.dark; if (want('cyc') && !V.cyc) spawn(); V.cyc = near(V.cyc, want('cyc'), dt / 9, dt / 9);
  // snow settles, then melts and leaves the roads wet
  if (V.snow > .05) env.white = Math.min(1, env.white + dt * V.snow / 46); else if (!want('cold')) env.white = Math.max(0, env.white - dt * (1 + env.rain * 2) / 80);
  apply(dt); lightning(dt); twister(dt, racing);
}
export const wetGoal = () => V.rain > .05 ? 1 : env.white > .04 && env.white < .9 && V.snow < .05 ? .5 : 0;
export const degrees = () => Math.round(13 + 5 * Math.sin((env.hour - 9) / 24 * TAU) + lerp(2, KINDS[weather.kind].t, .85) - env.white * 1.5);

/* ---------- wind ---------- */
export const wind = { x: 0, z: 0, v: 2, a: .6, gust: 1 }; let clock = 0; const offR = new T.Vector3(), offS = new T.Vector3(), offP = new T.Vector3(), BR = new T.Vector3(44, 22, 44), BS = new T.Vector3(34, 18, 34), BP = new T.Vector3(56, 20, 56), fall = new T.Vector3(1, -22, .5), fallS = new T.Vector3(.5, -1.5, .3);
const wrap = (o, v, dt, B) => { o.addScaledVector(v, dt); o.x %= B.x; o.y %= B.y; o.z %= B.z; }; const pv = new T.Vector3();
function apply(dt) {
  clock += dt; wind.a = .6 + noise(clock * .011, 4) * 1.1; wind.gust = .82 + noise(clock * .33, 7) * .3 + noise(clock * 1.25, 3) * .22; const v = wind.v = V.gale * wind.gust; wind.x = Math.cos(wind.a) * v; wind.z = Math.sin(wind.a) * v;
  env.rain = V.rain; env.snow = V.snow; env.haze = V.haze; env.cover = V.cover; env.dark = V.dark;
  const W = U.uWind.value, L = clamp(V.gale / 25, 0, 1); W[0] = clamp(.55 + V.gale * .085, .5, 2.4); W[1] = L; const lean = L * L * wind.gust * 1.15; W[2] = Math.cos(wind.a) * lean; W[3] = Math.sin(wind.a) * lean;
  U.uStorm.value = clamp(Math.max(V.dark, V.gale / 24) * 1.05 - .15, 0, 1); const cl = U.uCl.value; cl[0] += dt * .0035 * (1 + V.gale / 7); cl[1] += dt * .0012 * (1 + V.gale / 7);
  fall.set(wind.x * .5, -21, wind.z * .5); fallS.set(wind.x * .8, -1.3 - V.gale * .06, wind.z * .8); wrap(offR, fall, dt, BR); wrap(offS, fallS, dt, BS); pv.set(1.5 + wind.x * .55, -.9, .5 + wind.z * .55); wrap(offP, pv, dt, BP);
  // a rainbow needs a low sun and rain that is moving away
  const s = env.sunDir.y; env.bow = smooth(.02, .2, V.rain) * smooth(.62, .4, V.rain) * (want('rain') ? 0 : 1); const bow = env.bow > .3 && s > .06 && s < .72 && env.night < .1 ? 1 : 0; U.uBow.value = bow ? near(U.uBow.value, 1, dt / 4, 0) : near(U.uBow.value, 0, 0, dt / 28);
}
// Wind at a place, with the twister's pull
const wa = { x: 0, z: 0, r: 1e9, s: 0 };
export function windAt(x, z) {
  wa.x = wind.x; wa.z = wind.z; wa.s = 0; const dx = x - tw.x, dz = z - tw.z, r = wa.r = tw.k > .02 ? Math.max(1, Math.hypot(dx, dz)) : 1e9; if (r < 300) { const v = tw.k * 47 * (r < 26 ? r / 26 : (26 / r) ** .85) * smooth(300, 160, r), i = r > 12 ? .55 : -.2; wa.s = v; wa.x += (-dz - dx * i) / r * v; wa.z += (dx - dz * i) / r * v; } return wa;
}
export function pushCar(c, dt, racing) { // returns 1 when the twister throws the car
  const w = windAt(c.x, c.z), v = Math.hypot(w.x, w.z); if (v < 9) return 0; const k = (v * .0009 + w.s * .0012) * dt * (c.on ? 1 : .6); c.vx += w.x * k; c.vz += w.z * k; if (c.speed > 6) c.r += (wind.gust - .82) * wind.v * .0035 * dt * (c.on ? 1 : 0);
  tw.cool -= dt; if (w.r < 15 && tw.k > .6 && tw.cool <= 0 && !racing) { tw.cool = 8; c.y += .25; c.vy = 10 + Math.random() * 3; c.air = .2; c.vx += w.x * .16; c.vz += w.z * .16; c.r += (Math.random() < .5 ? -1 : 1) * 2.4; return 1; } return 0;
}

/* ---------- rain and snow in the air ---------- */
// Drops leave a mark in the picture's alpha that tells the smoothing step not to blur them away (see picture.js)
const DROP = { transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor };
// under a roof there is no rain, snow or blossom
export const ROOFED = `bool roofed(vec3 p){ ${WASH.map(q => `if(abs(p.x-(${q.x.toFixed(1)}))<${q.ry ? 7.4 : 6.6}&&abs(p.z-(${q.z.toFixed(1)}))<${q.ry ? 6.6 : 7.4}&&p.y<${(q.y + 5).toFixed(1)}) return true;`).join(' ')} ${HOMES.map(q => `{ vec2 d=p.xz-vec2(${q.x.toFixed(1)},${q.z.toFixed(1)}); if(abs(dot(d,vec2(${Math.cos(q.ry).toFixed(4)},${(-Math.sin(q.ry)).toFixed(4)})))<8.2&&abs(dot(d,vec2(${Math.sin(q.ry).toFixed(4)},${Math.cos(q.ry).toFixed(4)})))<7.2&&p.y<${(q.y + 4.2).toFixed(1)}) return true; }`).join(' ')} return false; }`;
let rainM, snowM; const uV = { value: new T.Vector3() }; export const petalOff = offP;
const NR = 15000, NS = 15000;
export function initWeather() {
  const inst = n => { const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.setAttribute('a', new T.InstancedBufferAttribute(a, 4)); g.instanceCount = n; return g; };
  const add = (g, m, o) => { const q = new T.Mesh(g, new T.ShaderMaterial(m)); q.frustumCulled = false; q.renderOrder = o; q.layers.set(1); q.visible = false; scene.add(q); return q; };
  const HEAD = 'attribute vec4 a; uniform float uTime; uniform vec3 uV,uOff,uFall; varying float vA; varying vec3 vL;' + LIGHT_GLSL + ROOFED; // no rain inside the garages
  rainM = add(inst(NR), { ...DROP, uniforms: { ...U, uV, uOff: { value: offR }, uFall: { value: fall } }, vertexShader: `${HEAD} uniform float uRain; void main(){ vec3 B=vec3(44.,22.,44.); vec3 v=uFall-vec3(0.,a.w*6.,0.); vec3 p=a.xyz*B+uOff-vec3(0.,a.w*6.*uTime,0.); p=mod(p-cameraPosition+B*.5,B)-B*.5+cameraPosition; vec3 d=normalize(v-uV*.8)*(.42+length(uV)*.012+uRain*.2); vec3 c=normalize(cross(d,p-cameraPosition)); vA=(1.-position.y*.8)*(.26+.26*uRain); vL=nightLight(p)*.5; if(roofed(p)) vA=0.; float D=distance(p,cameraPosition); vA*=smoothstep(.8,3.2,D); gl_Position=projectionMatrix*viewMatrix*vec4(p-d*position.y+c*position.x*(.0045+D*.00026),1.); if(a.w>uRain*1.02) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: 'varying float vA; varying vec3 vL; uniform vec3 uHor; void main(){ gl_FragColor=vec4(uHor*1.35+vec3(.11)+max(vL,0.),clamp(vA,0.,.56)); }' }, 950);
  snowM = add(inst(NS), { ...DROP, uniforms: { ...U, uV, uOff: { value: offS }, uFall: { value: fallS }, uSnowF: { value: 0 } }, vertexShader: `${HEAD} varying vec2 vQ; uniform float uSnowF; uniform vec3 uHor,uSunCol; void main(){ vec3 B=vec3(34.,18.,34.); float ph=a.x*41.+a.z*17.; vec3 p=a.xyz*B+uOff+vec3(sin(uTime*(.7+a.w)+ph)*.5,-mod(uTime*a.w*.7,18.),cos(uTime*(.6+a.y)+ph)*.5); p=mod(p-cameraPosition+B*.5,B)-B*.5+cameraPosition;
      float sz=(.013+.03*a.y*a.y)*(1.-.35*uSnowF*uSnowF); vec3 r=(uFall-uV)*.019+vec3(1e-4,-1e-3,0.); float len=max(length(r)*.5,sz); vec3 d=normalize(r), e=p-cameraPosition; float D=length(e); vec3 c=normalize(cross(d,e)); vec2 q=vec2(position.x,position.y*2.-1.); vQ=q; sz+=D*.00035; p+=c*q.x*sz+d*q.y*max(len,sz); vA=.6*min(1.,.45+.7*sz/len)*smoothstep(17.,11.,D)*smoothstep(.5,1.6,D)*(roofed(p)?0.:1.);
      vL=(uSunCol*.42+uHor*.95+vec3(.03))*2.4+nightLight(p)*1.1; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); if(a.w>uSnowF*1.02) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: 'varying float vA; varying vec3 vL; varying vec2 vQ; void main(){ float r=dot(vQ,vQ); if(r>1.) discard; gl_FragColor=vec4(max(vL,0.),clamp(vA,0.,.6)*smoothstep(1.,.35,r)); }' }, 951);
  makeBolt(); makeTwister();
}
export function drawWeather(vel) { // once per picture
  uV.value.copy(vel); const n = Q.name === 'low' ? .4 : Q.name === 'medium' ? .7 : 1; rainM.visible = V.rain > .02; rainM.geometry.instanceCount = Math.round(NR * n); snowM.visible = V.snow > .02; snowM.geometry.instanceCount = Math.round(NS * n); snowM.material.uniforms.uSnowF.value = V.snow;
}

/* ---------- lightning ---------- */
const CALM = matchMedia('(prefers-reduced-motion: reduce)'); let boltM, boltP, boltN; const bolt = { t: 9, d: 500, x: 0, z: 0 }; export const thunder = []; // thunder on its way: seconds until it arrives, and how far it came
const BN = 420;
function makeBolt() {
  const g = new T.BufferGeometry(); boltP = new T.BufferAttribute(new Float32Array(BN * 4 * 3), 3); boltN = new T.BufferAttribute(new Float32Array(BN * 4 * 4), 4); g.setAttribute('position', boltP); g.setAttribute('n', boltN); const ix = []; for (let i = 0; i < BN; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); g.setIndex(ix);
  boltM = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, ...GLOW, uniforms: { k: { value: 0 } }, vertexShader: 'attribute vec4 n; varying float q; void main(){ vec3 c=normalize(cross(n.xyz,position-cameraPosition)); q=sign(n.w); float D=distance(position,cameraPosition); gl_Position=projectionMatrix*viewMatrix*vec4(position+c*n.w*(.6+D*.0012),1.); }', fragmentShader: 'varying float q; uniform float k; void main(){ float e=clamp(1.-abs(q),0.,1.); /* lines thinner than a pixel can overshoot */ gl_FragColor=vec4((vec3(1.4,1.7,3.)*e+vec3(16.,18.,24.)*smoothstep(.55,.95,e))*k,1.); }' })); boltM.frustumCulled = false; boltM.renderOrder = 934; boltM.layers.set(1); boltM.visible = false; scene.add(boltM);
}
export function strike(x, z, far) {
  let n = 0; const P = boltP.array, N = boltN.array, seg = (a, b, w) => { if (n >= BN) return; const o = n * 12, m = n * 16, d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; for (let i = 0; i < 4; i++) { const p = i < 2 ? a : b; P[o + i * 3] = p[0]; P[o + i * 3 + 1] = p[1]; P[o + i * 3 + 2] = p[2]; N[m + i * 4] = d[0]; N[m + i * 4 + 1] = d[1]; N[m + i * 4 + 2] = d[2]; N[m + i * 4 + 3] = (i % 2 ? 1 : -1) * w; } n++; };
  const path = (a, b, w, lv) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), k = Math.max(4, Math.round(L / 9)); let p = a, ox = 0, oz = 0, oy = 0; for (let i = 1; i <= k; i++) { const t = i / k, e = Math.min(1, (1 - t) * 4); ox += (Math.random() - .5) * 13; oz += (Math.random() - .5) * 13; oy = (Math.random() - .5) * 5; const q = [lerp(a[0], b[0], t) + ox * e, lerp(a[1], b[1], t) + oy * e, lerp(a[2], b[2], t) + oz * e]; seg(p, q, w * (lv ? 1 - t * .8 : 1)); if (lv < 2 && Math.random() < (lv ? .05 : .13)) { const s = (.18 + Math.random() * .3) * (L * (1 - t) + 25), g = Math.random() * TAU; path(q, [q[0] + Math.cos(g) * s, q[1] - s * (.5 + Math.random() * .6), q[2] + Math.sin(g) * s], w * .5, lv + 1); } p = q; } };
  const y = Math.max(land(x, z), 0); path([x + (Math.random() - .5) * 160, y + 420, z + (Math.random() - .5) * 160], [x, y, z], 1, 0); boltM.geometry.setDrawRange(0, n * 6); boltP.needsUpdate = boltN.needsUpdate = true; const d = Math.hypot(x - camera.position.x, z - camera.position.z); Object.assign(bolt, { t: 0, d, x, z }); if (!far) thunder.push({ t: d / 340, d });
}
const bd = new T.Vector3();
function lightning(dt) {
  if (V.bolt > .02 && dt && bolt.t > 1.6 && Math.random() < dt * V.bolt) { camera.getWorldDirection(bd); const a = Math.atan2(bd.z, bd.x) + (Math.random() < .7 ? (Math.random() - .5) * 1.5 : Math.random() * TAU), d = 170 + Math.random() ** 1.5 * 1100; strike(camera.position.x + Math.cos(a) * d, camera.position.z + Math.sin(a) * d); }
  bolt.t += dt; const t = bolt.t, k = t > 1 ? 0 : Math.max(Math.exp(-t * 6.5), t > .24 ? .6 * Math.exp(-(t - .24) * 5) : 0) * smooth(1, .7, t); // two soft flashes that fade, never a fast flicker (that can harm people who are sensitive to it)
  boltM.visible = k > 0; boltM.material.uniforms.k.value = k * Math.exp(-bolt.d * (U.uFogP.value[0] * .55)); const nr = lerp(1, .3, smooth(150, 1100, bolt.d)); const calm = CALM.matches ? .3 : 1; env.flash = k * nr * calm; env.lightning = k * nr * .1 * calm; const b = U.uBolt.value; if (k > 0) bd.set(bolt.x - camera.position.x, 190, bolt.z - camera.position.z).normalize(), b.set(bd.x, bd.y, bd.z, k * calm); else b.w = 0;
}

/* ---------- the twister ---------- */
export const tw = { x: 0, y: 0, z: 0, k: 0, gx: 0, gz: 0, t: 0, h: 0, cool: 0, paid: false }; let funnel, cap, bits; const uT = { value: new T.Vector4() }; // where it stands and how strong it is
export const player = { x: 0, z: 0, yaw: 0 };
function spawn() { const a = player.yaw + (Math.random() < .5 ? -1 : 1) * (.25 + Math.random() * .35), d = 330 + Math.random() * 90; tw.x = player.x + Math.sin(a) * d; tw.z = player.z + Math.cos(a) * d; tw.y = Math.max(0, land(tw.x, tw.z)); tw.t = 0; tw.cool = 0; }
function twister(dt, racing) {
  tw.k = V.cyc; const on = tw.k > .01; funnel.visible = cap.visible = bits.visible = on; if (!on) return;
  // wander round the player: mostly at a distance, sometimes close by
  tw.t -= dt; if (tw.t <= 0) { const a = Math.random() * TAU, d = racing ? 240 + Math.random() * 260 : Math.random() < .4 ? 40 + Math.random() * 50 : 130 + Math.random() * 260; tw.gx = player.x + Math.cos(a) * d; tw.gz = player.z + Math.sin(a) * d; tw.t = 14 + Math.random() * 12; }
  const dx = tw.gx - tw.x, dz = tw.gz - tw.z, d = Math.hypot(dx, dz) || 1, far = Math.hypot(player.x - tw.x, player.z - tw.z), v = Math.min(far > 600 ? 60 : 13, d); tw.h = damp(tw.h, Math.atan2(dz, dx), .8, dt); tw.x += dx / d * v * dt; tw.z += dz / d * v * dt; tw.y = damp(tw.y, Math.max(0, land(tw.x, tw.z)), 1.6, dt); uT.value.set(tw.x, tw.y, tw.z, tw.k);
}
function makeTwister() {
  const AIR = 'uniform vec3 uFogC;' + FOG_GLSL, uni = { ...U, uT, uFogC: { value: scene.fog.color } }, SWAY = 'vec2 sway(float y){ return vec2(sin(y*4.2+uTime*.55),cos(y*3.3+uTime*.42))*(26.*y*y+5.*y); }';
  const mesh = (g, vs, fs, o) => { const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: uni, vertexShader: vs, fragmentShader: fs })); m.frustumCulled = false; m.renderOrder = o; m.layers.set(1); m.visible = false; scene.add(m); return m; };
  // funnel
  const g = new T.CylinderGeometry(1, 1, 1, 56, 60, true).translate(0, .5, 0), g2 = g.clone(), n = g.attributes.position.count; const join = new T.BufferGeometry(), ps = new Float32Array(n * 6), us = new Float32Array(n * 4), ls = new Float32Array(n * 2); [g, g2].forEach((q, k) => { ps.set(q.attributes.position.array, k * n * 3); us.set(q.attributes.uv.array, k * n * 2); ls.fill(k, k * n, (k + 1) * n); }); const ix = [...g2.index.array, ...[...g.index.array].map(i => i + n)]; join.setAttribute('position', new T.BufferAttribute(ps, 3)); join.setAttribute('uv', new T.BufferAttribute(us, 2)); join.setAttribute('ly', new T.BufferAttribute(ls, 1)); join.setIndex(ix);
  funnel = mesh(join, `attribute float ly; uniform vec4 uT; uniform float uTime; varying vec2 vU; varying vec3 vP,vN; varying float vY; ${SWAY} void main(){ float y=position.y; vU=uv; vY=ly; float r=(5.+5.*exp(-y*30.)+11.*y+112.*pow(y,3.2))*mix(1.,1.32,ly)*(.75+.25*uT.w); r*=1.+.08*sin(uv.x*12.566+y*20.-uTime*4.)+.05*sin(uv.x*25.13-y*47.-uTime*6.); vec2 s=sway(y); float h=330.*(uT.w<1.?y+(1.-y)*(1.-uT.w)*.9:y); vN=vec3(position.x,-.25,position.z); vP=vec3(uT.x+s.x+position.x*r,uT.y-2.+h,uT.z+s.y+position.z*r); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    `uniform vec4 uT,uBolt; uniform float uTime; uniform sampler2D uNoise; uniform vec3 uHor,uZen; varying vec2 vU; varying vec3 vP,vN; varying float vY; ${AIR} void main(){ float y=vU.y; vec3 v=normalize(vP-cameraPosition); float f=abs(dot(normalize(vN),v)); float sp=uTime*mix(.62,.5,vY); /* every height turns at the same speed, or it would wind up into stripes */ float a=texture2D(uNoise,vec2(vU.x*2.+sp+y*2.2,y*1.1-uTime*.05)).r, b=texture2D(uNoise,vec2(vU.x*4.+sp*2.6+y*5.,y*2.6)).r; float n=a*.65+b*.35; float al=smoothstep(.03,.62,f+(n-.5)*.22)*mix(.72+n*.6,smoothstep(.34,.68,n)*.82,vY)*smoothstep(1.,.7,y)*uT.w; vec3 lit=uHor*.62+uZen*.2; vec3 c=lit*mix(.12,.92,smoothstep(.25,.78,n))*mix(.72,1.1,f)*mix(1.,.8,vY)*mix(vec3(.92,.84,.72),vec3(.92,.96,1.),smoothstep(0.,.25,y)); c+=vec3(.6,.7,1.)*uBolt.w*.5*n; c=airFog(c,(vP-cameraPosition)*.62,uFogC); gl_FragColor=vec4(c,clamp(al,0.,.96)); }`, 921);
  // the turning cloud it hangs from
  const cg = new T.RingGeometry(.02, 1, 72, 14).rotateX(-Math.PI / 2);
  cap = mesh(cg, `uniform vec4 uT; uniform float uTime; varying vec2 vQ; varying vec3 vP; ${SWAY} void main(){ vQ=position.xz; float r=length(vQ); vec2 s=sway(1.); vP=vec3(uT.x+s.x+vQ.x*760.,uT.y+338.-92.*pow(1.-r,4.),uT.z+s.y+vQ.y*760.); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    `uniform vec4 uT,uBolt; uniform float uTime; uniform sampler2D uNoise; uniform vec3 uHor,uZen; varying vec2 vQ; varying vec3 vP; ${AIR} void main(){ float r=length(vQ), an=atan(vQ.y,vQ.x)/6.28318; float w=an+uTime*.012+log(r+.03)*.42; float n1=texture2D(uNoise,vec2(w*2.,r*1.3)).r, n2=texture2D(uNoise,vec2(w*6.+uTime*.01,r*3.6)).g; float n=n1*.6+n2*.4; float al=smoothstep(1.,.35,r)*smoothstep(.3,.62,n+(1.-r)*.45)*uT.w; vec3 c=(uHor*.5+uZen*.2)*mix(.12,1.05,smoothstep(.25,.75,n))*mix(.55,1.,smoothstep(0.,.5,r)); c+=vec3(.6,.7,1.)*uBolt.w*.9*n; c=airFog(c,(vP-cameraPosition)*.5,uFogC); gl_FragColor=vec4(c,al*.95); }`.replace(/an\+uTime/, 'an+uTime'), 920);
  // dust at its foot, and things it has picked up
  const N = 420, a = new Float32Array(N * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); const bg = new T.InstancedBufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); bg.setIndex([0, 1, 2, 1, 3, 2]); bg.setAttribute('a', new T.InstancedBufferAttribute(a, 4)); bg.instanceCount = N;
  bits = mesh(bg, `attribute vec4 a; uniform vec4 uT; uniform float uTime; varying vec2 vQ; varying float vK,vN; varying vec3 vP; ${SWAY} void main(){ vQ=position.xy; vN=a.y; float dust=step(a.w,.42); vK=dust; float r,h,s; if(dust>.5){ float t=fract(a.z+uTime*.16); r=8.+a.x*a.x*36.+t*8.; h=t*(9.+a.y*20.); s=(4.5+a.x*9.)*(.6+t); } else { float t=fract(a.z+uTime*(.035+a.y*.05)); h=t*t*150.+2.; r=9.+a.x*24.+h*.12; s=.16+a.y*a.y*a.y*.95; } float an=a.x*6.283*7.+a.z*9.-uTime*(dust>.5?1.4:.9+a.y*1.3); vec2 sw=sway(h/330.); vP=vec3(uT.x+sw.x+cos(an)*r,uT.y+h,uT.z+sw.y+sin(an)*r); vec4 v=viewMatrix*vec4(vP,1.); float sp=dust>.5?0.:uTime*(4.+a.y*7.)+a.x*20.; vec2 q=position.xy*(dust>.5?vec2(1.):vec2(1.,.4+.5*abs(sin(sp*.7)))); q=mat2(cos(sp),-sin(sp),sin(sp),cos(sp))*q; v.xy+=q*s*uT.w; gl_Position=projectionMatrix*v; }`,
    `uniform vec4 uT; uniform sampler2D uNoise; uniform vec3 uHor; varying vec2 vQ; varying float vK,vN; varying vec3 vP; ${AIR} void main(){ vec3 c; float al; if(vK>.5){ float r=dot(vQ,vQ); if(r>1.) discard; al=pow(1.-r,1.3)*(.25+.75*texture2D(uNoise,vQ*.2+vN*7.).g)*.42; c=mix(vec3(.36,.29,.21),vec3(.5,.45,.38),vN)*(uHor*1.05+.02); } else { al=1.; c=mix(vec3(.05,.08,.03),vec3(.16,.12,.08),vN)*(uHor+.05); } c=airFog(c,vP-cameraPosition,uFogC); gl_FragColor=vec4(c,al*uT.w); }`, 922);
}

/* ---------- the little sky sign on screen ---------- */
const I = { sun: '<circle cx="10" cy="10" r="4" fill="#ffd23f"/><g stroke="#ffd23f" stroke-width="1.7" stroke-linecap="round"><path d="M10 1.5v2.4M10 16.1v2.4M1.5 10h2.4M16.1 10h2.4M4 4l1.7 1.7M14.3 14.3 16 16M4 16l1.7-1.7M14.3 5.7 16 4"/></g>', moon: '<path d="M13.6 12.9A7 7 0 0 1 7 3.4 7.3 7.3 0 1 0 13.6 12.9z" fill="#cfd8ff"/>', cloud: '<path d="M5.4 13.4a3.3 3.3 0 0 1 .1-6.6 4.7 4.7 0 0 1 9-.4 3.5 3.5 0 0 1-.2 7z" fill="#dfe4ef"/>' };
const drops = c => `<g stroke="${c}" stroke-width="1.7" stroke-linecap="round"><path d="M6.4 15.6l-.9 2.4M10.2 15.6l-.9 2.4M14 15.6l-.9 2.4"/></g>`, flakes = '<g fill="#fff"><circle cx="6" cy="16.2" r="1.1"/><circle cx="10" cy="17.8" r="1.1"/><circle cx="14" cy="16.2" r="1.1"/></g>', up = s => `<g transform="translate(0 -1.6)">${s}</g>`;
export function icon(k, night = false) { const s = { auto: `<path d="M4 10a6 6 0 0 1 10.6-3.8M16 10a6 6 0 0 1-10.6 3.8" stroke="#38d6ff" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M15.6 2.6v4.2h-4.2M4.4 17.4v-4.2h4.2" stroke="#38d6ff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`, clear: night ? I.moon : I.sun, cloud: I.cloud, fog: `<g stroke="#dfe4ef" stroke-width="2" stroke-linecap="round"><path d="M3 6h11M6 10h11M3 14h12"/></g>`, rain: up(I.cloud) + drops('#5cc8ff'), storm: up(I.cloud) + '<path d="M11.2 11 7.4 15.4h2.7L8.6 19l4.6-5h-2.8l1.8-3z" fill="#ffd23f"/>', cyclone: '<g stroke="#c9b6ff" stroke-width="2" stroke-linecap="round" fill="none"><path d="M3 4h14M5 7.6h11M7.4 11.2h6.4M8.4 14.6h3.4M9.4 18h1"/></g>', snow: up(I.cloud) + flakes, blizzard: up(I.cloud) + flakes + '<path d="M1.5 13.6h4M15 13.6h3.5" stroke="#5cc8ff" stroke-width="1.6" stroke-linecap="round"/>' }[k] || I.sun; return `<svg viewBox="0 0 20 20" aria-hidden="true">${s}</svg>`; }
export const clockText = () => { const m = Math.floor(env.hour * 60 + .001) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(Math.floor(m % 60 / 5) * 5).padStart(2, '0'); };
