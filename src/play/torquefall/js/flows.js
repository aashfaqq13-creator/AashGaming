// Everything that flows, smokes and glows on the outer islands: lava, the jungle river and its waterfall, steam, the volcano's smoke and eruptions, embers, fireflies and birds
import * as T from 'three';
import { clamp, lerp, smooth, damp, rng, TAU } from './util.js';
import { HEIGHT_UV, VOLCANO, MESA } from './map.js';
import { U, scene, env, SKY_GLSL, FOG_GLSL, GLOW, Q } from './gfx.js';
import { heightTex, addMesh } from './land.js';
import { streams, lakes, streamAt } from './streams.js';
import { land } from './world.js';

const fogC = { value: new T.Color() }, uK = { value: 0 }, V = VOLCANO, LAVA_Y = V.foot + V.H - V.deep; // uK: how hard the volcano is erupting, 0 to 1
const HEAD = `precision highp float; uniform vec3 fogColor; uniform float uWet; ${SKY_GLSL} ${FOG_GLSL}`;
const LAVA = `vec3 molten(float t){ vec3 c=mix(vec3(.018,.012,.012),vec3(.55,.03,.006),smoothstep(.16,.4,t)); c=mix(c,vec3(2.7,.36,.02),smoothstep(.36,.66,t)); return mix(c,vec3(6.2,2.3,.26),smoothstep(.7,1.08,t)); }`;

