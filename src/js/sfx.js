// AashGaming: sound effects for the Games page.
// Every sound is made on the fly with the Web Audio API, so there are no audio files to download.
// The on/off choice is remembered in localStorage ("ag-sound").
(() => {
  "use strict";
  const KEY = "ag-sound";
  let on = (() => { try { return localStorage.getItem(KEY) !== "off"; } catch { return true; } })();
  let ac = null, out = null, noiseBuf = null;
  const last = {};
  const rnd = (a, b) => a + Math.random() * (b - a);

  function audio() {
    if (!ac) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ac = new C();
      out = ac.createGain(); out.gain.value = 0.32;
      const comp = ac.createDynamicsCompressor();
      out.connect(comp); comp.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === "suspended") ac.resume();
    return ac;
  }

  // A single note: frequency f (sliding to f2), wave type, length t, volume v, delay at
  function tone(f, { f2, type = "square", t = 0.12, v = 0.25, at = 0, a = 0.005 } = {}) {
    const s = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, s);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, s + t);
    g.gain.setValueAtTime(0.0001, s);
    g.gain.exponentialRampToValueAtTime(v, s + a);
    g.gain.exponentialRampToValueAtTime(0.0001, s + t);
    o.connect(g); g.connect(out); o.start(s); o.stop(s + t + 0.03);
  }
  // A burst of filtered noise: hits, whooshes and explosions
  function noise({ t = 0.2, v = 0.3, at = 0, lp = 2000, lp2, hp } = {}) {
    const s = ac.currentTime + at, src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noiseBuf;
    f.type = hp ? "highpass" : "lowpass";
    f.frequency.setValueAtTime(hp || lp, s);
    if (lp2 && !hp) f.frequency.exponentialRampToValueAtTime(lp2, s + t);
    g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(0.0001, s + t);
    src.connect(f); f.connect(g); g.connect(out);
    src.start(s, rnd(0, 0.6)); src.stop(s + t + 0.03);
  }

  const SOUNDS = {
    start() { [523, 659, 784].forEach((f, i) => tone(f, { type: "triangle", t: 0.14, v: 0.22, at: i * 0.08 })); },
    good() { const k = rnd(0.97, 1.03); tone(880 * k, { type: "triangle", t: 0.1, v: 0.22 }); tone(1320 * k, { type: "triangle", t: 0.18, v: 0.22, at: 0.07 }); },
    coin() { tone(988, { type: "square", t: 0.07, v: 0.12 }); tone(1319, { type: "square", t: 0.22, v: 0.12, at: 0.06 }); },
    bad() { tone(220, { f2: 110, type: "sawtooth", t: 0.28, v: 0.16 }); tone(233, { f2: 116, type: "square", t: 0.28, v: 0.06 }); },
    blip() { tone(rnd(620, 720), { type: "square", t: 0.06, v: 0.1 }); },
    click() { tone(900, { type: "triangle", t: 0.04, v: 0.12 }); },
    tick() { tone(1250, { type: "square", t: 0.035, v: 0.08 }); },
    pop() { tone(rnd(260, 340), { f2: rnd(700, 900), type: "triangle", t: 0.1, v: 0.16 }); noise({ hp: 3000, t: 0.05, v: 0.06 }); },
    hit() { noise({ hp: 1400, t: 0.06, v: 0.12 }); tone(rnd(160, 200), { f2: 60, type: "square", t: 0.06, v: 0.07 }); },
    thud() { noise({ lp: 700, lp2: 120, t: 0.18, v: 0.35 }); tone(110, { f2: 45, type: "sine", t: 0.18, v: 0.3 }); },
    boom() { noise({ lp: 1400, lp2: 60, t: 0.7, v: 0.55 }); tone(130, { f2: 32, type: "sine", t: 0.55, v: 0.45 }); },
    laser() { tone(rnd(1400, 1600), { f2: 300, type: "square", t: 0.09, v: 0.07 }); },
    zap() { tone(rnd(1800, 2100), { f2: 500, type: "sawtooth", t: 0.08, v: 0.06 }); },
    shoot() { noise({ hp: 900, t: 0.07, v: 0.16 }); tone(rnd(140, 170), { f2: 50, type: "square", t: 0.06, v: 0.08 }); },
    cannon() { noise({ lp: 1200, lp2: 90, t: 0.35, v: 0.4 }); tone(90, { f2: 38, type: "sine", t: 0.3, v: 0.35 }); },
    blast() { tone(300, { f2: 900, type: "sawtooth", t: 0.2, v: 0.08 }); noise({ hp: 2000, t: 0.22, v: 0.08 }); },
    swish() { noise({ hp: rnd(1800, 2600), t: 0.12, v: 0.14 }); tone(rnd(500, 600), { f2: 180, type: "sine", t: 0.1, v: 0.05 }); },
    over() { [523, 440, 349, 262].forEach((f, i) => tone(f, { type: "triangle", t: i === 3 ? 0.5 : 0.18, v: 0.2, at: i * 0.16 })); },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, { type: "square", t: 0.12, v: 0.1, at: i * 0.1 }));
      [523, 659, 784].forEach(f => tone(f * 2, { type: "triangle", t: 0.7, v: 0.12, at: 0.42 }));
    },
  };
  // Shortest gap between two plays of the same sound, so busy scenes don't turn into noise
  const GAP = { swish: 60, laser: 60, zap: 60, shoot: 60, cannon: 150, blast: 120, pop: 60, hit: 45, thud: 90, boom: 140, blip: 50, click: 30, good: 80, coin: 80, bad: 150, tick: 150 };

  function play(name) {
    if (!on || !SOUNDS[name]) return;
    const now = performance.now();
    if (now - (last[name] || 0) < (GAP[name] || 0)) return;
    last[name] = now;
    try { if (audio()) SOUNDS[name](); } catch { /* audio not available */ }
  }

  // A steady engine note for racing games: hum(0..1) sets the revs, hum(null) switches it off
  let eng = null;
  function hum(level) {
    if (level == null || !on) {
      if (eng) { const e = eng; eng = null; e.g.gain.setTargetAtTime(0.0001, ac.currentTime, 0.05); setTimeout(() => { try { e.o.stop(); e.o2.stop(); } catch { /* already stopped */ } }, 300); }
      return;
    }
    if (!eng) {
      if (!audio()) return;
      const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
      o.type = "sawtooth"; o2.type = "square"; f.type = "lowpass"; f.frequency.value = 900; g.gain.value = 0.0001;
      o.connect(f); o2.connect(f); f.connect(g); g.connect(out); o.start(); o2.start();
      eng = { o, o2, f, g };
    }
    const t = ac.currentTime, x = Math.max(0, Math.min(1, level));
    eng.o.frequency.setTargetAtTime(48 + x * 150, t, 0.06);
    eng.o2.frequency.setTargetAtTime(24 + x * 75, t, 0.06);
    eng.f.frequency.setTargetAtTime(500 + x * 1600, t, 0.06);
    eng.g.gain.setTargetAtTime(0.05 + x * 0.07, t, 0.08);
  }

  const buttons = new Set();
  function paint() {
    buttons.forEach(b => {
      b.textContent = on ? "🔊 Sound on" : "🔇 Sound off";
      b.setAttribute("aria-pressed", String(on));
    });
  }
  function set(v) {
    on = !!v;
    try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* private mode */ }
    if (!on) { hum(null); if (ac) ac.suspend(); }
    paint();
    if (on) play("click");
  }
  // Make a button toggle sound; called once for each sound button on the page
  function bind(btn) { buttons.add(btn); btn.addEventListener("click", () => set(!on)); paint(); }

  window.AG_SFX = { play, hum, set, bind, get on() { return on; } };
})();
