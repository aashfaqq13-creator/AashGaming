// Renderer, sky, sun and its shadows, fog and weather look. picture.js turns the result into the final image
import * as T from 'three';
import { clamp, lerp, smooth, noise, rng } from './util.js';
import { makePost, applyQuality, LIVE } from './picture.js';
export * from './picture.js';

// sun: reach in metres of each shadow map (sharp near one, middle, far). gi bounce light, taa smooth edges, vol sun shafts, cube live reflections, soft shadows that blur with distance
// ppl: how many people walk about, how far the detailed ones reach, how far away people are drawn, how full the crowds are
export const QUALITY = {
  low:    { ssr: 0, scale: .72, msaa: 0, shadow: 1024, sun: [60], trees: 62, near: 0, grass: 0, far: 3200, gi: 0, taa: 0, vol: 0, cube: 0, soft: 0, rays: 0, blur: 0, aniso: 2, cars: 7, ppl: { walk: 26, near: 9, far: 70, crowd: .35, shade: 0 } },
  medium: { ssr: 1, scale: .9, msaa: 2, shadow: 2048, sun: [34, 110, 900], trees: 82, near: 0, grass: 12000, far: 4500, gi: 1, taa: 1, vol: 0, cube: 128, soft: 1, rays: 1, blur: 6, aniso: 4, cars: 10, ppl: { walk: 84, near: 18, far: 115, crowd: .6, shade: 0 } },
  high:   { ssr: 1, scale: 1, msaa: 2, shadow: 2048, sun: [36, 150, 1100], trees: 112, near: 32, grass: 30000, far: 6500, gi: 1, taa: 1, vol: 1, cube: 192, soft: 1, rays: 1, blur: 11, aniso: 8, cars: 13, ppl: { walk: 156, near: 28, far: 175, crowd: 1, shade: 1 } },
  ultra:  { ssr: 1, scale: 1.1, msaa: 4, shadow: 4096, sun: [44, 190, 1300], trees: 165, near: 46, grass: 52000, far: 8000, gi: 2, taa: 1, vol: 1, cube: 256, soft: 1, rays: 1, blur: 14, aniso: 16, cars: 16, ppl: { walk: 192, near: 42, far: 250, crowd: 1, shade: 1 } },
};
export const Q = { name: 'high', ...QUALITY.high };

/* ---------- shared shader values (one copy, used by every material) ---------- */
const F = (...v) => new Float32Array(v);
export const U = {
  uSun: { value: F(0, 1, 0) }, uSunCol: { value: F(1, 1, 1) }, uFogSun: { value: F(1, .8, .5) }, uFogP: { value: F(.00016, .006, .8, 0) },
  uTime: { value: 0 }, uWet: { value: 0 }, uRain: { value: 0 }, uNight: { value: 0 }, uWind: { value: F(1, 0, 0, 0) }, // sway, leaves in the air, lean x and z
  uSno: { value: F(0, 0, 0, 0) }, uStars: { value: 0 }, uBow: { value: 0 }, uStorm: { value: 0 }, uBolt: { value: new T.Vector4() }, uCl: { value: F(0, 0) }, uHaze: { value: F(0, .0065) }, // snow on the ground, stars, rainbow, rough sea, lightning, clouds drifting, fog in front of the sky
  uZen: { value: new T.Color() }, uHor: { value: new T.Color() }, uGlow: { value: new T.Color() }, uCloudL: { value: new T.Color() }, uCloudD: { value: new T.Color() }, uCover: { value: .45 },
  uNoise: { value: null }, uHp: { value: new T.Vector4() }, uHd: { value: new T.Vector4(0, 0, 1, 0) }, uCop: { value: [0, 1, 2, 3].map(() => new T.Vector4()) }, uCar: { value: new T.Vector3() }, uRy: { value: F(0, 0, 0, 0) }, uDi: { value: 0 }, // uRy: changing noise, soft shadows on, how many shadow maps are in use
};
for (const k of ['physical', 'basic', 'lambert', 'phong', 'sprite', 'points']) Object.assign(T.ShaderLib[k].uniforms, { uSun: U.uSun, uFogSun: U.uFogSun, uFogP: U.uFogP, uRy: U.uRy });
// Air: thicker near the ground, glowing towards the sun
T.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG\nvarying vec3 vFogV;\n#endif`;
T.ShaderChunk.fog_vertex = `#ifdef USE_FOG\nvFogV = (vec4(mvPosition.xyz, 0.) * viewMatrix).xyz;\n#endif`;
export const FOG_GLSL = `
uniform vec3 uFogSun; uniform vec4 uFogP; uniform vec3 uSun;
vec3 airFog(vec3 c, vec3 v, vec3 fogC){ float L=length(v); vec3 d=v/max(L,.001); float k=uFogP.y, q=d.y*L*k;
  float od=uFogP.x*exp(-max(cameraPosition.y,0.)*k)*(abs(q)>1e-3?L*(1.-exp(-q))/q:L); float f=1.-exp(-od);
  float s=pow(max(dot(d,uSun),0.),7.)*uFogP.z; return mix(c, mix(fogC,uFogSun,s), clamp(f,0.,1.)); }`;
