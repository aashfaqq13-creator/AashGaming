// How a police car looks: black and white paint, lettering, and the light bar on its roof
import * as T from 'three';
import { clamp, lerp, smooth, TAU } from './util.js';
import { env, patch, live } from './gfx.js';
import { glow } from './fx.js';

/* ---------- lettering: one picture with the car from its left, from its right and from above ---------- */
let sheet = null; const JP = '"Yu Gothic","Hiragino Kaku Gothic ProN","Noto Sans JP",Meiryo,sans-serif';
function badge(g, x, y, r) { // a cherry flower inside a star with a ring
  g.save(); g.translate(x, y); g.fillStyle = '#e9b949'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * TAU / 10, q = i % 2 ? r * .52 : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill(); g.fillStyle = '#12161f'; g.beginPath(); g.arc(0, 0, r * .47, 0, TAU); g.fill(); g.fillStyle = '#f5d274'; for (let i = 0; i < 5; i++) { g.save(); g.rotate(i * TAU / 5); g.beginPath(); g.ellipse(0, -r * .22, r * .13, r * .19, 0, 0, TAU); g.fill(); g.restore(); } g.restore(); }
function lettering() {
  if (sheet) return sheet; const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  // the sides: 1024 dots for the length of the car, 512 for 1.3 m of height
  for (const s of [0, 1]) { const x = s ? 474 : 550, Y = s * 512; g.save(); g.beginPath(); g.rect(0, Y, 1024, 512); g.clip(); g.fillStyle = '#f7f8fa'; g.save(); g.translate(x, Y + 322); g.scale(1, 1.62); g.font = 'italic 900 74px "Arial Black",Arial,sans-serif'; g.fillText('POLICE', 0, 0); g.restore(); g.save(); g.translate(x + (s ? 210 : -210), Y + 322); g.scale(1, 1.75); badge(g, 0, 0, 34); g.restore(); g.restore(); }
  // from above: the front of the car is at the bottom
  g.save(); g.translate(1024, 0); g.fillStyle = '#12161f'; g.save(); g.translate(512, 858); g.scale(2, 1); g.font = '900 46px "Arial Black",Arial,sans-serif'; g.fillText('POLICE', 0, 0, 200); g.restore(); g.save(); g.translate(512, 418); g.rotate(Math.PI); g.scale(2, 1); g.font = '900 64px "Arial Black",Arial,sans-serif'; g.fillText('110', 0, 0, 190); g.restore(); g.restore();
  sheet = new T.CanvasTexture(c); sheet.colorSpace = T.SRGBColorSpace; sheet.anisotropy = 8; return sheet;
}
// For dirt.js: the paint of a police car. split: height where the white begins, at the nose and at the tail
export const skinOf = (w, len, split, hood) => ({ uSh: { value: hood }, uSk: { value: lettering() }, uSz: { value: new T.Vector4(w, len, split[0], split[1]) } });
export const SKIN_HEAD = 'uniform float uSh; uniform sampler2D uSk; uniform vec4 uSz;\n';
export const SKIN = `{ vec3 n=normalize(vGn), a=abs(n); float t=vGp.z/uSz.y, y0=mix(uSz.w,uSz.z,t+.5), e=vGp.y-y0, fw=max(fwidth(vGp.y),.0015); float white=smoothstep(-fw,fw,e), gold=smoothstep(-fw,fw,e+.034)*(1.-smoothstep(-fw,fw,e+.012)); vec3 c=mix(vec3(.012,.014,.02),vec3(.86,.87,.89),white); c=mix(c,vec3(.75,.42,.07),gold); vec4 L=vec4(0.);
  if(a.y>.62){ vec2 q=vec2(vGp.x/uSz.x+.5,.5-t); L=texture2D(uSk,vec2(.5+q.x*.5,q.y)); L.a*=white*step(0.,n.y)*(t>.1?uSh:1.); } else if(a.x>.45){ float s=step(0.,vGp.x); vec2 q=vec2(s>.5?.5-t:.5+t,vGp.y/1.3); L=texture2D(uSk,vec2(q.x*.5,(s>.5?.5:0.)+clamp(q.y,.004,.996)*.5)); L.a*=1.-white; }
  diffuseColor.rgb=mix(c,L.rgb,clamp(L.a,0.,1.)); }`;

