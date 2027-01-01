// The black hole in the night sky, after "Blackhole" by rubykamen: a black ball, a glowing disc that turns round it, and the far side of the disc bent over and under it.
// One picture on a card that is always infinitely far away, drawn straight after the sky. It shows when the stars do, and clouds pass in front of it
import * as T from 'three';
import { scene, U } from './gfx.js';

const WAY = new T.Vector3(-.17, .305, -.91).normalize(), SIZE = .4, TILT = 12.5, ROLL = -.16; // where it hangs (north, above the mountains), how wide, how far you look down on the disc (degrees), how crooked
const FRAG = `precision highp float; varying vec2 q; varying vec3 vD; uniform sampler2D uRing,uNoise; uniform float uTime,uStars,uCover; uniform vec2 uCl,uHaze; uniform vec3 uFogC;
float cl(vec2 p){ float a=texture2D(uNoise,p*.11).r, b=texture2D(uNoise,p*.34+.3).r, c=texture2D(uNoise,p*1.1).g; return a*.62+b*.26+c*.12; }
const float S=${Math.sin(TILT * Math.PI / 180).toFixed(4)}, K=.212; // K: size of the black ball, where the disc reaches 1
vec4 disc(vec2 p){ vec2 v=vec2(p.x,p.y/S); float r=length(v); if(r>1.||r<K*.98) return vec4(0.); float a=uTime*.035, c=cos(a), s=sin(a); vec2 w=mat2(c,-s,s,c)*v; vec4 t=texture2D(uRing,w*.5+.5);
  vec2 w2=mat2(cos(a*1.7),-sin(a*1.7),sin(a*1.7),cos(a*1.7))*v; t.rgb=mix(t.rgb,texture2D(uRing,w2*.42+.5).rgb,.35); float hot=smoothstep(.62,K,r); vec3 k=t.rgb*t.rgb*mix(vec3(1.05,.62,.3),vec3(1.7,1.25,.8),hot)*(1.+5.5*hot*hot); float al=t.a*smoothstep(1.,.78,r);
  return vec4(k*al*(1.-.42*p.x),al*.94); } // the side that comes towards you is brighter
void main(){ float vis=smoothstep(.45,1.,uStars)*smoothstep(.0,.12,vD.y); if(vis<.01) discard; vec3 d=normalize(vD); vec2 p=q; float r=length(p); if(r>1.02) discard; vec4 o=vec4(0.);
  vec4 D=disc(p); float back=step(0.,p.y); o=D*back; // behind the ball
  float flare=1.+.2*exp(-abs(p.y)/.035), e=r/(K*flare), an=atan(p.y,p.x); float up=p.y>0.?1.:.8; // the bent light: a bright inner edge, then bands that fade outwards
  float band=smoothstep(1.1,1.135,e)*smoothstep(1.43,1.14,e); vec3 st=texture2D(uRing,vec2(cos(an+uTime*.05),sin(an+uTime*.05))*(.16+.1*e)+.5).rgb; vec3 B=mix(vec3(1.,.5,.2),vec3(1.9,1.5,1.05),smoothstep(1.4,1.13,e))*(.35+1.5*st*st)*2.3*band*up*(1.-.35*p.x);
  float ring=smoothstep(.022,.0,abs(e-1.015)); float black=smoothstep(1.11,1.085,e); float shade=max(black,band*.85);
  o.rgb=o.rgb*(1.-shade)+B+vec3(1.5,1.05,.6)*ring*.9; o.a=max(o.a*(1.-shade)+shade,ring);
  vec4 F=D*(1.-back); o.rgb=F.rgb+o.rgb*(1.-F.a); o.a=F.a+o.a*(1.-F.a);
  float g=exp(-r*5.2)*.11+exp(-abs(p.y)*9.-abs(p.x)*1.6)*.055; o.rgb+=vec3(1.,.58,.28)*g*smoothstep(1.02,.55,r)*(1.-o.a*.8); // light all round it
  vec2 c=d.xz/(d.y+.09)*.9+uCl; float th=mix(.72,.36,uCover), cloud=smoothstep(th,th+.2,cl(c))*.93; float hz=1.-exp(-uHaze.x*exp(-max(cameraPosition.y,0.)*uHaze.y)/(uHaze.y*max(d.y,.004))); float k=(1.-cloud)*(1.-hz), solid=pow(vis,.45); gl_FragColor=vec4(o.rgb*k*vis*solid*.62,o.a*k*solid); } // at dusk the dark ball comes first, then its light`;
export function makeHole() {
  const t = new T.TextureLoader().load('tex/hole.webp'); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const m = new T.ShaderMaterial({ uniforms: { uRing: { value: t }, uNoise: U.uNoise, uTime: U.uTime, uStars: U.uStars, uCover: U.uCover, uCl: U.uCl, uHaze: U.uHaze, uFogC: { value: scene.fog.color } }, depthWrite: false, fog: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
    vertexShader: 'varying vec2 q; varying vec3 vD; void main(){ q=uv*2.-1.; vD=mat3(modelMatrix)*position+vec3(modelMatrix[3]); vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(vD,1.); gl_Position=p.xyww; }', fragmentShader: FRAG });
  const g = new T.PlaneGeometry(SIZE * 2, SIZE * 2), h = new T.Mesh(g, m); h.position.copy(WAY); h.lookAt(0, 0, 0); h.rotateZ(ROLL); h.updateMatrixWorld(true); h.matrixAutoUpdate = false; h.frustumCulled = false; h.renderOrder = 901; scene.add(h); return h;
}
