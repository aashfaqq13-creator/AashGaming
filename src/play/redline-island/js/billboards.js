// Billboards beside the roads and on the city's roofs. The posters and the places are listed in map.js
import * as T from 'three';
import { POSTERS, BILLBOARDS } from './map.js';
import { Q, U, patch } from './gfx.js';
import { land } from './world.js';
import { trees, treesNear, dropTree } from './flora.js';
import { roofs } from './city.js';

/* ---------- all posters on one sheet, so every billboard is drawn together ---------- */
const names = Object.keys(POSTERS), COLS = 2, ROWS = Math.ceil(names.length / COLS); let sheet;
const cell = n => { const i = Math.max(0, names.indexOf(n)), a = i % COLS, b = Math.floor(i / COLS), e = .004; return [(a + e) / COLS, 1 - (b + 1 - e) / ROWS, (a + 1 - e) / COLS, 1 - (b + e) / ROWS]; };
export async function loadPosters() {
  const w = Q.name === 'low' ? 512 : 1024, h = w / 2, c = document.createElement('canvas'); c.width = w * COLS; c.height = h * ROWS; const g = c.getContext('2d');
  sheet = new T.CanvasTexture(c); sheet.colorSpace = T.SRGBColorSpace; sheet.anisotropy = Math.max(4, Q.aniso);
  await Promise.all(names.map(async (n, i) => { const x = i % COLS * w, y = Math.floor(i / COLS) * h, im = new Image(); im.src = POSTERS[n];
    try { await Promise.race([im.decode(), new Promise((_, no) => setTimeout(no, 9000))]); const k = Math.max(w / im.width, h / im.height), sw = w / k, sh = h / k; g.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, x, y, w, h); }
    catch { g.fillStyle = '#e8232f'; g.fillRect(x, y, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `italic 900 ${h * .24}px "Arial Black",Arial,sans-serif`; g.fillText('REDLINE ISLAND', x + w / 2, y + h / 2, w * .86); } })); // no picture: the festival's name instead
  sheet.needsUpdate = true;
}
// Printed paper: faint joints between the sheets, rain streaks, and after dark the four lamps below shining up
export const posterMaterial = () => patch(new T.MeshStandardMaterial({ map: sheet, vertexColors: true, roughness: .62 }), { key: 'poster', uniforms: { uNight: U.uNight, uWet: U.uWet, uNoise: U.uNoise }, vHead: 'varying vec2 vU; varying vec3 vPw;', vPos: 'vU=uv; vPw=position;', fHead: 'varying vec2 vU; varying vec3 vPw; uniform sampler2D uNoise; uniform float uNight,uWet; float gLit;',
  fColor: `{ vec2 q=fract(vU*vec2(${COLS}.,${ROWS}.)); float n=texture2D(uNoise,vec2((vPw.x+vPw.z)*.35,vPw.y*.03)).g, j=abs(fract(q.x*4.+.5)-.5); diffuseColor.rgb*=(.9+.16*n)*mix(1.,.8,smoothstep(.006,.002,j)*smoothstep(.02,.006,fwidth(q.x)*4.)*step(.01,q.x)*step(q.x,.99)); diffuseColor.rgb*=mix(1.,.8,uWet);
    float l=0.; for(int i=0;i<4;i++){ float d=(q.x-.125-.25*float(i))*2.; l+=exp(-d*d*mix(26.,5.,q.y))*mix(1.,.42,q.y); } gLit=(.34+.62*l)*smoothstep(0.,.03,q.y+.02); }`,
  fRough: 'roughnessFactor=mix(.62,.3,uWet);', fEmit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.95,.86)*gLit*.92*uNight;' });

/* ---------- the billboards ---------- */
export function billboards({ B, addCircle }) {
  const near = [], S = B.steel, D = '#23282d', G = '#8a9298';
  BILLBOARDS.forEach((q, n) => {
    const ry = q.face * Math.PI / 180, c = Math.cos(ry), s = Math.sin(ry), W = q.wide || 12, H = W / 2, roof = q.roof && roofs.slice().sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z))[0], x = q.x, z = q.z;
    const P = (u, v, h) => [x + u * c + v * s, h, z - u * s + v * c], at = (u, v) => { const p = P(u, v, 0); return [p[0], p[2]]; }, box = (b, u, v, y, w, h, d, col, o) => { const p = at(u, v); b.box(p[0], y, p[1], w, h, d, ry, col, o); };
    const floor = (u, v) => roof ? roof.top : land(...at(u, v)), y = floor(0, 0) + (q.up ?? (roof ? 3.7 : 4.6)), top = y + H;
    // no trees through the panel, and none right in front of a picture
    if (!roof) { const cut = (v, R) => { for (const t of treesNear(...at(0, v), R, near)) if (!v || trees.k[t] !== 8) dropTree(t); }; cut(0, W * .66); for (const k of q.back ? [1, -1] : [1]) for (let v = 8; v < 42; v += 6) cut(k * v, (W / 2 + 5) * (1 - v / 90)); }
    // posts: two steel beams, or one thick tube beside the big roads
    if (roof) for (const u of [-W * .42, -W * .14, W * .14, W * .42]) { const f = floor(u, 0); box(S, u, 0, f, .18, top - f - .4, .18, G); S.beam(P(u, 0, y + H * .62), P(u, -2.6, f + .1), .13, G); S.beam(P(u, 0, f + 1.2), P(u, -2.6, f + .1), .1, G); }
    else if (q.one) { const p = at(0, 0), f = floor(0, 0); B.paint.box(p[0], f - 1, p[1], 2, 1.25, 2, ry, '#a29d92'); S.cyl(p[0], f - .5, p[1], .5, .44, y - f + .6, G, 16); box(S, 0, 0, y - .5, W * .74, .5, .62, G, { under: true }); addCircle(p[0], p[1], .55, top); }
    else for (const u of [-W * .3, W * .3]) { const p = at(u, 0), f = floor(u, 0); B.paint.box(p[0], f - 1, p[1], 1.1, 1.2, 1.1, ry, '#a29d92'); for (const v of [-.13, .13]) box(S, u, v, f - .5, .4, y - f + .9, .06, G); box(S, u, 0, f - .5, .07, y - f + .9, .26, G); addCircle(p[0], p[1], .4, top); }
    // the panel, its frame, a picture on one or both sides
    box(B.paint, 0, 0, y, W + .2, H, .36, D, { under: true }); for (const h of [y - .1, top - .08]) box(B.paint, 0, 0, h, W + .5, .18, .56, D, { under: true }); for (const u of [-1, 1]) box(B.paint, u * (W / 2 + .17), 0, y, .16, H, .56, D);
    for (const [k, name] of [[1, q.front], [-1, q.back]]) {
      if (name) { const v = k * .2, a = P(-k * W / 2, v, y + .06), b = P(k * W / 2, v, y + .06); B.poster.pic(a, b, [b[0], top - .06, b[2]], [a[0], top - .06, a[2]], cell(name));
        // walkway below, and four lamps on arms shining up at the poster
        box(S, 0, k * .78, y - .62, W * .96, .06, .72, '#6d757b', { under: true }); for (let i = 0; i < 4; i++) { const u = (i - 1.5) * W / 4; S.beam(P(u, k * .15, y - .3), P(u, k * 1.15, y - .62), .07, '#6d757b'); S.beam(P(u, k * .3, y - .34), P(u, k * 1.95, y - .5), .07, D); box(B.paint, u, k * 2, y - .56, .62, .15, .34, D, { under: true }); box(B.glow, u, k * 1.96, y - .405, .5, .02, .24, '#fff0cf'); } }
      else { for (let i = 0; i < 7; i++) box(S, (i - 3) * W / 6.4, k * .24, y + .05, .1, H - .1, .14, G); for (const h of [.18, .5, .82]) box(S, 0, k * .34, y + H * h, W, .12, .1, G); }
    }
  });
}