T.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\nuniform vec3 fogColor; uniform float fogDensity; varying vec3 vFogV;${FOG_GLSL}\n#endif`;
T.ShaderChunk.fog_fragment = `#ifdef USE_FOG\ngl_FragColor.rgb = airFog(gl_FragColor.rgb, vFogV, fogColor);\n#endif`;

// Sun shadows: three maps, sharp near the car and wide far away. A shadow is crisp where it starts and softer further from what casts it
const RANGE = [700, 700, 3000]; // metres of depth each map covers
T.ShaderChunk.shadowmap_pars_fragment += `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
uniform vec4 uRy; float sunN(vec2 p){ p+=uRy.x*173.; return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
vec2 sunSlope(vec3 c){ vec3 x=dFdx(c), y=dFdy(c); float d=x.x*y.y-x.y*y.x; return abs(d)<1e-14?vec2(0.):vec2(y.y*x.z-x.y*y.z,x.x*y.z-y.x*x.z)/d; }
float sunSoft(sampler2D m, vec3 c, vec2 sg, float texel, float world, float range, float a, float mn){
  #ifdef FAST_SHADE
  float fs=0., fr=max(.09/world,texel*mn); for(int i=0;i<4;i++){ float r=sqrt((float(i)+.5)/4.)*fr, t=a+float(i)*2.39996; fs+=step(c.z,unpackRGBAToDepth(textureLod(m,c.xy+vec2(cos(t),sin(t))*r,0.))); } return fs*.25;
  #endif
  float sr=max(1.15/world,texel*mn), b=0., n=0., lm=.55/range;
  for(int i=0;i<7;i++){ float r=sqrt((float(i)+.4)/7.)*sr, t=a+float(i)*2.39996; vec2 o=vec2(cos(t),sin(t))*r; float d=unpackRGBAToDepth(textureLod(m,c.xy+o,0.)); if(d<c.z+clamp(dot(o,sg),-lm,lm)){ b+=d; n+=1.; } }
  if(n<.5) return 1.; float w=clamp((c.z-b/n)*range*.0302/world,texel*mn,sr), s=0.;
  for(int i=0;i<11;i++){ float r=sqrt((float(i)+.5)/11.)*w, t=a*1.7+float(i)*2.39996; vec2 o=vec2(cos(t),sin(t))*r; s+=step(c.z+clamp(dot(o,sg),-lm,lm),unpackRGBAToDepth(textureLod(m,c.xy+o,0.))); } return s/11.; }
float sunShadow(){
  #if NUM_DIR_LIGHT_SHADOWS > 1
  vec3 a=vDirectionalShadowCoord[0].xyz, b=vDirectionalShadowCoord[1].xyz; vec2 e=abs(a.xy-.5)*2., ga=sunSlope(a), gb=sunSlope(b); float j=sunN(gl_FragCoord.xy), an=j*6.2832;
  if(max(e.x,e.y)<.985-j*.12){ a.z+=directionalLightShadows[0].shadowBias; if(uRy.y>.5) return sunSoft(directionalShadowMap[0],a,ga,1./directionalLightShadows[0].shadowMapSize.x,directionalLightShadows[0].shadowRadius,700.,an,1.3); return getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,0.,1.,vec4(a,1.)); }
  e=abs(b.xy-.5)*2.; float m1=max(e.x,e.y); if(uRy.z<1.5) return 1.; if(m1<.985-j*.12&&b.z<1.){ b.z+=directionalLightShadows[1].shadowBias; if(uRy.y>.5) return sunSoft(directionalShadowMap[1],b,gb,1./directionalLightShadows[1].shadowMapSize.x,directionalLightShadows[1].shadowRadius,700.,an,1.2); return getShadow(directionalShadowMap[1],directionalLightShadows[1].shadowMapSize,0.,1.,vec4(b,1.)); }
  #if NUM_DIR_LIGHT_SHADOWS > 2
  vec3 c=vDirectionalShadowCoord[2].xyz; e=abs(c.xy-.5)*2.; float m2=max(e.x,e.y); if(uRy.z>2.5&&m2<1.&&c.z<1.&&c.z>0.){ c.z+=directionalLightShadows[2].shadowBias; float s=0., tx=1.7/directionalLightShadows[2].shadowMapSize.x; for(int i=0;i<6;i++){ float r=sqrt((float(i)+.5)/6.)*tx, t=an+float(i)*2.39996; s+=step(c.z,unpackRGBAToDepth(textureLod(directionalShadowMap[2],c.xy+vec2(cos(t),sin(t))*r,0.))); } return mix(s/6.,1.,smoothstep(.85,1.,m2)); }
  #endif
  return 1.;
  #else
  return getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowBias,1.,vDirectionalShadowCoord[0]);
  #endif
}
#endif`;
{ const k = T.ShaderChunk.lights_fragment_begin, a = k.indexOf('#if ( NUM_DIR_LIGHTS > 0 )'), b = k.indexOf('#if ( NUM_RECT_AREA_LIGHTS'); // one sun, however many shadow maps it has
  T.ShaderChunk.lights_fragment_begin = k.slice(0, a) + `#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
  DirectionalLight directionalLight = directionalLights[ 0 ]; getDirectionalLightInfo( directionalLight, directLight );
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  directLight.color *= ( directLight.visible && receiveShadow ) ? sunShadow() : 1.0;
  #endif
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
` + k.slice(b);
  // the ground gets its headlight beams from nightLight() below, so the one real spotlight only lights what stands on it
  T.ShaderChunk.lights_fragment_begin = T.ShaderChunk.lights_fragment_begin.replace('#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )', '#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct ) && ! defined( NO_SPOT )'); }