/* ---------- rivers ---------- */
// a ribbon along the river. rd: across (-1 to 1), metres along, how steeply it falls, half its width
function ribbon(o) {
  const A = [-1.12, -.6, 0, .6, 1.12], P = [], R = [], ix = []; for (let i = 0; i < o.n; i++) { for (const a of A) { const w = a * (o.hw[i] + .9); P.push(o.x[i] - o.tz[i] * w, o.y[i] + (o.kind === 'lava' ? .12 * (1 - a * a) : 0), o.z[i] + o.tx[i] * w); R.push(a, i * o.step, Math.max(0, o.fall[i]), o.hw[i]); } if (i) for (let j = 0; j < 4; j++) { const a = (i - 1) * 5 + j, b = a + 5; ix.push(a, a + 1, b, a + 1, b + 1, b); } }
  return [P, ix, { rd: [R, 4] }];
}
function disc(l, n = 56) { const P = [l.x, l.lvl, l.z], R = [0, 0, 0, l.r], ix = []; for (let k = 1; k <= 6; k++) for (let i = 0; i < n; i++) { const a = i / n * TAU, r = (l.r + (l.kind === 'lava' ? 7 : 1.6)) * k / 6; P.push(l.x + Math.cos(a) * r, l.lvl, l.z + Math.sin(a) * r); R.push(k / 6, 0, 0, l.r); const j = (i + 1) % n; if (k === 1) ix.push(0, 1 + j, 1 + i); else { const p = 1 + (k - 2) * n, q = p + n; ix.push(p + i, p + j, q + i, p + j, q + j, q + i); } } return [P, ix, { rd: [R, 4] }]; }
const VERT = 'attribute vec4 rd; varying vec4 vR; varying vec3 vP,vN; void main(){ vR=rd; vP=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }';
function lavaMat(lake) {
  return new T.ShaderMaterial({ uniforms: { ...U, uK, fogColor: fogC }, defines: lake ? { LAKE: '' } : {}, vertexShader: VERT, side: T.DoubleSide, fragmentShader: `varying vec4 vR; varying vec3 vP,vN; uniform float uK; ${HEAD} ${LAVA}
    void main(){ float D=length(cameraPosition-vP), a=abs(vR.x), t; vec2 p=vP.xz;
      #ifdef LAKE
      vec2 w=vec2(texture2D(uNoise,p*.0035+uTime*.0016).r,texture2D(uNoise,p*.0035+.5-uTime*.0013).r)-.5; vec2 q=p+w*26.; float n=texture2D(uNoise,q*.011+uTime*.0011).r, m=texture2D(uNoise,q*.047-uTime*.002).g, s=texture2D(uNoise,q*.16).b;
      float cr=1.-smoothstep(.0,.05+uK*.09,abs(n-.5)*1.1+(m-.5)*.07); float c2=1.-smoothstep(.0,.035+uK*.05,abs(m-.52)+(s-.5)*.03); float hot=texture2D(uNoise,p*.006+vec2(uTime*.004,-uTime*.003)).g; t=.27+s*.1+m*.08+cr*.62+c2*.3+smoothstep(.56,.8,hot)*.42+uK*.2; t+=smoothstep(.86,1.,a)*.22; 
      #else
      float v=vR.y-uTime*1.5; vec2 q=vec2(vR.x*vR.w,v); float n=texture2D(uNoise,q*vec2(.034,.017)).r, m=texture2D(uNoise,q*vec2(.13,.066)+.3).g, s=texture2D(uNoise,q*.31).b;
      float cr=1.-smoothstep(.0,.09,abs(n-.5)+(m-.5)*.12), c2=1.-smoothstep(.0,.05,abs(m-.5)); t=.3+m*.12+cr*.5+c2*.26+min(vR.z,1.4)*.17-smoothstep(.62,1.04,a+(m-.5)*.45)*.62+(s-.5)*.16; t+=.16*(1.-a*a);
      #endif
      t=mix(t,t*.4+.36,smoothstep(160.,1300.,D)); vec3 c=molten(clamp(t,0.,1.15)); float sk=max(uSun.y,0.)*.5+.12; c+=(uSunCol*sk+uZen*.5)*.04*(1.-smoothstep(.2,.45,t)); c*=mix(1.15,.95,uNight)*(.93+.07*sin(uTime*2.3+p.x*.07)); gl_FragColor=vec4(airFog(c,vP-cameraPosition,fogColor),1.); }` });
}
function waterMat(kind) { // 0 river, 1 still pool, 2 the falling curtain
  return new T.ShaderMaterial({ uniforms: { ...U, fogColor: fogC }, defines: { KIND: kind }, vertexShader: VERT, side: T.DoubleSide, transparent: true, depthWrite: kind !== 2, fragmentShader: `varying vec4 vR; varying vec3 vP,vN; ${HEAD}
    vec2 wv(vec2 p,float s,vec2 d){ vec2 q=p*s+d*uTime; float e=.004; float a=texture2D(uNoise,q).g; return vec2(texture2D(uNoise,q+vec2(e,0.)).g-a,texture2D(uNoise,q+vec2(0.,e)).g-a)/e; }
    void main(){ vec3 v=vP-cameraPosition; float D=length(v); v/=D; vec2 p=vP.xz; float a=abs(vR.x), lit=max(uSun.y,0.)*.75+.25; vec3 sc=uSunCol*lit*.55+uZen*.5+uHor*.28;
      #if KIND==2
      float s=vR.y-uTime*1.05, n=texture2D(uNoise,vec2(vR.x*.55+.1,s*.11)).r, m=texture2D(uNoise,vec2(vR.x*2.1,s*.34)).g, f=texture2D(uNoise,vec2(vR.x*6.,s*.8)).b; float k=n*.55+m*.35+f*.25, e=smoothstep(1.,.5,a+(m-.5)*.7); float al=smoothstep(.34,.66,k+.16-vR.z*.025)*e*smoothstep(0.,.12,vR.z+.05); gl_FragColor=vec4(airFog(vec3(.86,.93,.96)*sc*(.62+k*.9),vP-cameraPosition,fogColor),al*.92);
      #else
      vec2 w; float fo;
      #if KIND==1
      w=wv(p,.11,vec2(.02,-.014))*.007+wv(p,.03,vec2(-.01,.012))*.01; float r=length(p-vec2(${MESA.x.toFixed(1)},-58.)); fo=smoothstep(26.,4.,r+(texture2D(uNoise,p*.09+uTime*.03).g-.5)*26.)*step(vP.y,60.)+smoothstep(.9,1.,a+(texture2D(uNoise,p*.15).g-.5)*.12)*.3;
      #else
      vec2 q=vec2(vR.x*vR.w,vR.y-uTime*2.1); w=wv(q,.1,vec2(0.))*.011+wv(q,.27,vec2(.01,.02))*.005; float n=texture2D(uNoise,q*vec2(.11,.035)).r, m=texture2D(uNoise,q*vec2(.37,.1)).g; fo=smoothstep(.02,.55,vR.z)*smoothstep(.34,.6,n*.6+m*.45+vR.z*.2)+smoothstep(.5,.75,n*.55+m*.5+smoothstep(.55,1.,a)*.16)*.45;
      #endif
      vec3 N=normalize(vec3(-w.x*2.,1.,-w.y*2.)+vec3(vN.x,0.,vN.z)*.6); vec3 bed=mix(vec3(.05,.15,.11),vec3(.11,.12,.07),smoothstep(.45,1.,a)); if(vP.x>0.) bed=mix(vec3(.04,.36,.42),vec3(.5,.42,.16),smoothstep(.72,1.,a)); /* hot springs are bright blue with a yellow rim */ 
      vec3 R=reflect(v,N); R.y=abs(R.y)+.03; float fr=.03+.97*pow(1.-max(dot(-v,N),0.),5.); vec3 sky=skyBase(normalize(R),uSun)*mix(vec3(.45,.62,.42),vec3(1.),smoothstep(.1,.6,R.y)); vec3 c=mix(bed*sc,sky,clamp(fr,0.,.85)*.8); c+=uSunCol*pow(max(dot(normalize(R),uSun),0.),240.)*4.; c=mix(c,vec3(.84,.92,.94)*sc*1.25,clamp(fo,0.,.92));
      gl_FragColor=vec4(airFog(c,vP-cameraPosition,fogColor),mix(.86,.97,clamp(fo,0.,1.))*smoothstep(1.1,.93,a));
      #endif
    }` });
}

