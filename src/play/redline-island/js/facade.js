// Building fronts. One material draws them all: windows set back into the wall, rooms you can see into,
// shops with signs and goods, tiles, brick, stains and lights. Every pixel traces its own ray through the window
import * as T from 'three';
import { U, patch, live } from './gfx.js';

const JP = '"Yu Gothic","Hiragino Kaku Gothic ProN","Noto Sans JP",Meiryo,sans-serif';
// 32 shop signs, 512 x 128 each
export function shopSigns() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d'); g.textBaseline = 'middle';
  const S = [['ミナト珈琲', 'MINATO COFFEE', '#3b2417', '#f6e3c4', '#c98a3c'], ['龍ラーメン', 'RYU RAMEN', '#b3161b', '#fff2d6', '#ffcf3f'], ['TSUKI MART', 'いつでも 24h', '#f7f8f8', '#0f6fb8', '#18a66a'], ['花の店', 'HANA FLOWERS', '#f4eef0', '#a02a5e', '#4c9a4a'], ['カゼスポーツ', 'KAZE SPORTS', '#0d2c5c', '#ffffff', '#ff6a1f'], ['本の森', 'BOOK FOREST', '#f3efe4', '#27503a', '#27503a'], ['さくら薬局', 'PHARMACY', '#ffffff', '#c22b56', '#ef86a6'], ['居酒屋 とり吉', 'TORIKICHI', '#1d1511', '#ffb64a', '#c8321e'],
    ['NEKO GAMES', 'ゲームセンター', '#2a1150', '#ffe14d', '#ff4fa8'], ['すし うみ', 'SUSHI UMI', '#0e3b4a', '#f3f7f2', '#e2542f'], ['ホシ電気', 'HOSHI ELECTRIC', '#ffd400', '#c21818', '#111111'], ['カラオケ 歌', 'KARAOKE UTA', '#e3227a', '#ffffff', '#ffe14d'], ['パン工房 こむぎ', 'KOMUGI BAKERY', '#f2e2c4', '#7a431c', '#d98a35'], ['古着 モダ', 'MODA VINTAGE', '#20262b', '#e9e4d6', '#d6533a'], ['まる自転車', 'MARU CYCLE', '#e9efe9', '#12633f', '#12633f'], ['メガネの光', 'HIKARI OPTIC', '#f5f7f9', '#1c3f8c', '#e33b2e'],
    ['美容室 リン', 'SALON RIN', '#e8e2da', '#4a3a38', '#b98f6a'], ['酒蔵 天空', 'TENKU SAKE', '#efe8d6', '#1f1a17', '#a8231c'], ['焼肉 太陽', 'YAKINIKU TAIYO', '#111111', '#ff5a2a', '#ffcf3f'], ['ドラッグ ヒカリ', 'DRUG HIKARI', '#ffde1a', '#d3202a', '#1b51a8'], ['カレー 象', 'ELEPHANT CURRY', '#8a4a12', '#ffe9b0', '#f2b632'], ['時計 トキ', 'TOKI WATCHES', '#14161a', '#d9c08a', '#d9c08a'], ['楽器 ひびき', 'HIBIKI MUSIC', '#5a1622', '#f7ead8', '#e0a63c'], ['旅行 タビ', 'TABI TRAVEL', '#0f8fb8', '#ffffff', '#ffd34d'],
    ['そば処 山', 'YAMA SOBA', '#2f3a2c', '#f1ead6', '#a8b35a'], ['おもちゃ箱', 'TOY BOX', '#ff7a1a', '#ffffff', '#1f6fd0'], ['KAZE FUEL', 'ガソリン', '#101522', '#59d7ff', '#e8232f'], ['喫茶 月', 'CAFE TSUKI', '#22304a', '#f4e7c2', '#f4e7c2'], ['スーパー マル', 'SUPER MARU', '#1d8a48', '#ffffff', '#ffd400'], ['花火 タロウ', 'TARO FIREWORKS', '#1c0d2c', '#ffd34d', '#ff5fa2'], ['レコード 音', 'OTO RECORDS', '#d9d3c6', '#191919', '#d6303a'], ['タイヤ ツバサ', 'TSUBASA TYRES', '#ff8a1f', '#161616', '#161616']];
  S.forEach(([a, b, bg, fg, ac], i) => { const x = i % 4 * 512, y = Math.floor(i / 4) * 128; g.save(); g.beginPath(); g.rect(x, y, 512, 128); g.clip(); g.fillStyle = bg; g.fillRect(x, y, 512, 128); g.fillStyle = ac;
    if (i % 4 === 0) { g.fillRect(x, y + 106, 512, 9); g.fillRect(x, y + 118, 512, 4); } else if (i % 4 === 1) { g.beginPath(); g.arc(x + 64, y + 64, 40, 0, 7); g.fill(); g.fillStyle = bg; g.font = `900 46px ${JP}`; g.textAlign = 'center'; g.fillText([...a][0], x + 64, y + 66); } else if (i % 4 === 2) { g.fillRect(x, y, 512, 14); g.fillRect(x, y + 114, 512, 14); } else { g.fillRect(x, y, 22, 128); g.fillRect(x + 490, y, 22, 128); }
    const L = i % 4 === 1 ? 120 : 34, W = 512 - L - 34; g.fillStyle = fg; g.textAlign = 'left'; g.font = `900 58px ${JP}`; const w = g.measureText(a).width, s = Math.min(1, W / w); g.save(); g.translate(x + L + (W - w * s) / 2, y + 52); g.scale(s, 1); g.fillText(a, 0, 0); g.restore(); g.font = '700 23px Arial,sans-serif'; g.textAlign = 'center'; g.globalAlpha = .85; g.fillText(b.split('').join(' '), x + L + W / 2, y + 95, W); g.restore(); });
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}