// Shiny things near the car mirror the real street: a picture cube taken from the car (materials that ask for it with live())
T.ShaderChunk.envmap_physical_pars_fragment = '#ifdef LIVE_REFL\nuniform samplerCube uCube; uniform float uCubeK;\n#endif\n' + T.ShaderChunk.envmap_physical_pars_fragment.replace('return envMapColor.rgb * envMapIntensity;', `
  #ifdef LIVE_REFL
  float lk=uCubeK*smoothstep(.6,.3,roughness); if(lk>0.) envMapColor.rgb=mix(envMapColor.rgb,min(textureLod(uCube,reflectVec,roughness*7.).rgb,vec3(3.2))*LIVE_REFL,lk);
  #endif
  return envMapColor.rgb * envMapIntensity;`);
export function live(mat, k = 1.25) { mat.defines = { ...mat.defines, LIVE_REFL: k.toFixed(3) }; const f = mat.onBeforeCompile, key = mat.customProgramCacheKey?.() ?? ''; mat.onBeforeCompile = s => { f?.(s); s.uniforms.uCube = LIVE.uCube; s.uniforms.uCubeK = LIVE.uCubeK; }; mat.customProgramCacheKey = () => key + '|live'; return mat; }

// Snow settles on everything that faces up. Each material can say how much it takes with gSnK (tyre tracks take less); NO_SNOW leaves it out
const snowUni = s => { s.uniforms.uSno = U.uSno; s.uniforms.uSnN = U.uNoise; };
T.Material.prototype.onBeforeCompile = snowUni;
T.ShaderChunk.lights_physical_pars_fragment = '#ifndef NO_SNOW\nuniform vec4 uSno; uniform sampler2D uSnN;\n#endif\nfloat gSnK=1., gSnC=0.;\n' + T.ShaderChunk.lights_physical_pars_fragment;
T.ShaderChunk.clearcoat_normal_fragment_begin = `#ifndef NO_SNOW
if(uSno.x>.002){ vec3 sW=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz; float su=(vec4(normal,0.)*viewMatrix).y; float sn=texture2D(uSnN,sW.xz*.047+sW.y*.03).r*.62+texture2D(uSnN,sW.xz*.33+sW.y*.21).g*.38; 
  #ifdef FAST_SHADE
  su=mix(.5,.92,smoothstep(-.3,.5,su));
  #else
  su=smoothstep(.16,.62,su);
  #endif
  float sc=uSno.x*gSnK*su; gSnC=smoothstep(sn*.85-.06,sn*.85+.2,sc)*step(.004,sc);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.555,.65)*(.72+sn*.52),gSnC); roughnessFactor=mix(roughnessFactor,.78,gSnC); metalnessFactor*=1.-gSnC;
  #ifndef FAST_SHADE
  normal=normalize(mix(normal,nonPerturbedNormal,gSnC*.8));
  #endif
}
#endif
` + T.ShaderChunk.clearcoat_normal_fragment_begin;

