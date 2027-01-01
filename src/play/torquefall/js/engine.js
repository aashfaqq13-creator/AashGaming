// The engines. This file runs on the browser's audio thread and works out every engine sound sample by sample.
// Each cylinder fires in its real order, pushes gas into its own exhaust pipe, and the pipes ring at their own fixed notes,
// so an engine gets higher as it revs without the whole car sounding shrunk.
const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// When each cylinder fires (degrees of a 720 degree cycle) and which side of the engine it is on
const even = n => Array.from({ length: n }, (_, i) => [i * 720 / n, i % 2]);
const FIRE = {
  v6: even(6), v6f1: [0, 90, 240, 330, 480, 570].map((d, i) => [d, i % 2]), v8flat: even(8), v10: even(10), v12: even(12), w16: even(16),
  i6: even(6).map(([d]) => [d, 0]), v8cross: [0, 1, 1, 0, 1, 0, 0, 1].map((b, i) => [i * 90, b]), // the uneven left and right beat of a muscle car
};
// pipe, tail: metres of exhaust pipe. head: how unequal the first pipes are (rough) in metres. rasp: gas noise. open: how little silencer there is. note: [Hz, dB, width] tones of the body and airbox
// bright: extra high notes. air: intake roar, mech: valves and gears at idle, turbo and blower: whistle, pop: crackle when you lift off, lump: how uneven the idle is, drive: grit at full throttle
export const VOICES = {
  hayatez: { f: 'v6', pipe: [1.15, 1.22], tail: .62, head: .16, rasp: .5, open: .62, note: [[310, 4, 1.1], [1250, 5, 1.2], [3100, 3, 1.2]], air: .5, mech: .7, turbo: .7, pop: .7, lump: .14, drive: 1.5 },
  maddox: { f: 'v8cross', pipe: [1.5, 1.62], tail: .8, head: .34, rasp: .55, open: .7, note: [[105, 5, 1], [420, 4, 1], [1700, 3, 1.2]], air: .45, mech: .5, turbo: .5, pop: .9, lump: .26, drive: 2 },
  toro: { bright: 1.5, f: 'v12', pipe: [1.02, 1.1], tail: .5, head: .1, rasp: .5, open: .85, note: [[420, 3, 1], [1450, 6, 1.1], [3300, 5, 1.1]], air: .8, mech: .6, pop: 1, lump: .13, drive: 1.9 },
  slx: { f: 'v8cross', pipe: [1.7, 1.78], tail: .55, head: .28, rasp: .42, open: .6, note: [[120, 5, 1], [360, 4, 1], [1300, 3, 1.1]], air: .4, mech: .5, blower: .9, pop: .6, lump: .2, drive: 1.8 },
  goblin: { bright: 1.5, f: 'v12', pipe: [.9, .97], tail: .42, head: .08, rasp: .6, open: .95, note: [[480, 3, 1], [1700, 6, 1.1], [3700, 6, 1.1]], air: .9, mech: .6, pop: .9, lump: .12, drive: 2 },
  spyder: { f: 'v8flat', pipe: [1.12, 1.2], tail: .55, head: .14, rasp: .62, open: .68, note: [[260, 4, 1], [1100, 5, 1.1], [2700, 4, 1.2]], air: .45, mech: .6, turbo: 1, pop: .9, lump: .14, drive: 1.8 },
  gtx: { bright: 1.5, f: 'v10', pipe: [1.0, 1.09], tail: .5, head: .12, rasp: .55, open: .88, note: [[380, 3, 1], [1350, 6, 1.1], [2950, 5, 1.1]], air: .8, mech: .6, pop: 1, lump: .13, drive: 1.9 },
  novanta: { bright: 1.5, f: 'v8flat', pipe: [1.0, 1.06], tail: .48, head: .1, rasp: .55, open: .75, note: [[300, 3, 1], [1250, 6, 1.1], [3000, 5, 1.2]], air: .5, mech: .6, turbo: .9, pop: .9, lump: .12, drive: 1.8 },
  vortice: { bright: 1.5, f: 'v12', pipe: [.96, 1.05], tail: .45, head: .1, rasp: .52, open: .92, note: [[450, 3, 1], [1600, 6, 1.1], [3500, 5, 1.1]], air: .9, mech: .55, pop: 1, lump: .12, drive: 2 },
  gp8: { gain: .85, f: 'v6f1', pipe: [.62, .66], tail: .4, head: .06, rasp: .8, open: 1.05, note: [[520, 4, 1], [1500, 5, 1.1], [3800, 5, 1.2]], air: .5, mech: .5, whine: .8, turbo: .9, pop: .8, lump: .14, drive: 2.5 },
  vercetti: { gain: 1.3, f: 'w16', pipe: [1.75, 1.86], tail: .9, head: .22, rasp: .5, open: .55, note: [[88, 6, 1], [270, 4, 1], [1000, 3, 1.1]], air: .55, mech: .5, turbo: 1.3, pop: .6, lump: .12, drive: 1.9 },
  uno: { f: 'v8flat', pipe: [1.25, 1.33], tail: .6, head: .2, rasp: .65, open: .82, note: [[210, 4, 1], [900, 5, 1.1], [2500, 4, 1.2]], air: .5, mech: .5, turbo: 1.1, pop: 1.1, lump: .18, drive: 2.1 },
  xzero: { gain: .9, bright: 1.5, f: 'v6', pipe: [.58, .62], tail: .36, head: .05, rasp: .6, open: 1.05, note: [[600, 3, 1], [1900, 6, 1.1], [4200, 6, 1.1]], air: .7, mech: .5, whine: 1, turbo: .8, pop: .8, lump: .1, drive: 2.3 },
  centuria: { bright: 1.5, f: 'v12', pipe: [.98, 1.07], tail: .48, head: .11, rasp: .54, open: .9, note: [[390, 4, 1], [1380, 6, 1.1], [3200, 5, 1.1]], air: .85, mech: .6, pop: 1.1, lump: .14, drive: 2 },
  aperta: { bright: 1.5, f: 'v12', pipe: [.97, 1.06], tail: .46, head: .11, rasp: .56, open: .94, note: [[395, 4, 1], [1420, 6, 1.1], [3300, 5, 1.1]], air: .95, mech: .6, pop: 1.1, lump: .14, drive: 2 },
  // electric: k: hum for every turn of the motor, low: how much deep growl is mixed in, air: inverter hiss
  citybus: { ev: 1, k: 11, low: .3, air: .3, gain: 1.75 },
};