/* ---------- smoke, steam and spray: soft puffs that the graphics card moves by itself ---------- */
// one line each: where, how many, height it climbs, size at the start and end, seconds it lives, how thick, colour, spread, glow from below
const PUFFS = [];
export const steam = (x, y, z, o = {}) => PUFFS.push({ x, y, z, n: 9, up: 16, s0: 1.6, s1: 7, life: 7, a: .3, c: [.9, .92, .94], spread: 1.5, glow: 0, drift: .8, ...o });
function makePuffs() {
  const r = rng(61), N = PUFFS.reduce((a, p) => a + p.n, 0), g = quad(), at = (k, n) => { const a = new Float32Array(N * n); g.setAttribute(k, new T.InstancedBufferAttribute(a, n)); return a; }, A = at('a', 4), B = at('b', 4), C = at('c', 4), D = at('d', 4); let i = 0;
  for (const p of PUFFS) for (let k = 0; k < p.n; k++, i++) { const an = r() * TAU, d = Math.sqrt(r()) * p.spread; A.set([p.x + Math.cos(an) * d, p.y, p.z + Math.sin(an) * d, (k + r() * .6) / p.n], i * 4); B.set([p.up * (.8 + r() * .4), p.s0 * (.7 + r() * .6), p.s1 * (.75 + r() * .5), p.life], i * 4); C.set([...p.c, p.a], i * 4); D.set([p.glow, p.drift, r(), p.big || 0], i * 4); }
  g.instanceCount = N; const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uK, fogColor: fogC, uUp: { value: new T.Vector3() }, uRt: { value: new T.Vector3() } },
    vertexShader: `attribute vec4 a,b,c,d; varying vec2 q; varying vec4 vC; varying vec3 vP; varying vec2 vG; varying float vS; uniform float uTime,uK; uniform vec4 uWind; uniform vec3 uUp,uRt;
      void main(){ float age=fract(uTime/b.w*(1.+uK*.9*d.w)+a.w), e=1.-pow(1.-age,1.6); float an=d.z*6.28+uTime*(.03+.05*d.z)*(d.z>.5?1.:-1.); float S=mix(b.y,b.z,pow(age,.7))*(1.+uK*.45*d.w); vec2 W=vec2(.72,.34)+uWind.zw*1.6; vec3 p=a.xyz+vec3(W.x,0.,W.y)*b.x*d.y*age*age+vec3(0.,b.x*e,0.); p.xz+=vec2(sin(d.z*40.+age*5.),cos(d.z*31.+age*4.))*S*.22;
        q=mat2(cos(an),-sin(an),sin(an),cos(an))*position.xy; vS=d.z; vG=vec2(d.x*pow(1.-age,2.4)*(1.+uK*1.1)*mix(1.,.3,smoothstep(420.,120.,distance(a.xyz,cameraPosition))),age); vC=vec4(c.rgb,c.a*smoothstep(0.,.12,age)*pow(1.-age,.9)*(1.+uK*.5*d.w)); vP=p; p+=(uRt*position.x+uUp*position.y)*S; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); if(distance(vP,cameraPosition)<S*.8) vC.a*=smoothstep(.2,.8,distance(vP,cameraPosition)/S); }`,
    fragmentShader: `varying vec2 q; varying vec4 vC; varying vec3 vP; varying vec2 vG; varying float vS; ${HEAD} void main(){ float r=length(q); if(r>1.) discard; float n=texture2D(uNoise,q*.16+vS*3.1+uTime*.004).r*.6+texture2D(uNoise,q*.43+vS*7.-uTime*.007).g*.4; float a=vC.a*smoothstep(1.,.25,r+(.5-n)*1.5)*smoothstep(1.,.72,r); if(a<.004) discard;
      vec3 N=normalize(vec3(q*.9+(n-.5)*1.2,.75)); vec3 L=normalize(vec3(dot(uSun,vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])),dot(uSun,vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])),dot(uSun,vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2])))); float l=dot(N,L)*.5+.5;
      vec3 c=vC.rgb*(uSunCol*(.1+.42*l*l)*(max(uSun.y,0.)*.6+.4)+uZen*.42+uHor*.34)*(.72+n*.5); c+=vec3(2.3,.42,.05)*vG.x*(.35+n)*mix(.25,1.,uNight)*(.55+.45*smoothstep(.6,-.8,q.y)); gl_FragColor=vec4(airFog(c,vP-cameraPosition,fogColor),a); }` }));
  m.frustumCulled = false; m.renderOrder = 920; m.matrixAutoUpdate = false; scene.add(m); return m;
}
const quad = () => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); return g; };