// Headlights and city glow on the ground: brighter than physics allows, so night driving is fun
// Red and blue light from the two nearest police cars. uCop: where and how bright, then which way is left, red now, blue now
export const COP_GLSL = `uniform vec4 uCop[4];
vec3 copLight(vec3 w){ vec3 c=vec3(0.); for(int i=0;i<4;i+=2){ vec4 a=uCop[i], b=uCop[i+1]; if(a.w<.01) continue; vec3 v=w-a.xyz; float d=dot(v,v); if(d>2700.) continue; float s=dot(v.xz,b.xy)/(length(v.xz)+.6); c+=(vec3(1.,.045,.02)*b.z*smoothstep(-.45,.6,s)+vec3(.03,.13,1.)*b.w*smoothstep(-.45,.6,-s))*a.w/(1.+d*.02)*smoothstep(2700.,900.,d); } return c; }
`;
export const LIGHT_GLSL = COP_GLSL + `uniform vec4 uHp,uHd; uniform float uNight;
vec3 nightLight(vec3 w){ vec3 c=vec3(0.); if(uHp.w>.01){ vec2 D=normalize(uHd.xz), v=w.xz-uHp.xz; float z=dot(v,D), x=dot(v,vec2(D.y,-D.x)); /* two lamps, each with a bright middle and a wide soft spill, cut off above. uHd.w: how steeply the car points up or down, so the beam follows hills */
    if(z>.25){ float a=(x-uHd.y)/z, b=(x+uHd.y)/z, f=exp(-a*a*24.)+exp(-b*b*24.)+.34*(exp(-a*a*3.2)+exp(-b*b*3.2)); f*=smoothstep(.7,5.,z)*smoothstep(.3,.07,(w.y-uHp.y)/z-uHd.w)/(1.+z*z/4200.)*exp(-z/240.); c+=vec3(1.,.94,.83)*f*uHp.w*1.8; } }
  float k=smoothstep(560.,240.,length(w.xz-vec2(855.,760.)))*uNight; c+=vec3(1.,.62,.38)*k*.24+vec3(.32,.42,.8)*k*.14; return c+copLight(w); }`;
export const lightUni = { uHp: U.uHp, uHd: U.uHd, uNight: U.uNight, uCop: U.uCop };
// Light added on top of the picture. Leaves alpha alone, because alpha tells picture.js how shiny a surface is
export const GLOW = { blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.SrcAlphaFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor };
// Add our own code to a built-in material
export function patch(mat, o) {
  mat.onBeforeCompile = s => {
    snowUni(s); for (const k in o.uniforms) s.uniforms[k] = o.uniforms[k];
    if (o.vHead) s.vertexShader = o.vHead + '\n' + s.vertexShader;
    if (o.vPos) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + o.vPos);
    if (o.vNorm) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + o.vNorm);
    if (o.vEnd) s.vertexShader = s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n' + o.vEnd);
    let f = s.fragmentShader; if (o.fHead) f = o.fHead + '\n' + f;
    if (o.fMap) f = f.replace('#include <map_fragment>', o.fMap);
    if (o.fColor) f = f.replace('#include <color_fragment>', '#include <color_fragment>\n' + o.fColor);
    if (o.fRough) f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + o.fRough);
    if (o.fMetal) f = f.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + o.fMetal);
    if (o.fNorm) f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + o.fNorm);
    if (o.fEmit) f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + o.fEmit);
    if (o.fAlpha) f = f.replace('#include <alphatest_fragment>', o.fAlpha);
    if (o.bump) f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx); float dt=dot(sx,r1), hh=' + o.bump + '; normal=normalize(abs(dt)*normal-sign(dt)*(dFdx(hh)*r1+dFdy(hh)*r2)); }'); // raise the surface by a height in metres
    if (o.fEnd) f = f.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n' + o.fEnd);
    s.fragmentShader = f; if (o.also) o.also(s);
  };
  if (/nightLight\(/.test(o.fEmit || '')) mat.defines = { ...mat.defines, NO_SPOT: '' }; mat.customProgramCacheKey = () => o.key; return mat;
}

/* ---------- renderer ---------- */
export let renderer, scene, camera, sun, hemi; export const suns = [];
export const texLoader = new T.TextureLoader();
export function tex(url, srgb = true, rep = true) { const t = texLoader.load(url); if (srgb) t.colorSpace = T.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = Q.aniso; allTex.push(t); return t; }
export const allTex = [];

