// The final picture. Follows light rays across the screen for bounce light, reflections and sun shafts,
// then smooths edges over several frames and adds bloom, blur and colour
import * as T from 'three';
import { clamp, smooth } from './util.js';
import { renderer, scene, camera, env, U, Q, QUALITY, suns, allTex, setupSuns } from './gfx.js';

let rt, compRT, hist = [], giRT, giRT2, rayRT, volRT, ssRT, chain = [], W = 1, H = 1, RW = 1, RH = 1;
const fs = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), null); fs.frustumCulled = false;
const fsScene = new T.Scene(); fsScene.add(fs); const fsCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); const mats = {};
const VS = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
const mk = (uniforms, fragmentShader, extra) => new T.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: 'precision highp float; varying vec2 vUv;\n' + fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
export const look = { blur: 1, vignette: .24, sat: 1.1, contrast: 1.05, speed: 0, dof: 0, focus: 8, fade: 0, film: 0 };
const v = x => ({ value: x }), m4 = () => v(new T.Matrix4()), v2 = () => v(new T.Vector2());
// shared pieces: where a pixel is in space, and a fine noise that changes every frame
const POS = 'uniform sampler2D d; uniform mat4 pI,P; vec3 vp(vec2 u){ float z=texture2D(d,u).r; vec4 p=pI*vec4(vec3(u,z)*2.-1.,1.); return p.xyz/p.w; }\n';
const IGN = 'uniform float fr; float ign(vec2 p){ p+=fr*5.588238; return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }\n';
const NRM = 'vec3 nrm(vec2 u0,vec3 p,vec2 e){ vec3 r=vp(u0+vec2(e.x,0.))-p, l=p-vp(u0-vec2(e.x,0.)), u=vp(u0+vec2(0.,e.y))-p, b=p-vp(u0-vec2(0.,e.y)); return normalize(cross(abs(r.z)<abs(l.z)?r:l, abs(u.z)<abs(b.z)?u:b)); }\n';
const FR = v(0);

