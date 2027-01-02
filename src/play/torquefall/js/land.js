// Everything on the ground: terrain, road surfaces, rails, stone walls, sea and grass
import * as T from 'three';
import { clamp, lerp, smooth, noise, rng, TAU } from './util.js';
import { HALF, HX, CX, GX, CELL, GRID, MAP_UV, HEIGHT_UV, OUTER_GLSL } from './map.js';
import { heights, splatA, splatB, roads, land, roadAt } from './world.js';
import { Q, U, patch, live, tex, scene, camera, SKY_GLSL, FOG_GLSL, LIGHT_GLSL, lightUni } from './gfx.js';

export const tx = {};
export let heightTex, splatTA, splatTB, petalTex;
const DEFL = LIGHT_GLSL + OUTER_GLSL + `uniform sampler2D uSA,uSB,uNoise,uPetal; uniform float uWet,uRain,uTime; varying vec3 vWp;
vec3 petals(vec3 c, vec2 p, float sak, float aut, float lit){ if(sak+aut<.01) return c; float n=texture2D(uNoise,p*.021).r; float n2=texture2D(uNoise,p*.11).g;
  float cov=clamp((n*1.5-.42)*lit+(n2-.5)*.35,0.,.92)*max(sak,aut); vec4 a=texture2D(uPetal,p*.55), b=texture2D(uPetal,p.yx*.31+.37); float m=max(smoothstep(1.-cov-.05,1.-cov+.05,a.r)*a.a, smoothstep(1.-cov-.05,1.-cov+.05,b.r)*b.a*.9);
  float far=smoothstep(35.,120.,length(cameraPosition.xz-p)); m=mix(m,cov*.62,far); vec3 pk=mix(vec3(.86,.5,.62),vec3(.97,.75,.82),a.g), mp=mix(vec3(.55,.1,.02),vec3(.82,.42,.05),b.g); return mix(c, mix(pk,mp,step(sak,aut)), m*.93); }
vec3 gHeat; // light from lava near by: it pulses slowly, and is strongest after dark
void heat(vec2 p, float k){ float n=texture2D(uNoise,p*.05+uTime*.006).r; gHeat=vec3(1.,.2,.025)*k*k*(.55+.45*sin(uTime*.9+p.x*.05+n*6.))*(.16+1.15*uNight); }`;

function petalTexture() { // flat petals and leaves; red = how early each one shows up
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), r = rng(7); g.clearRect(0, 0, n, n);
  for (let i = 0; i < 1500; i++) { const x = r() * n, y = r() * n, s = 5 + r() * 6, a = r() * TAU, v = Math.floor(r() * 255), w = Math.floor(r() * 255); g.fillStyle = `rgb(${v},${w},${Math.floor(r() * 255)})`;
    for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { if (x + ox < -20 || x + ox > n + 20 || y + oy < -20 || y + oy > n + 20) continue; g.save(); g.translate(x + ox, y + oy); g.rotate(a); g.beginPath(); g.moveTo(0, -s); g.bezierCurveTo(s * .8, -s * .6, s * .7, s * .6, 0, s); g.bezierCurveTo(-s * .7, s * .6, -s * .8, -s * .6, 0, -s); g.fill(); g.restore(); } }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t;
}