class Peak { // one adjustable tone (a peaking filter)
  constructor(f, db, q, sr) { const A = Math.pow(10, db / 40), w = TAU * f / sr, al = Math.sin(w) / (2 * q), c = Math.cos(w), a0 = 1 + al / A; this.b0 = (1 + al * A) / a0; this.b1 = -2 * c / a0; this.b2 = (1 - al * A) / a0; this.a2 = (1 - al / A) / a0; this.x1 = this.x2 = this.y1 = this.y2 = 0; }
  run(x) { const y = this.b0 * x + this.b1 * (this.x1 - this.y1) + this.b2 * this.x2 - this.a2 * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; }
}
const N = 4096, MASK = N - 1, GAS = 520; // GAS: speed of sound in hot exhaust gas, m/s

export class Motor {
  constructor(id, sr, red = 8000, lite = false) {
    const v = VOICES[id] || VOICES.gtx; this.v = v; this.sr = sr; this.red = red; this.lite = lite; let s = 7; for (const c of id) s = (s * 31 + c.charCodeAt(0)) >>> 0; this.seed = s | 1;
    if (v.ev) { Object.assign(this, { rpm: 0, load: 0, thr: 0, tRpm: 0, tThr: 0, on: 0, want: 0, front: 0, g: 0, gT: 0, pan: 0, p1: 0, p2: 0, p3: 0, n1: 0, lp1: 0, lp2: 0 }); return; }
    const F = FIRE[v.f], n = F.length; this.n = n; this.off = new Float32Array(n); this.bank = new Uint8Array(n); this.P = new Float32Array(n); this.last = new Float32Array(n).fill(1); this.size = new Float32Array(n); this.dly = new Float32Array(n);
    F.forEach(([d, b], i) => { this.off[i] = 1 - d / 720; this.bank[i] = b; this.size[i] = (this.rnd() - .5) * 2; this.dly[i] = (.12 + v.head * this.rnd()) / GAS * sr; });
    this.pipe = [new Float32Array(N), new Float32Array(N)]; this.tailB = [new Float32Array(N), new Float32Array(N)]; this.w = 0; this.D = v.pipe.map(L => 2 * L / GAS * sr); this.Dt = [2 * v.tail / GAS * sr, 2 * v.tail * 1.04 / GAS * sr];
    this.lp = [0, 0]; this.lt = [0, 0]; this.m1 = [0, 0]; this.m2 = [0, 0]; this.hx = [0, 0]; this.hy = [0, 0]; this.dc = [0, 0]; this.rl = [0, 0]; this.ring = [new Float32Array(N), new Float32Array(N)]; this.pk = [0, 1].map(() => v.note.map(([f, d, q], i) => new Peak(f * (1 + (i % 2 ? .02 : -.02)), d, q, sr)));
    this.ib = new Float32Array(1024); this.i1 = this.i2 = this.i3 = 0; this.airPk = [new Peak(330, 8, 1.4, sr), new Peak(820, 5, 1.2, sr)];
    this.ph = 0; this.rpm = 0; this.load = 0; this.thr = 0; this.tRpm = 0; this.tThr = 0; this.on = 0; this.want = 0; this.front = 0; this.wob = 0; this.wobT = 0; this.cut = 0; this.bark = 0; this.heat = 0; this.spool = 0; this.bov = 0; this.tph = this.bph = this.gph = 0; this.n1 = this.n2 = this.n3 = this.n4 = 0; this.tick = 0; this.lim = 0; this.crk = 0; this.g = 0; this.gT = 0; this.nz = 0; this.v0 = 0; this.pan = 0; this.pops = 0;
  }
  rnd() { let x = this.seed; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; this.seed = x; return (x >>> 0) / 4294967296; }
  shift(up) { if (this.v.ev) return; if (up) { this.cut = .055; this.bark = 1; } else this.bark = Math.max(this.bark, .5); }
  // An electric motor: a hum that climbs with speed, a growl under power, and a whistle when it slows down and charges
  hum(L, R, n) {
    const v = this.v, dt = 1 / this.sr, k1 = 1 - Math.exp(-dt / .03), kt = 1 - Math.exp(-dt / .05), near = .7 + .3 * this.front; let rel = 0;
    for (let i = 0; i < n; i++) {
      this.rpm += (this.tRpm - this.rpm) * k1; this.thr += (this.tThr - this.thr) * kt; this.on += (this.want - this.on) * k1; this.g += (this.gT - this.g) * k1; this.load += (this.thr * this.on - this.load) * kt; rel = this.rpm / this.red; const f = Math.max(18, this.rpm / 60 * v.k);
      this.p1 += f * dt; if (this.p1 >= 1) this.p1 -= 1; this.p2 += f * .1253 * dt; if (this.p2 >= 1) this.p2 -= 1; this.p3 += f * 2.508 * dt; if (this.p3 >= 1) this.p3 -= 1; const W = this.rnd() * 2 - 1, go = Math.min(1, rel * 9), pull = .3 + .7 * this.load, lift = (1 - this.load) * go;
      let hum = (Math.sin(TAU * this.p1) + .42 * Math.sin(TAU * 2 * this.p1 + .6) + .2 * Math.sin(TAU * 3 * this.p1)) * .05 * pull * go * (1 - .45 * rel); hum += Math.sin(TAU * this.p3) * .014 * (lift + .35 * this.load) * go;
      const saw = (this.p2 * 2 - 1) + .6 * (((this.p2 * 1.5) % 1) * 2 - 1); this.lp1 += (saw - this.lp1) * (.02 + .1 * this.load * rel); this.lp2 += (this.lp1 - this.lp2) * .09; const low = Math.tanh(this.lp2 * 2.2) * .2 * v.low * (.15 + .85 * this.load) * go; this.n1 += (W - this.n1) * .35; const hiss = (W - this.n1) * .012 * v.air * this.load * go;
      const x = (hum + low + hiss) * v.gain * 2.1 * near * this.on * this.g; L[i] += x * (this.pan > 0 ? 1 - this.pan * .75 : 1); R[i] += x * (this.pan < 0 ? 1 + this.pan * .75 : 1);
    }
  }
  // Add n samples to L and R
  run(L, R, n) {
    if (this.v.ev) return this.hum(L, R, n); const v = this.v, sr = this.sr, dt = 1 / sr, cyl = this.n, red = this.red, k1 = 1 - Math.exp(-dt / .014), kt = 1 - Math.exp(-dt / .03), kg = 1 - Math.exp(-dt / .03), pw = 8 / cyl; // pw: many small cylinders are as loud as a few big ones
    // slow things, once a block
    const T = n * dt, rel = clamp(this.rpm / red, 0, 1.05); this.wobT -= T; if (this.wobT < 0) { this.wobT = .05 + this.rnd() * .1; this.wob = (this.rnd() - .5) * 2; }
    const hard = this.thr > .5 ? 1 : 0; this.heat = hard && rel > .4 ? Math.min(1, this.heat + T * 1.6) : Math.max(0, this.heat - T * (this.thr < .12 ? .55 : .9));
    if (v.turbo) { const goal = this.on * clamp(this.thr * smooth(.12, .55, rel) * 1.05 + rel * .12, 0, 1); if (this.v0 > .45 && this.thr < .2 && this.spool > .45) { this.bov = Math.max(this.bov, this.spool); this.v0 = 0; } else if (this.thr > .6) this.v0 = this.thr; this.spool += (goal - this.spool) * (1 - Math.exp(-T / (goal > this.spool ? .32 : .22))); this.bov = Math.max(0, this.bov - T * 2.6); }
    this.cut = Math.max(0, this.cut - T); if (!this.cut) this.bark = Math.max(0, this.bark - T * 7);
    const idle = smooth(.24, .1, rel), over = this.thr < .1 && rel > .3 && this.on > .5 ? 1 : 0, popC = over * v.pop * this.heat * smooth(.3, .6, rel) * .035;
    const open = clamp(v.open * (.22 + .78 * this.load) * (.55 + .5 * rel), .24, 1.1), fc = 420 + 8200 * open * open, a = 1 - Math.exp(-TAU * fc / sr), loss = 1 - Math.exp(-TAU * (2600 + 2600 * rel) / sr), hp = Math.exp(-TAU * 38 / sr), drive = 1 + v.drive * this.load * (.55 + .6 * rel), mk = (1 + .25 * this.load) / Math.tanh(drive * .9) * .5 * (1 + (1 - this.load) * (.5 + 7 * idle)) * (v.gain || 1);
    const side = v.f === 'v8cross' ? .72 : .88, kB = .0005 * sr, bl = Math.exp(-1 / kB), rasp = v.rasp * (.25 + .75 * this.load) * (.1 + .16 * rel), ar = 1 - Math.exp(-TAU * 1100 / sr), rad = 1.2 + 3.6 * (v.bright || 1) * this.load * (.4 + .8 * rel), airG = v.air * (.05 + this.load) * (.25 + .9 * rel), limit = rel > .992 && this.thr > .4;
    const wh = v.whine ? v.whine * .018 * smooth(.1, .8, rel) * (.35 + .65 * this.load) : 0, bw = v.blower ? v.blower * .03 * smooth(.12, .7, rel) * (.25 + .75 * this.load) : 0, tb = v.turbo ? v.turbo * this.spool * this.spool : 0; const near = 1 - this.front;
    const fT = 2600 + 6800 * this.spool, aT = 1 - Math.exp(-TAU * 5200 / sr), aV = 1 - Math.exp(-TAU * (1400 + 2200 * this.bov) / sr), aM = 1 - Math.exp(-TAU * 3400 / sr);
    for (let i = 0; i < n; i++) {
      this.rpm += (this.tRpm - this.rpm) * k1; this.thr += (this.tThr - this.thr) * kt; this.on += (this.want - this.on) * k1 * .5; this.g += (this.gT - this.g) * kg;
      if (limit) { this.lim += dt * 17; if (this.lim > 1) this.lim -= 1; } const cutNow = this.cut > 0 || limit && this.lim < .45; const tl = this.on * (cutNow ? 0 : this.thr); this.load += (tl - this.load) * kt * 1.6;
      const r = Math.max(0, this.rpm * (1 + this.wob * .012 * idle)), dp = r / 120 * dt; this.ph += dp; if (this.ph >= 1) this.ph -= 1;
      let e0 = 0, e1 = 0, air = 0; const w = this.w, W = this.rnd() * 2 - 1, up = .26 + .74 * this.load, stroke = r / 9000;
      for (let k = 0; k < cyl; k++) {
        let q = this.ph + this.off[k]; if (q >= 1) q -= 1; if (q < this.last[k]) { // this cylinder has just burned: how much pressure is left when its exhaust valve opens
          const rough = v.lump * (.35 + idle) + .05; let p = up * (1 + this.size[k] * v.lump * (.35 + 1.5 * idle)) * (1 + (this.rnd() - .5) * rough) * this.on * (this.bank[k] ? side : 1); if (cutNow) p = .05; if (popC && this.rnd() < popC * (this.pops > 0 ? 7 : 1)) { p = .9 + this.rnd() * 1.6; this.crk = .5 + this.rnd() * .6; this.pops = this.pops > 0 ? this.pops - 1 : 1 + this.rnd() * 5 | 0; } if (this.bark > .1 && !cutNow) { p *= 1 + this.bark * .9; this.crk = Math.max(this.crk, this.bark * .7); } this.P[k] = p; }
        this.last[k] = q;
        if (q < .36) { const u = q / .36, lift = Math.min(1, 9 * u) * Math.min(1, 3.2 * (1 - u)), P = this.P[k], flow = lift * (P * 2.1 + .1 * stroke * up); this.P[k] = P * (1 - (1 - bl) * lift); const f = flow * (1 + W * rasp * .55), d = this.dly[k], di = d | 0, fr = d - di, b = this.pipe[this.bank[k]]; b[(w + di) & MASK] += f * (1 - fr); b[(w + di + 1) & MASK] += f * fr; }
        else if (q > .5 && q < .82) { const u = (q - .5) / .32; air += 4 * u * (1 - u) * stroke; }
      }
      let o0 = 0, o1 = 0; // two exhaust pipes: ring, silencer, tail pipe, then out into the open
      for (let s = 0; s < 2; s++) {
        const B = this.pipe[s], x = B[w] * pw; B[w] = 0; const D = this.D[s], di = D | 0, fr = D - di, C = this.tailB[s]; // echo of the open end comes back upside down
        let y = x - .62 * this.lp[s]; const o = (w + di) & MASK; const G = this.ring[s]; const back = G[w]; G[w] = 0; this.lp[s] += (back - this.lp[s]) * loss; G[o] += y * (1 - fr); G[(o + 1) & MASK] += y * fr;
        this.dc[s] += (y - this.dc[s]) * .002; y -= this.dc[s];
        this.m1[s] += (y - this.m1[s]) * a; this.m2[s] += (this.m1[s] - this.m2[s]) * a; y = this.m2[s] * (1 - open * .35) + y * open * .35;
        const e = C[w]; C[w] = 0; this.lt[s] += (e - this.lt[s]) * .55; y -= .42 * this.lt[s]; const Dt = this.Dt[s], dj = Dt | 0, fj = Dt - dj; C[(w + dj) & MASK] += y * (1 - fj); C[(w + dj + 1) & MASK] += y * fj;
        this.rl[s] += (y - this.rl[s]) * ar; y = y * .55 + (y - this.rl[s]) * rad; /* an open pipe throws high notes further than low ones */ const h = hp * (this.hy[s] + y - this.hx[s]); this.hx[s] = y; this.hy[s] = h; y = h; // no rumble below what speakers can play
        for (const p of this.pk[s]) y = p.run(y);
        y = (Math.tanh(y * drive * .9 + .22) - .2165) * mk; if (s) o1 = y; else o0 = y;
      }
      this.w = (w + 1) & MASK;
      // crackle: a sharp crack in the pipe when unburned fuel goes off
      if (this.crk > .001) { this.n4 += (W - this.n4) * .5; const c = this.n4 * this.crk * this.crk * .55; o0 += c; o1 += c * .8; this.crk *= 1 - dt * 95; }
      // the engine's own noises, louder from the front seats: air rushing in, valves, belts, gears
      let m = 0; if (!this.lite || this.front) { this.n1 += (W - this.n1) * .22; let ai = air * pw * airG * (1 + this.n1 * 1.1); const J = 1023, jb = this.ib[w & J]; this.i1 += (jb - this.i1) * .4; ai -= .5 * this.i1; this.ib[(w + 62) & J] = ai; this.i2 += (ai - this.i2) * .0025; m = this.airPk[1].run(this.airPk[0].run(ai - this.i2)) * (.3 + this.front * .7); }
      this.tick += dp * cyl; if (this.tick >= 1) { this.tick -= 1; this.nz = .6 + this.rnd() * .4; } this.nz *= 1 - dt * 900; this.n2 += (W - this.n2) * aM; m += (W - this.n2) * this.nz * v.mech * .035 * this.on * (.35 + .65 * idle);
      if (wh) { this.gph += r / 60 * 11.7 * dt; if (this.gph >= 1) this.gph -= 1; m += (Math.sin(TAU * this.gph) + .4 * Math.sin(TAU * 2 * this.gph)) * wh; }
      if (bw) { this.bph += r / 60 * 14.2 * dt; if (this.bph >= 1) this.bph -= 1; m += (Math.sin(TAU * this.bph) + .5 * Math.sin(TAU * 2 * this.bph + 1)) * bw; }
      if (tb > .002) { this.tph += fT * dt; if (this.tph >= 1) this.tph -= 1; this.n3 += (W - this.n3) * aT; m += Math.sin(TAU * this.tph) * tb * .012 + (W - this.n3) * tb * .02; }
      if (this.bov > .02) { this.v2 = (this.v2 || 0) + (W - (this.v2 || 0)) * aV; const fl = .6 + .4 * Math.sin(this.bov * 58); m += this.v2 * this.bov * fl * .3 * (v.turbo || 0); }
      const x = near * .3, l = o0 * (1 - x * .4) + o1 * x * .8, q = o1 * (1 - x * .4) + o0 * x * .8, eg = .72 + .28 * near; const pl = this.pan > 0 ? 1 - this.pan * .75 : 1, pr = this.pan < 0 ? 1 + this.pan * .75 : 1;
      L[i] += (l * eg + m * 1.1) * this.g * pl; R[i] += (q * eg + m * 1.1) * this.g * pr;
    }
  }
}