export function makePost() {
  mats.down = mk({ t: v(null), px: v2(), first: v(0) }, `uniform sampler2D t; uniform vec2 px; uniform float first;
    vec3 s(vec2 o){ vec3 c=texture2D(t,vUv+o*px).rgb; c=min(c,vec3(24.)); if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(1.05,2.6,l); c/=1.+l*.12; } return c; }
    void main(){ vec3 c=s(vec2(0.))*.25+(s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.1875; gl_FragColor=vec4(c,1.); }`);
  mats.up = mk({ t: v(null), px: v2(), k: v(1) }, `uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c=texture2D(t,vUv).rgb*.25;
    c+=(texture2D(t,vUv+vec2(px.x,0.)).rgb+texture2D(t,vUv-vec2(px.x,0.)).rgb+texture2D(t,vUv+vec2(0.,px.y)).rgb+texture2D(t,vUv-vec2(0.,px.y)).rgb)*.125;
    c+=(texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+vec2(px.x,-px.y)).rgb+texture2D(t,vUv+vec2(-px.x,px.y)).rgb)*.0625; gl_FragColor=vec4(c*k,1.); }`, { blending: T.AdditiveBlending, transparent: true });
  // Bounce light: from every pixel, look around for nearby surfaces. They block sky light (a) and pass on their own colour (rgb)
  const gi = n => mk({ t: v(null), d: v(null), pI: m4(), P: m4(), res: v2(), fr: FR }, `uniform sampler2D t; uniform vec2 res; ${POS}${IGN}${NRM}
    void main(){ float z0=texture2D(d,vUv).r; if(z0>.99999){ gl_FragColor=vec4(0.,0.,0.,1.); return; } vec3 p=vp(vUv); if(-p.z>300.){ gl_FragColor=vec4(0.,0.,0.,1.); return; } vec3 n=nrm(vUv,p,1./res);
      float a=ign(gl_FragCoord.xy)*6.2832, jt=ign(gl_FragCoord.yx+17.), R=mix(2.4,9.,smoothstep(5.,120.,-p.z)), sc=min(R*P[1][1]*.5/-p.z,.42), o=0.; vec3 g=vec3(0.);
      for(int i=0;i<${n};i++){ float q=(float(i)+.25+.75*jt)/${n}., t0=a+float(i)*2.39996, rr=q*sqrt(q); vec2 k=vec2(cos(t0),sin(t0))*rr*sc; k.x*=res.y/res.x; vec2 u=vUv+k; if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) continue;
        vec3 w=vp(u)-p; float L=length(w), c=max(dot(w,n)/(L+.03)-.07,0.); if(c<=0.) continue; o+=c*smoothstep(R*.62,R*.06,L); g+=min(texture2D(t,u).rgb,vec3(4.))*c*smoothstep(R*1.4,R*.1,L)*(.5+rr); }
      float f=smoothstep(300.,200.,-p.z); gl_FragColor=vec4(g*${(1.35 / n).toFixed(4)}*f,mix(1.,clamp(1.-o*${(2.5 / n).toFixed(4)},0.,1.),f)); }`);
  mats.gi = gi(12); mats.giU = gi(20);
  mats.gib = mk({ t: v(null), d: v(null), px: v2(), nf: v2() }, `uniform sampler2D t,d; uniform vec2 px,nf; float z(vec2 u){ float q=texture2D(d,u).r; return nf.x*nf.y/(nf.y-q*(nf.y-nf.x)); }
    void main(){ float c=z(vUv), w=0.; vec4 s=vec4(0.); for(int j=-1;j<=2;j++)for(int i=-1;i<=2;i++){ vec2 u=vUv+(vec2(float(i),float(j))-.5)*px; float k=exp(-abs(z(u)-c)*3./(.6+c*.05)); s+=texture2D(t,u)*k; w+=k; } gl_FragColor=s/max(w,.001); }`);
  // Reflections: follow each mirrored ray across the picture until it meets something. a: 1-2 = shiny ground, 3-4 = window
  mats.ssr = mk({ t: v(null), d: v(null), pI: m4(), P: m4(), up: v(new T.Vector3()), res: v2(), fr: FR }, `uniform sampler2D t; uniform vec3 up; uniform vec2 res; ${POS}${IGN}${NRM}
    void main(){ gl_FragColor=vec4(0.); float a=texture2D(t,vUv).a; if(a<1.03) return; vec3 p=vp(vUv), v=normalize(p); bool win=a>2.2; if(win&&-p.z>170.) return; vec3 n=win?nrm(vUv,p,1.5/res):up; float gl=win?clamp(a-3.,0.,1.):clamp((a-1.)*1.25,0.,1.); float cs=max(dot(-v,n),0.);
      float j=ign(gl_FragCoord.xy); vec3 r=reflect(v,n); if(r.z>.25) return; if(!win&&gl<.5){ float j2=ign(gl_FragCoord.yx+31.); r=normalize(r+(vec3(j,j2,fract(j*7.3+j2))-.5)*.11*(1.-gl)); }
      float s=.22+.012*-p.z, l=s*(.3+j), hit=0., prev=0.; vec2 u=vUv; vec3 q=p; for(int i=0;i<36;i++){ q=p+r*l; vec4 c=P*vec4(q,1.); u=c.xy/c.w*.5+.5; if(c.w<0.||u.x<0.||u.x>1.||u.y>1.||u.y<0.) break; float z=vp(u).z; if(q.z<z-.04&&q.z>z-(.6+l*.22)){ hit=1.; break; } prev=l; s*=1.155; l+=s; }
      if(hit>.5){ float a0=prev,b0=l; for(int i=0;i<5;i++){ float m=(a0+b0)*.5; q=p+r*m; vec4 c=P*vec4(q,1.); u=c.xy/c.w*.5+.5; if(q.z<vp(u).z-.03) b0=m; else a0=m; } vec2 e=smoothstep(vec2(0.),vec2(.12,.1),u)*smoothstep(vec2(0.),vec2(.12,.06),1.-u); float F=win?.09+.91*pow(1.-cs,4.):.07+.93*pow(1.-cs,4.); if(texture2D(d,u).r>.99999) return; gl_FragColor=vec4(min(texture2D(t,u).rgb,vec3(12.)),e.x*e.y*F*gl); } }`);
  mats.ray = mk({ t: v(null), d: v(null), s: v(new T.Vector3()), fr: FR }, `uniform sampler2D t,d; uniform vec3 s; ${IGN} void main(){ vec2 u=vUv, k=(s.xy-vUv)/22.; vec3 c=vec3(0.); float w=1., j=ign(gl_FragCoord.xy); u+=k*j;
    for(int i=0;i<22;i++){ float sk=step(.99999,texture2D(d,u).r); float g=smoothstep(.55,0.,length((u-s.xy)*vec2(1.7,1.))); c+=min(texture2D(t,u).rgb,vec3(5.))*sk*w*g; w*=.955; u+=k; } gl_FragColor=vec4(c/22.*s.z,1.); }`);
  // Sun shafts: walk from the eye into the scene and add the air that the sun really reaches
  mats.vol = mk({ d: v(null), sm: v(null), wI: m4(), sM: m4(), cp: v(new T.Vector3()), sd: v(new T.Vector3()), sc: v(new T.Vector3()), k: v(0), fr: FR }, `#include <packing>
    uniform sampler2D d,sm; uniform mat4 wI,sM; uniform vec3 cp,sd,sc; uniform float k; ${IGN}
    void main(){ float z=texture2D(d,vUv).r; vec4 w=wI*vec4(vec3(vUv,z)*2.-1.,1.); vec3 v=w.xyz/w.w-cp; float L=length(v); v/=L; L=min(L,170.); float j=ign(gl_FragCoord.xy), s=0.;
      for(int i=0;i<18;i++){ float t=(float(i)+j)/18.; float dl=2.*t/18.*L; vec3 q=cp+v*t*t*L; vec3 c=(sM*vec4(q,1.)).xyz; float sh=1.; if(c.x>.01&&c.x<.99&&c.y>.01&&c.y<.99&&c.z<1.) sh=step(c.z-.0012,unpackRGBAToDepth(texture2D(sm,c.xy))); s+=sh*dl; }
      float m=dot(v,sd), g=.7, ph=(1.-g*g)/(12.566*pow(1.+g*g-2.*g*m,1.5)); gl_FragColor=vec4(sc*s*k*(ph+.03),1.); }`);
  // Alpha in the scene picture is a label: 0 the player's car, .12 other cars (both move with the camera), .55 petals, 1 plain, 1-2 shiny ground, 3-4 window glass
  // Put bounce light, reflections and shafts on top of the drawn scene
  mats.comp = mk({ t: v(null), d: v(null), gi: v(null), ss: v(null), ry: v(null), vo: v(null), uAO: v(0), uSS: v(0), uRay: v(0), uVol: v(0), res: v2(), hp: v2(), nf: v2(), wet: U.uWet }, `
    uniform sampler2D t,d,gi,ss,ry,vo; uniform float uAO,uSS,uRay,uVol,wet; uniform vec2 res,hp,nf; float lz(float q){ return nf.x*nf.y/(nf.y-q*(nf.y-nf.x)); }
    void main(){ vec4 c0=texture2D(t,vUv); vec3 c=c0.rgb; float me=smoothstep(.02,.3,c0.a);
      if(uAO>0.){ float z=lz(texture2D(d,vUv).r); vec4 s=vec4(0.); float w=.0001; for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-.5:.5,(i==0||i==2)?-.5:.5)*hp, u=vUv+o; float k=1./(.02+abs(lz(texture2D(d,u).r)-z)/z); s+=texture2D(gi,u)*k; w+=k; } s/=w;
        float l=dot(c,vec3(.3,.59,.11)); float a=mix(s.a,1.,smoothstep(.7,2.4,l)*.4); a=mix(1.,a,uAO*mix(.55,1.,me)); vec3 tint=c/(l+.16); c=c*a+s.rgb*tint*mix(.35,1.,me)*.55*uAO; }
      if(uSS>0.&&c0.a>1.02){ vec4 s=vec4(0.); float w=0.; bool win=c0.a>2.2; float sp=win?.0008:mix(.0062,.0040,clamp(wet,0.,1.)); for(float i=-3.;i<=3.;i++){ float k=1.-abs(i)*.22; vec4 q=texture2D(ss,vUv+vec2(0.,i*sp)); s+=vec4(q.rgb*q.a,q.a)*k; w+=k; } s/=w; c=c*(1.-min(s.a*.9,.9))+s.rgb; }
      if(uRay>0.){ vec3 g=vec3(0.); for(float i=0.;i<9.;i++){ float a=i*2.4; g+=texture2D(ry,vUv+vec2(cos(a)*res.y/res.x,sin(a))*sqrt(i+.3)*.0042).rgb; } c+=g/9.*uRay; }
      if(uVol>0.){ vec3 g=vec3(0.); for(float i=0.;i<9.;i++){ float a=i*2.4; g+=texture2D(vo,vUv+vec2(cos(a)*res.y/res.x,sin(a))*sqrt(i)*.0024).rgb; } c+=g/9.; }
      gl_FragColor=vec4(c,c0.a); }`);
  // Smooth edges: blend with where each pixel was in earlier frames. The player's own car moves with the camera
  mats.taa = mk({ t: v(null), h: v(null), d: v(null), res: v2(), a: m4(), b: m4(), k: v(.1) }, `uniform sampler2D t,h,d; uniform vec2 res; uniform mat4 a,b; uniform float k;
    vec3 Y(vec3 c){ c=c/(1.+max(c.r,max(c.g,c.b))); return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25))); } vec3 I(vec3 y){ vec3 c=vec3(y.x+y.y-y.z,y.x+y.z,y.x-y.y-y.z); c=max(c,vec3(0.)); return c/max(1.-max(c.r,max(c.g,c.b)),.004); }
    vec3 cr(vec2 uv){ vec2 p=uv*res, c=floor(p-.5)+.5, f=p-c; vec2 w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f), w12=w1+w2, p0=(c-1.)/res, p3=(c+2.)/res, p12=(c+w2/w12)/res;
      vec3 s=texture2D(h,vec2(p12.x,p0.y)).rgb*w12.x*w0.y+texture2D(h,vec2(p0.x,p12.y)).rgb*w0.x*w12.y+texture2D(h,p12).rgb*w12.x*w12.y+texture2D(h,vec2(p3.x,p12.y)).rgb*w3.x*w12.y+texture2D(h,vec2(p12.x,p3.y)).rgb*w12.x*w3.y; float w=w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y; vec3 b=texture2D(h,uv).rgb; return clamp(s/w,b*.65,b*1.5+.01); } // no dark rings round bright thin lines
    void main(){ vec2 e=1./res; vec4 c0=texture2D(t,vUv); vec3 m1=vec3(0.),m2=vec3(0.),c=Y(c0.rgb), mn=c, mx=c; float z=1.; vec2 zu=vUv; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 u=vUv+vec2(float(i),float(j))*e; vec3 q=Y(texture2D(t,u).rgb); m1+=q; m2+=q*q; mn=min(mn,q); mx=max(mx,q); float y=texture2D(d,u).r; if(y<z){ z=y; zu=u; } }
      m1/=9.; vec3 sg=sqrt(max(m2/9.-m1*m1,vec3(0.))); vec4 q=vec4(vec3(zu,z)*2.-1.,1.), A=a*q, B=b*q; vec2 mv=(A.xy/A.w-B.xy/B.w)*.5; if(c0.a<.3) mv=vec2(0.); vec2 u=vUv-mv; float K=k;
      if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) K=1.; vec3 hs=Y(cr(u)); vec3 lo=max(m1-sg*1.15,mn), hi=min(m1+sg*1.15,mx), ce=(lo+hi)*.5, ex=(hi-lo)*.5+1e-4, dv=hs-ce; vec3 r=abs(dv/ex); float mr=max(r.x,max(r.y,r.z)); if(mr>1.) hs=ce+dv/mr;
      K=mix(K,min(1.,K*1.35),step(c0.a,.3)); if(abs(c0.a-.55)<.16) K=max(K,.75); // small things that fly about: trust this frame
      K=min(1.,K+smoothstep(.0,40.,length(mv*res))*.06); gl_FragColor=vec4(I(mix(hs,c,K)),c0.a); }`);
  mats.out = mk({ t: v(null), d: v(null), b: v(null), exp_: v(1), res: v2(), rp: m4(), bl: v(0), look: v(new T.Vector4()), tm: v(0), sharp: v(0), dof: v2(), nf: v2(), sat: v(1), fade: v(0), sn: v(8), film: v(0) }, `
    uniform sampler2D t,d,b; uniform float exp_,bl,tm,sharp,sat,fade,sn,film; uniform vec2 res,dof,nf; uniform mat4 rp; uniform vec4 look;
    vec3 aces(vec3 v){ v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537, c=v*(.983729*v+.4329510)+.238081; v=a/c; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.); }
    float lz(float q){ return nf.x*nf.y/(nf.y-q*(nf.y-nf.x)); }
    void main(){ vec4 c0=texture2D(t,vUv); vec3 c=c0.rgb; float z=texture2D(d,vUv).r; float me=smoothstep(.02,.3,c0.a);
      if(sharp>0.){ vec2 e=1./res; vec3 n1=texture2D(t,vUv+vec2(0.,e.y)).rgb,n2=texture2D(t,vUv-vec2(0.,e.y)).rgb,n3=texture2D(t,vUv+vec2(e.x,0.)).rgb,n4=texture2D(t,vUv-vec2(e.x,0.)).rgb; vec3 mn=min(min(n1,n2),min(n3,n4)), mx=max(max(n1,n2),max(n3,n4)); c=clamp(c+(c*4.-n1-n2-n3-n4)*sharp,min(c,mn)*.94,max(c,mx)*1.06); }
      if(bl>0.&&me>0.){ vec4 p=rp*vec4(vec3(vUv,z)*2.-1.,1.); vec2 v=(vUv-(p.xy/p.w*.5+.5))*bl; float L=length(v); v*=min(1.,.075/max(L,1e-5)); if(L*res.y>1.2){ float j=fract(52.9829189*fract(dot(gl_FragCoord.xy+floor(tm)*5.588238,vec2(.06711056,.00583715))))-.5; vec3 s=c; float w=1.; for(float i=0.;i<sn;i++){ vec2 u=vUv-v*((i+.5+j)/sn); vec4 q=texture2D(t,u); float k=smoothstep(.02,.3,q.a); s+=q.rgb*k; w+=k; } c=mix(c,s/w,me); } }
      if(dof.x>0.){ float r=clamp(abs(lz(z)-dof.y)/dof.y-.12,0.,1.)*dof.x; { vec2 ed=(vUv-.5)*vec2(1.,.8); r=max(r,film*smoothstep(.33,.62,length(ed))*.95); } /* soft towards the edges, like an old lens */ if(r>.02){ vec3 s=c; float w=1.; for(float i=0.;i<28.;i++){ float a=i*2.39996, q=sqrt((i+.5)/28.)*r*.011; vec2 u=vUv+vec2(cos(a)*res.y/res.x,sin(a))*q; vec3 g=min(texture2D(t,u).rgb,vec3(9.)); float k=1.+dot(g,vec3(.12)); s+=g*k; w+=k; } c=s/w; } }
      c+=texture2D(b,vUv).rgb*(.085+.05*film); c*=exp_; c=aces(c*1.42);
      float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,sat); c=mix(c,c*c*(3.-2.*c),min(1.,look.y+film*.2)); if(film>0.){ c=1.-pow(1.-min(c,vec3(1.)),vec3(1.+.22*film)); float y=dot(c,vec3(.2126,.7152,.0722)); c=mix(c,mix(vec3(y),c,.86)*mix(vec3(.86,1.,1.1),vec3(1.07,1.,.9),smoothstep(.02,.5,y)),film); } vec2 q=vUv-.5; c*=max(0.,1.-dot(q,q)*look.x*2.2);
      c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c)); c+=(fract(sin(dot(gl_FragCoord.xy+tm,vec2(12.98,78.23)))*43758.5)-.5)*(1./190.+film*.018); c*=1.-fade; gl_FragColor=vec4(c,1.); }`);
}