export function initGround() {
  const h16 = new Uint16Array(GX * GRID); for (let i = 0; i < h16.length; i++) h16[i] = T.DataUtils.toHalfFloat(heights[i]);
  heightTex = new T.DataTexture(h16, GX, GRID, T.RedFormat, T.HalfFloatType); heightTex.minFilter = heightTex.magFilter = T.LinearFilter; heightTex.needsUpdate = true;
  const dt = a => { const t = new T.DataTexture(a, CX, 1024); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
  splatTA = dt(splatA); splatTB = dt(splatB); petalTex = petalTexture();
  for (const [k, f, s] of [['grass', 'grass', 1], ['grassN', 'grass_n', 0], ['leaves', 'leaves', 1], ['cliff', 'cliff', 1], ['cliffN', 'cliff_n', 0], ['asphalt', 'asphalt', 1], ['asphaltN', 'asphalt_n', 0], ['concrete', 'concrete', 1], ['blocks', 'blocks', 1], ['blocksN', 'blocks_n', 0]]) tx[k] = tex('tex/' + f + '.webp', !!s);
  makeTerrain(); makeRoads(); makeSea(); makeGrass();
}

/* ---------- terrain ---------- */
const chunks = []; const idxs = {};
function chunkIndex(step) { // 64 x 64 cells plus a skirt that hides gaps between detail levels
  const n = 65, out = []; for (let j = 0; j < 64; j += step) for (let i = 0; i < 64; i += step) { const a = j * n + i, b = a + step, c = a + step * n, d = c + step; out.push(a, c, b, b, c, d); }
  const sk = n * n, edge = (e, base, flip) => { for (let i = 0; i < 64; i += step) { const a = e(i), b = e(i + step), c = base + i, d = base + i + step; flip ? out.push(a, b, c, b, d, c) : out.push(a, c, b, b, c, d); } };
  edge(i => i, sk, true); edge(i => 64 * n + i, sk + n, false); edge(i => i * n, sk + 2 * n, false); edge(i => i * n + 64, sk + 3 * n, true); return new T.BufferAttribute(new Uint16Array(out), 1);
}
export let terrainMat;
function makeTerrain() {
  for (const s of [1, 2, 4, 8]) idxs[s] = chunkIndex(s);
  terrainMat = patch(new T.MeshStandardMaterial({ roughness: 1, metalness: 0 }), { key: 'terrain', fEmit: 'totalEmissiveRadiance+=diffuseColor.rgb*nightLight(vWp)+gHeat*(.1+diffuseColor.rgb*2.2)+gCrack;', uniforms: { ...lightUni, uSA: { value: splatTA }, uSB: { value: splatTB }, uNoise: U.uNoise, uPetal: { value: petalTex }, uWet: U.uWet, uRain: U.uRain, uTime: U.uTime,
    tG: { value: tx.grass }, tGN: { value: tx.grassN }, tL: { value: tx.leaves }, tC: { value: tx.cliff }, tCN: { value: tx.cliffN }, tK: { value: tx.concrete } },
    vHead: 'varying vec3 vWp; varying vec3 vWn;', vPos: 'vWp=position; vWn=normal;',
    fHead: DEFL + `varying vec3 vWn; uniform sampler2D tG,tGN,tL,tC,tCN,tK; float gRock,gSand,gPave; vec3 gNm,gCrack;`,
    fMap: `vec2 p=vWp.xz; vec2 su=${MAP_UV('p')}; vec4 sa=texture2D(uSA,su), sb=texture2D(uSB,su); float east=eastOf(p.x), west=westOf(p.x), near=sb.r, ashy=sb.g; sb.rg*=1.-max(east,west); gHeat=gCrack=vec3(0.); vec3 wn=normalize(vWn); float dist=length(cameraPosition-vWp);
      float n1=texture2D(uNoise,p*.0021).r, n2=texture2D(uNoise,p*.017).g, n3=texture2D(uNoise,p*.13).b; float sl=1.-wn.y;
      gRock=smoothstep(.17,.34,sl+(n2-.5)*.16)*(1.-sa.b); gSand=sa.g; gPave=sa.b;
      vec3 g1=texture2D(tG,p*.23).rgb, g2=texture2D(tG,p*.043+.3).rgb; float gl=dot(g1,vec3(.4)); vec3 gc=mix(g1,g2,.45); float lum=dot(gc,vec3(.33));
      vec3 lush=mix(vec3(.115,.205,.045),vec3(.24,.27,.075),smoothstep(.3,.72,n1+(n2-.5)*.4)); vec3 c=lush*(.35+lum*7.5)*.98; c=mix(c,gc*vec3(1.05,1.25,.7),.28);
      vec3 lf=texture2D(tL,p*.19).rgb; vec3 fl=mix(lf*vec3(.62,.62,.5),gc*vec3(.75,.95,.55),.35); c=mix(c,fl,smoothstep(.12,.6,sa.r+(n3-.5)*.3)); c=mix(c,lf*vec3(1.6,.8,.36)*1.15,sb.g*smoothstep(.2,.7,sa.r+n2*.35)*.8);
      vec3 sand=mix(vec3(.62,.5,.34),vec3(.74,.64,.47),n2)*(.86+n3*.28); c=mix(c,sand,smoothstep(.25,.7,gSand+(n3-.5)*.35));
      vec3 dirt=mix(vec3(.2,.145,.095),vec3(.31,.24,.165),n3)*(.75+gl*1.4); c=mix(c,dirt,smoothstep(.3,.8,sa.a+(n3-.5)*.5)*(1.-gSand));
      c=petals(c,p,sb.r*smoothstep(.1,.5,sb.b+sa.r),sb.g*.8*(1.-gSand),.8);
      if(west>.5){ // Mossfall: deep green moss and wet leaves, dark mud and pebbles by the river
        float mo=smoothstep(.35,.7,n2*.6+n1*.5); c=mix(c*vec3(.5,.66,.4),vec3(.05,.098,.022)*(.5+lum*6.),mo*.6*(1.-smoothstep(.2,.6,gSand))); c=mix(c,lf*vec3(.55,.42,.24),smoothstep(.5,.72,n1*.55+n2*.5)*.55*(1.-smoothstep(.2,.6,gSand))); vec3 mud=mix(vec3(.075,.058,.038),vec3(.17,.15,.12),n3)*(.7+gl*1.2); c=mix(c,mud,smoothstep(.25,.85,near+(n3-.5)*.5)*(1.-gSand*.6)); }
      if(east>.5){ // Cinder: black lava rock, grey ash, rust-red cinders near the top, a little tough grass low down, black beaches
        float q1=dot(texture2D(tC,p*.061).rgb,vec3(.33)), q2=dot(texture2D(tC,p.yx*.23+.4).rgb,vec3(.33)); vec3 bas=mix(vec3(.02,.019,.021),vec3(.105,.096,.094),clamp(q1*1.5*(.45+q2*1.5),0.,1.)); vec3 ash=mix(vec3(.105,.096,.09),vec3(.2,.18,.165),n3*.55+n1*.5)*(.8+q2*.5);
        float rust=smoothstep(.5,.72,n1*.55+n2*.55)*smoothstep(90.,300.,vWp.y); ash=mix(ash,mix(vec3(.088,.046,.036),vec3(.16,.082,.06),n3)*(.7+q2*.7),rust*.72); vec3 e=mix(bas,ash,smoothstep(.38,.72,ashy*.55+n2*.5+(n3-.5)*.25)); e=mix(e,c*vec3(.52,.47,.36),smoothstep(.22,.62,sb.b*(.55+n2*.7)+(n3-.5)*.2)*.9);
        e=mix(e,mix(vec3(.022,.022,.026),vec3(.05,.048,.05),n3),smoothstep(.25,.7,gSand+(n3-.5)*.3)); e=mix(e,mix(vec3(.13,.095,.075),vec3(.21,.165,.135),n3),smoothstep(.45,.95,sa.a+(n3-.5)*.5)*.8); c=e; heat(p,near);
        float ck=texture2D(uNoise,p*.083+.13).r*.6+texture2D(uNoise,p*.27).g*.4; gCrack=vec3(1.6,.34,.03)*smoothstep(.022,.0,abs(ck-.5))*smoothstep(.45,.95,near)*(.5+1.1*uNight)*smoothstep(260.,60.,dist)*(.6+.4*sin(uTime*1.3+p.x*.2+p.y*.13)); }
      if(gRock>.01){ vec3 w=pow(abs(wn),vec3(5.)); w/=w.x+w.y+w.z; vec3 r=texture2D(tC,vWp.zy*.075).rgb*w.x+texture2D(tC,p*.075).rgb*w.y+texture2D(tC,vWp.xy*.075).rgb*w.z; vec3 r2=texture2D(tC,vWp.zy*.017).rgb*w.x+texture2D(tC,p*.017).rgb*w.y+texture2D(tC,vWp.xy*.017).rgb*w.z;
        r=mix(vec3(dot(r,vec3(.33))),r,.35)*vec3(1.02,1.,.95)*(.55+dot(r2,vec3(.33))*2.2); if(east>.5) r=mix(r*vec3(.3,.27,.27),r*vec3(.62,.3,.23),smoothstep(.5,.75,n1*.6+n2*.5)*smoothstep(150.,330.,vWp.y)); else if(west>.5){ float sk=texture2D(uNoise,vec2((vWp.x+vWp.z)*.06,vWp.y*.009)).g; r*=mix(vec3(1.5,1.46,1.34),vec3(.5,.5,.44),smoothstep(.42,.66,sk)); float ms=texture2D(uNoise,vec2((vWp.x-vWp.z)*.021,vWp.y*.013)).r*.65+texture2D(uNoise,vec2((vWp.x+vWp.z)*.11,vWp.y*.07)).g*.35; float rl=dot(r,vec3(.33)); r=mix(r,mix(vec3(.03,.06,.012),vec3(.11,.165,.04),clamp(rl*2.2+ms-.5,0.,1.))*(.55+rl*2.4),smoothstep(.5,.64,ms)*.85); } r=mix(r,c*.8,smoothstep(.45,.75,n2+n3*.35)*mix(.6,.12,west)*(1.-east*.6)); c=mix(c,r,gRock); }
      vec3 pk=texture2D(tK,p*.12).rgb*vec3(.5,.54,.6)*(.72+n2*.45); c=mix(c,pk,gPave);
      c*=mix(1.,.5,sb.a*smoothstep(60.,220.,dist)); c*=mix(1.,.62,sb.a*(1.-smoothstep(60.,220.,dist)));
      c*=mix(1.,.6,smoothstep(2.2,.2,vWp.y)*(1.-gPave)); c*=mix(1.,.62,uWet); diffuseColor.rgb=c; gSnK=mix(1.05,.82,smoothstep(.2,.8,sa.r))*smoothstep(.25,1.1,vWp.y)*mix(1.,.9,gPave);`,
    fRough: `roughnessFactor=mix(.96,.5,uWet*.7); roughnessFactor=mix(roughnessFactor,.28,smoothstep(.9,.1,vWp.y)); roughnessFactor=mix(roughnessFactor,mix(.85,.12,uWet*smoothstep(.45,.6,n2)),gPave);`,
    fNorm: `{ float fd=smoothstep(140.,20.,dist); vec3 tn=vec3(0.); if(fd>.01){ vec2 a=texture2D(tGN,p*.23).xy*2.-1.; tn=vec3(a.x,0.,a.y)*.75*(1.-gRock)*(1.-gPave*.9)*(1.-gSand*.6); }
      if(gRock>.01){ vec2 x=texture2D(tCN,vWp.zy*.075).xy*2.-1., z=texture2D(tCN,vWp.xy*.075).xy*2.-1.; vec3 aw=abs(wn); tn=tn*fd+(vec3(0.,x.y,x.x)*aw.x+vec3(z.x,z.y,0.)*aw.z)*1.25*gRock; } else tn*=fd;
      normal=normalize((viewMatrix*vec4(normalize(wn+tn),0.)).xyz); }` });
  const n = 65, nrm = (i, j) => { const a = clamp(i, 1, GX - 2), b = clamp(j, 1, GRID - 2), k = b * GX + a; return [heights[k - 1] - heights[k + 1], 2 * CELL, heights[k - GX] - heights[k + GX]]; };
  for (let cj = 0; cj < 16; cj++) for (let ci = 0; ci < 32; ci++) {
    const v = n * n + 4 * n, pos = new Float32Array(v * 3), nor = new Int8Array(v * 4); let mn = 1e9, mx = -1e9;
    const put = (k, i, j, dy) => { const I = ci * 64 + i, J = cj * 64 + j, h = heights[J * GX + I]; if (!dy) { mn = Math.min(mn, h); mx = Math.max(mx, h); } pos[k * 3] = I * CELL - HX; pos[k * 3 + 1] = h - dy; pos[k * 3 + 2] = J * CELL - HALF; const q = nrm(I, J), l = Math.hypot(...q); nor[k * 4] = q[0] / l * 127; nor[k * 4 + 1] = q[1] / l * 127; nor[k * 4 + 2] = q[2] / l * 127; };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) put(j * n + i, i, j, 0); if (mx < -14) continue;
    for (let i = 0; i < n; i++) { put(n * n + i, i, 0, 14); put(n * n + n + i, i, 64, 14); put(n * n + 2 * n + i, 0, i, 14); put(n * n + 3 * n + i, 64, i, 14); }
    const pa = new T.BufferAttribute(pos, 3), na = new T.BufferAttribute(nor, 4, true), cx = (ci + .5) * 320 - HX, cz = (cj + .5) * 320 - HALF, geo = {};
    for (const s of [1, 2, 4, 8]) { const g = new T.BufferGeometry(); g.setAttribute('position', pa); g.setAttribute('normal', na); g.setIndex(idxs[s]); g.boundingSphere = new T.Sphere(new T.Vector3(cx, (mn + mx) / 2, cz), Math.hypot(226, (mx - mn) / 2 + 14)); geo[s] = g; }
    const m = new T.Mesh(geo[8], terrainMat); m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); chunks.push({ m, geo, x: cx, z: cz, y: mx }); }
}
export function updateTerrain(p, up = 0, far = Q.far) { for (const c of chunks) { const d = Math.hypot(Math.max(0, Math.abs(p.x - c.x) - 160), Math.max(0, Math.abs(p.z - c.z) - 160), up), k = Q.name === 'low' ? .6 : 1; c.m.geometry = c.geo[d < 260 * k ? 1 : d < 700 * k ? 2 : d < 1700 * k ? 4 : 8]; c.m.castShadow = d < 60; c.m.visible = d < far; } }