/* ---------- the light bar ---------- */
// eight lamps from left to right: four red, four blue. Each colour flashes twice, then the other one
const TURN = .62, calm = matchMedia('(prefers-reduced-motion: reduce)'); const pulse = t => t < .075 || t > .125 && t < .2 ? 1 : 0;
export const red = t => { const u = t % TURN; return calm.matches ? smooth(-.2, .5, Math.sin(t * TAU / 2.4)) : pulse(u); }, blue = t => { const u = (t + TURN / 2) % TURN; return calm.matches ? smooth(-.2, .5, -Math.sin(t * TAU / 2.4)) : pulse(u); };
const box = (P, N, C, S, I, w, h, d, x, y, z, c, s, top = 1) => { const g = new T.BoxGeometry(w, h, d), p = g.attributes.position, o = P.length / 3; for (let i = 0; i < p.count; i++) { const k = p.getY(i) > 0 ? top : 1; P.push(x + p.getX(i) * (s < 0 ? k : 1), y + p.getY(i), z + p.getZ(i) * k); C.push(...c); S.push(s); } N.push(...g.attributes.normal.array); for (const k of g.index.array) I.push(k + o); };
let barGeo = null; function geometry() {
  if (barGeo) return barGeo; const P = [], N = [], C = [], S = [], I = [], K = [.012, .013, .016]; box(P, N, C, S, I, 1.16, .028, .25, 0, .014, 0, K, -1, 1); for (const q of [-1, 1]) box(P, N, C, S, I, .05, .07, .2, q * .4, -.03, 0, K, -1);
  for (let i = 0; i < 8; i++) { const x = .4935 - i * .141, r = i < 4; box(P, N, C, S, I, .133, .062, .232, x, .06, 0, r ? [.36, .008, .01] : [.008, .03, .4], i, .8); } box(P, N, C, S, I, 1.17, .008, .2, 0, .096, 0, K, -1);
  barGeo = new T.BufferGeometry(); for (const [n, a, s] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['sg', S, 1]]) barGeo.setAttribute(n, new T.Float32BufferAttribute(a, s)); barGeo.setIndex(I); return barGeo;
}
export const SPLIT = { hayatez: [.6, .7], vercetti: [.66, .76] };
// give this to buildCar for a police car
export const livery = id => (w, len) => ({ u: skinOf(w, len, SPLIT[id], id === 'hayatez' ? 1 : 0), head: SKIN_HEAD, glsl: SKIN });
const SPOT = { hayatez: [1.128, .06, .02], vercetti: [1.17, -.36, 0] }; // height of the roof, how far back, how much it leans
export function addBar(root) {
  const u = root.userData, [y, z, lean] = SPOT[u.id], uB = { value: new T.Vector3() }; const m = new T.Mesh(geometry(), live(patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: .12, metalness: .1 }), { key: 'copbar', uniforms: { uB }, vHead: 'attribute float sg; varying float vSg; varying vec3 vBp;', vPos: 'vSg=sg; vBp=position;', fHead: 'uniform vec3 uB; varying float vSg; varying vec3 vBp;', fEmit: 'if(vSg>-.5){ float k=vSg<3.5?uB.x:uB.y, in_=.55+.45*smoothstep(.07,.0,abs(fract((vBp.x-.564)/.141+8.)-.5)*.14); vec3 c=vSg<3.5?vec3(1.,.03,.02):vec3(.03,.12,1.); totalEmissiveRadiance+=c*k*in_*uB.z; }', fEnd: 'gl_FragColor.a=.12;' }))); m.material.defines = { ...m.material.defines, NO_SNOW: '' }; m.position.set(0, y, z); m.rotation.x = lean; m.castShadow = true; m.userData.src = 'bar'; u.body.add(m); u.bar = { m, uB, y: y + .07, z };
}
// Once a frame for every police car near you. on: siren lights running. Gives back how bright red and blue are now
const at = new T.Vector3(); export function barLight(root, on, t) {
  const b = root.userData.bar, e = 1 / (env.exposure || 1), r = on ? red(t) : 0, l = on ? blue(t) : 0; b.uB.value.set(r, l, lerp(9, 7, env.night) * e); b.r = r; b.l = l; return b;
}
export function barGlow(root, cam) { // light round the lamps, seen from any side
  const b = root.userData.bar; if (!b || !(b.r + b.l)) return; const B = root.userData.body; B.updateWorldMatrix(true, false); const n = Math.max(env.night, env.gloom), h = root.userData.head, w = root.userData.w;
  for (const [k, q, c] of [[b.r, 1, [1, .04, .02]], [b.l, -1, [.05, .16, 1]]]) { if (!k) continue; at.set(q * .28, b.y, b.z).applyMatrix4(B.matrixWorld); const d = at.distanceTo(cam), a = lerp(1.1, 2.7, n) * smooth(1.5, 9, d); glow(at.x, at.y, at.z, .26 + Math.min(d, 160) * .008, c[0] * a, c[1] * a, c[2] * a); glow(at.x, at.y, at.z, -(1.1 + .7 * n), c[0] * a * .13, c[1] * a * .13, c[2] * a * .13);
    if (h) { at.set(q * w * .17, h[1] - .12, h[2] + .34).applyMatrix4(B.matrixWorld); const s = Math.sin(root.rotation.y), z = Math.cos(root.rotation.y); if ((cam.x - at.x) * s + (cam.z - at.z) * z > 0) glow(at.x, at.y, at.z, .1 + Math.min(d, 120) * .004, c[0] * a, c[1] * a, c[2] * a); } }
}