function noiseTexture() { // tileable cloud/puddle/dirt noise
  const n = 256, d = new Uint8Array(n * n * 4), per = (x, y, p, o) => { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { const q = p * f; const u = x * q, v = y * q, w = smooth(0, 1, x), z = smooth(0, 1, y);
      const m = (dx, dy) => noise(u + dx * q + i * 40, v + dy * q + i * 40); s += a * lerp(lerp(m(0, 0), m(-1, 0), w), lerp(m(0, -1), m(-1, -1), w), z) * 1.25; a *= .5; f *= 2; } return s; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i / n, y = j / n, k = (j * n + i) * 4; d[k] = 255 * clamp(.5 + per(x, y, 4, 5) * .85, 0, 1); d[k + 1] = 255 * clamp(.5 + per(y, x, 9, 4) * .85, 0, 1); d[k + 2] = 255 * clamp(.5 + per(x, y, 24, 3) * .85, 0, 1); d[k + 3] = 255; }
  const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

export function initGfx(canvas) {
  renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
  renderer.setPixelRatio(1); renderer.autoClear = false; renderer.info.autoReset = false;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  scene = new T.Scene(); scene.fog = new T.FogExp2(0xffffff, .0002);
  camera = new T.PerspectiveCamera(62, 1, .35, 9000); camera.layers.enable(1); // layer 1: things that live reflections leave out
  for (let i = 0; i < 3; i++) { const l = new T.DirectionalLight(0xffffff, i ? 0 : 3); l.castShadow = true; scene.add(l, l.target); suns.push(l); } sun = suns[0]; // the 2nd and 3rd only carry shadow maps
  { const sm = renderer.shadowMap, draw = sm.render; sm.render = (L, s, c) => { if (sm.autoUpdate) { draw.call(sm, L.filter(l => l !== suns[2]), s, c); if (farDue) { farDue = false; const back = []; for (const f of farCast) back.push(...f(true)); draw.call(sm, [suns[2]], s, c); for (const u of back) u(); } } }; }
  hemi = new T.HemisphereLight(0xffffff, 0x444444, 0); scene.add(hemi);
  U.uNoise.value = noiseTexture(); makeSky(); makePost(); applyQuality();
}

/* ---------- sky ---------- */
export const SKY_GLSL = `
uniform vec3 uZen,uHor,uGlow,uSunCol,uCloudL,uCloudD; uniform float uCover,uNight,uTime; uniform sampler2D uNoise;
vec3 skyBase(vec3 d, vec3 sunD){ float h=max(d.y,0.); vec3 c=mix(uHor,uZen,1.-exp(-h*3.4)); float m=max(dot(d,sunD),0.);
  c+=uGlow*(pow(m,5.)*.35+pow(m,48.)*.55)*(1.-.55*h); return c; }`;
const SKY_FRAG = `precision highp float; varying vec3 vD; uniform vec3 uSun; uniform float uDisk,uBoost,uStars,uBow,uStorm; uniform vec4 uBolt; uniform vec2 uCl,uHaze; uniform vec3 uFogC; ${SKY_GLSL}
float cl(vec2 p){ float a=texture2D(uNoise,p*.11).r, b=texture2D(uNoise,p*.34+.3).r, c=texture2D(uNoise,p*1.1).g; return a*.62+b*.26+c*.12; }
float hash(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
void main(){ vec3 d=normalize(vD); vec3 c=skyBase(d,uSun); float m=max(dot(d,uSun),0.);
  if(uStars>.02&&d.y>0.){ vec3 g=floor(d*210.); float s=step(.9972,hash(g)); vec3 f=fract(d*210.)-.5; c+=s*smoothstep(.5,.0,length(f))*uStars*vec3(.75,.85,1.)*smoothstep(0.,.25,d.y)*(.6+.4*sin(uTime*2.+hash(g+3.)*40.)); }
  if(uStars>.01&&m>.999){ vec3 rx=normalize(cross(vec3(0.,1.,0.),uSun)), uy=cross(uSun,rx); vec2 q=vec2(dot(d,rx),dot(d,uy))/.027; float r2=dot(q,q); if(r2<1.){ float li=max(dot(vec3(q,sqrt(1.-r2)),vec3(.62,.2,.76)),0.); c=mix(c,vec3(.93,.96,1.)*(.012+li*.62)*(.3+texture2D(uNoise,q*.23+.41).r*1.15)*max(uDisk,.3),smoothstep(1.,.9,r2)*uStars); } }
  c+=uSunCol*uDisk*smoothstep(.99965,.99985,m)*18.*step(uStars,.01);
  if(d.y>.005){ vec2 p=d.xz/(d.y+.09)*.9+uCl; float n=cl(p); float th=mix(.72,.36,uCover); float a=smoothstep(th,th+.2,n)*smoothstep(.01,.16,d.y);
    float l=cl(p+uSun.xz*.32); float sh=clamp((n-l)*3.4+.55,0.,1.); vec3 cc=mix(uCloudD,uCloudL,sh); cc+=uSunCol*pow(m,10.)*.5*(1.-a*.7);
    if(uStorm>.05){ float big=texture2D(uNoise,p*.045+uCl*.4).r, low=texture2D(uNoise,p*.21-uCl*1.7).g; cc*=mix(1.,.38+big*.95+low*.28,uStorm); a=mix(a,1.,uStorm*.75*smoothstep(.0,.2,d.y)); } c=mix(c,cc,a*.93);
    if(uBolt.w>0.) c+=vec3(.62,.72,1.)*uBolt.w*(pow(max(dot(d,uBolt.xyz),0.),12.)*.75+.1)*(.1+n*n*2.2); }
  else c=mix(c,uHor*.8,smoothstep(.005,-.1,d.y));
  if(uHaze.x>0.){ float hz=1.-exp(-uHaze.x*exp(-max(cameraPosition.y,0.)*uHaze.y)/(uHaze.y*max(d.y,.004))); c=mix(c,uFogC,hz); }
  if(uBow>.01&&d.y>-.03){ float an=acos(clamp(dot(d,-uSun),-1.,1.))*57.2958; vec3 t1=(vec3(an)-vec3(42.1,41.1,40.2))/vec3(.75,.7,.7), t2=(vec3(an)-vec3(50.3,51.6,52.8))/vec3(1.,.9,.9); c+=(exp(-t1*t1)*.5+exp(-t2*t2)*.13+vec3(.05)*smoothstep(40.5,38.,an))*uBow*(uHor*.75+.1)*smoothstep(-.03,.06,d.y); }
  if(uBoost>1.5){ float q=dot(c,vec3(.3,.5,.2)); c=mix(vec3(q)*vec3(1.05,1.,.93),c,.48); } gl_FragColor=vec4(c*uBoost,1.); }`;
let sky, envScene, pmrem, envRT, envSky;
function makeSky() {
  const mat = () => new T.ShaderMaterial({ uniforms: { ...U, uFogC: { value: scene.fog.color }, uDisk: { value: 1 }, uBoost: { value: 1.25 } }, side: T.BackSide, depthWrite: false, depthTest: true, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }', fragmentShader: SKY_FRAG });
  sky = new T.Mesh(new T.SphereGeometry(100, 48, 32), mat()); sky.frustumCulled = false; sky.renderOrder = 900; scene.add(sky);
  // small scene that car paint, glass and puddles reflect
  envScene = new T.Scene(); envSky = new T.Mesh(sky.geometry, mat()); envSky.material.uniforms.uDisk.value = .1; envSky.material.uniforms.uBoost.value = 2.5; envSky.material.vertexShader = 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }'; envScene.add(envSky);
  const g = new T.CylinderGeometry(60, 60, 9, 64, 1, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, 3 + 5.5 * Math.abs(noise(i * .7, 3)));
  envRing = new T.Mesh(g, new T.MeshBasicMaterial({ side: T.BackSide, color: 0x223018, fog: false })); envScene.add(envRing);
  envGround = new T.Mesh(new T.CircleGeometry(70, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x30312c, fog: false })); envGround.position.y = -2; envScene.add(envGround);
  pmrem = new T.PMREMGenerator(renderer);
}
let envRing, envGround;