/* ---------- road surfaces ---------- */
export let roadMat;
const KIND = { highway: 0, road: 1, pass: 2, city: 3, dirt: 4, runway: 5 };
export const strip = { x0: -560, x1: 940, z: 1795, hw: 24 }; // the runway
function makeRoads() {
  roadMat = live(patch(new T.MeshStandardMaterial({ roughness: .9, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), { key: 'road', fEmit: 'totalEmissiveRadiance+=diffuseColor.rgb*nightLight(vWp)*(1.+gPaint*1.2)+gHeat*(.06+diffuseColor.rgb*2.2);', uniforms: { ...lightUni, uSA: { value: splatTA }, uSB: { value: splatTB }, uNoise: U.uNoise, uPetal: { value: petalTex }, uWet: U.uWet, uRain: U.uRain, uTime: U.uTime, tA: { value: tx.asphalt }, tAN: { value: tx.asphaltN }, tG: { value: tx.grass } },
    vHead: 'attribute vec4 rd; attribute vec2 mk; varying vec3 vWp; varying vec4 vRd; varying vec2 vMk; varying vec3 vWn;',
    vPos: 'vWp=position; vRd=rd; vMk=mk; vWn=normal; { float cd=length(cameraPosition-position); transformed.y+=max(0.,cd-60.)*.0035*step(rd.w,4.5)*step(rd.z,50.); }',
    fHead: DEFL + `varying vec4 vRd; varying vec2 vMk; varying vec3 vWn; uniform sampler2D tA,tAN,tG; vec2 pa_,pb_; float mx_; float gPud,gPaint,gWear,gTar,gSpk,gGut; float ln(float d,float w,float f){ float e=max(f*.8,.012); return smoothstep(-w-e,-w+e,d)-smoothstep(w-e,w+e,d); }`,
    fMap: `vec2 p=vWp.xz; float lat=vRd.x, s=vRd.y, hw=vRd.z, kind=vRd.w, al=abs(lat); vec4 sb=texture2D(uSB,${MAP_UV('p')}); gHeat=vec3(0.); float east=eastOf(p.x), west=westOf(p.x), ashy=sb.g; if(east>.5) heat(p,sb.r); sb.rg*=1.-max(east,west); float dist=length(cameraPosition-vWp);
      float n1=texture2D(uNoise,p*.0063).r, n2=texture2D(uNoise,p*.045).g, n3=texture2D(uNoise,p*.31).b; float f=fwidth(lat); gPaint=0.; gPud=0.; gWear=0.; gTar=0.; gSpk=0.; gGut=0.; vec3 c; float dash=0., trk=0.; bool dirt=kind>3.5&&kind<4.5;
      if(dirt){ c=mix(vec3(.19,.135,.085),vec3(.33,.25,.165),n3*.6+n2*.4); c*=1.-.22*(ln(al-1.1,.45,f)); c*=.8+.5*texture2D(tG,p*.31).g*2.; }
      else { // tarmac: a photo of real asphalt, laid twice at different angles so it never repeats, then worn by traffic
        vec2 pa=p*.31, pb=mat2(.79,-.61,.61,.79)*p*.235+.37; float mx=smoothstep(.42,.58,n2*.75+n3*.25); pa_=pa; pb_=pb; mx_=mx; vec3 a=texture2D(tA,pa).rgb, b=texture2D(tA,pb).rgb; float l=dot(mix(a,b,mx),vec3(.33)); float ldc=.0505; l=mix(l,ldc,smoothstep(40.,150.,dist)*.8); float age=kind<.5?.35:kind<1.5?.55:kind<2.5?.5:kind<3.5?.12:.9;
        c=vec3(.95,.975,1.)*(l*.92+.006)*(1.02+age*.55)*(.84+n1*.34)*(.93+n3*.15); gSpk=l; float lane=kind<.5?hw*.25:hw*.5; float tr=kind<.5?min(abs(al-hw*.25),abs(al-hw*.74)):abs(al-hw*.48); float wt=ln(abs(tr)-.82,.36,f+.25); gWear=trk=wt; c*=1.-.17*wt; c*=1.-.14*smoothstep(.5,.1,abs(tr))*smoothstep(.35,.7,texture2D(uNoise,vec2(lat*.12,s*.009)).g); // tyre tracks, and oil down the middle of the lane
        c*=1.+.07*sign(lat)*step(kind,2.5); float seam=ln(al-(kind<.5?hw*.5:.18),.012,f*.7)*step(.02,al); c*=1.-.4*seam*smoothstep(60.,15.,dist);
        // repair patches with sealed edges, and cracks filled with tar
        float cell=floor(s/27.), rn=fract(sin(cell*91.7+kind*7.+hw)*4375.5), r2=fract(rn*37.7); gTar=0.; if(rn>.6&&kind<3.6){ vec2 q=vec2(lat-(rn-.8)*hw*4.2,(fract(s/27.)-.5)*27.), h=vec2(.8+r2*1.5,2.+r2*7.)-abs(q); float e=min(h.x,h.y), in0=smoothstep(-f,f,e); c=mix(c,vec3(l*.78+.002)*(.85+n3*.2),in0); gTar=smoothstep(.055+f,.02,abs(e))*step(-.1,min(h.x,h.y)); gWear*=1.-in0*.6; }
        { float cs=floor(s/19.+.5), cr=fract(sin(cs*57.3+hw*3.)*9371.7), w1=texture2D(uNoise,vec2(lat*.055+cr,cs*.37)).r, w2=texture2D(uNoise,vec2(lat*.31,cs*.71)).g; float d=abs(s-(cs-.0)*19.-(cr-.5)*9.-(w1-.5)*5.-(w2-.5)*.7); if(cr>.45) gTar=max(gTar,smoothstep(.05+fwidth(s)*.7,.015,d)*smoothstep(90.,30.,dist)*step(kind,3.5)); }
        c=mix(c,vec3(.011),gTar*.85);
        float edge=ln(al-(hw-.55),.075,f)*vMk.x; dash=step(fract(s/12.),.42); float ctr=0.; vec3 pc=vec3(.74,.74,.7); vec3 yc=vec3(.78,.42,.07);
        float dF=mix(dash,.42,smoothstep(120.,260.,dist));
        if(kind<.5){ ctr=ln(al-.17,.07,f)*vMk.y; c=mix(c,yc*(.75+n3*.4),ctr*(.9-.4*n2)); edge=max(edge,ln(al-hw*.5,.07,f)*dF*vMk.y); }
        else if(kind<2.5){ ctr=ln(lat,.085,f)*vMk.y; c=mix(c,yc*(.75+n3*.4),ctr*(.92-.4*n2)); }
        else if(kind<3.5){ edge=max(edge,ln(lat,.07,f)*dF*vMk.y); edge=max(edge*step(.5,vMk.y),0.); }
        else { edge=max(edge,ln(lat,.45,f)*step(fract(s/50.),.6)); edge=max(edge,ln(al-hw+1.6,.45,f)); }
        gPaint=edge*(.96-.7*smoothstep(.5,.72,n2*.55+n3*.25+gSpk*1.6)); c=mix(c,pc*(.86+n3*.2),gPaint);
        if(kind>2.5&&kind<3.5){ float gu=step(hw-.46,al)*step(.5,vMk.x); if(gu>.5){ gGut=1.; gPaint=0.; float jo=smoothstep(.485,.497,abs(fract(s/2.)-.5)); c=mix(vec3(.23,.225,.215),vec3(.3,.29,.27),n3)*(.75+n2*.4)*mix(1.,.45,jo)*mix(.55,1.,smoothstep(hw-.46,hw-.43,al)); } }
        if(kind<2.5){ float ro=clamp((al-hw+.55)*1.2+(n3-.5)*1.3,0.,1.)*smoothstep(-.1,.2,al-hw+.15); vec3 gr=mix(vec3(.2,.17,.13),vec3(.36,.32,.26),n3); c=mix(c,gr,ro*.9); gPaint*=1.-ro; }
        float low=smoothstep(.5,.2,abs(tr))*.12+smoothstep(hw-2.2,hw-.4,al)*.16; float pn=n1*.62+n2*.26+n3*.12; gPud=smoothstep(.03,-.05,.86-pn*.95-low*.8-uWet*.36)*smoothstep(.12,.6,uWet); gPud=max(gPud,uWet*.5*step(.01,uWet)); c*=mix(1.,.5,uWet*(1.-gPaint*.5)); }
      if(east>.5){ float au=texture2D(uNoise,p*.021).r*.6+texture2D(uNoise,p*.16).g*.4, a=dirt?.9:smoothstep(.42,.74,au*.8+ashy*.22+smoothstep(hw*.55,hw,al)*.3)*.55; c=mix(c,mix(vec3(.085,.078,.074),vec3(.17,.15,.14),n3)*(.8+n2*.4),a); gPaint*=1.-a; } else if(west>.5&&dirt) c=mix(c,mix(vec3(.11,.066,.034),vec3(.2,.125,.066),n3),.75);
      float edgePet=.35+1.25*smoothstep(hw*.25,hw,al); c=petals(c,p,sb.r*(1.-uWet*.35),sb.g*.55,edgePet*.92);
      diffuseColor.rgb=c*mix(1.,.72,sb.a*smoothstep(70.,200.,dist)); gSnK=dirt?1.:mix(.78,1.3,smoothstep(hw*.62,hw,al))-.5*trk-(kind<.5?.14:kind>2.5?.1:0.)+smoothstep(.5,.0,abs(lat))*.12;`,
    fRough: `roughnessFactor=dirt?.97:mix(.87-.1*n3-.17*gWear,.6,gPaint); roughnessFactor=mix(roughnessFactor,.33,gTar); roughnessFactor=mix(roughnessFactor,.35,uWet*.75); roughnessFactor=mix(roughnessFactor,.05,gPud);`, fEnd: '{ float gs=max(gPud*uWet,dirt?0.:(.1+.62*uNight)*(.62+.38*gWear+.4*gTar)*(1.-gPaint*.7))*(1.-gSnC); if(gs>.02) gl_FragColor.a=1.+gs; }', also: s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularF90=mix(1.,.5,gPud);'); },
    fNorm: `{ float fd=smoothstep(70.,8.,dist)*(1.-gPud*.96); vec2 a=dirt||kind>3.5&&kind<4.5?vec2(n3-.5,n2-.5)*1.6:gGut>.5?vec2(n3-.5,n2-.5)*.5:mix((texture2D(tAN,pa_).xy*2.-1.),mat2(.79,.61,-.61,.79)*(texture2D(tAN,pb_).xy*2.-1.),mx_)*.8+(texture2D(tAN,p*1.17).xy*2.-1.)*.55*smoothstep(16.,4.,dist); vec3 tn=vec3(a.x,0.,a.y)*fd;
      if(uRain>.05&&dist<45.){ vec2 q=p*2.6; vec2 id=floor(q); vec2 o=fract(sin(vec2(dot(id,vec2(127.1,311.7)),dot(id,vec2(269.5,183.3))))*43758.5); vec2 r=fract(q)-.2-.6*o; float t=fract(uTime*1.3+o.x*7.), d=length(r); float w=sin((d-t*.5)*38.)*smoothstep(.07,0.,abs(d-t*.5))*(1.-t); tn.xz+=r/max(d,.01)*w*.35*uRain*smoothstep(45.,15.,dist)*step(.3,gPud); }
      normal=normalize((viewMatrix*vec4(normalize(vWn+tn),0.)).xyz); }` }), 1.2);
  const LAT = [-1, -.5, 0, .5, 1];
  for (const r of roads) { const kd = KIND[r.kind], C = 90, N = r.closed ? r.n : r.n - 1, rank = [0, 1, 2, 3].includes(kd) ? (r.idx === 0 || r.idx === 1 ? 4 : 3 - r.idx * .05) : 1; r.lift = .012 * rank; // how far above its true height the surface is drawn, so roads that cross do not flicker
   
    for (let s = 0; s < N; s += C) { const m = Math.min(C, N - s), rows = m + 1, pos = [], nor = [], rd = [], mk = [], ix = [];
      for (let q = 0; q < rows; q++) { const i = (s + q) % r.n, sd = (s + q) * r.step, nx = -r.tz[i], nz = r.tx[i], g0 = r.w_(i - 1), g1 = r.w_(i + 1), gr = (r.y[g1] - r.y[g0]) / (2 * r.step), b = r.bank[i], ny = [-r.tx[i] * gr + nx * b, 1, -r.tz[i] * gr + nz * b];
        const M = r.mark, k = i * 5, put = (lat, dy, a, c2) => { pos.push(r.x[i] + nx * lat, r.y[i] - b * clamp(lat, -r.hw, r.hw) + dy + .012 * rank, r.z[i] + nz * lat); nor.push(...ny); rd.push(lat, sd, r.hw, kd); mk.push(a, c2); };
        const e0 = M[k] / 255, e1 = M[k + 4] / 255, ce = M[k + 2] / 255, out = r.bridge[i] ? .4 : 1.5, dn = r.bridge[i] ? 0 : -.34;
        put(-r.hw - out, dn, 0, 0); LAT.forEach((l, j) => put(l * r.hw, 0, j < 2 ? e0 : j > 2 ? e1 : Math.min(e0, e1), ce)); put(r.hw + out, dn, 0, 0); }
      for (let q = 0; q < m; q++) for (let j = 0; j < 6; j++) { const a = q * 7 + j, b = a + 7; ix.push(a, a + 1, b, a + 1, b + 1, b); }
      addMesh(pos, ix, roadMat, { normal: [nor, 3], rd: [rd, 4], mk: [mk, 2] }, true); } }
  // the runway and drag strip
  { const S = strip, pos = [], nor = [], rd = [], mk = [], ix = [], n = 30; for (let i = 0; i <= n; i++) for (const l of [-1, -.5, 0, .5, 1]) { pos.push(lerp(S.x0, S.x1, i / n), 6.05, S.z + l * S.hw); nor.push(0, 1, 0); rd.push(l * S.hw, i / n * (S.x1 - S.x0), S.hw, 5); mk.push(1, 1); } for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j, b = a + 5; ix.push(a, a + 1, b, a + 1, b + 1, b); } addMesh(pos, ix, roadMat, { normal: [nor, 3], rd: [rd, 4], mk: [mk, 2] }, true);
    const ap = [], q = (x0, z0, x1, z1) => { const b = ap.length; ap.push([x0, z0], [x1, z0], [x1, z1], [x0, z1]); return b; }; const P = [], I = [], R = [], K = [], NN = []; for (const [x0, z0, x1, z1] of [[-440, 1738, 900, 1771], [-420, 1700, -180, 1740]]) { const b = q(x0, z0, x1, z1); for (let k = 0; k < 4; k++) { const [x, z] = ap[b + k]; P.push(x, 6.03, z); NN.push(0, 1, 0); R.push(0, x, 99, 1); K.push(0, 0); } I.push(b, b + 2, b + 1, b, b + 3, b + 2); } addMesh(P, I, roadMat, { normal: [NN, 3], rd: [R, 4], mk: [K, 2] }, true); }
  makeRails();
}
export function addMesh(pos, ix, mat, attrs = {}, recv = true, cast = false) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); for (const k in attrs) g.setAttribute(k, new T.Float32BufferAttribute(attrs[k][0], attrs[k][1])); g.setIndex(ix); if (!attrs.normal) g.computeVertexNormals(); g.computeBoundingSphere(); const m = new T.Mesh(g, mat); m.receiveShadow = recv; m.castShadow = cast; m.matrixAutoUpdate = false; scene.add(m); return m; }