const HEAD = `
flat varying vec4 vB; varying vec2 vU; varying vec3 vWp, vNw; uniform float uNight,uWet; uniform vec3 uHor,uZen,uSun,uSunCol; uniform sampler2D uNoise,tSh;
float gW,gOcc,gMet,gRo,gF0; vec3 gE,gN,gTint;
float h1(float n){ return fract(sin(n*12.9898)*43758.5453); } float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
vec3 hue(float h){ return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.); }
// what you see through a window. r = where the ray enters the room, d = its direction (z goes in), sz = room size, id = which room
vec3 room(vec2 r, vec3 d, vec3 sz, float id, float lit, float shop, vec3 lamp){
  vec3 iv=1./(abs(d)+1e-4), t3=vec3((d.x>0.?sz.x-r.x:r.x)*iv.x,(d.y>0.?sz.y-r.y:r.y)*iv.y,sz.z*iv.z); float t=min(t3.x,min(t3.y,t3.z)); vec3 h=vec3(r,0.)+d*t, c; float e=0., a=h1(id*3.71), b=h1(id*7.13+.3);
  vec3 wal=mix(vec3(.74,.69,.6),mix(vec3(.6,.66,.7),vec3(.72,.55,.45),step(.7,b)),a);
  if(t>=t3.y-1e-4&&t<=t3.y+1e-4){ if(d.y>0.){ c=vec3(.82); vec2 g=fract(h.xz/vec2(1.9,1.6)); float p=step(.22,g.x)*step(g.x,.78)*step(.36,g.y)*step(g.y,.64); e=p*lit*3.; } else c=mix(vec3(.3,.2,.12),vec3(.42,.41,.39),step(.45,b))*(.8+.25*step(.5,fract(h.x*1.6))*step(.5,fract(h.z*1.6))); }
  else { bool back=t>=t3.z-1e-4; float w=back?h.x:h.z+3.; c=back?wal:wal*.8;
    if(shop>2.5){ vec2 f=fract(vec2(w/1.7,h.y/1.35)); float fr=step(.2,f.x)*step(f.x,.8)*step(.22,f.y)*step(f.y,.86)*step(1.35,h.y); c=mix(mix(vec3(.34,.2,.11),vec3(.62,.55,.44),step(1.05,h.y)),mix(vec3(.2,.12,.07),hue(h1(floor(w/1.7)+id)*3.)*.3+.35,step(.24,f.x)*step(f.x,.76)*step(.27,f.y)*step(f.y,.81)),fr); }
    else if(shop>1.5){ float cl=floor(w/.13), k=h1(cl+id); float hg=step(.95+.35*h1(floor(w/1.3)+id),h.y)*step(h.y,1.95)*step(.18,fract(w/1.3)); c=mix(vec3(.8,.78,.74),mix(vec3(.12,.13,.16),mix(vec3(.75,.7,.62),hue(k*3.+a)*.4+.2,step(.6,k)),step(.3,k)),hg); if(abs(h.y-1.97)<.02) c=vec3(.15); }
    else if(shop>.5){ vec2 s=vec2(.085+.1*h1(floor(h.y/.46)*1.7+id+floor(w/1.4)),.46), g=vec2(w,h.y)/s, q=floor(g), f=fract(g); float k=h2(q+id), k2=h2(floor(q/vec2(4.,1.))+id); vec3 goods=mix(mix(vec3(.75,.72,.66),vec3(.22,.2,.19),step(.6,k)),hue(k2*5.+a)*.75+.1,.45)*(.4+.6*h2(q*1.7+id)); c=mix(c,mix(vec3(.1,.09,.08),goods,step(.1,f.x)*step(.1,f.y)*step(f.y,.4+.45*h2(floor(q/vec2(3.,1.))+3.1))),step(h.y,2.3)*step(.04,fract(w/1.4))); }
    else if(back){ vec2 g=vec2(h.x/1.5,h.y/1.); vec2 f=fract(g); float k=h2(floor(g)+id); if(k>.55) c=mix(c,mix(vec3(.2,.13,.08),hue(k*9.)*.45+.12,step(.12,f.x)*step(f.x,.88)*step(.16,f.y)),step(.08,f.x)*step(f.x,.92)*step(.1,f.y)*step(f.y,.8)*step(h.y,2.4)); } }
  // furniture and people: flat shapes standing part way in
  for(int i=0;i<2;i++){ float zf=sz.z*(i==0?.24+.12*a:.55+.12*b); float tf=zf*iv.z; if(tf>=t) continue; vec2 f=r+d.xy*tf; float cx=floor(f.x/.8), k=h1(cx+id*11.3+float(i)*5.), fx=fract(f.x/.8)-.5; float hh=k<.3?0.:shop>.5&&shop<2.5?.95+.35*h1(k*31.):.74; float in1=step(f.y,hh); if(shop<.5&&k>.62&&i==1) in1=max(in1,step(abs(fx),.26)*step(f.y,1.18)*step(.8,f.y)); if(shop>2.5&&i==0&&f.y>1.75&&f.y<2.05&&abs(fx)<.14&&k>.45){ in1=1.; } vec3 fc=shop>2.5&&f.y>1.7?vec3(2.6,1.7,.9):shop>.5&&shop<2.5?mix(vec3(.14,.12,.1),mix(vec3(.6,.57,.5),hue(h2(floor(f/vec2(.16,.22))+id)),.3)*.55,step(.2,f.y)*step(.25,fract(f.y/.35))):mix(vec3(.25,.16,.09),vec3(.12,.13,.15),step(.8,f.y));
    if(k>.86){ vec2 q=vec2(fx*.8,f.y); float man=max(step(length((q-vec2(0.,1.57))*vec2(1.,.85)),.12),step(abs(q.x),.21-.05*smoothstep(1.2,1.42,q.y))*step(q.y,1.42)); if(man>.5&&in1<.5){ in1=1.; fc=q.y>1.46?vec3(.5,.34,.25):q.y>.8?hue(k*40.)*.35+.12:vec3(.07,.08,.12); } }
    if(in1>.5){ c=fc; h=vec3(f,zf); t=tf; e=0.; } }
  vec3 day=(uHor*.42+uZen*.25+uSunCol*.1)*exp(-h.z*.5)*(1.-uNight); float cor=.62+.38*smoothstep(0.,.7,min(min(h.x,sz.x-h.x),min(h.y+.15,sz.y-h.y))); return (c*(day+lamp*lit*(.42+.5*smoothstep(0.,sz.y,h.y)))+lamp*e)*cor; }
// fine wall finish: 1 small tiles, 2 brick, 3 big panels, 4 boards, 5 plaster. Returns shade and tilts the surface at the joints
float finish(float k, vec2 u, vec3 Tn, float far){ if(k>4.5) return .92+.16*texture2D(uNoise,u*.9).b; vec2 s=k<1.5?vec2(.24,.075):k<2.5?vec2(.25,.085):k<3.5?vec2(1.6,1.1):vec2(3.4,.17); vec2 q=u/s; if(k>1.5&&k<2.5) q.x+=.5*mod(floor(q.y),2.); vec2 id=floor(q), f=fract(q), m=(k<2.5?vec2(.012,.012):vec2(.02,.02))/s; vec2 fw=fwidth(q); float fd=(1.-smoothstep(.3,1.,max(fw.x,fw.y)))*(1.-far); float jo=max(smoothstep(m.x+fw.x*.6,m.x*.4,min(f.x,1.-f.x)),smoothstep(m.y+fw.y*.6,m.y*.4,min(f.y,1.-f.y))); vec2 bv=(smoothstep(m*3.,m,f)-smoothstep(m*3.,m,1.-f)); gN=normalize(gN-(Tn*bv.x+vec3(0.,bv.y,0.))*.16*fd); float r=h2(id+k); return mix(1.,mix(k<2.5?.74+.46*r:.93+.12*r,k<2.5?.62:.42,jo),fd); }
void facade(inout vec3 col){
  gW=0.; gOcc=1.; gMet=0.; gRo=-1.; gF0=.05; gE=vec3(0.); gN=normalize(vNw); gTint=vec3(1.); vec2 u=vU; float ty=floor(vB.x+.5), sd=abs(vB.y), H=vB.z, L=vB.w; vec3 V=vWp-cameraPosition; float D=length(V); V/=D; float n=texture2D(uNoise,u*.0211+sd).r, n2=texture2D(uNoise,u*.13+sd*.7).g;
  if(gN.y>.5){ float g=texture2D(uNoise,u*.4).b; col=mix(vec3(.24,.25,.25),vec3(.33,.32,.3),n)*(.7+g*.45); gRo=.95; return; }
  vec3 Tn=normalize(cross(vec3(0.,1.,0.),gN)), vt=vec3(dot(V,Tn),V.y,dot(V,gN)), st=vec3(dot(uSun,Tn),uSun.y,dot(uSun,gN)); vec2 sl=vt.xy/max(-vt.z,.03); vec2 sh=st.xy/max(st.z,.04); vec3 rd=normalize(vec3(vt.xy,max(-vt.z,.02))); float far=smoothstep(95.,190.,D);
  float streak=texture2D(uNoise,vec2(u.x*.55+sd,u.y*.018)).g; vec3 lampW=mix(vec3(1.,.7,.4),vec3(.86,.93,1.),step(.58,h1(sd*3.3)));
  if(ty>4.5&&ty<5.5){ // sheds: ribbed steel, a high strip of windows and big doors
    float ri=abs(fract(u.x/.32)-.5)*2., fw=smoothstep(.5,.1,fwidth(u.x/.32)); gN=normalize(gN+Tn*(step(.35,ri)*step(ri,.65))*(fract(u.x/.32)<.5?-1.:1.)*.8*fw); col*=mix(.92,.8+.25*step(.5,ri),fw)*(.72+n*.5); col=mix(col,vec3(.26,.14,.08),smoothstep(.62,.8,streak)*.5*smoothstep(H,0.,u.y)); gRo=.5; gMet=.35;
    float dx=abs(mod(u.x,14.)-7.); if(u.y<5.6&&dx<2.6){ col=vec3(.35,.37,.38)*(.7+.35*step(.18,fract(u.y/.28))); if(dx>2.45||u.y>5.45) col=vec3(.8,.6,.1)*.6; } else if(u.y>H-2.6&&u.y<H-1.){ gW=step(.05,fract(u.x/1.4)); if(gW>.5){ col=vec3(.03); gE=lampW*.35*uNight*step(.35,h1(floor(u.x/1.4)+sd)); } } return; }
  float base=vB.y<0.?0.:4.3; vec3 wall=col; col*=.84+n*.32; bool hou=ty>5.5; float fk=hou?(h1(sd*2.7)<.5?4.:5.):ty<1.5?1.:ty<2.5?3.:ty<3.5?1.:2.;
  if(u.y<base){ // shop floor
    float k=max(1.,floor(L/5.4+.5)), bw=L/k, id=floor(u.x/bw), sid=id+sd*37.; vec2 p=vec2(u.x-id*bw,u.y); float r=h1(sid), r2=h1(sid*1.9+4.); vec3 pil=mix(col*.8,vec3(.1,.1,.11),step(.45,h1(sd*5.7))); col=pil*finish(3.,u,Tn,far);
    vec2 po=p-sl*.14; vec2 lo=vec2(.12,3.12), hi=vec2(bw-.12,4.06); // the sign stands proud of the wall
    if(all(greaterThan(po,lo))&&all(lessThan(po,hi))){ float si=floor(r2*31.99); float ar=(hi.x-lo.x)/(hi.y-lo.y)/4.; vec2 q=(po-lo)/(hi-lo); q.x=(q.x-.5)*ar+.5; vec2 cq=clamp(q,vec2(.006,.03),vec2(.994,.97)); vec3 s=texture2D(tSh,vec2((mod(si,4.)+cq.x)/4.,1.-(floor(si/4.)+1.-cq.y)/8.)).rgb; col=s*.92; gE=s*uNight*1.25; gRo=.35; vec2 ed=min(po-lo,hi-po); if(min(ed.x,ed.y)<.035){ col=vec3(.3); gE*=0.; } return; }
    if(all(greaterThan(p,lo))&&all(lessThan(p,hi))){ col=vec3(.12); return; } if(p.y>2.98) col*=.7+.3*smoothstep(2.98,3.12,p.y)*0.;
    if(r<.13){ if(p.x>.3&&p.x<bw-.3&&p.y<2.95){ float w=fract(p.y/.11); col=mix(vec3(.42,.44,.45),vec3(.5,.47,.4),r2)*(.72+n2*.4); gN=normalize(gN+vec3(0.,(w-.5)*.9*smoothstep(.5,.1,fwidth(p.y/.11)),0.)); gRo=.45; gMet=.4; } return; } // shutter down
    float de=.32, ri=step(.6,r)*.5; vec2 a=vec2(.28,.1), b=vec2(bw-.28,2.95); bool in0=p.x>a.x&&p.x<b.x&&p.y>a.y&&p.y<b.y; if(!in0){ if(p.y<.1) col=vec3(.12); return; }
    vec2 q=p+sl*de; if(q.x<a.x||q.x>b.x||q.y<a.y||q.y>b.y){ bool sd0=q.x<a.x||q.x>b.x; gN=sd0?(q.x<a.x?Tn:-Tn):vec3(0.,q.y<a.y?1.:-1.,0.); col=pil*(q.y>b.y?.45:.7); gOcc=.5; return; }
    vec2 so=q+sh*de; gOcc=step(a.x,so.x)*step(so.x,b.x)*step(so.y,b.y); if(q.y<a.y+ri){ col=mix(vec3(.16,.09,.06),vec3(.3,.31,.32),r2)*(.8+.3*n2); return; }
    float dp=floor(clamp((q.x-a.x)/(b.x-a.x),0.,.999)*4.), fx=fract((q.x-a.x)/(b.x-a.x)*4.)*(b.x-a.x)/4., pw=(b.x-a.x)/4.; if(min(fx,pw-fx)<.03||q.y>b.y-.06||q.y<a.y+ri+.05||abs(q.y-2.32)<.025){ col=mix(vec3(.05),vec3(.55,.56,.57),step(.5,h1(sid*2.3))); gRo=.35; gMet=.7; return; }
    if(dp==floor(1.+r2*2.)&&abs(fx-pw*.84)<.018&&abs(q.y-1.05)<.35){ col=vec3(.7); gMet=.9; gRo=.25; return; }
    gW=1.; gF0=.05; float lit=mix(.95,1.5,uNight)*(r<.22?mix(.12,.2,uNight):1.); vec3 lc=mix(vec3(1.,.76,.48),vec3(.9,.96,1.),step(.5,r2)); gE=far<1.?room(vec2(q.x,q.y),rd,vec3(bw,3.25,6.5),sid,lit*.62,r<.5?1.:r<.72?2.:3.,lc):lc*lit*.22; if(far>0.) gE=mix(gE,lc*lit*.22,far);
    if(r2>.55&&q.y>1.2&&q.y<1.75&&far<1.){ vec2 c=floor(vec2(q.x/.42,1.)); float k3=h2(c+sid); if(k3>.62&&fract(q.x/.42)>.1){ gE=mix(gE,(hue(k3*5.)*.5+.4)*(uHor*.3*(1.-uNight)+lc*.25*uNight),.9); gW=.6; } } return; } // posters on the glass
  // upper floors: every wall holds a whole number of windows
  vec2 c0=hou?vec2(2.7,2.75):ty<.5?vec2(1.55,3.7):ty<1.5?vec2(2.9,3.3):ty<2.5?vec2(3.2,3.4):ty<3.5?vec2(3.7,3.):vec2(2.5,3.5); float top=H-base; vec2 cn=max(vec2(1.),floor(vec2(L,top)/c0+.5)), cs=vec2(L,top)/cn; vec2 g=vec2(u.x,u.y-base)/cs, id=floor(g), p=(g-id)*cs; float cid=h2(id+sd*17.3), rid=h2(vec2(floor(id.x*.5),id.y)+sd*9.1);
  vec2 a,b; float de; if(ty<.5){ a=vec2(.03,.92); b=vec2(cs.x-.03,cs.y-.04); de=.07; } else if(ty<1.5){ a=vec2(cs.x*.5-.86,.95); b=vec2(cs.x*.5+.86,2.6); de=.2; } else if(ty<2.5){ a=vec2(.05,1.); b=vec2(cs.x-.05,2.75); de=.15; } else if(ty<3.5){ a=vec2(.42,.1); b=vec2(cs.x-.42,2.2); de=.12; } else if(hou){ float k=h2(id+sd*3.1); bool low=k>.62&&id.y<.5; a=vec2(cs.x*.5-(low?.95:.8),low?.16:k<.18?1.35:.9); b=vec2(cs.x*.5+(low?.95:.8),low?2.1:2.05); if(k<.18){ a.x=cs.x*.5-.45; b.x=cs.x*.5+.45; } de=.1; } else { a=vec2(.5,.42); b=vec2(cs.x-.5,cs.y-.42); de=.3; }
  vec2 fw=fwidth(g); float mip=smoothstep(.28,.85,max(fw.x,fw.y)), cov=(b.x-a.x)*(b.y-a.y)/(cs.x*cs.y);
  if(ty<.5){ // glass towers: thin fins stand out between the panes and catch the light
    float fo=u.x-sl.x*.17; if(far<1.&&mip<.5&&floor(fo/cs.x)!=floor(u.x/cs.x)&&abs(sl.x)>.02){ col=vec3(.5,.53,.56)*.8; gN=Tn*sign(-vt.x); gMet=.6; gRo=.35; return; }
    if(p.y<a.y){ col=mix(vec3(.05,.08,.1),wall*.5,.35); gRo=.12; gMet=.35; gW=0.; gF0=.05; if(p.y<.05||abs(p.y-a.y)<.05){ col=vec3(.42,.45,.47); gMet=.6; gRo=.35; } return; } }
  else { float dirt=smoothstep(.45,.8,streak)*smoothstep(.0,.9,1.-abs(fract(g.x)-.5)*1.2); col*=finish(fk,u,Tn,far); col*=1.-.24*dirt; col*=mix(.82,1.,smoothstep(base,base+3.,u.y)); if(ty>1.5&&ty<2.5){ if(p.y<.14||p.y>cs.y-.05) col*=.6; col*=mix(1.,1.1,step(p.y,.9)); } if(p.y<.1&&ty<1.5) col*=.72; }
  bool in0=p.x>a.x&&p.x<b.x&&p.y>a.y&&p.y<b.y; if(!in0){ if(ty>.5&&p.x>a.x-.07&&p.x<b.x+.07&&p.y>a.y-.09&&p.y<a.y&&ty!=3.){ col=vec3(.52,.51,.48)*(.8+.3*n2); gN=normalize(gN+vec3(0.,.5,0.)); } else if(p.y<a.y-.09&&p.y>a.y-.7&&p.x>a.x&&p.x<b.x) col*=1.-.2*smoothstep(.35,.7,texture2D(uNoise,vec2(u.x*.9,sd)).b)*smoothstep(a.y-.7,a.y,p.y); if(mip>0.){ col=mix(col,vec3(.05,.06,.07)+uHor*.05,mip*cov); gE=lampW*uNight*.12*mip*cov; } return; }
  vec2 q=p+sl*de; if((q.x<a.x||q.x>b.x||q.y<a.y||q.y>b.y)&&mip<.6){ bool sx=q.x<a.x||q.x>b.x; gN=sx?(q.x<a.x?Tn:-Tn):vec3(0.,q.y<a.y?1.:-1.,0.); vec2 qe=clamp(q,a,b); col=wall*(q.y>b.y?.42:sx?.68:.85); if(ty<.5) col=vec3(.2); vec2 so=p+sl*de*.5+sh*de*.5; gOcc=q.y>b.y?0.:step(a.x,so.x)*step(so.x,b.x)*step(so.y,b.y); return; }
  q=clamp(q,a,b); vec2 so=q+sh*de; gOcc=step(a.x,so.x)*step(so.x,b.x)*step(so.y,b.y); float fr=ty<.5?.0:.055; vec2 e=min(q-a,b-q); float mu=ty<.5?9.:ty<1.5||ty>2.5&&ty<3.5||hou?abs(q.x-(a.x+b.x)*.5):ty<2.5?abs(mod(q.x-a.x,(b.x-a.x)*.5)-0.):min(abs(q.x-(a.x+b.x)*.5),abs(q.y-(b.y-.75)));
  if((min(e.x,e.y)<fr||mu<.028)&&mip<.6){ col=mix(vec3(.62,.63,.62),vec3(.07,.075,.08),step(hou?.7:.42,h1(sd*7.7))); gRo=.4; gMet=.5; return; }
  // glass, and the room behind it
  gW=1.; bool tw=ty<.5; gF0=tw?.2:.07; gTint=tw?mix(vec3(.75,.9,1.),mix(vec3(1.,.93,.82),vec3(.82,1.,.95),h1(sd*2.9)),.5):vec3(1.); gN=normalize(gN+(vec3(h1(cid*91.),h1(cid*57.),h1(cid*23.))-.5)*(tw?.012:.02)); gRo=.03;
  float day=1.-uNight; bool flat_=hou||ty>2.5&&ty<3.5||ty>.5&&ty<1.5&&h1(sd*4.1)>.5; float on=flat_?step(.58,cid)*uNight:step(mix(.42,.6,uNight),rid); float lit=on*(flat_?.75:.85)*mix(.5,1.,uNight); vec3 lc=flat_?mix(vec3(1.,.68,.36),vec3(1.,.86,.66),h1(cid*13.)):mix(vec3(.88,.95,1.),vec3(1.,.9,.74),step(.6,h1(rid*7.)));
  float nr=tw?4.:1.; float rx=mod(id.x,nr)*cs.x+q.x; vec3 sz=vec3(cs.x*nr,cs.y-.35,tw?8.:4.6); float rm=tw?h2(vec2(floor(id.x/nr),id.y)+sd):cid; if(tw){ on=step(mix(.35,.55,uNight),rm); lit=on*.8*mix(.55,1.,uNight); }
  vec3 av=(uHor*.05*day+lc*lit*.2)*mix(vec3(1.),gTint,.6); if(far<1.&&mip<.9){ gE=room(vec2(rx,q.y),rd,sz,rm*97.+sd,lit,0.,lc)*(tw?.6:.85)*gTint;
    float cu=h1(cid*71.+sd); vec2 w=(q-a)/(b-a); vec3 cloth=mix(vec3(.82,.79,.72),mix(vec3(.5,.55,.6),vec3(.62,.4,.34),step(.6,h1(cid*19.))),step(.5,cu)); vec3 cl=cloth*(uHor*.24*day+uSunCol*.18*day*max(st.z,0.)*gOcc+lc*lit*.5);
    if(!tw){ if(cu<.4){ float op=.12+.3*h1(cid*5.); if(min(w.x,1.-w.x)<op) gE=cl*(.72+.3*sin(q.x*52.)); } else if(cu<.68){ float dn=h1(cid*3.3); if(w.y>dn) gE=cl*(.66+.34*step(.35,fract(q.y/.065))*smoothstep(.6,.2,fwidth(q.y/.065))+.1); } }
    else if(cu<.35&&w.y>h1(cid*3.3)*.8) gE=mix(gE,cl*.8,.85); gE=mix(gE,av,max(far,smoothstep(.6,.9,mip))); } else gE=av;
  col=mix(vec3(.02),wall,0.); if(mip>0.) { gW=mix(1.,cov,mip); col=wall*mip*(1.-cov)*.8; } }`;