const KEYS = [ // hour, zenith, horizon, sun colour, sun power, glow, cloud light, cloud dark, sky light, exposure
  [0,    '#060b18', '#131f38', '#8fb0ff', .62, '#18253f', '#1b2536', '#0a0f19', .34, 1.7],
  [4.6,  '#0a1430', '#27304e', '#8fb0ff', .4,  '#3a3350', '#3a3f58', '#141a2a', .4,  1.6],
  [5.7,  '#27406f', '#e38f5e', '#ff9a55', 1.3, '#ff7a30', '#ffb08a', '#5b5670', .62, 1.3],
  [7,    '#2f64ab', '#f2c79a', '#ffc58a', 3.4, '#ffa050', '#fff0dc', '#94a0b8', .85, 1.08],
  [9.5,  '#2a68be', '#b5d4ee', '#ffeed6', 4.6, '#ffdca0', '#ffffff', '#a8b6c8', 1,   1],
  [13,   '#2563bd', '#a9cdec', '#fff6e8', 5,   '#ffe9c8', '#ffffff', '#a9b8ca', 1.05, .98],
  [16,   '#2b62b0', '#c6d3dc', '#ffe3b8', 4.7, '#ffcf8a', '#fff6e6', '#a3aec0', 1,   1],
  [17.6, '#33588f', '#f0b478', '#ffb066', 3.6, '#ff9540', '#ffdcb4', '#8c8699', .85, 1.1],
  [18.7, '#2a3a6c', '#f07c4a', '#ff7a3c', 1.7, '#ff5a22', '#ff9d78', '#54486a', .6,  1.3],
  [19.6, '#121c40', '#5a4468', '#9a8fd0', .5,  '#6a3a50', '#5a4a68', '#1e1e34', .42, 1.55],
  [21,   '#070c1a', '#16223f', '#8fb0ff', .62, '#1a2745', '#1e293c', '#0b111d', .34, 1.7],
  [24,   '#060b18', '#131f38', '#8fb0ff', .62, '#18253f', '#1b2536', '#0a0f19', .34, 1.7],
].map(k => k.map((v, i) => typeof v === 'string' ? new T.Color(v) : v));
// rain, snow falling 0-1. white: snow lying. haze: extra fog. dark: storm light. gloom: how much lamps are needed by day. flash: lightning
export const env = { hour: 9.4, rain: 0, wet: 0, snow: 0, white: 0, haze: 0, dark: 0, gloom: 0, flash: 0, bow: 0, murk: 0, cover: .42, exposure: 1, night: 0, sunDir: new T.Vector3(0, 1, 0), dayLen: 24 * 60, lightning: 0, city: 0 };
const c1 = new T.Color(), gray = new T.Color();
let envHour = -9, envWet = -9;
export function updateSky(force) {
  const h = env.hour = (env.hour + 24) % 24; let i = 0; while (KEYS[i + 1][0] < h) i++; const a = KEYS[i], b = KEYS[i + 1], t = (h - a[0]) / (b[0] - a[0]), mix = (k, o) => o.copy(a[k]).lerp(b[k], t), num = k => lerp(a[k], b[k], t);
  const day = h > 5.2 && h < 19.3, u = day ? (h - 5.2) / 14.1 : ((h + 24 - 19.3) % 24) / 9.9, el = Math.sin(u * Math.PI) * (day ? 1.02 : .8) + (day ? .035 : .25), az = lerp(-1.9, 1.9, u) + .35;
  env.sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el) * .9 + .1).normalize(); // sun crosses the south, as it does in Japan
  U.uSun.value.set([env.sunDir.x, env.sunDir.y, env.sunDir.z]);
  const dk = env.dark, g = clamp(Math.max(env.rain * .85, env.snow * .8, env.haze * 90, dk) + clamp((env.cover - .6) * 1.2, 0, .4), 0, 1); env.murk = clamp(Math.max(env.rain, env.snow, env.haze * 130), 0, 1); env.gloom = clamp(Math.max(dk * .95, env.rain * .5, env.haze * 70, env.snow * .4), 0, 1); env.night = 1 - smooth(5.1, 6.4, h) + smooth(18.5, 19.7, h); U.uNight.value = Math.max(env.night, smooth(.25, .75, env.gloom) * .6); U.uStars.value = env.night * (1 - g); U.uSno.value[0] = env.white;
  mix(1, U.uZen.value); mix(2, U.uHor.value); mix(5, U.uGlow.value).multiplyScalar(1 - g * .85); mix(6, U.uCloudL.value); mix(7, U.uCloudD.value);
  const lum = .2126 * U.uHor.value.r + .7152 * U.uHor.value.g + .0722 * U.uHor.value.b; const sh = (1 - dk * (.82 - .42 * env.night)) * (1 + env.snow * .14 * (1 - dk)); gray.setRGB(lum * .86 * sh, lum * .92 * sh * (1 + dk * .05), lum * sh * (1 - dk * .1)); U.uZen.value.lerp(c1.copy(gray).multiplyScalar(.62), g); U.uHor.value.lerp(gray, g); U.uCloudL.value.lerp(c1.copy(gray).multiplyScalar(.95), g * .9); U.uCloudD.value.lerp(c1.copy(gray).multiplyScalar(.5), g * .8);
  mix(3, sun.color); const pw = num(4) * (1 - g * .9); sun.intensity = pw;
  U.uSunCol.value.set([sun.color.r * pw * .3, sun.color.g * pw * .3, sun.color.b * pw * .3]); U.uCover.value = clamp(env.cover + env.rain * .5, 0, 1);
  scene.fog.color.copy(U.uHor.value).lerp(U.uZen.value, .22); const fs = c1.copy(U.uHor.value).lerp(U.uGlow.value, .55); U.uFogSun.value.set([fs.r, fs.g, fs.b]);
  const fk = lerp(.0065, .017, clamp(env.haze * 150, 0, 1) * (1 - env.snow)), hz = env.haze * Math.exp(Math.min(130, Math.max(0, camera.position.y)) * fk); U.uFogP.value.set([lerp(.00017, .00075, env.rain) * (1 + (1 - smooth(6, 9, h) + smooth(17, 19, h)) * .35) + hz, fk, .62 * (1 - g), 0]); U.uHaze.value.set([hz + env.rain * .0003, fk]); sky.material.uniforms.uDisk.value = 1 - env.snow;
  U.uRain.value = env.rain; U.uWet.value = env.wet; env.exposure = num(9) * (1 + g * .18) * (1 - env.white * .17 * (1 - env.night));
  const mood = env.rain + env.snow * .6 + env.white + env.haze * 110 + dk; if (force || Math.abs(h - envHour) > .12 || Math.abs(mood - envWet) > .12) { envHour = h; envWet = mood; envSky.material.uniforms.uBoost.value = lerp(2.5, 7, env.night); envGround.material.color.copy(U.uHor.value).multiplyScalar(.5).lerp(c1.set('#6a6654'), .35 * num(8)).lerp(c1.copy(U.uHor.value).multiplyScalar(.95), env.white * .85); envRing.material.color.copy(U.uHor.value).multiplyScalar(.3);
    const old = envRT; envRT = pmrem.fromScene(envScene, 0, .1, 200); scene.environment = envRT.texture; if (old) old.dispose(); }
  hemi.intensity = .5 * num(8) + env.night * (.45 + env.city * .7); hemi.color.copy(U.uZen.value).lerp(U.uHor.value, .8).lerp(c1.setRGB(.34, .42, .66), env.night * .8).lerp(c1.setRGB(1, .68, .5), env.night * env.city * .65); hemi.groundColor.copy(U.uHor.value).multiplyScalar(lerp(.35, .85, env.white)); if (env.flash > .01) { hemi.intensity += env.flash * 1.1; hemi.color.lerp(c1.setRGB(.72, .82, 1), Math.min(1, env.flash) * .8); }
}