/* ---------- guard rails, bridge sides and stone walls ---------- */
export const segs = []; // things cars bounce off: [ax, az, bx, bz, height]
function makeRails() {
  const steel = new T.MeshStandardMaterial({ color: 0xb9bec2, metalness: .65, roughness: .42, side: T.DoubleSide }), conc = new T.MeshStandardMaterial({ map: tx.concrete, color: 0xd8dadb, roughness: .85, side: T.DoubleSide });
  const stone = new T.MeshStandardMaterial({ map: tx.blocks, normalMap: tx.blocksN, roughness: .95, color: 0xb9b6a6, side: T.DoubleSide });
  patch(stone, { key: 'stone', uniforms: { uNoise: U.uNoise }, vHead: 'varying vec3 vWp;', vPos: 'vWp=position;', fHead: 'varying vec3 vWp; uniform sampler2D uNoise;', fColor: `{ float m=texture2D(uNoise,vWp.xz*.05+vWp.y*.09).r, q=texture2D(uNoise,vWp.xz*.4+vWp.y*.3).g; float k=smoothstep(.42,.68,m*.7+q*.35); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.105,.045)*(.55+q),k*.6*step(vWp.x,2620.)); if(vWp.x>2620.) diffuseColor.rgb*=vec3(.46,.42,.41)*(.8+q*.5); }` });
  const wood = new T.MeshStandardMaterial({ color: 0x6b4c2e, roughness: .9, side: T.DoubleSide });
  const prof = { rail: [[.02, .42], [-.05, .5], [.03, .58], [-.05, .66], [.02, .74]], conc: [[-.18, -.1], [-.1, .32], [-.05, .95], [.2, .95], [.2, -1.5]], wall: [[0, -1.2], [.18, 1.2], [.34, 2.5], [.95, 2.62], [1.3, 2.2]] };
  const post = []; const B = { rail: [], conc: [], wall: [] };
  for (const r of roads) for (const side of [-1, 1]) { const R = side < 0 ? r.railL : r.railR, WL = side < 0 ? r.wallL : r.wallR;
    const run = (test, name, off) => { let s = -1; const N = r.closed ? r.n + 1 : r.n; for (let i = 0; i <= N; i++) { const on = i < N && test(i % r.n); if (on && s < 0) s = i; if ((!on || i - s >= 60) && s >= 0) { const e = on ? i : i - 1; if (e > s) build(s, e, name, off); s = on ? i : -1; } } };
    const build = (s, e, name, off) => { const pr = prof[name], pos = [], uv = [], ix = [], n = pr.length; let c = 0;
      for (let i = s; i <= e; i++) { const k = i % r.n, nx = -r.tz[k] * side, nz = r.tx[k] * side, o = r.hw + off, by = r.y[k] - r.bank[k] * side * r.hw - (name === 'wall' ? .3 : name === 'rail' ? .14 : 0); let ht = 1; if (name === 'wall') ht = .72 + .28 * smooth(-.3, .4, noise(i * .06, r.idx + side)) - (i === s || i === e ? .3 : 0); let u = 0;
        pr.forEach((q, j) => { if (j) u += Math.hypot(q[0] - pr[j - 1][0], q[1] - pr[j - 1][1]); pos.push(r.x[k] + nx * (o + q[0]), by + q[1] * ht, r.z[k] + nz * (o + q[0])); uv.push(i * r.step / 3.2, u / 3.2); });
        if (name === 'rail' && i % 2 === 0) post.push([r.x[k] + nx * (o + .12), by, r.z[k] + nz * (o + .12), Math.atan2(r.tx[k], r.tz[k])]);
        if (i > s) { const a = (c - 1) * n, b = c * n; for (let j = 0; j < n - 1; j++) ix.push(a + j, b + j, a + j + 1, b + j, b + j + 1, a + j + 1); const p = (i - 1) % r.n; segs.push([r.x[p] - r.tz[p] * side * o, r.z[p] + r.tx[p] * side * o, r.x[k] + nx * o, r.z[k] + nz * o, by + (name === 'wall' ? 3.4 : 2)]); } c++; }
      if (side < 0) for (let j = 0; j < ix.length; j += 3) [ix[j], ix[j + 1]] = [ix[j + 1], ix[j]]; B[name].push(addMesh(pos, ix, name === 'rail' ? steel : name === 'conc' ? r.kind === 'dirt' ? wood : conc : stone, { uv: [uv, 2] }, true, name !== 'rail')); if (name !== 'conc') B[name][B[name].length - 1].userData.tiny = true; };
    run(i => R[i] === 1, 'rail', .75); run(i => R[i] === 2, 'conc', .35); run(i => WL[i] === 1, 'wall', 1.9); }
  const pg = new T.BoxGeometry(.12, 1.1, .16); pg.translate(0, .2, 0); const pm = new T.InstancedMesh(pg, steel, post.length), m4 = new T.Matrix4(); post.forEach((p, i) => { m4.makeRotationY(p[3]); m4.setPosition(p[0], p[1], p[2]); pm.setMatrixAt(i, m4); }); pm.frustumCulled = false; pm.receiveShadow = true; scene.add(pm);
  makeBridges(conc);
}
function makeBridges(conc) {
  const red = new T.MeshStandardMaterial({ color: 0xc8402a, roughness: .5, metalness: .2 }), cab = new T.MeshStandardMaterial({ color: 0xdadada, roughness: .5, metalness: .5 });
  const M = new T.Matrix4(), box = (w, h, d, x, y, z, ry, mat) => { const g = new T.BoxGeometry(w, h, d), m = new T.Mesh(g, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; m.updateMatrix(); m.matrixAutoUpdate = false; scene.add(m); return m; };
  const plank = new T.MeshStandardMaterial({ color: 0x5d4227, roughness: .9, side: T.DoubleSide });
  for (const r of roads) for (let a = 0, b = 0; a < r.n; a = b + 1) { b = a; if (!r.bridge[a]) continue; while (b + 1 < r.n && r.bridge[b + 1]) b++; const pos = [], ix = [], first = Math.max(0, a - 1), last = Math.min(r.n - 1, b + 1), long = b - a > 60, steel = r.id === 'bridgeE' ? red : r.towers ? new T.MeshStandardMaterial({ color: r.towers, roughness: .5, metalness: .3 }) : null; let c = 0;
    for (let i = first; i <= last; i++) { const nx = -r.tz[i], nz = r.tx[i], w = r.hw + .55; for (const [l, dy] of [[-w, .1], [-w, -1.4], [-w * .55, -2.3], [w * .55, -2.3], [w, -1.4], [w, .1]]) pos.push(r.x[i] + nx * l, r.y[i] + dy, r.z[i] + nz * l); if (c) for (let j = 0; j < 5; j++) { const p = (c - 1) * 6 + j, q = p + 6; ix.push(p, p + 1, q, p + 1, q + 1, q); } c++; }
    const dm = r.kind === 'dirt' ? plank : conc.clone(); if (dm !== plank) { dm.map = null; dm.color.set(0x9a9d9e); } addMesh(pos, ix, dm, {}, true, true); if (!long) continue;
    if (steel) { // two tall towers with cables, over the shipping channel
      const L = b - a, T1 = r.id === 'bridgeE' ? [a + Math.round(L * .22), a + Math.round(L * .78)] : [a + Math.round(L * .3), a + Math.round(L * .7)], H = 52; const cable = [];
      for (const i of T1) { const ry = Math.atan2(r.tx[i], r.tz[i]), nx = -r.tz[i], nz = r.tx[i]; for (const s of [-1, 1]) { const o = s * (r.hw + 2.4); box(2.6, H + r.y[i] + 14, 3.4, r.x[i] + nx * o, (H + r.y[i] - 14) / 2, r.z[i] + nz * o, ry, steel); }
        for (const h of [14, 30, H - 3]) box(r.hw * 2 + 6, 2.2, 2.4, r.x[i], r.y[i] + h , r.z[i], ry, steel); box(r.hw * 2 + 10, 3, 7, r.x[i], -.5, r.z[i], ry, conc); }
      const P = []; for (const s of [-1, 1]) { const line = []; for (let i = a - 6; i <= b + 6; i++) { const k = clamp(i, 0, r.n - 1), nx = -r.tz[k], nz = r.tx[k], o = s * (r.hw + 2.4); let h; const [p, q] = T1; const sag = (u) => 4 + (H - 4) * (2 * u - 1) ** 2; if (i < p) h = lerp(1, H, clamp((i - a + 6) / (p - a + 6), 0, 1) ** 1.5); else if (i > q) h = lerp(1, H, clamp((b + 6 - i) / (b + 6 - q), 0, 1) ** 1.5); else h = sag((i - p) / (q - p)); const by = r.y[k] + h; line.push(new T.Vector3(r.x[k] + nx * o, by, r.z[k] + nz * o)); if ((i - a) % 4 === 0 && by > r.y[k] + 3) P.push([line[line.length - 1], r.y[k]]); }
        const tm = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(line), 160, .34, 6), cab); tm.matrixAutoUpdate = false; tm.castShadow = true; scene.add(tm); }
      const hg = new T.CylinderGeometry(.07, .07, 1, 5); hg.translate(0, .5, 0); const hm = new T.InstancedMesh(hg, cab, P.length); P.forEach(([v, y], i) => { M.makeScale(1, v.y - y, 1); M.setPosition(v.x, y, v.z); hm.setMatrixAt(i, M); }); hm.frustumCulled = false; scene.add(hm); }
    for (let i = a + 8; i < b - 4; i += steel ? 26 : 12) { const ry = Math.atan2(r.tx[i], r.tz[i]); box(r.hw * 1.5, r.y[i] + 14, 2.4, r.x[i], (r.y[i] - 16.5) / 2, r.z[i], ry, conc); } }
}