/* ---------- the eruption: glowing lumps thrown out of the crater ---------- */
function makeBombs() {
  const n = 420, r = rng(62), g = quad(), a = new Float32Array(n * 4), b = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const an = r() * TAU, d = Math.sqrt(r()); a.set([Math.cos(an) * d, Math.sin(an) * d, r(), 3.4 + r() * 5.2], i * 4); b.set([r(), r(), r(), r()], i * 4); }
  g.setAttribute('a', new T.InstancedBufferAttribute(a, 4)); g.setAttribute('b', new T.InstancedBufferAttribute(b, 4)); g.instanceCount = n;
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, ...GLOW, uniforms: { uTime: U.uTime, uK, uH: { value: heightTex } },
    vertexShader: `attribute vec4 a,b; uniform float uTime,uK; uniform sampler2D uH; varying vec2 q; varying float vT; void main(){ float T=a.w, t=mod(uTime+a.z*T*3.,T), c=floor((uTime+a.z*T*3.)/T); vec3 s=fract(sin(vec3(c*12.9+b.x*78.,c*3.7+b.y*41.,c*7.1+b.z*17.))*4375.5); float on=step(b.w,.12+uK*.95);
      float up=mix(9.+15.*s.x,mix(44.,78.,s.x),smoothstep(.15,.9,uK)*step(s.z,.86)), out_=mix(1.5,5.,s.y)*mix(1.,mix(1.4,4.4,s.z*s.z),uK); vec3 o=vec3(${V.x.toFixed(1)}+a.x*${(V.lake * .62).toFixed(1)}*mix(1.,.3,smoothstep(.2,.7,uK)),${LAVA_Y.toFixed(1)},${V.z.toFixed(1)}+a.y*${(V.lake * .62).toFixed(1)}*mix(1.,.3,smoothstep(.2,.7,uK))); vec3 v=vec3(a.x*out_*3.,up,a.y*out_*3.);
      vec3 p=o+v*t-vec3(0.,4.9*t*t,0.), w=v-vec3(0.,9.8*t,0.); float g=texture2D(uH,${HEIGHT_UV('p.xz')}).r; on*=step(g,p.y+1.)*step(${LAVA_Y.toFixed(1)}-1.,p.y); vec3 e=normalize(p-cameraPosition), d=normalize(w), x=normalize(cross(d,e)); float S=mix(.35,1.5,b.y*b.y)*(1.+uK*.7)*max(1.,distance(p,cameraPosition)*.0011); q=position.xy; vT=t/T; p+=x*position.x*S+d*position.y*S*(1.2+length(w)*.055); gl_Position=on>.5?projectionMatrix*viewMatrix*vec4(p,1.):vec4(2.,2.,2.,1.); }`,
    fragmentShader: 'varying vec2 q; varying float vT; void main(){ float r=dot(q,q); if(r>1.) discard; vec3 c=mix(vec3(9.,4.,.7),vec3(3.2,.4,.03),smoothstep(0.,.75,vT)); gl_FragColor=vec4(c*pow(1.-r,1.4)*1.5,1.); }' })); m.frustumCulled = false; m.renderOrder = 921; m.matrixAutoUpdate = false; scene.add(m); return m;
}

