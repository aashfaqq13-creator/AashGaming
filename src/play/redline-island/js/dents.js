// Crash damage on a car's body: dents, scratches, cracked glass and dead lamps. The graphics card bends the body itself, so any car can be dented anywhere
import * as T from 'three';
import { clamp, lerp, smooth } from './util.js';
import { U, patch } from './gfx.js';
import { CUT_GLSL, cutColor, cutUniforms, showGuts } from './parts.js';

export const MANY = 16, FEW = 5; // how many separate dents your car and the other cars can have
// One car's damage, in metres from its middle. a = where (x, y, z) and how wide. b = which way it is pushed (x, z), how deep, how scratched. out = dead lamps: front left, front right, back left, back right. gone = parts that came off (see parts.js). web = where the glass is cracked, and how far round
export const newDents = n => ({ a: { value: Array.from({ length: n }, () => new T.Vector4()) }, b: { value: Array.from({ length: n }, () => new T.Vector4()) }, n: { value: 0 }, out: { value: new T.Vector4(0, 0, 0, 0) }, web: { value: new T.Vector4(0, 0, 0, 0) }, gone: { value: new T.Vector2(0, 0) }, max: n, ver: 0, snap: null, bend: [0, 0, 0, 0] });
const NONE = { value: 0 };

/* ---------- drawing it ---------- */
const VERT = N => `uniform vec4 uCa[${N}], uCb[${N}]; uniform int uCn; uniform mat3 uCi; varying vec2 vCr; vec3 cD=vec3(0.);
vec3 crush(vec3 p, vec3 n){ cD=vec3(0.); vCr=vec2(0.); vec3 g=vec3(0.); float up=0.;
  for(int i=0;i<${N};i++){ if(i>=uCn) break; vec4 a=uCa[i], b=uCb[i]; vec3 D=vec3(b.x,0.,b.y), S=vec3(-b.y,0.,b.x), d=p-a.xyz; float t=dot(d,S), u=dot(d,D), v=max(u,0.); vec3 s=vec3(a.w,.3+a.w*.55,.3+b.z*2.7), r=vec3(t,d.y,v)/s; float q=dot(r,r);
    vCr.y+=b.w*smoothstep(1.55,.25,q);
    if(q<1.){ float f=1.-q, K=b.z*f*f, w1=p.x*12.+p.y*7.+a.z*3., w2=p.z*10.-p.y*9.+a.x*5., s1=sin(w1), s2=sin(w2), m=1.+.42*s1*s2; cD+=D*K*m; vCr.x+=K; vec3 dk=-4.*b.z*f*r/s; g+=dot(D,n)*((S*dk.x+vec3(0.,dk.y,0.)+D*dk.z)*m+K*.42*vec3(12.*cos(w1)*s2,7.*cos(w1)*s2-9.*s1*cos(w2),10.*s1*cos(w2))); }
    float w=abs(b.y)*smoothstep(.07,.2,b.z)*smoothstep(1.25,.25,u)*smoothstep(-.1,.12,u)*smoothstep(1.5,.6,abs(t)/a.w)*max(n.y,0.); up+=w*b.z*(.32+.4*sin(u*8.5+t*1.7)); /* the bonnet folds up in waves */ g+=w*b.z*3.4*cos(u*8.5+t*1.7)*D; }
  float L=length(cD); cD*=min(1.,.58/max(L,1e-4)); cD.y+=clamp(up,0.,.2); return normalize(n-g); }`;