/* ---------- the sea ---------- */
export let sea;
function makeSea() {
  const pos = [0, 0, 0], ix = [], S = 96, rad = [6, 14, 26, 44, 70, 110, 170, 260, 400, 620, 1000, 1700, 3000, 6000, 12000, 40000]; rad.forEach((r, j) => { for (let i = 0; i < S; i++) { const a = i / S * TAU; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); const n = (i + 1) % S; if (!j) ix.push(0, 1 + n, 1 + i); else { const p = 1 + (j - 1) * S, q = 1 + j * S; ix.push(p + i, p + n, q + i, p + n, q + n, q + i); } } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(ix);
  const m = new T.ShaderMaterial({ uniforms: { ...U, uH: { value: heightTex }, fogColor: { value: new T.Color() } }, fog: false, transparent: true, depthWrite: true,
    vertexShader: 'varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `precision highp float; varying vec3 vP; uniform sampler2D uH; uniform vec3 fogColor; uniform float uStorm; ${SKY_GLSL} ${FOG_GLSL}
      vec2 wv(vec2 p,float s,vec2 d){ vec2 q=p*s+d*uTime; float e=.004; float a=texture2D(uNoise,q).g; return vec2(texture2D(uNoise,q+vec2(e,0.)).g-a,texture2D(uNoise,q+vec2(0.,e)).g-a)/e; }
      void main(){ vec3 v=vP-cameraPosition; float D=length(v); v/=D; vec2 p=vP.xz; vec2 uv=${MAP_UV('p')}; float inb=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.); float dp=inb>.5?max(0.,-texture2D(uH,uv).r):40.; 
        vec2 w=wv(p,.021,vec2(.012,.007))*.0052+wv(p,.0062,vec2(-.004,.006))*.011+wv(p,.083,vec2(-.02,.03))*.0032*smoothstep(240.,20.,D); w*=mix(1.,.35,smoothstep(300.,2500.,D))*(1.+uStorm*1.5); vec3 n=normalize(vec3(-w.x*2.2,1.,-w.y*2.2));
        float lit=max(uSun.y,0.)*.75+.25; vec3 sc=uSunCol*lit*.55+uZen*.5+uHor*.28; vec3 sand=vec3(.66,.58,.42), shal=vec3(.06,.52,.5), mid=vec3(.012,.2,.27), deep=vec3(.006,.05,.1);
        float cd=dp*(1.+.4/max(-v.y,.12)); vec3 ab=exp(-cd*vec3(.62,.12,.1)); float ca=pow(1.-abs(texture2D(uNoise,p*.06+vec2(uTime*.01,-uTime*.013)).g-texture2D(uNoise,p*.071-vec2(uTime*.012,-uTime*.009)).g)*2.6,8.)*smoothstep(4.,.3,dp)*lit;
        vec3 c=(sand*ab*(.75+ca*.55)+mix(mix(shal,mid,smoothstep(1.5,7.,dp)),deep,smoothstep(6.,24.,dp))*(1.-ab*.9)*.62)*sc;
        vec3 r=reflect(v,n); r.y=abs(r.y)+.02; vec3 sk=skyBase(normalize(r),uSun); float fr=.02+.98*pow(1.-max(dot(-v,n),0.),5.); fr*=mix(1.,.62,smoothstep(200.,2000.,D)); c=mix(c,sk,clamp(fr,0.,1.));
        c+=uSunCol*pow(max(dot(normalize(r),uSun),0.),420.)*9.*(1.-uRainQ())+uSunCol*pow(max(dot(normalize(r),uSun),0.),60.)*.22;
        float sh=sin(dp*5.5-uTime*1.1+texture2D(uNoise,p*.02).r*9.)*.5+.5; float fo=smoothstep(1.1,.05,dp)*smoothstep(.35,.75,texture2D(uNoise,p*.12+uTime*.01).g+sh*.35)+smoothstep(.28,.0,dp)*.6; fo+=smoothstep(.72-.2*uStorm,.86-.12*uStorm,texture2D(uNoise,p*.004+uTime*.0015).g*.6+texture2D(uNoise,p*.05+uTime*.006).b*.5)*(.35+.4*uStorm)*smoothstep(8.,20.,dp)*smoothstep(900.,200.,D);
        c=mix(c,vec3(.9)*sc*1.5,clamp(fo,0.,.85)); c=airFog(c,vP-cameraPosition,fogColor); gl_FragColor=vec4(c,mix(1.,.0,smoothstep(.12,.0,dp))); }`.replace('uRainQ()', 'smoothstep(.3,1.,uCover)') });
  sea = new T.Mesh(g, m); sea.frustumCulled = false; sea.renderOrder = 5; sea.matrixAutoUpdate = true; scene.add(sea);
}
export function updateSea() { sea.position.set(Math.round(camera.position.x / 8) * 8, 0, Math.round(camera.position.z / 8) * 8); sea.material.uniforms.fogColor.value = scene.fog.color; }

/* ---------- roadside grass: one patch that wraps around the camera, placed on the graphics card ---------- */
let grass; const GR = 62;
function makeGrass() {
  const r = rng(3), blades = 9, pos = [], ix = [], uv = []; for (let b = 0; b < blades; b++) { const a = r() * TAU, d = r() * .42, x = Math.cos(a) * d, z = Math.sin(a) * d, w = .012 + r() * .012, h = .32 + r() * .42, l = .1 + r() * .26, c = Math.cos(a * 3 + b), s = Math.sin(a * 3 + b), o = pos.length / 3; for (const [t, k] of [[0, 1], [.45, .8], [1, 0]]) { const y = h * t, f = l * t * t; if (k) { pos.push(x - s * w * k + c * f, y, z + c * w * k + s * f, x + s * w * k + c * f, y, z - c * w * k + s * f); uv.push(b / blades, t, b / blades, t); } else { pos.push(x + c * f, y, z + s * f); uv.push(b / blades, t); } } ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4); }
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(ix);
  const max = QUALITY_MAX, off = new Float32Array(max * 4); for (let i = 0; i < max; i++) { off[i * 4] = r() * GR * 2; off[i * 4 + 1] = r() * GR * 2; off[i * 4 + 2] = r(); off[i * 4 + 3] = r(); } g.setAttribute('off', new T.InstancedBufferAttribute(off, 4)); g.instanceCount = Q.grass;
  const m = patch(new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .85 }), { key: 'grass', uniforms: { uH: { value: heightTex }, uSA: { value: splatTA }, uSB: { value: splatTB }, uNoise: U.uNoise, uTime: U.uTime, uCar: U.uCar, uWind: U.uWind, uWet: U.uWet },
    vHead: `attribute vec4 off; uniform vec4 uSno,uWind; uniform sampler2D uH,uSA,uSB,uNoise; uniform float uTime; uniform vec3 uCar; varying vec3 vT; varying float vH; ${OUTER_GLSL}`,
    vPos: `vec2 c0=cameraPosition.xz; vec2 q=mod(off.xy-c0,${(GR * 2).toFixed(1)})-${GR.toFixed(1)}+c0; vec2 su=${MAP_UV('q')}; vec4 A=texture2D(uSA,su),B=texture2D(uSB,su); float nn=texture2D(uNoise,q*.013).r, nm=texture2D(uNoise,q*.09).g;
      float D=length(q-c0); float ok=B.b*(1.-smoothstep(.06,.3,A.a))*smoothstep(.2,.5,B.b); float sc=ok*smoothstep(${GR.toFixed(1)},${(GR * .55).toFixed(1)},D)*(.35+nn*1.1)*(.55+off.z*.75); sc*=step(off.w,.35+nm*1.1)*(1.-.5*uSno.x); float hh=texture2D(uH,${HEIGHT_UV('q')}).r;
      float an=off.z*40.; mat2 R=mat2(cos(an),-sin(an),sin(an),cos(an)); vec3 g0=position; g0.xz=R*g0.xz; g0*=sc*vec3(1.5,.95,1.5); float wv=sin(uTime*1.7+q.x*.23+q.y*.17)*.5+sin(uTime*3.9+q.x*.9)*.2; g0.xz+=(vec2(.16,.1)*(wv*(.6+uWind.x*.4)+.4)+uWind.zw*(.42+wv*.3))*uv.y*uv.y*sc; vec2 dc=q-uCar.xz; float pc=smoothstep(2.6,.8,length(dc)); g0.xz+=normalize(dc+.001)*pc*uv.y*.5; g0.y*=1.-pc*.6;
      transformed=vec3(q.x,hh-.03,q.y)+g0; if(sc<.05) transformed=vec3(0.,-999.,0.); vH=uv.y; vT=mix(mix(vec3(.115,.185,.03),vec3(.26,.27,.055),nn),vec3(.36,.3,.11),step(.8,off.w)*.7); float ea=eastOf(q.x), we=westOf(q.x); vT=mix(vT,vec3(.4,.2,.06),B.g*.5*(1.-ea)); vT=mix(vT,mix(vec3(.1,.095,.05),vec3(.2,.17,.085),nn),ea*.9); vT=mix(vT,mix(vec3(.05,.12,.018),vec3(.12,.2,.035),nn),we*.85);`,
    vEnd: '', fHead: 'varying vec3 vT; varying float vH; uniform float uWet;', fColor: 'diffuseColor.rgb=vT*mix(.42,1.5,vH)*mix(1.,.7,uWet); gSnK=.3+.62*vH;', fNorm: 'normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz+normal*.25); diffuseColor.b*=.8;' });
  grass = new T.Mesh(g, m); grass.frustumCulled = false; grass.receiveShadow = true; grass.layers.set(1); scene.add(grass);
}
const QUALITY_MAX = 52000;
export function updateGrass() { grass.geometry.instanceCount = Q.grass; grass.visible = Q.grass > 0; }