/* ---------- sizes ---------- */
const RTO = { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false };
export let dynScale = 1; export const setDyn = s => { if (Math.abs(s - dynScale) > .02) { dynScale = s; resize(true); } };
export function resize(force) {
  if (!renderer) return; const w = Math.max(2, innerWidth), h = Math.max(2, innerHeight), dpr = Math.min(devicePixelRatio || 1, Q.name === 'ultra' ? 1.5 : 1.25); const nw = Math.round(w * dpr), nh = Math.round(h * dpr); if (!force && nw === W && nh === H) return; W = nw; H = nh;
  renderer.setSize(W, H, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%'; camera.aspect = w / h; camera.updateProjectionMatrix();
  RW = Math.max(2, Math.round(W * Q.scale * dynScale)); RH = Math.max(2, Math.round(H * Q.scale * dynScale));
  for (const r of [rt, compRT, ...hist, giRT, giRT2, rayRT, volRT, ssRT, ...chain]) if (r) { r.depthTexture?.dispose(); r.dispose(); }
  rt = new T.WebGLRenderTarget(RW, RH, { ...RTO, depthBuffer: true, samples: Q.msaa, format: T.RGBAFormat }); rt.depthTexture = new T.DepthTexture(RW, RH, T.UnsignedIntType); const mkRT = (a, b, o) => new T.WebGLRenderTarget(Math.max(2, a), Math.max(2, b), { ...RTO, ...o });
  const hw = RW >> 1, hh = RH >> 1; compRT = giRT = giRT2 = rayRT = volRT = ssRT = null; hist = []; if (Q.ssr || Q.gi || Q.rays || Q.vol) compRT = mkRT(RW, RH); if (Q.taa) hist = [mkRT(RW, RH), mkRT(RW, RH)]; if (Q.ssr) ssRT = mkRT(hw, hh); if (Q.gi) { giRT = mkRT(hw, hh); giRT2 = mkRT(hw, hh); } if (Q.rays) rayRT = mkRT(RW >> 2, RH >> 2); if (Q.vol) volRT = mkRT(RW >> 2, RH >> 2);
  chain = []; let x = hw, y = hh; for (let i = 0; i < 6 && x > 4 && y > 4; i++) { chain.push(new T.WebGLRenderTarget(x, y, { ...RTO })); x >>= 1; y >>= 1; } hasPrev = false;
}
// name: low, medium, high or ultra. rays: false turns the ray-traced extras off
let raysOn = true; export const setRays = on => { raysOn = on; return applyQuality(Q.name); };
export function applyQuality(name) {
  if (name) Object.assign(Q, QUALITY[name], { name }); if (!raysOn) Object.assign(Q, { gi: 0, taa: 0, vol: 0, cube: 0, soft: 0 }); const more = setupSuns();
  camera.far = Q.far; for (const t of allTex) if (t.anisotropy !== Q.aniso) { t.anisotropy = Q.aniso; if (t.image) t.needsUpdate = true; } dynScale = 1; resize(true); return more;
}

/* ---------- live reflections: the world round the car, drawn into a cube one side at a time ---------- */
let cube, cubeCam, face = 0, faces = 0; const noCube = new T.CubeTexture();
export const LIVE = { uCube: { value: null }, uCubeK: { value: 0 } };
{ const c = () => { const k = document.createElement('canvas'); k.width = k.height = 1; return k; }; noCube.image = [c(), c(), c(), c(), c(), c()]; noCube.needsUpdate = true; LIVE.uCube.value = noCube; }
function drawCube(at) {
  if (!Q.cube) { LIVE.uCubeK.value = 0; LIVE.uCube.value = noCube; return; }
  if (!cube || cube.width !== Q.cube) { cube?.dispose(); cube = new T.WebGLCubeRenderTarget(Q.cube, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter }); cubeCam = new T.CubeCamera(.3, 1400, cube); cubeCam.coordinateSystem = renderer.coordinateSystem; cubeCam.updateCoordinateSystem(); face = faces = 0; }
  LIVE.uCubeK.value = 0; LIVE.uCube.value = noCube; const n = faces < 6 ? 6 : Q.name === 'ultra' ? 2 : 1;
  for (let i = 0; i < n; i++) { if (face === 0 || faces < 6) { cubeCam.position.copy(at); cubeCam.updateMatrixWorld(true); } cube.texture.generateMipmaps = face === 5; renderer.setRenderTarget(cube, face); renderer.clear(); renderer.render(scene, cubeCam.children[face]); face = (face + 1) % 6; faces++; }
  cube.texture.generateMipmaps = true; LIVE.uCube.value = cube.texture; LIVE.uCubeK.value = 1;
}
export const probe = new T.Vector3(); // where the cube is taken from: the player's car
export const resetCube = () => { faces = 0; face = 0; };