export const vHead = N => VERT(N), vNorm = 'if(uCn>0) objectNormal=normalize(transpose(mat3(uGx))*crush((uGx*vec4(position,1.)).xyz,normalize(mat3(uGx)*objectNormal))); else vCr=vec2(0.);', vPos = 'if(uCn>0) transformed+=uCi*cD;';
export const fHead = CUT_GLSL + '\nvarying vec2 vCr; uniform vec4 uCo, uCw; uniform float uCk; float gBare=0., gCrk=0., gOut=0., gFold=0.; vec3 gFn=vec3(0.);';
// uCk: 0 = body, 1 = glass, 2 = lamp. Runs before the dirt, so mud lies on top of the scratches
export const fColor = cutColor + `
if(uCk>1.5) gOut=vGp.z>0.?(vGp.x>0.?uCo.x:uCo.y):(vGp.x>0.?uCo.z:uCo.w);
float gWeb=uCk>.5&&uCk<1.5&&uCw.w>0.?smoothstep(uCw.w,uCw.w*.3,distance(vGp,uCw.xyz)):0.;
if(vCr.x+vCr.y+gOut+gWeb>.012){ vec3 n=normalize(vGn), w=n*n*n*n; w/=w.x+w.y+w.z+1e-4; vec3 p=vGp; float al=w.x>w.z?p.z:p.x; vec2 uv=w.y>max(w.x,w.z)?p.xz:w.x>w.z?p.zy:p.xy; vec3 c=gMix(p*2.1,w); float hurt=clamp(vCr.y+vCr.x*.9,0.,1.);
  if(uCk>.5){ float s=max(max(smoothstep(.02,.14,vCr.x),gOut),gWeb); if(s>.02){ vec2 g=uv/.075+c.rg*2.2, id=floor(g), f=fract(g); float f1=9., f2=9.; vec2 h=vec2(0.); for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 o=vec2(float(x),float(y)); vec4 k=gHash(id+o); float d=length(o+k.xy-f); if(d<f1){ f2=f1; f1=d; h=k.zw; } else if(d<f2) f2=d; }
      float far=length(vViewPosition), wd=.05+fwidth(g.x)*.8, on=smoothstep(1.05-s*1.15,1.1-s*.9,h.x*.5+c.b*.6); gCrk=smoothstep(wd,wd*.3,f2-f1)*on*(1.-smoothstep(8.,30.,far)*.6); float frost=on*.16*s, hole=step(1.-smoothstep(.72,1.,s)*.5,h.y)*on; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.82,.86),max(gCrk*.85,frost)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.006),hole*.95); gCrk=max(gCrk,frost*2.); gBare=hole; } diffuseColor.rgb*=1.-gOut*.35; }
  else { vec3 a=texture2D(uNoise,vec2(al*.3+.13,p.y*4.3+al*.12)).rgb, b=texture2D(uNoise,vec2(al*.9+.4,p.y*11.+al*.2)).rgb; float m=a.g*.46+b.r*.36+c.g*.26, th=.92-hurt*.4, wide_=smoothstep(th,th+.045,m), deep=smoothstep(th+.08,th+.13,m)*smoothstep(.3,.8,hurt);
    vec3 under=mix(vec3(.36,.36,.37),vec3(.2,.2,.21),b.b), metal=vec3(.36,.36,.38)*(.6+.8*b.g); diffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb*.5+under*.5,under,smoothstep(.3,.8,hurt)),wide_*.85); diffuseColor.rgb=mix(diffuseColor.rgb,metal,deep*.9); gBare=max(wide_*.8,deep); gCrk=deep; diffuseColor.rgb*=1.-.3*smoothstep(.03,.2,vCr.x)*smoothstep(.62,.38,c.r); }
  gFold=smoothstep(.006,.09,vCr.x)*(1.-min(uCk,1.)*.6); }`;
export const fRough = 'roughnessFactor=mix(roughnessFactor,.62,max(gBare,min(gCrk,1.)*step(.5,uCk)));', fMetal = 'metalnessFactor=mix(metalnessFactor,uCk>.5?0.:.75*gCrk,max(gBare,min(gCrk,1.)));';
// small creases, too fine for the body's own corners. gFn keeps them for the clear lacquer on top
export const fNorm = 'if(gFold>.004){ vec3 b4=normal; vec3 p=vGp; float h1=abs(sin(p.y*10.+p.x*3.+1.4*sin(p.z*4.3+p.x*3.1))), h2=abs(sin(p.z*8.+p.x*9.+1.2*sin(p.y*6.7+1.))), hh=(h1*.016+h2*.02+h1*h2*.012)*gFold; vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx); float dt=dot(sx,r1); normal=normalize(abs(dt)*normal-sign(dt)*(dFdx(hh)*r1+dFdy(hh)*r2)); gFn=normal-b4; }';
export const fEmit = 'totalEmissiveRadiance*=1.-gOut;';
// Values for one material. M: from the mesh to the car. kind: 0 body, 1 glass, 2 lamp. still: wheels keep their shape
export const uniforms = (D, M, kind, still) => ({ uCa: D.a, uCb: D.b, uCn: still ? NONE : D.n, uCo: D.out, uCw: D.web, uCk: { value: kind }, uCi: { value: new T.Matrix3().setFromMatrix4(M).invert() } });
// The shadow has to be dented as well, or the old shape would leave the dent in the dark
export function dentShadow(mesh, D, cuts, part = 0) { const m = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }), u = { ...uniforms(D, mesh.matrix, 0, false), ...cutUniforms(cuts, D, part, false) }; mesh.customDepthMaterial = patch(m, { key: 'dentD' + D.max, uniforms: { ...u, uGx: { value: mesh.matrix.clone() } }, vHead: 'uniform mat4 uGx; varying vec3 vGp;\n' + vHead(D.max), vPos: 'vGp=(uGx*vec4(position,1.)).xyz; if(uCn>0){ crush(vGp,normalize(mat3(uGx)*normal)); transformed+=uCi*cD; }', fHead: 'varying vec3 vGp;\n' + CUT_GLSL, fAlpha: 'if(uPt.x+uPt.y>.5&&cutAway(partOf(vGp,0.))) discard;' }); }