export function buildingMaterial() {
  const m = patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: .84 }), { key: 'build2', uniforms: { uNight: U.uNight, uNoise: U.uNoise, uWet: U.uWet, uHor: U.uHor, uZen: U.uZen, uSunCol: U.uSunCol, uSun: U.uSun, tSh: { value: shopSigns() } },
    vHead: 'attribute vec4 bp; flat varying vec4 vB; varying vec2 vU; varying vec3 vWp, vNw;', vPos: 'vB=bp; vU=uv; vWp=position; vNw=normal;', fHead: HEAD,
    fColor: 'facade(diffuseColor.rgb);', fRough: 'if(gRo>=0.) roughnessFactor=gRo; if(gW>.5) roughnessFactor=mix(.3,.035,gW);', fMetal: 'metalnessFactor=gMet;', fNorm: 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);',
    fEmit: 'totalEmissiveRadiance+=gE+(gW>.5?vec3(0.):diffuseColor.rgb)*uNight*(vec3(1.,.62,.4)*exp(-max(vU.y,0.)*.09)*.32+vec3(.1,.13,.24)*.35)*step(gN.y,.5);', fEnd: 'if(gW>.9) gl_FragColor.a=3.7;',
    also: s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nif(gW>.5){ material.diffuseColor*=1.-gW; material.specularColor=gF0*gTint; }').replace('#include <lights_fragment_begin>', T.ShaderChunk.lights_fragment_begin.replace('sunShadow() : 1.0;\n  #endif', 'sunShadow() : 1.0;\n  #endif\n  directLight.color*=gOcc;'))
      .replace('#include <fog_pars_fragment>', T.ShaderChunk.fog_pars_fragment.replace('uniform vec3 uSun;', '')); } });
  return live(m, 1.35);
}