// Move the shadow maps with the player, in whole texels so shadows never shimmer
const sx = new T.Vector3(), sy = new T.Vector3(), farAt = new T.Vector3(1e9, 0, 0), farSun = new T.Vector3(); let farDue = false, odd = 0;
export const farCast = []; // things that only cast into the far map: each is on => list of undo functions
export function setupSuns() {
  // once a shadow map is in use it stays in the materials (just left idle), because taking it out means preparing every material again
  const had = maps; maps = Math.max(maps, Q.sun.length); U.uRy.value[1] = Q.soft; U.uRy.value[2] = Q.sun.length; suns.forEach((l, i) => { const R = Q.sun[i], s = l.shadow, c = s.camera; l.visible = i < maps; if (!R) return; const n = i === 2 ? 2048 : Q.shadow; s.mapSize.set(n, n); if (s.map) { s.map.dispose(); s.map = null; } c.left = c.bottom = -R; c.right = c.top = R; c.near = 20; c.far = 20 + RANGE[i]; c.updateProjectionMatrix(); s.radius = 2 * R; s.autoUpdate = i === 0; s.needsUpdate = true;
    const tx = 2 * R / n; s.bias = i === 2 ? -4.5 / RANGE[2] : -(Q.sun.length > 1 ? .03 + tx * .5 : .28) / RANGE[i]; s.normalBias = i === 2 ? .8 : Math.max(.02, tx * .8); }); farAt.x = 1e9; return had > 0 && maps > had; // true: materials need preparing
}
let maps = 0;
function aim(l, i, x, y, z) { const R = Q.sun[i], px = 2 * R / l.shadow.mapSize.x, d = env.sunDir; sx.set(0, 1, 0).cross(d).normalize(); sy.copy(d).cross(sx); const p = sv.set(x, y, z), a = Math.round(p.dot(sx) / px) * px, b = Math.round(p.dot(sy) / px) * px, c = p.dot(d); l.target.position.copy(sx).multiplyScalar(a).addScaledVector(sy, b).addScaledVector(d, c); l.position.copy(l.target.position).addScaledVector(d, i === 2 ? 1500 : 320); l.target.updateMatrixWorld(); l.updateMatrixWorld(); }
const sv = new T.Vector3();
export function aimSun(cam, dir) {
  const h = Math.hypot(dir.x, dir.z) || 1, fx = dir.x / h, fz = dir.z / h, at = (i, k) => aim(suns[i], i, cam.x + fx * Q.sun[i] * k, cam.y, cam.z + fz * Q.sun[i] * k); at(0, Q.sun.length > 1 ? .72 : .78);
  if (Q.sun[1] && (odd = !odd)) { at(1, .74); suns[1].shadow.needsUpdate = true; } // the middle map every second frame
  if (Q.sun[2] && (farAt.distanceToSquared(sv.set(cam.x + fx * Q.sun[2] * .5, 0, cam.z + fz * Q.sun[2] * .5)) > 170 ** 2 || farSun.dot(env.sunDir) < .99996)) { farAt.copy(sv); farSun.copy(env.sunDir); aim(suns[2], 2, farAt.x, cam.y, farAt.z); farDue = suns[2].shadow.needsUpdate = true; }
}
// For the map: one wide shadow over the part of the island in view, R metres each way. R = 0 gives the game its own shadows back
export function aimMap(x, z, R) {
  if (R) for (const i of [0, 1]) if (Q.sun[i]) { aim(suns[i], i, 1e5, 0, 1e5); suns[i].shadow.needsUpdate = true; } // the two sharp maps have nothing to do up here
  if (!Q.sun[2]) return; const l = suns[2], s = l.shadow, c = s.camera, r = R || Q.sun[2], deep = R ? 9000 : RANGE[2];
  if (c.right !== r) { c.left = c.bottom = -r; c.right = c.top = r; c.far = 20 + deep; c.updateProjectionMatrix(); s.bias = -4.5 / deep; farAt.x = 1e9; }
  if (R && (Math.hypot(farAt.x - x, farAt.z - z) > R * .14 || farSun.dot(env.sunDir) < .99996)) { farAt.set(x, 0, z); farSun.copy(env.sunDir); l.target.position.copy(farAt); l.position.copy(farAt).addScaledVector(env.sunDir, 4500); l.target.updateMatrixWorld(); l.updateMatrixWorld(); farDue = s.needsUpdate = true; }
}
