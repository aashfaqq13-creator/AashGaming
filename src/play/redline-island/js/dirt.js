// Dust, mud, raindrops and washing foam on the cars. It is painted by the graphics card in the car's own space, so it sticks to the body and turns with the wheels
import * as T from 'three';
import { clamp, lerp, smooth, damp } from './util.js';
import { U, env, patch } from './gfx.js';
import * as Dent from './dents.js';
import { cutUniforms } from './parts.js';

/* ---------- where you have cleaned: a small 3D grid round your car. Red = dirt left, green = foam ---------- */
export const GX = 26, GY = 18, GZ = 54; export const grid = new Uint8Array(GX * GY * GZ * 2); export let gridTex = null; export const area = new T.Vector4(1.1, 1.4, 2.5, 0); // half width, height, half length
export function clearGrid(dirt = 255, foam = 0) { for (let i = 0; i < grid.length; i += 2) { grid[i] = dirt; grid[i + 1] = foam; } if (gridTex) gridTex.needsUpdate = true; }
function makeGrid() { clearGrid(); const t = gridTex = new T.Data3DTexture(grid, GX, GY, GZ); t.format = T.RGFormat; t.type = T.UnsignedByteType; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; }

const HEAD = mine => `varying vec3 vGp, vGn; uniform sampler2D uNoise; uniform vec4 uGd, uGw, uGb; uniform vec3 uGc; uniform vec2 uGk; uniform mat3 uGr; uniform float uTime;${mine ? ' uniform highp sampler3D uGm; uniform vec3 uGo;' : ''}
vec3 gMix(vec3 p, vec3 w){ return texture2D(uNoise,p.zy).rgb*w.x+texture2D(uNoise,p.xz).rgb*w.y+texture2D(uNoise,p.xy).rgb*w.z; }
vec4 gHash(vec2 p){ vec4 q=fract(vec4(p.xyxy)*vec4(.1031,.1030,.0973,.1099)); q+=dot(q,q.wzxy+33.33); return fract((q.xxyz+q.yzzw)*q.zywx); }
${mine ? `// one layer of round drops: slope of the water in xy, how much water in z
vec3 gDrops(vec2 uv, float s, float n){ vec2 g=uv/s, id=floor(g), f=fract(g); vec4 h=gHash(id); if(h.x>n) return vec3(0.); vec2 c=.5+(h.yz-.5)*.45; float r=.16+.3*h.w; vec2 d=(f-c)/r; float q=dot(d,d); if(q>1.) return vec3(0.); return vec3(d*(.35+.65*q),smoothstep(1.,.75,q)); }
// drops that run down (or back, when you drive) and leave a wet trail
vec3 gRuns(vec2 uv, float s, float n, float t){ float x=uv.x/s, id=floor(x); vec4 h=gHash(vec2(id,7.)); if(h.x>n) return vec3(0.); float cx=.5+(h.y-.5)*.4+sin(uv.y*31.+h.z*9.)*.07, L=.34+h.z*.4, y=uv.y+t*(.05+.2*h.w)*(.6+.4*sin(t*(.7+h.y)+h.z*20.)), k=fract(y/L+h.w), dx=(fract(x)-cx); float hd=.03/L; vec2 d=vec2(dx/.24,(k-hd*1.6)/(hd)); float q=dot(d,d); if(q<1.) return vec3(d*.8,smoothstep(1.,.7,q)); float tr=smoothstep(.13,.03,abs(dx))*smoothstep(.62,.05,k)*step(hd,k); return vec3(dx*5.*tr,0.,tr*.45); }` : ''}
float gDust=0., gMud=0., gWat=0., gFoam=0., gCover=0., gH=0.; vec3 gNv=vec3(0.);`;
// uGd: dust, mud, water, how fast. uGw: front and rear wheel z, wheel size, 1 on a wheel. uGb: half width, height, half length. uGk: 1 = glass, seconds of running water
const BODY = mine => `if(uGd.x+uGd.y+uGd.z${mine ? '+uGb.w' : ''}>.004){ vec3 n=normalize(vGn), w=n*n*n*n; w/=w.x+w.y+w.z+1e-4; vec3 p=vGp; float wheel=uGw.w, left=1.;
  ${mine ? 'vec2 cl=texture(uGm,(wheel>.5?uGo+vec3(p.x,0.,0.):p)*vec3(.5,1.,.5)/uGb.xyz+vec3(.5,0.,.5)).rg; left=cl.r; float foam=cl.g;' : ''}
  vec3 a=gMix(p*.42+uGw.x,w), b=gMix(p*1.7,w); float hy=wheel>.5?.15:p.y/uGb.y, low=smoothstep(.72,.08,hy), up=smoothstep(.25,.9,n.y), back=wheel>.5?0.:smoothstep(.2,-.7,n.z)*smoothstep(-.2,-.9,p.z/uGb.z);
  float az=min(abs(p.z-uGw.x),abs(p.z-uGw.y)), arch=wheel>.5?1.:smoothstep(1.15,.25,length(vec2(az,p.y-uGw.z)))*smoothstep(.5,.75,abs(p.x)/uGb.x);
  vec3 c=gMix(p*5.3+1.7,w); float d=uGd.x*(.2+.36*up+.42*low+.5*back+.4*arch*(1.-.55*wheel)); d*=smoothstep(.12,.85,a.r*.55+b.g*.5+d*.28)*(.62+.76*c.b); gDust=clamp(d*1.15,0.,.86)*left*(1.-.4*uGk.x);
  float hot=.1+.36*low+.4*arch*(1.-.3*wheel)+.32*back+.06*up, m=b.g*.42+c.b*.38+a.g*.24, th=1.-uGd.y*hot, sp=gMix(p*15.,w).b*.7+c.g*.35; /* thick patches, and small splashes flung further out */ float thick=smoothstep(th,th+.05,m), specks=smoothstep(.0,.05,sp-(.93-uGd.y*(hot*.42+.06)))*step(.02,uGd.y); gMud=max(thick,specks*.92)*left*(1.-.35*uGk.x); gH=(thick*(.35+smoothstep(th,th+.3,m))+specks*.4)*left;
  ${mine ? `float far=length(vViewPosition), wet=uGd.z; if(wet>.01&&wheel<.5&&far<24.){ vec2 uv=w.y>max(w.x,w.z)?p.xz:w.x>w.z?p.zy:p.xy; float k=smoothstep(24.,9.,far), top=w.y; vec3 q=gDrops(uv,.0125,wet*.6)+gDrops(uv+3.7,.027,wet*.34);
    if(top<.62){ bool blown=w.x>w.z&&uGd.w>.45; vec3 r=gRuns(w.x>w.z?(blown?p.yz:p.zy):p.xy,.045,wet*.55,uGk.y); if(blown) r.xy=r.yx; q+=r*(1.-smoothstep(.5,.62,top)); } gWat=min(q.z,1.)*k*(1.-gMud); vec3 ax=w.y>max(w.x,w.z)?vec3(q.x,0.,q.y):w.x>w.z?vec3(0.,q.y,q.x):vec3(q.xy,0.); gNv=mat3(viewMatrix)*(uGr*ax)*k*.75*(1.-gMud); }
  float bub=gMix(p*5.2+vec3(0.,uTime*.012,0.),w).b*.6+gMix(p*13.,w).b*.5; gFoam=smoothstep(.62,.38,1.-foam*1.02+(bub-.5)*.42)*step(.02,foam); gDust*=1.-gFoam; gMud*=1.-gFoam;` : ''}
  float damp_=clamp(uGd.z*1.4,0.,1.); vec3 mud=mix(vec3(.185,.125,.075),vec3(.075,.048,.03),damp_)*(.45+.55*c.b+.45*b.r); diffuseColor.rgb=mix(diffuseColor.rgb,uGc*mix(1.,.55,damp_)*(.8+.4*b.r),gDust); diffuseColor.rgb=mix(diffuseColor.rgb,mud,gMud*.96); diffuseColor.rgb*=1.-gWat*.07;
  ${mine ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.9,.93,.96)*(.72+.4*bub),gFoam);' : ''} gCover=clamp(gDust*.9+gMud+gFoam,0.,1.); }`;