/* ---------- small things in the air round you: ash and embers in the east, fireflies in the west ---------- */
function makeMotes() {
  const n = 900, r = rng(63), g = quad(), a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = r(); g.setAttribute('a', new T.InstancedBufferAttribute(a, 4)); g.instanceCount = n; const u = { uTime: U.uTime, uNight: U.uNight, uWind: U.uWind, uSunCol: U.uSunCol, uZen: U.uZen, uK, uH: { value: heightTex }, uE: { value: 0 }, uJ: { value: 0 } };
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: u, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
    vertexShader: `attribute vec4 a; uniform float uTime,uE,uJ,uK,uNight; uniform sampler2D uH; uniform vec4 uWind; varying vec2 q; varying vec4 vC; uniform vec3 uSunCol,uZen; void main(){ q=position.xy; vec3 B=vec3(64.,26.,64.); float hot=step(a.w,.34+uK*.3), t=uTime; vec3 p; float S; if(uJ>.01){ p=vec3(a.x*B.x+sin(t*.31+a.z*50.)*2.2+sin(t*.83+a.w*33.),a.y,a.z*B.z+cos(t*.27+a.x*50.)*2.2); p.xz=mod(p.xz-cameraPosition.xz+32.,64.)-32.+cameraPosition.xz; float g=texture2D(uH,${HEIGHT_UV('p.xz')}).r; p.y=max(g,0.)+.5+a.y*3.6+sin(t*.7+a.x*40.)*.4; S=.085; float bl=smoothstep(.2,1.,sin(t*(1.1+a.w)+a.y*60.)); vC=vec4(vec3(2.4,3.6,.6)*bl*uNight*uJ*step(a.w,.4),0.); }
      else { p=a.xyz*B+vec3(1.2,0.,.6)*t*(1.+a.w)+vec3(uWind.z,0.,uWind.w)*t; p.y+=hot>.5?t*(1.1+a.x*1.6):-t*(.5+a.x*.6); p.x+=sin(t*(1.3+a.w)+a.z*40.)*.8; p.z+=cos(t*(1.1+a.y)+a.x*40.)*.8; p=mod(p-cameraPosition+B*.5,B)-B*.5+cameraPosition; S=hot>.5?.022+a.y*.02:.02+a.y*.03; float fl=.6+.4*sin(t*9.+a.x*60.); vec3 ash=vec3(.34,.33,.33)*(uSunCol*.2+uZen*.5); float k=step(a.y,uE); vC=hot>.5?vec4(vec3(4.5,1.1,.1)*fl*k*mix(.45,1.,uNight),0.):vec4(ash*.8*k,.8*k); }
      vec4 v=viewMatrix*vec4(p,1.); v.xy+=position.xy*S*(1.+a.z*.5); gl_Position=projectionMatrix*v; if(vC.r+vC.a<.004||-v.z<1.2) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: 'varying vec2 q; varying vec4 vC; void main(){ float r=dot(q,q); if(r>1.) discard; float k=1.-r; gl_FragColor=vec4(vC.rgb*(vC.a>0.?1.:k*k*1.6),vC.a*smoothstep(0.,.3,k)); }' })); m.frustumCulled = false; m.renderOrder = 922; m.layers.set(1); m.matrixAutoUpdate = false; m.userData.u = u; scene.add(m); return m;
}

/* ---------- birds over the jungle ---------- */
function makeBirds() {
  const g = new T.InstancedBufferGeometry(), P = [0, 0, .42, -.07, 0, 0, .07, 0, 0, 0, 0, -.42, -.07, .01, .08, -.07, .01, -.1, -.62, .01, -.02, -1.1, .01, -.16, .07, .01, .08, .07, .01, -.1, .62, .01, -.02, 1.1, .01, -.16], I = [0, 1, 2, 1, 3, 2, 4, 6, 5, 6, 7, 5, 8, 9, 10, 10, 9, 11]; g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); const r = rng(64), F = [[-4020, 60, 74, 60], [-3250, 760, 60, 90], [-4420, 560, 88, 70], [-3650, -720, 90, 80], [-2800, -860, 66, 70], [-3980, -700, 168, 110], [-3560, 110, 62, 55]], n = F.length * 7, a = new Float32Array(n * 4), b = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const f = F[Math.floor(i / 7)], dir = Math.floor(i / 7) % 2 ? 1 : -1; a.set([f[0] + r() * 14, f[2] + Math.max(0, land(f[0], f[1]) * .4) + r() * 16, f[1] + r() * 14, f[3] * (.9 + r() * .25)], i * 4); b.set([(i % 7) * .11 + r() * .05 + Math.floor(i / 7), dir * (.085 + r() * .006), r(), Math.floor(i / 7) % 3], i * 4); }
  g.setAttribute('a', new T.InstancedBufferAttribute(a, 4)); g.setAttribute('b', new T.InstancedBufferAttribute(b, 4)); g.instanceCount = n;
  const m = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { ...U, fogColor: fogC }, vertexShader: `attribute vec4 a,b; uniform float uTime; varying vec3 vP; varying float vK,vW; void main(){ float t=uTime*b.y*1.7+b.x, gl=smoothstep(-.2,.5,sin(uTime*.5+b.z*20.)); vec3 c=a.xyz+vec3(cos(t)*a.w,sin(t*2.3+b.z*6.)*5.,sin(t)*a.w*.8); vec2 d=normalize(vec2(-sin(t)*a.w,cos(t)*a.w*.8))*sign(b.y); vec3 p=position*1.25; float w=abs(p.x); p.y+=w*(sin(uTime*(8.+b.z*3.)+b.z*50.-w*1.1)*.62*gl+.16); vW=w; vec3 q=c+vec3(d.y*p.x+d.x*p.z,p.y,-d.x*p.x+d.y*p.z); vP=q; vK=b.w; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`,
    fragmentShader: `varying vec3 vP; varying float vK,vW; ${HEAD} void main(){ vec3 c=vK<.5?vec3(.85,.86,.84):vK<1.5?mix(vec3(.75,.06,.03),vec3(.05,.2,.7),smoothstep(.45,.8,vW)):vec3(.05,.05,.055); c*=uSunCol*(max(uSun.y,0.)*.5+.1)+uZen*.5; gl_FragColor=vec4(airFog(c,vP-cameraPosition,fogColor),1.); }` })); m.frustumCulled = false; m.matrixAutoUpdate = false; scene.add(m); return m;
}

/* ---------- putting it together ---------- */
let puffM, bombM, moteM, birdM, fallM, lavaL = [], waterL = []; export const volcano = { k: 0, on: 0, next: 95, shake: 0, near: 0, falls: 0, news: null };
export function initFlows() {
  const lm = lavaMat(false), ll = lavaMat(true), wm = waterMat(0), wl = waterMat(1);
  for (const o of streams) { const [p, i, a] = ribbon(o), lava = o.kind === 'lava', m = addMesh(p, i, lava ? lm : wm, a, false); if (!lava) { m.renderOrder = 4; waterL.push(m); } else lavaL.push(m);
    if (lava) { const e = o.n - 1; let k = e; while (k > 0 && o.y[k] < .5) k--; steam(o.x[k], .4, o.z[k], { n: 26, up: 62, s0: 5, s1: 30, life: 15, a: .34, spread: o.hw[k] + 5, glow: .22, drift: .7 }); steam(o.x[2], o.y[2] + 1, o.z[2], { n: 9, up: 34, s0: 3, s1: 15, life: 9, a: .24, c: [.4, .37, .36], spread: 4, glow: .8 }); } }
  for (const l of lakes) { const [p, i, a] = disc(l), m = addMesh(p, i, l.kind === 'lava' ? ll : wl, a, false); if (l.kind === 'water') { m.renderOrder = 3; waterL.push(m); if (l.hot) steam(l.x, l.lvl + .2, l.z, { n: 7, up: 9, s0: l.r * .25, s1: l.r * .75, life: 8, a: .2, spread: l.r * .7, drift: .8 }); } else lavaL.push(m); }
  // the waterfall: a curtain of water that leaves the edge with a little speed and falls freely
  { const o = streams.find(s => s.id === 'falls'), pool = lakes.find(l => l.id === 'pool'); let i = 0; while (i < o.n && o.fall[i] < .9) i++; i = Math.max(0, i - 1); const x = o.x[i], z = o.z[i], y = o.y[i], tx = o.tx[i], tz = o.tz[i], H = y - pool.lvl, T1 = Math.sqrt(H / 4.9), N = 26, v0 = 6.4;
    for (const [k, off, w] of [[0, 0, 1], [1, 1.3, .8]]) { const P = [], R = [], ix = []; for (let j = 0; j <= N; j++) { const t = Math.sqrt(j / N) * T1; for (let q = 0; q <= 8; q++) { const a = q / 4 - 1, l = a * (o.hw[i] + .6) * w * (1 + t * .05), d = v0 * t + off * Math.min(1, t) + (1 - a * a) * 1.2 * Math.min(1, t); P.push(x + tx * d - tz * l, y - 4.9 * t * t + .15, z + tz * d + tx * l); R.push(a + k * 7, t + k * 3.3, t, 0); if (j && q) { const e = j * 9 + q; ix.push(e - 10, e - 9, e - 1, e - 9, e, e - 1); } } } const m = addMesh(P, ix, waterMat(2), { rd: [R.map((v, q) => q % 4 === 0 ? v - k * 7 : v), 4] }, false); m.renderOrder = 6 + k; waterL.push(m); }
    const bx = x + tx * v0 * T1, bz = z + tz * v0 * T1; fallM = { x: bx, y: pool.lvl, z: bz }; steam(bx, pool.lvl + .5, bz, { n: 34, up: 24, s0: 4, s1: 17, life: 6, a: .26, c: [.95, .98, 1], spread: 11, drift: .5 }); steam(x + tx * 20, y - H * .6, z + tz * 20, { n: 10, up: -18, s0: 4, s1: 10, life: 4, a: .16, c: [.95, .98, 1], spread: 5, drift: .2 }); steam(pool.x, pool.lvl + 1, pool.z + 20, { n: 12, up: 7, s0: 8, s1: 22, life: 14, a: .09, c: [.92, .96, .98], spread: 30, drift: 1.2 }); }
  // smoke out of the crater
  steam(V.x, LAVA_Y + 14, V.z, { n: 58, up: 640, s0: 42, s1: 230, life: 74, a: .5, c: [.43, .4, .39], spread: 58, glow: 1.15, drift: 1.05, big: 1 }); steam(V.x, LAVA_Y + 4, V.z, { n: 20, up: 90, s0: 14, s1: 60, life: 16, a: .2, c: [.6, .57, .55], spread: 90, glow: .9, drift: .5, big: 1 });
  puffM = makePuffs(); bombM = makeBombs(); moteM = makeMotes(); birdM = makeBirds();
}
export const erupt = (s = 26) => { volcano.on = s; };
const e1 = new T.Vector3(), e2 = new T.Vector3(), e3 = new T.Vector3();
// Once per picture. cam: the camera that is looking. live: false in menus and on the map
export function updateFlows(dt, cam, live = true) {
  const v = volcano, p = cam.position; fogC.value = scene.fog.color; cam.matrixWorld.extractBasis(e1, e2, e3); puffM.material.uniforms.uRt.value.copy(e1); puffM.material.uniforms.uUp.value.copy(e2);
  if (live) { const d = Math.hypot(p.x - V.x, p.z - V.z), here = d < 1700; if (v.on > 0) v.on -= dt; else if ((v.next -= dt * (here ? 1 : .35)) <= 0) { v.on = 24 + Math.random() * 10; v.next = 170 + Math.random() * 130; if (here) v.news = ['The volcano is erupting', 'Watch the crater']; } v.k = damp(v.k, v.on > 0 ? 1 : 0, v.on > 0 ? .9 : .28, dt); v.shake = v.k * smooth(1900, 260, d) * .035; v.near = smooth(2100, 200, d); v.falls = smooth(330, 20, Math.hypot(p.x - fallM.x, p.y - fallM.y, p.z - fallM.z)); }
  uK.value = v.k; const u = moteM.userData.u, far = Math.hypot(p.x - V.x, p.z - V.z); u.uE.value = live && p.x > 2620 ? clamp(.28 * smooth(1700, 900, far) + .4 * smooth(620, 200, far) + v.k * .6, 0, 1) * (1 - env.rain * .6) : 0; u.uJ.value = live && p.x < -2700 && p.y < 200 ? smooth(.2, .8, env.night) * (1 - env.rain) * (1 - env.snow) : 0; moteM.visible = u.uE.value > .01 || u.uJ.value > .01; birdM.visible = live && p.x < -1500 && env.night < .6 && env.rain < .5; bombM.visible = p.x > -1200;
}
// What the car is in: lava, water, or nothing. deep = metres of water
const wet = { kind: '', deep: 0, lvl: 0 }; export function swim(c) { wet.kind = ''; if (Math.abs(c.x) < 2620) return wet; const q = streamAt(c.x, c.z); if (!q || q.d > -.3 || c.y > q.lvl + .5) return wet; wet.kind = q.kind; wet.lvl = q.lvl; wet.deep = q.lvl - land(c.x, c.z); return wet; }