/* ---------- making and mending it ---------- */
// How far a spot on the body has been pushed in, 0 to about .3
export function pushedIn(D, x, y, z) { let k = 0; for (let i = 0; i < D.n.value; i++) { const a = D.a.value[i], b = D.b.value[i], dx = x - a.x, dz = z - a.z, t = (dz * b.x - dx * b.y) / a.w, u = Math.max(0, dx * b.x + dz * b.y) / (.3 + b.z * 2.7), v = (y - a.y) / (.3 + a.w * .55), f = 1 - t * t - u * u - v * v; if (f > 0) k += b.z * f * f; } return k; }
// Hit the car at x, y, z, pushing it towards dx, dz at v metres a second. flat: a wall, so the whole nose takes it. Returns how deep the new dent is
export function dent(D, x, y, z, dx, dz, v, flat) {
  const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const nose = Math.abs(dz), k = smooth(2.4, 21, v), deep = v < 2.4 ? 0 : (lerp(.014, .29, k) + .2 * smooth(9, 22, v) * nose) * lerp(.62, 1, nose), wide = v < 2.4 ? .5 : lerp(.3, .8, k) * (flat ? lerp(1, 1.55, nose) : 1), rub = v < 2.2 ? .007 : clamp(v / 11, .05, .8) * lerp(.9, .6, nose), cap = lerp(.19, .5, nose), A = D.a.value, B = D.b.value; let j = -1, best = 1e9;
  for (let i = 0; i < D.n.value; i++) { const a = A[i], b = B[i], d = Math.hypot(a.x - x, (a.y - y) * .6, a.z - z), same = b.x * dx + b.y * dz; const s = d / Math.max(a.w, .35) + (same < .5 ? 3 : 0); if (s < best) { best = s; j = i; } }
  if (D.n.value >= D.max && deep > .03) { let w = -1, m = deep; for (let i = 0; i < D.n.value; i++) if (B[i].z < m) { m = B[i].z; w = i; } if (w >= 0 && best > .62) { j = w; B[j].set(dx, dz, 0, B[j].w * .5); A[j].set(x, y, z, wide); best = 0; } } /* no room left: a real dent replaces the smallest scrape */
  if (best > (deep ? .62 : 1.1) && D.n.value < D.max) { j = D.n.value++; A[j].set(x, y, z, wide); B[j].set(dx, dz, Math.min(deep, cap), rub); }
  else { const a = A[j], b = B[j], w = deep > b.z ? .5 : 0; if (w && best < 2) { a.x = lerp(a.x, x, w); a.y = lerp(a.y, y, w); a.z = lerp(a.z, z, w); const nx = lerp(b.x, dx, w), nz = lerp(b.y, dz, w), q = Math.hypot(nx, nz) || 1; b.x = nx / q; b.y = nz / q; } a.w = Math.max(a.w, wide); b.z = Math.min(cap, Math.hypot(b.z, deep)); b.w = Math.min(1, b.w + rub * .5); }
  D.ver++; D.snap = null; return deep;
}
// Everything about the damage in one small list, for rewinding and for the save file
export const keep = D => D.snap ||= [D.n.value, ...D.out.value.toArray(), ...D.bend, ...D.web.value.toArray(), ...D.a.value.slice(0, D.n.value).flatMap((a, i) => [...a.toArray(), ...D.b.value[i].toArray()]), D.gone.value.x].map(v => Math.round(v * 1000) / 1000);
export function put(D, s) { if (D.snap && D.snap === s) return; if (!s || s.length < 13) s = Array(13).fill(0); const n = D.n.value = clamp(s[0] | 0, 0, D.max); D.out.value.fromArray(s, 1); D.bend = s.slice(5, 9); D.web.value.fromArray(s, 9); for (let i = 0; i < n; i++) { D.a.value[i].fromArray(s, 13 + i * 8); D.b.value[i].fromArray(s, 17 + i * 8); } D.gone.value.x = s[13 + (s[0] | 0) * 8] | 0; showGuts(D); D.ver++; D.snap = s; }
export const hurtness = D => { let k = 0; for (let i = 0; i < D.n.value; i++) k += D.b.value[i].z / .29 + D.b.value[i].w * .06; for (let m = D.gone.value.x; m; m >>= 1) k += (m & 1) * .3; return k; };
export const noseHurt = D => { let k = 0; for (let i = 0; i < D.n.value; i++) if (D.b.value[i].y < -.5) k += D.b.value[i].z / .29 + D.b.value[i].w * .25; return k; };
// Hammer it out a little: f = how much is left. Returns true when it is as good as new
export function mend(D, f) { let m = 0; for (let i = 0; i < D.n.value; i++) { const b = D.b.value[i]; b.z *= f; b.w *= f; m = Math.max(m, b.z * 3, b.w); } D.bend = D.bend.map(v => v * f); D.web.value.w *= f; m = Math.max(m, D.web.value.w); if (m < .5 && D.gone.value.x) { D.gone.value.x = 0; showGuts(D); } /* the missing parts go back on */ D.ver++; D.snap = null; if (m < .02) { put(D, null); return true; } return false; }