const seat = new T.Matrix4();
// Let a material get dirty. M: from the mesh to the car (or to its wheel), car: this car's own values, wheel: where its middle is, or null
export function dirty(mat, key, M, car, wheel, glass, mine, label, D, lamp, cuts, part = 0, whole = false, skin = null) { // label: see picture.js. D: its dents. lamp: it can go dark. cuts, part: see parts.js. skin: a livery, see copcar.js. whole: nothing is ever cut out of it
  const u = { uNoise: U.uNoise, uTime: U.uTime, uGd: car.d, uGc: car.c, uGr: car.r, uGb: car.b, uGw: { value: wheel ? new T.Vector4(0, 0, .3, 1) : car.w.value }, uGk: { value: new T.Vector2(glass ? 1 : 0, 0) }, uGx: { value: M.clone() }, ...Dent.uniforms(D, M, lamp ? 2 : glass ? 1 : 0, !!wheel), ...cutUniforms(cuts, D, part, whole || !!wheel), uLb: { value: label } }; car.k.push(u.uGk.value); if (skin) { Object.assign(u, skin.u); key += 'Skin'; } if (mine) { u.uGm = { value: gridTex || makeGrid() }; u.uGo = { value: wheel || new T.Vector3() }; }
  patch(mat, { key: key + (mine ? 'Gm' : 'G'), uniforms: u, vHead: 'varying vec3 vGp, vGn; uniform mat4 uGx;\n' + Dent.vHead(D.max), vNorm: Dent.vNorm, vPos: Dent.vPos, vEnd: 'vGp=(uGx*vec4(position,1.)).xyz; vGn=mat3(uGx)*normal;', fHead: 'uniform float uLb;\n' + (skin ? skin.head : '') + HEAD(mine) + Dent.fHead, fColor: (skin ? skin.glsl : '') + Dent.fColor + '\n' + BODY(mine), fEmit: Dent.fEmit, fRough: Dent.fRough + ' roughnessFactor=mix(roughnessFactor,.94,gCover); roughnessFactor=mix(roughnessFactor,.03,gWat);', fMetal: Dent.fMetal + ' metalnessFactor*=1.-gCover;', fNorm: Dent.fNorm + '\n' + (mine ? '#ifdef USE_CLEARCOAT\nnormal=normalize(normal+gNv*.16); /* under a drop the paint itself is still flat */\n#else\nnormal=normalize(normal+gNv);\n#endif\nif(gH>.001){ vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx); float dt=dot(sx,r1), hh=gH*.011; normal=normalize(abs(dt)*normal-sign(dt)*(dFdx(hh)*r1+dFdy(hh)*r2)); }' : ''), fEnd: 'gl_FragColor.a=uLb;',
    also: s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=(1.-gCover)*(1.-gBare);\n#endif').replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\n#ifdef USE_CLEARCOAT\nclearcoatNormal=normalize(clearcoatNormal+gNv+gFn);\n#endif'); } });
}
// One car's values: d = dust, mud, water, wind. c = the colour of the dust
export const newDirt = () => ({ d: { value: new T.Vector4() }, c: { value: new T.Color(.36, .26, .155) }, r: { value: new T.Matrix3() }, b: { value: new T.Vector4(1, 1.3, 2.4, 0) }, w: { value: new T.Vector4(1.3, -1.3, .33, 0) }, k: [] });

/* ---------- getting dirty ---------- */
const SOIL = { dirt: [.34, .22, .12], sand: [.55, .43, .26], grass: [.25, .2, .11], road: [.36, .29, .2] };
export const mine = { dust: 0, mud: 0, wet: 0, run: 0 }; export const dirtiness = () => clamp(Math.max(mine.dust * .85, mine.mud) * .8 + (mine.dust + mine.mud) * .1, 0, 1);
export function loadDirt(own) { [mine.dust, mine.mud] = own?.dirt || [0, 0]; }
export const saveDirt = own => { if (own) own.dirt = [+mine.dust.toFixed(3), +mine.mud.toFixed(3)]; };
const soil = new T.Color();
export function soak(dt, o, v, ground, onRoad, indoors) { // o: dust, mud. What this much driving does to a car
  const s = Math.min(v, 60) * dt, wet = env.wet, wash = indoors ? 0 : env.rain; // metres driven
  if (!onRoad && ground !== 'road') { const k = 1 - wet; o.dust = Math.min(1, o.dust + s * (ground === 'grass' ? .00035 : .0007) * k * (1.15 - o.dust)); o.mud = Math.min(1, o.mud + s * (ground === 'sand' ? .00025 : .0006) * (.12 + wet * 1.2) * (1.1 - o.mud)); }
  else { o.dust = Math.min(1, o.dust + s * .000022 * (1 - wet) * Math.max(0, .45 - o.dust) * 2); if (wet > .35 && o.mud < .3) o.mud += s * .00001 * wet; }
  if (wash > .05) { o.dust = Math.max(0, o.dust - dt * wash * .011); if (o.mud > .22) o.mud = Math.max(.22, o.mud - dt * wash * .0022); }
}
export function updateDirt(dt, c, u, indoors = false) { // your car
  if (c.on && c.speed > 1) soak(dt, mine, c.speed, c.surface, c.surface === 'road', indoors);
  const rain = indoors ? 0 : clamp(env.rain * 1.25, 0, 1), spray = !indoors && c.on && env.wet > .45 ? smooth(6, 30, c.speed) * .3 : 0, goal = Math.max(rain, spray); mine.wet = goal > mine.wet ? Math.min(goal, mine.wet + dt * .22) : Math.max(goal, mine.wet - dt * (.02 + Math.min(c.speed, 60) * .0016)); mine.run += dt * (.7 + Math.min(c.speed, 50) * .05);
  if (c.on && c.surface !== 'road' && c.speed > 3) { soil.setRGB(...SOIL[c.surface] || SOIL.dirt); u.dirt.c.value.lerp(soil, 1 - Math.exp(-dt * .25)); }
  show(u);
}
export function show(u) { const q = u.dirt; if (!q) return; q.d.value.set(mine.dust, mine.mud, mine.wet, 0); q.d.value.w = u.windy || 0; for (const k of q.k) k.y = mine.run; seat.extractRotation(u.body.matrixWorld); q.r.value.setFromMatrix4(seat); }
export function rivalDirt(dt, p, ground) { const q = p.root.userData.dirt; if (!q) return; const o = p.grime ||= { dust: Math.random() * .12, mud: 0 }; if (p.v > 1) soak(dt, o, p.v, ground, ground === 'road', false); q.d.value.set(o.dust, o.mud, Math.min(1, env.rain), 0); }