// Get the graphics card to prepare every material at the same time while the loading screen is up (one by one takes several times longer)
export async function warmUp() {
  for (const k in mats) { fs.material = mats[k]; renderer.setRenderTarget(k === 'out' ? null : rt); renderer.compile(fsScene, fsCam); }
  renderer.setRenderTarget(rt); if (renderer.compileAsync) await Promise.race([renderer.compileAsync(scene, camera), new Promise(r => setTimeout(r, 15000))]); else renderer.compile(scene, camera);
}

// The same for one new model, so a car joining the road does not cause a stutter
export async function readyModel(root) { if (!rt || !renderer.compileAsync) return; const old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); const job = renderer.compileAsync(root, camera, scene); renderer.setRenderTarget(old); await Promise.race([job, new Promise(r => setTimeout(r, 4000))]); }

// How long the graphics card really works on a frame (ms), or -1 if the browser will not say
export const gpu = { ms: -1 }; let qx, ql = null, qn = 0;
function timeStart() { if (qx === undefined) qx = renderer.getContext().getExtension('EXT_disjoint_timer_query_webgl2') || null; if (!qx || ql || qn++ % 6) return false; const gl = renderer.getContext(); ql = gl.createQuery(); gl.beginQuery(qx.TIME_ELAPSED_EXT, ql); return true; }
function timeRead() { if (!ql) return; const gl = renderer.getContext(); if (!gl.getQueryParameter(ql, gl.QUERY_RESULT_AVAILABLE)) return; const bad = gl.getParameter(qx.GPU_DISJOINT_EXT), t = gl.getQueryParameter(ql, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(ql); ql = null; if (!bad && t < 400) gpu.ms = gpu.ms < 0 ? t : gpu.ms * .8 + t * .2; }

/* ---------- one frame ---------- */
const pass = (m, target) => { fs.material = m; renderer.setRenderTarget(target); renderer.render(fsScene, fsCam); };
const prevVP = new T.Matrix4(), vp = new T.Matrix4(), jvp = new T.Matrix4(), inv = new T.Matrix4(), sp = new T.Vector3(), sv = new T.Vector3(); let hasPrev = false, tick = 0;
const hal = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
export const cutCamera = () => { hasPrev = false; resetCube(); };
export function renderFrame(dt, cam = camera) {
  timeRead(); const timing = timeStart(); drawFrame(dt, cam); if (timing) renderer.getContext().endQuery(qx.TIME_ELAPSED_EXT);
}
function drawFrame(dt, cam) {
  U.uTime.value += dt; renderer.info.reset(); cam.updateMatrixWorld(); tick = (tick + 1) % 4096; const pm = cam.projectionMatrix, taa = Q.taa && hist.length; vp.multiplyMatrices(pm, cam.matrixWorldInverse); FR.value = taa ? tick % 32 : 0; U.uRy.value[0] = taa ? (tick % 32) * .618034 % 1 : 0; U.uDi.value = taa ? tick % 32 : 0;
  const e8 = pm.elements[8], e9 = pm.elements[9]; if (taa) { const i = tick % 8 + 1; pm.elements[8] += (hal(i, 2) - .5) * 2 / RW; pm.elements[9] += (hal(i, 3) - .5) * 2 / RH; cam.projectionMatrixInverse.copy(pm).invert(); }
  renderer.setRenderTarget(rt); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(scene, cam);
  renderer.shadowMap.autoUpdate = false; if (probe.y || probe.x) drawCube(probe); const nf = [cam.near, cam.far]; jvp.multiplyMatrices(pm, cam.matrixWorldInverse); inv.copy(jvp).invert();
  const see = u => { u.d.value = rt.depthTexture; if (u.P) { u.P.value = pm; u.pI.value = cam.projectionMatrixInverse; } }; let src = rt;
  if (compRT) {
    const o = mats.comp.uniforms; o.uAO.value = o.uSS.value = o.uRay.value = o.uVol.value = 0; o.t.value = rt.texture; o.d.value = rt.depthTexture; o.res.value.set(RW, RH); o.nf.value.set(...nf); o.hp.value.set(2 / RW, 2 / RH);
    if (giRT) { const m = Q.gi > 1 ? mats.giU : mats.gi, u = m.uniforms; see(u); u.t.value = rt.texture; u.res.value.set(RW, RH); pass(m, giRT); const b = mats.gib.uniforms; b.t.value = giRT.texture; b.d.value = rt.depthTexture; b.px.value.set(1 / giRT.width, 1 / giRT.height); b.nf.value.set(...nf); pass(mats.gib, giRT2); o.gi.value = giRT2.texture; o.uAO.value = 1; }
    if (ssRT && (raysOn || env.wet > .06)) { const u = mats.ssr.uniforms; see(u); u.t.value = rt.texture; u.res.value.set(RW, RH); u.up.value.set(0, 1, 0).transformDirection(cam.matrixWorldInverse); pass(mats.ssr, ssRT); o.ss.value = ssRT.texture; o.uSS.value = 1; }
    const f = env.sunDir.dot(cam.getWorldDirection(sv));
    if (rayRT) { sp.copy(cam.position).addScaledVector(env.sunDir, 1000).project(cam); const k = smooth(.15, .6, f) * (1 - env.murk) * (1 - env.night) * smooth(1.15, .35, env.sunDir.y); if (k > .01) { const u = mats.ray.uniforms; u.t.value = rt.texture; u.d.value = rt.depthTexture; u.s.value.set(sp.x * .5 + .5, sp.y * .5 + .5, k); pass(mats.ray, rayRT); o.ry.value = rayRT.texture; o.uRay.value = volRT ? .1 : .2; } }
    if (volRT && suns[1].shadow.map) { const u = mats.vol.uniforms, k = (1 - env.murk * .8) * (.45 + .9 * smooth(.62, .12, env.sunDir.y)) * (1 - .55 * env.night); u.d.value = rt.depthTexture; u.sm.value = suns[1].shadow.map.texture; u.sM.value = suns[1].shadow.matrix; u.wI.value = inv; u.cp.value.copy(cam.position); u.sd.value.copy(env.sunDir); u.sc.value.fromArray(U.uSunCol.value); u.k.value = k * .0052; pass(mats.vol, volRT); o.vo.value = volRT.texture; o.uVol.value = 1; }
    pass(mats.comp, compRT); src = compRT; }
  if (!hasPrev) prevVP.copy(vp);
  if (taa) { const u = mats.taa.uniforms, [a, b] = hist; u.t.value = src.texture; u.h.value = a.texture; u.d.value = rt.depthTexture; u.res.value.set(RW, RH); u.a.value.multiplyMatrices(vp, inv); u.b.value.multiplyMatrices(prevVP, inv); u.k.value = hasPrev ? .1 : 1; pass(mats.taa, b); hist = [b, a]; src = b; }
  for (let i = 0; i < chain.length; i++) { const s = i ? chain[i - 1] : src, u = mats.down.uniforms; u.t.value = s.texture; u.px.value.set(1 / s.width, 1 / s.height); u.first.value = i ? 0 : 1; pass(mats.down, chain[i]); }
  for (let i = chain.length - 1; i > 0; i--) { const u = mats.up.uniforms; u.t.value = chain[i].texture; u.px.value.set(1 / chain[i].width, 1 / chain[i].height); u.k.value = 1; pass(mats.up, chain[i - 1]); }
  const o = mats.out.uniforms; o.rp.value.copy(prevVP).multiply(inv); prevVP.copy(vp); hasPrev = true;
  o.bl.value = Q.blur && look.blur ? look.blur * clamp(.55 / Math.max(dt * 60, .3), .2, 1.4) : 0; o.sn.value = Q.blur || 6;
  o.t.value = src.texture; o.d.value = rt.depthTexture; o.b.value = chain[0].texture; o.exp_.value = env.exposure + env.lightning; o.res.value.set(RW, RH); o.look.value.set(look.vignette, look.contrast - .7 > 0 ? (look.contrast - 1) * 4 : 0, 0, 0); o.sat.value = look.sat; o.tm.value = (U.uTime.value * 60) % 61; o.sharp.value = taa ? .3 : RW < W * .98 ? .28 : .1; o.dof.value.set(look.dof, look.focus); o.nf.value.set(...nf); o.fade.value = look.fade; o.film.value = look.film;
  pass(mats.out, null); renderer.shadowMap.autoUpdate = true; if (taa) { pm.elements[8] = e8; pm.elements[9] = e9; cam.projectionMatrixInverse.copy(pm).invert(); }
}