// Plays a few engines at once. Messages: car = put an engine in a place (0 is yours), shift = a gear change, s = seven numbers for each engine, every picture:
// place, rpm, throttle, running, loudness, left to right, heard from the front
export class Bank {
  constructor(sr) { this.sr = sr; this.m = []; }
  tell(d) { if (d.t === 'car') this.m[d.i] = d.id ? Object.assign(new Motor(d.id, this.sr, d.red, d.lite), { rpm: d.rpm || 0, tRpm: d.rpm || 0 }) : null; else if (d.t === 'shift') this.m[d.i]?.shift(d.up); else for (let i = 0; i < d.v.length; i += 7) { const m = this.m[d.v[i]]; if (m) [m.tRpm, m.tThr, m.want, m.gT, m.pan, m.front] = d.v.slice(i + 1, i + 7); } }
  fill(L, R) { for (const m of this.m) if (m && (m.gT > .0005 || m.g > .0005)) m.run(L, R, L.length); for (let i = 0; i < L.length; i++) if (!(Math.abs(L[i]) < 8 && Math.abs(R[i]) < 8)) L[i] = R[i] = 0; }
}
if (typeof registerProcessor === 'function') registerProcessor('torquefall-engines', class extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Bank(sampleRate); this.port.onmessage = e => this.b.tell(e.data); }
  process(_, [o]) { this.b.fill(o[0], o[1] || o[0]); return true; }
});
