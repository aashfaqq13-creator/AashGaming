// AashGaming: the 2D arcade games on games.html.
// Everything is drawn on a canvas with code, so there are no image files to load.
// Each game registers itself in window.AG_GAMES; games.js runs the page around them.
(() => {
  "use strict";
  const GAMES = (window.AG_GAMES = window.AG_GAMES || {});
  const W = 800, H = 450, TAU = Math.PI * 2;

  // ---------- Helpers ----------
  const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const shuffle = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hearts = n => "❤️".repeat(Math.max(0, n)) + "🖤".repeat(Math.max(0, 3 - n));
  const HEAD = s => `700 ${s}px "Chakra Petch", Inter, sans-serif`;
  const BODY = s => `600 ${s}px Inter, system-ui, sans-serif`;
  const EMO = s => `${s}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;

  function rr(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath(); g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function txt(g, s, x, y, size = 20, color = "#fff", o = {}) {
    g.font = (o.font || HEAD)(size); g.textAlign = o.align || "center"; g.textBaseline = "middle";
    if (o.stroke) { g.lineWidth = o.lw || 5; g.strokeStyle = o.stroke; g.lineJoin = "round"; g.strokeText(s, x, y); }
    g.fillStyle = color; g.fillText(s, x, y);
  }
  function emo(g, e, x, y, size) { g.font = EMO(size); g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#000"; g.fillText(e, x, y); }
  function grad(g, top, bottom) { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, top); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
  function mix(a, b, t) {
    const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const [x, y] = [p(a), p(b)];
    return "rgb(" + x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(",") + ")";
  }
  function banner(g, s, y = 30, size = 22, bg = "rgba(13,14,34,.78)") {
    g.font = HEAD(size);
    const w = g.measureText(s).width + 36;
    rr(g, W / 2 - w / 2, y - size * 0.85, w, size * 1.7, 12); g.fillStyle = bg; g.fill();
    txt(g, s, W / 2, y, size, "#fff");
  }

  // A round little character. Used, with different hats and colours, in every game.
  function buddy(g, x, y, r, color, o = {}) {
    const step = o.step || 0, look = o.look || 0, sq = o.squash || 1;
    g.save(); g.translate(x, y);
    if (o.flip) g.scale(-1, 1);
    if (o.alpha != null) g.globalAlpha = o.alpha;
    g.fillStyle = o.feet || "#2b1d4a";
    const f = Math.sin(step) * r * 0.28;
    g.beginPath(); g.ellipse(-r * 0.42 + f, r * 0.92, r * 0.3, r * 0.17, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(r * 0.42 - f, r * 0.92, r * 0.3, r * 0.17, 0, 0, TAU); g.fill();
    const bw = r * (2 - sq), bh = r * sq, cy = r - bh;
    g.fillStyle = color; g.beginPath(); g.ellipse(0, cy, bw, bh, 0, 0, TAU); g.fill();
    g.fillStyle = "rgba(255,255,255,.2)"; g.beginPath(); g.ellipse(-bw * 0.32, cy - bh * 0.45, bw * 0.34, bh * 0.24, -0.5, 0, TAU); g.fill();
    const ey = cy - bh * 0.18, ex = r * 0.34, lx = look * r * 0.12;
    if (o.mood === "ouch") {
      g.strokeStyle = "#1b1030"; g.lineWidth = r * 0.1; g.lineCap = "round";
      for (const s of [-1, 1]) {
        const c = s * ex + lx, k = r * 0.12;
        g.beginPath(); g.moveTo(c - k, ey - k); g.lineTo(c + k, ey + k); g.moveTo(c + k, ey - k); g.lineTo(c - k, ey + k); g.stroke();
      }
    } else {
      for (const s of [-1, 1]) {
        const c = s * ex + lx;
        g.fillStyle = "#fff"; g.beginPath(); g.ellipse(c, ey, r * 0.24, r * 0.28, 0, 0, TAU); g.fill();
        g.fillStyle = "#1b1030"; g.beginPath(); g.arc(c + look * r * 0.08, ey + r * 0.04, r * 0.12, 0, TAU); g.fill();
        g.fillStyle = "#fff"; g.beginPath(); g.arc(c + look * r * 0.08 - r * 0.04, ey - r * 0.02, r * 0.045, 0, TAU); g.fill();
      }
    }
    g.fillStyle = "rgba(255,110,170,.45)";
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * r * 0.62 + lx, ey + r * 0.3, r * 0.14, r * 0.08, 0, 0, TAU); g.fill(); }
    g.strokeStyle = "#1b1030"; g.lineWidth = r * 0.08; g.lineCap = "round"; g.beginPath();
    if (o.mood === "ouch") g.arc(lx, ey + r * 0.45, r * 0.1, 0, TAU);
    else g.arc(lx, ey + r * 0.22, r * 0.18, 0.15 * Math.PI, 0.85 * Math.PI);
    g.stroke();
    hat(g, o.hat, r, cy - bh, o.hatColor);
    g.restore();
  }
  function hat(g, kind, r, top, color) {
    if (!kind) return;
    g.save(); g.translate(0, top);
    if (kind === "chef") {
      g.fillStyle = "#fff"; rr(g, -r * 0.5, -r * 0.3, r, r * 0.42, 4); g.fill();
      for (const [cx, cy, cr] of [[-r * 0.36, -r * 0.5, r * 0.3], [0, -r * 0.66, r * 0.36], [r * 0.36, -r * 0.5, r * 0.3]]) { g.beginPath(); g.arc(cx, cy, cr, 0, TAU); g.fill(); }
    } else if (kind === "pirate") {
      g.fillStyle = "#1b1030"; g.beginPath(); g.moveTo(-r * 1.05, r * 0.15); g.quadraticCurveTo(0, -r * 0.2, r * 1.05, r * 0.15);
      g.lineTo(r * 0.55, -r * 0.55); g.quadraticCurveTo(0, -r * 0.85, -r * 0.55, -r * 0.55); g.closePath(); g.fill();
      g.fillStyle = "#fff"; g.beginPath(); g.arc(0, -r * 0.3, r * 0.13, 0, TAU); g.fill();
    } else if (kind === "knight") {
      g.fillStyle = "#c9cde4"; g.beginPath(); g.arc(0, r * 0.4, r * 0.86, Math.PI, 0); g.fill();
      g.fillStyle = "#9aa0c2"; g.fillRect(-r * 0.86, r * 0.32, r * 1.72, r * 0.12);
      g.fillStyle = "#e2493a"; g.beginPath(); g.ellipse(0, -r * 0.55, r * 0.14, r * 0.36, 0, 0, TAU); g.fill();
    } else if (kind === "robot") {
      g.strokeStyle = "#9fa6c9"; g.lineWidth = 3; g.beginPath(); g.moveTo(0, r * 0.05); g.lineTo(0, -r * 0.5); g.stroke();
      g.fillStyle = "#ff4d6d"; g.beginPath(); g.arc(0, -r * 0.55, r * 0.16, 0, TAU); g.fill();
    } else if (kind === "safari") {
      g.fillStyle = "#d9b26f"; g.beginPath(); g.ellipse(0, r * 0.15, r * 1.05, r * 0.2, 0, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(0, r * 0.1, r * 0.62, r * 0.5, 0, Math.PI, 0); g.fill();
      g.fillStyle = "#7a5a2a"; g.fillRect(-r * 0.62, r * 0.02, r * 1.24, r * 0.1);
    } else if (kind === "ninja") {
      g.fillStyle = color || "#e2493a"; g.fillRect(-r * 0.97, r * 0.22, r * 1.94, r * 0.22);
      g.beginPath(); g.moveTo(r * 0.9, r * 0.25); g.lineTo(r * 1.55, r * 0.05); g.lineTo(r * 1.45, r * 0.32); g.lineTo(r * 1.6, r * 0.6); g.lineTo(r * 0.9, r * 0.42); g.closePath(); g.fill();
    } else if (kind === "wizard") {
      g.fillStyle = color || "#6b3fa0"; g.beginPath(); g.ellipse(0, r * 0.2, r * 1.0, r * 0.18, 0, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(-r * 0.62, r * 0.2); g.quadraticCurveTo(-r * 0.1, -r * 0.6, r * 0.35, -r * 1.15); g.lineTo(r * 0.62, r * 0.2); g.closePath(); g.fill();
      g.fillStyle = "#ffd36b"; g.beginPath(); g.arc(-r * 0.05, -r * 0.15, r * 0.1, 0, TAU); g.arc(r * 0.25, -r * 0.55, r * 0.07, 0, TAU); g.fill();
    } else if (kind === "cap") {
      g.fillStyle = color || "#1252ad"; g.beginPath(); g.arc(0, r * 0.32, r * 0.78, Math.PI, 0); g.fill();
      g.fillRect(0, r * 0.2, r * 1.15, r * 0.14);
    }
    g.restore();
  }

  // ---------- The engine: canvas, controls, loop, particles, start screen ----------
  const KEYS = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", a: "left", d: "right", w: "up", s: "down", " ": "action", x: "b1", c: "b2", z: "b3", Shift: "b4" };

  // Sound effects (js/sfx.js): the engine plays them for its own events, so every game gets sound
  const sfx = name => window.AG_SFX && window.AG_SFX.play(name);
  const SAY = { "#7dffb0": "good", "#ffd36b": "coin", "#ff8fa3": "bad", "#ff4d6d": "bad" };

  function arcade(ctx, cfg) {
    const wrap = document.createElement("div"); wrap.className = "g-cv-wrap";
    const cv = document.createElement("canvas"); cv.className = "g-cv";
    cv.setAttribute("role", "img"); cv.setAttribute("aria-label", cfg.title + " game");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr;
    const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    wrap.append(cv);

    const A = { g, cv, dpr, stop: 0, shakeAmt: 0, t: 0, held: new Set(), hit: new Set(), ptr: { x: W / 2, y: H / 2, sx: 0, sy: 0, down: false, tap: false, release: false }, started: false, over: false, parts: [] };
    const begin = () => { if (!A.started && !A.over) { A.started = true; sfx("start"); cfg.start && cfg.start(); } };
    const keyOf = e => KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];

    ctx.on(window, "keydown", e => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (A.started && !A.over && cfg.onKey && cfg.onKey(e.key)) { e.preventDefault(); return; }
      const k = keyOf(e);
      if (!k) return;
      e.preventDefault();
      if (!A.held.has(k)) A.hit.add(k);
      A.held.add(k);
      begin();
    });
    ctx.on(window, "keyup", e => { const k = keyOf(e); if (k) A.held.delete(k); });
    ctx.on(window, "blur", () => A.held.clear());

    const pos = e => { const r = cv.getBoundingClientRect(); A.ptr.x = (e.clientX - r.left) * W / r.width; A.ptr.y = (e.clientY - r.top) * H / r.height; };
    cv.addEventListener("pointerdown", e => {
      e.preventDefault(); pos(e);
      A.ptr.down = true; A.ptr.sx = A.ptr.x; A.ptr.sy = A.ptr.y;
      try { cv.setPointerCapture(e.pointerId); } catch { /* fine */ }
      if (A.started) A.ptr.tap = true;
      begin();
    });
    cv.addEventListener("pointermove", pos);
    const up = () => { if (A.ptr.down) { A.ptr.down = false; A.ptr.release = true; } };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);

    if (cfg.buttons) {
      const pad = document.createElement("div"); pad.className = "g-pad";
      for (const [k, label] of cfg.buttons) {
        const b = document.createElement("button"); b.type = "button"; b.className = "g-padbtn"; b.textContent = label;
        const on = e => { e.preventDefault(); if (!A.held.has(k)) A.hit.add(k); A.held.add(k); b.classList.add("on"); begin(); };
        const off = () => { A.held.delete(k); b.classList.remove("on"); };
        b.addEventListener("pointerdown", on);
        ["pointerup", "pointerleave", "pointercancel"].forEach(ev => b.addEventListener(ev, off));
        b.addEventListener("contextmenu", e => e.preventDefault());
        pad.append(b);
      }
      wrap.append(pad);
    }
    ctx.body.append(wrap);
    ctx.onStop(() => window.AG_SFX && window.AG_SFX.hum(null));

    A.shake = a => { A.shakeAmt = Math.max(A.shakeAmt, a); if (A.started) sfx(a >= 10 ? "boom" : a >= 5 ? "thud" : "hit"); };
    A.hitstop = t => { A.stop = Math.max(A.stop, t); };
    A.sparks = (x, y, color, n = 12, sp = 300, o = {}) => {
      if (A.started) sfx("hit");
      for (let i = 0; i < n; i++) { const a = (o.dir != null ? o.dir + rnd(-(o.spread || 0.8), o.spread || 0.8) : rnd(0, TAU)), v = rnd(sp * 0.3, sp); A.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rnd(o.rmin || 1.5, o.rmax || 3.5), color, life: rnd(0.2, o.life || 0.5), max: o.life || 0.5, g: o.g ?? 500, add: true, grow: o.grow }); }
    };
    A.burst = (x, y, color, n = 14, sp = 200) => {
      if (A.started) sfx("pop");
      for (let i = 0; i < n; i++) { const a = rnd(0, TAU), s = rnd(sp * 0.3, sp); A.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, r: rnd(2, 5), color, life: rnd(0.4, 0.8), max: 0.8, g: 400 }); }
    };
    A.say = (text, x, y, color = "#fff", size = 22) => (A.started && sfx(SAY[color] || "blip"), A.parts.push({ text, x: clamp(x, 120, W - 120), y, vx: 0, vy: -45, life: 1.5, max: 1.5, color, size }));
    A.end = (score, msg) => { if (A.over) return; A.over = true; sfx("over"); ctx.after(1000, () => ctx.finish(score, msg)); };

    function intro() {
      g.fillStyle = "rgba(10,10,30,.74)"; g.fillRect(0, 0, W, H);
      txt(g, cfg.title, W / 2, 105, 46, "#fff", { stroke: "#a3166c", lw: 6 });
      cfg.help.forEach((l, i) => txt(g, l, W / 2, 175 + i * 34, 19, "#e4e3f8", { font: BODY }));
      const pulse = 1 + Math.sin(performance.now() / 250) * 0.03;
      g.save(); g.translate(W / 2, H - 70); g.scale(pulse, pulse);
      rr(g, -170, -27, 340, 54, 27); g.fillStyle = "#a3166c"; g.fill();
      txt(g, "▶  Press Space or tap to start", 0, 1, 19, "#fff", { font: BODY });
      g.restore();
    }

    let last = performance.now(), raf = 0;
    const frame = now => {
      const dt = Math.min(0.033, (now - last) / 1000); last = now;
      if (A.started && !A.over) { if (A.stop > 0) A.stop -= dt; else { A.t += dt; cfg.update(dt); } }
      A.shakeAmt = Math.max(0, A.shakeAmt - dt * 40);
      for (const p of A.parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt; }
      A.parts = A.parts.filter(p => p.life > 0);
      g.save();
      if (A.shakeAmt > 0.3) g.translate(rnd(-1, 1) * A.shakeAmt, rnd(-1, 1) * A.shakeAmt);
      cfg.draw(g);
      for (const p of A.parts) {
        g.globalAlpha = clamp(p.life / p.max * 1.6, 0, 1);
        g.globalCompositeOperation = p.add ? "lighter" : "source-over";
        if (p.text) txt(g, p.text, p.x, p.y, p.size, p.color, { stroke: "#120a2a", lw: 5 });
        else { g.fillStyle = p.color; g.beginPath(); g.arc(p.x, p.y, p.r * (p.grow ? 1 + (1 - p.life / p.max) * p.grow : 1), 0, TAU); g.fill(); }
      }
      g.globalCompositeOperation = "source-over";
      if (cfg.post) { g.globalAlpha = 1; cfg.post(g); }
      g.restore();
      if (!A.started) intro();
      A.hit.clear(); A.ptr.tap = false; A.ptr.release = false;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    ctx.onStop(() => cancelAnimationFrame(raf));
    cv.focus?.();
    return A;
  }

  // =====================================================================
  // 1. Rocket Hop: fly through the gap with the right answer
  // =====================================================================
  GAMES["rocket-hop"] = {
    best: "high", unit: "correct",
    run(ctx) {
      const TOP = 56, GAP = 102, WALL = (H - TOP - 3 * GAP) / 4;
      const gapY = i => TOP + WALL + i * (GAP + WALL);
      const r = { x: 170, y: 230, vy: 0, inv: 0, thrust: 0 };
      const stars = Array.from({ length: 70 }, () => ({ x: rnd(0, W), y: rnd(TOP, H), s: rnd(0.5, 2) }));
      let cols = [], score = 0, lives = 3, speed = 170;
      const stat = () => ctx.status(`${hearts(lives)} · Score ${score}`);

      function question() {
        const lvl = Math.floor(score / 4);
        let q, a;
        if (lvl === 0) { const x = rand(1, 10), y = rand(1, 10); q = `${x} + ${y}`; a = x + y; }
        else if (lvl === 1) { if (Math.random() < 0.5) { const x = rand(5, 20), y = rand(2, 15); q = `${x} + ${y}`; a = x + y; } else { const x = rand(8, 20), y = rand(1, x); q = `${x} − ${y}`; a = x - y; } }
        else if (lvl === 2) { const x = rand(2, 6), y = rand(2, 10); q = `${x} × ${y}`; a = x * y; }
        else if (Math.random() < 0.7) { const x = rand(3, 12), y = rand(3, 12); q = `${x} × ${y}`; a = x * y; }
        else { const y = rand(2, 10); a = rand(2, 10); q = `${a * y} ÷ ${y}`; }
        const opts = new Set([a]);
        while (opts.size < 3) { const d = a + pick([-1, 1]) * rand(1, Math.max(3, Math.round(a * 0.3))); if (d >= 0) opts.add(d); }
        const list = shuffle([...opts]);
        return { q, opts: list, right: list.indexOf(a), x: W + 40, w: 58, done: false, result: -2 };
      }
      function hurt(msg) {
        if (r.inv > 0) return;
        lives--; r.inv = 1.4; stat();
        A.say(msg, r.x + 120, r.y - 30, "#ff8fa3");
        A.burst(r.x, r.y, "#ff8fa3", 18);
        if (lives <= 0) A.end(score, `You answered ${score} right before your rocket ran out of lives.`);
      }
      const flap = () => { r.vy = -265; r.thrust = 0.18; };

      const A = arcade(ctx, {
        title: "Rocket Hop",
        help: ["Tap, click or press Space to boost your rocket.", "Fly through the gap with the right answer to the sum.", "Hit a wall or the ground and you lose a life."],
        buttons: [["action", "Boost ▲"]],
        start: flap,
        update(dt) {
          if (A.hit.has("action") || A.hit.has("up") || A.ptr.tap) flap();
          r.vy += 720 * dt; r.y += r.vy * dt; r.thrust -= dt; r.inv -= dt;
          if (r.y < TOP + 14) { r.y = TOP + 14; r.vy = 0; }
          if (r.y > H - 16) { r.y = H - 16; r.vy = -320; hurt("Bumped the ground!"); }
          speed = Math.min(290, 170 + score * 5);
          for (const s of stars) { s.x -= speed * 0.12 * s.s * dt; if (s.x < 0) s.x += W; }
          if (!cols.length || cols[cols.length - 1].x < W - 390) cols.push(question());
          for (const c of cols) {
            c.x -= speed * dt;
            if (c.done || r.x + 14 < c.x - c.w / 2 || r.x - 14 > c.x + c.w / 2) continue;
            let gi = -1;
            for (let i = 0; i < 3; i++) if (r.y - 11 >= gapY(i) && r.y + 11 <= gapY(i) + GAP) gi = i;
            if (gi < 0) { c.done = true; c.result = -1; hurt("Bonk! Aim for a gap."); }
            else if (r.x >= c.x) {
              c.done = true; c.result = gi;
              if (gi === c.right) { score++; stat(); A.say("Correct! +1", r.x + 90, r.y - 34, "#7dffb0"); A.burst(c.x, gapY(gi) + GAP / 2, "#7dffb0", 20); }
              else hurt(`${c.q} = ${c.opts[c.right]}`);
            }
          }
          cols = cols.filter(c => c.x > -80);
        },
        draw(g) {
          grad(g, "#0b0b2a", "#2a1a5e");
          g.fillStyle = "#fff";
          for (const s of stars) { g.globalAlpha = 0.3 + s.s * 0.3; g.fillRect(s.x, s.y, s.s, s.s); }
          g.globalAlpha = 1;
          g.globalAlpha = 0.35; g.fillStyle = "#ff8fc8"; g.beginPath(); g.arc(700, 400, 60, 0, TAU); g.fill(); g.globalAlpha = 1;
          for (const c of cols) {
            const x0 = c.x - c.w / 2;
            const segs = [[TOP, gapY(0)], [gapY(0) + GAP, gapY(1)], [gapY(1) + GAP, gapY(2)], [gapY(2) + GAP, H]];
            for (const [a, b] of segs) { rr(g, x0, a, c.w, b - a, 6); g.fillStyle = "#4a4f8c"; g.fill(); g.fillStyle = "#7177c4"; g.fillRect(x0 + 7, a + 3, 6, Math.max(0, b - a - 6)); }
            for (let i = 0; i < 3; i++) {
              const cy = gapY(i) + GAP / 2;
              let col = "rgba(255,255,255,.14)";
              if (c.done && i === c.right) col = "#1a9b5a"; else if (c.done && i === c.result) col = "#c0283d";
              g.fillStyle = col; g.beginPath(); g.arc(c.x, cy, 27, 0, TAU); g.fill();
              txt(g, String(c.opts[i]), c.x, cy + 1, 24, "#fff");
            }
          }
          // rocket
          if (!(r.inv > 0 && Math.floor(r.inv * 10) % 2)) {
            g.save(); g.translate(r.x, r.y); g.rotate(clamp(r.vy / 700, -0.45, 0.6));
            const fl = r.thrust > 0 ? rnd(18, 30) : rnd(6, 11);
            g.fillStyle = "#ffb43b"; g.beginPath(); g.moveTo(-26, -8); g.lineTo(-26 - fl, 0); g.lineTo(-26, 8); g.fill();
            g.fillStyle = "#fff3a0"; g.beginPath(); g.moveTo(-26, -4); g.lineTo(-26 - fl * 0.5, 0); g.lineTo(-26, 4); g.fill();
            g.fillStyle = "#a3166c";
            for (const s of [-1, 1]) { g.beginPath(); g.moveTo(-16, s * 12); g.lineTo(-30, s * 25); g.lineTo(-4, s * 12); g.fill(); }
            rr(g, -28, -14, 44, 28, 14); g.fillStyle = "#eef0ff"; g.fill();
            g.fillStyle = "#a3166c"; g.beginPath(); g.moveTo(12, -13); g.quadraticCurveTo(36, 0, 12, 13); g.closePath(); g.fill();
            g.fillStyle = "#19b3e0"; g.beginPath(); g.arc(-4, 0, 10, 0, TAU); g.fill(); g.strokeStyle = "#7b80b8"; g.lineWidth = 2.5; g.stroke();
            g.fillStyle = "#fff"; g.beginPath(); g.arc(-7, -2, 2.8, 0, TAU); g.arc(0, -2, 2.8, 0, TAU); g.fill();
            g.fillStyle = "#1b1030"; g.beginPath(); g.arc(-6, -1.5, 1.4, 0, TAU); g.arc(1, -1.5, 1.4, 0, TAU); g.fill();
            g.restore();
          }
          // question bar
          g.fillStyle = "rgba(8,8,24,.85)"; g.fillRect(0, 0, W, TOP);
          const next = cols.find(c => !c.done && c.x + c.w / 2 > r.x - 14);
          txt(g, next ? `${next.q} = ?` : "Get ready…", W / 2, TOP / 2 + 1, 30, "#fff");
          txt(g, hearts(lives), 20, TOP / 2, 18, "#fff", { align: "left", font: EMO });
          txt(g, `Score ${score}`, W - 20, TOP / 2 + 1, 22, "#19b3e0", { align: "right" });
        },
      });
      stat();
    },
  };

  // =====================================================================
  // 2. Number Blaster: shoot the asteroids that follow the rule
  // =====================================================================
  const isPrime = n => { if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };
  const BLAST_RULES = [
    { name: "EVEN numbers", test: n => n % 2 === 0, max: 30 },
    { name: "ODD numbers", test: n => n % 2 === 1, max: 30 },
    { name: "multiples of 5", test: n => n % 5 === 0, max: 60 },
    { name: "multiples of 3", test: n => n % 3 === 0, max: 36 },
    { name: "numbers bigger than 50", test: n => n > 50, max: 99 },
    { name: "multiples of 4", test: n => n % 4 === 0, max: 48 },
    { name: "PRIME numbers", test: isPrime, max: 40 },
  ];
  GAMES["number-blaster"] = {
    best: "high", unit: "hits",
    run(ctx) {
      const ship = { x: W / 2, y: H - 48 };
      const stars = Array.from({ length: 80 }, () => ({ x: rnd(0, W), y: rnd(0, H), s: rnd(0.5, 2.2) }));
      let shots = [], rocks = [], score = 0, lives = 3, ruleIdx = 0, ruleHits = 0, spawnT = 0.6, fireT = 0, bannerT = 3;
      const rule = () => BLAST_RULES[ruleIdx % BLAST_RULES.length];
      const stat = () => ctx.status(`${hearts(lives)} · ${score} hits`);
      function hurt(msg, x, y) {
        lives--; stat(); A.say(msg, x, y, "#ff8fa3", 20); A.burst(x, y, "#ff8fa3");
        if (lives <= 0) A.end(score, `You blasted ${score} correct asteroids.`);
      }
      const A = arcade(ctx, {
        title: "Number Blaster",
        help: ["Move with ◀ ▶ (or drag) and fire with Space (or hold your finger down).", "Only shoot the asteroids that match the rule at the top.", "Shoot a wrong one, or let a right one pass, and you lose a life."],
        buttons: [["left", "◀"], ["action", "Fire"], ["right", "▶"]],
        update(dt) {
          const dir = (A.held.has("right") ? 1 : 0) - (A.held.has("left") ? 1 : 0);
          ship.x += dir * 380 * dt;
          if (A.ptr.down) ship.x += clamp(A.ptr.x - ship.x, -440 * dt, 440 * dt);
          ship.x = clamp(ship.x, 40, W - 40);
          fireT -= dt; bannerT -= dt;
          if ((A.held.has("action") || A.ptr.down) && fireT <= 0) { shots.push({ x: ship.x, y: ship.y - 26 }); fireT = 0.28; sfx("laser"); }
          for (const s of shots) s.y -= 560 * dt;
          shots = shots.filter(s => s.y > -10 && !s.gone);
          for (const st of stars) { st.y += st.s * 20 * dt; if (st.y > H) st.y = 0; }
          spawnT -= dt;
          if (spawnT <= 0) {
            const R = rule(), want = Math.random() < 0.5;
            let n; do { n = rand(1, R.max); } while (R.test(n) !== want);
            rocks.push({ x: rand(50, W - 50), y: -30, vy: rnd(45, 70) + score * 1.4, n, r: 30, rot: rnd(0, TAU), spin: rnd(-1, 1), shape: Array.from({ length: 10 }, () => rnd(0.82, 1.08)) });
            spawnT = Math.max(0.75, 1.6 - score * 0.03);
          }
          for (const k of rocks) {
            k.y += k.vy * dt; k.rot += k.spin * dt;
            for (const s of shots) {
              if (s.gone || Math.hypot(s.x - k.x, s.y - k.y) > k.r + 4) continue;
              s.gone = k.gone = true;
              if (rule().test(k.n)) { score++; ruleHits++; stat(); A.say("+1", k.x, k.y - 20, "#7dffb0"); A.burst(k.x, k.y, "#c8b48a", 18); }
              else hurt(`${k.n} isn't one of the ${rule().name.toLowerCase()}`, k.x, k.y);
            }
            if (!k.gone && k.y > H - 10) { k.gone = true; if (rule().test(k.n)) hurt(`You let ${k.n} get past!`, k.x, H - 60); }
          }
          rocks = rocks.filter(k => !k.gone);
          if (ruleHits >= 6 && !A.over) {
            ruleIdx++; ruleHits = 0; bannerT = 3;
            rocks.forEach(k => A.burst(k.x, k.y, "#9aa0c8", 8)); rocks = [];
            A.say("New rule!", W / 2, H / 2, "#ffd36b", 30);
          }
        },
        draw(g) {
          grad(g, "#050518", "#1a1046");
          g.fillStyle = "#fff";
          for (const s of stars) { g.globalAlpha = 0.3 + s.s * 0.3; g.fillRect(s.x, s.y, s.s, s.s); }
          g.globalAlpha = 1;
          g.fillStyle = "#3b2580"; g.beginPath(); g.arc(90, 120, 46, 0, TAU); g.fill();
          g.strokeStyle = "#19b3e0"; g.lineWidth = 4; g.beginPath(); g.ellipse(90, 120, 74, 16, -0.3, 0, TAU); g.stroke();
          for (const k of rocks) {
            g.save(); g.translate(k.x, k.y); g.rotate(k.rot);
            g.beginPath(); k.shape.forEach((m, i) => { const a = i / k.shape.length * TAU; g[i ? "lineTo" : "moveTo"](Math.cos(a) * k.r * m, Math.sin(a) * k.r * m); }); g.closePath();
            g.fillStyle = "#8a7560"; g.fill(); g.strokeStyle = "#5d4c3c"; g.lineWidth = 3; g.stroke();
            g.fillStyle = "#6e5c4a"; g.beginPath(); g.arc(-10, -8, 5, 0, TAU); g.arc(9, 10, 4, 0, TAU); g.fill();
            g.restore();
            txt(g, String(k.n), k.x, k.y + 1, 22, "#fff", { stroke: "#2a1d12", lw: 5 });
          }
          g.fillStyle = "#19b3e0";
          for (const s of shots) { rr(g, s.x - 2.5, s.y - 10, 5, 18, 2); g.fill(); }
          // saucer with an alien pilot
          buddy(g, ship.x, ship.y - 16, 13, "#7dde6a");
          g.fillStyle = "rgba(160,220,255,.35)"; g.beginPath(); g.arc(ship.x, ship.y - 8, 24, Math.PI, 0); g.fill();
          g.fillStyle = "#9aa0c8"; g.beginPath(); g.ellipse(ship.x, ship.y, 48, 14, 0, 0, TAU); g.fill();
          g.fillStyle = "#6b7099"; g.beginPath(); g.ellipse(ship.x, ship.y + 3, 48, 10, 0, 0, Math.PI); g.fill();
          for (let i = -3; i <= 3; i++) { g.fillStyle = (Math.floor(A.t * 6) + i) % 2 ? "#ffd36b" : "#ff7ad6"; g.beginPath(); g.arc(ship.x + i * 12, ship.y + 3, 3, 0, TAU); g.fill(); }
          banner(g, `Shoot the ${rule().name}`, 30, bannerT > 0 && Math.floor(bannerT * 4) % 2 ? 26 : 22, "rgba(163,22,108,.9)");
          txt(g, hearts(lives), 16, H - 20, 16, "#fff", { align: "left", font: EMO });
        },
      });
      stat();
    },
  };

  // =====================================================================
  // 3. Healthy Hero: catch the healthy food, dodge the junk
  // =====================================================================
  const HEALTHY = [["🍎", "Apples have fibre"], ["🥦", "Broccoli has vitamin C"], ["🥕", "Carrots have vitamin A"], ["🍌", "Bananas have potassium"],
    ["🍊", "Oranges have vitamin C"], ["🍓", "Strawberries have vitamin C"], ["🐟", "Fish has protein"], ["🥚", "Eggs have protein"],
    ["🥛", "Milk has calcium for bones"], ["🥬", "Leafy greens have iron"], ["🍇", "Grapes count as fruit too"], ["🥒", "Cucumbers are mostly water"]];
  const JUNK = [["🍩", "Too much sugar!"], ["🍭", "Too much sugar!"], ["🍬", "Sweets rot your teeth!"], ["🍟", "Too salty and greasy!"],
    ["🍔", "A treat, not every day!"], ["🧁", "Too much sugar!"], ["🥤", "Fizzy drinks are full of sugar!"]];
  GAMES["healthy-hero"] = {
    best: "high", unit: "caught",
    run(ctx) {
      const chef = { x: W / 2, step: 0, look: 0, ouch: 0 };
      let foods = [], score = 0, lives = 3, spawnT = 0.5, fact = "Catch the healthy food!", factT = 3;
      const CATCH_Y = H - 46;
      const stat = () => ctx.status(`${hearts(lives)} · ${score} caught`);
      const A = arcade(ctx, {
        title: "Healthy Hero",
        help: ["Move the chef with ◀ ▶ or by dragging.", "Catch fruit, veg and other healthy food in the basket.", "Catch junk food and you lose a life."],
        buttons: [["left", "◀"], ["right", "▶"]],
        update(dt) {
          const dir = (A.held.has("right") ? 1 : 0) - (A.held.has("left") ? 1 : 0);
          let dx = dir * 420 * dt;
          if (A.ptr.down) dx = clamp(A.ptr.x - chef.x, -520 * dt, 520 * dt);
          chef.x = clamp(chef.x + dx, 50, W - 50);
          if (Math.abs(dx) > 0.5) { chef.step += dt * 18; chef.look = Math.sign(dx); }
          chef.ouch -= dt; factT -= dt;
          spawnT -= dt;
          if (spawnT <= 0) {
            const good = Math.random() < 0.58, [e, msg] = pick(good ? HEALTHY : JUNK);
            foods.push({ x: rand(40, W - 40), y: -30, vy: rnd(110, 150) + score * 3, e, msg, good, rot: rnd(-0.4, 0.4) });
            spawnT = Math.max(0.42, 1.0 - score * 0.015);
          }
          for (const f of foods) {
            f.y += f.vy * dt;
            if (!f.gone && f.y > CATCH_Y - 18 && f.y < CATCH_Y + 14 && Math.abs(f.x - chef.x) < 50) {
              f.gone = true;
              if (f.good) { score++; stat(); fact = f.msg; factT = 2.5; A.burst(f.x, CATCH_Y, "#7dffb0", 10); A.say("+1", f.x, CATCH_Y - 40, "#7dffb0"); }
              else {
                lives--; stat(); chef.ouch = 0.8; A.say(f.msg, f.x, CATCH_Y - 50, "#ff8fa3"); A.burst(f.x, CATCH_Y, "#ff8fa3", 14);
                if (lives <= 0) A.end(score, `You caught ${score} healthy foods. Great cooking!`);
              }
            }
            if (f.y > H + 30) f.gone = true;
          }
          foods = foods.filter(f => !f.gone);
        },
        draw(g) {
          grad(g, "#9fe0ff", "#e8f8ff");
          g.fillStyle = "#ffe48a"; g.beginPath(); g.arc(680, 70, 34, 0, TAU); g.fill();
          g.fillStyle = "#fff";
          for (const [cx, cy] of [[160, 80], [420, 55]]) { g.beginPath(); g.arc(cx, cy, 22, 0, TAU); g.arc(cx + 26, cy - 8, 26, 0, TAU); g.arc(cx + 54, cy, 20, 0, TAU); g.fill(); }
          g.fillStyle = "#8fd16a"; g.fillRect(0, H - 34, W, 34);
          g.fillStyle = "#6bb84a"; for (let x = 0; x < W; x += 24) { g.beginPath(); g.arc(x + 12, H - 34, 12, Math.PI, 0); g.fill(); }
          for (const f of foods) { g.save(); g.translate(f.x, f.y); g.rotate(f.rot); emo(g, f.e, 0, 0, 42); g.restore(); }
          buddy(g, chef.x, H - 78, 30, "#ffb3a7", { hat: "chef", step: chef.step, look: chef.look, mood: chef.ouch > 0 ? "ouch" : "" });
          rr(g, chef.x - 46, CATCH_Y - 6, 92, 30, 8); g.fillStyle = "#b87a3d"; g.fill();
          g.strokeStyle = "#8a5526"; g.lineWidth = 2;
          for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(chef.x - 46 + i * 15.3, CATCH_Y - 6); g.lineTo(chef.x - 46 + i * 15.3, CATCH_Y + 24); g.stroke(); }
          g.beginPath(); g.moveTo(chef.x - 46, CATCH_Y + 9); g.lineTo(chef.x + 46, CATCH_Y + 9); g.stroke();
          if (factT > 0) banner(g, fact, 30, 20, "rgba(26,155,90,.92)");
          txt(g, hearts(lives), 16, H - 17, 16, "#fff", { align: "left", font: EMO });
        },
      });
      stat();
    },
  };

  // =====================================================================
  // 4. Recycle Rush: drop each item into the right bin
  // =====================================================================
  const BINS = [{ name: "Paper", color: "#1f6fd1" }, { name: "Plastic & cans", color: "#d99a0b" }, { name: "Glass", color: "#1a9b5a" }, { name: "Food waste", color: "#7a4a2a" }];
  const TRASH = [["📰", "Newspaper", 0], ["📦", "Cardboard box", 0], ["✉️", "Envelope", 0], ["📄", "Sheet of paper", 0],
    ["🧴", "Plastic bottle", 1], ["🥫", "Food tin", 1], ["🥤", "Drinks can", 1],
    ["🍾", "Glass bottle", 2], ["🫙", "Glass jar", 2], ["🍷", "Wine bottle", 2],
    ["🍌", "Banana peel", 3], ["🍎", "Apple core", 3], ["🥚", "Egg shells", 3], ["🥔", "Potato peelings", 3]];
  GAMES["recycle-rush"] = {
    best: "high", unit: "sorted",
    run(ctx) {
      const LANE = W / 4, RAIL = 74, BIN_TOP = H - 118;
      const bot = { lane: 1, x: LANE * 1.5, look: 0, step: 0 };
      let item = null, holdT = 0, holdMax = 6, score = 0, lives = 3, wait = 0.3, dropAt = -1;
      const stat = () => ctx.status(`${hearts(lives)} · ${score} sorted`);
      function nextItem() {
        const [e, name, bin] = pick(TRASH);
        holdMax = Math.max(2.6, 6 - score * 0.2);
        item = { e, name, bin, x: bot.x, y: RAIL + 62, vy: 0, falling: false };
        holdT = holdMax;
      }
      const drop = () => { if (item && !item.falling) { item.falling = true; item.x = LANE * (bot.lane + 0.5); } };
      const A = arcade(ctx, {
        title: "Recycle Rush",
        help: ["Move the robot with ◀ ▶ and drop with ▼ or Space.", "On a phone, tap above a bin to drop it there.", "Put every item in the right bin before time runs out!"],
        buttons: [["left", "◀"], ["action", "Drop ▼"], ["right", "▶"]],
        start: nextItem,
        update(dt) {
          if (A.hit.has("left")) { bot.lane = Math.max(0, bot.lane - 1); dropAt = -1; }
          if (A.hit.has("right")) { bot.lane = Math.min(3, bot.lane + 1); dropAt = -1; }
          if (A.ptr.tap) { bot.lane = clamp(Math.floor(A.ptr.x / LANE), 0, 3); dropAt = bot.lane; }
          const tx = LANE * (bot.lane + 0.5), dx = tx - bot.x;
          bot.x += clamp(dx, -700 * dt, 700 * dt);
          if (Math.abs(dx) > 1) { bot.step += dt * 20; bot.look = Math.sign(dx); }
          if (dropAt === bot.lane && Math.abs(tx - bot.x) < 2) { drop(); dropAt = -1; }
          if (A.hit.has("action") || A.hit.has("down")) { bot.x = tx; drop(); }
          if (!item) { wait -= dt; if (wait <= 0) nextItem(); return; }
          if (!item.falling) {
            item.x = bot.x; holdT -= dt;
            if (holdT <= 0) { bot.x = tx; drop(); }
            return;
          }
          item.vy += 1400 * dt; item.y += item.vy * dt;
          if (item.y > BIN_TOP + 20) {
            const lane = clamp(Math.floor(item.x / LANE), 0, 3);
            if (lane === item.bin) { score++; stat(); A.say(`✓ ${item.name}`, item.x, BIN_TOP - 30, "#7dffb0"); A.burst(item.x, BIN_TOP, "#7dffb0", 16); }
            else {
              lives--; stat();
              A.say(`${item.name} → ${BINS[item.bin].name}`, item.x, BIN_TOP - 30, "#ff8fa3", 20);
              A.burst(item.x, BIN_TOP, "#ff8fa3", 16);
              if (lives <= 0) A.end(score, `You sorted ${score} items. The planet says thanks!`);
            }
            item = null; wait = 0.45;
          }
        },
        draw(g) {
          grad(g, "#c9ecff", "#eef8ff");
          g.fillStyle = "#b9c2d8"; g.fillRect(0, H - 22, W, 22);
          g.strokeStyle = "#5c6390"; g.lineWidth = 6; g.beginPath(); g.moveTo(0, RAIL); g.lineTo(W, RAIL); g.stroke();
          BINS.forEach((b, i) => {
            const x = i * LANE + 18, w = LANE - 36;
            rr(g, x, BIN_TOP, w, H - BIN_TOP - 10, 12); g.fillStyle = b.color; g.fill();
            rr(g, x - 6, BIN_TOP - 10, w + 12, 18, 6); g.fillStyle = "rgba(0,0,0,.25)"; g.fill();
            txt(g, b.name, x + w / 2, BIN_TOP + 38, 19, "#fff");
            txt(g, "♻", x + w / 2, BIN_TOP + 74, 26, "rgba(255,255,255,.55)");
          });
          // robot on the rail
          g.fillStyle = "#5c6390"; rr(g, bot.x - 16, RAIL - 8, 32, 14, 6); g.fill();
          buddy(g, bot.x, RAIL + 22, 22, "#7fd6e8", { hat: "robot", step: bot.step, look: bot.look, feet: "#5c6390" });
          if (item) {
            if (!item.falling) {
              g.strokeStyle = "#5c6390"; g.lineWidth = 4; g.beginPath(); g.moveTo(bot.x, RAIL + 44); g.lineTo(bot.x, RAIL + 50); g.stroke();
              emo(g, item.e, bot.x, RAIL + 72, 40);
              const k = clamp(holdT / holdMax, 0, 1);
              rr(g, bot.x - 34, RAIL + 100, 68, 8, 4); g.fillStyle = "rgba(0,0,0,.15)"; g.fill();
              rr(g, bot.x - 34, RAIL + 100, 68 * k, 8, 4); g.fillStyle = k < 0.3 ? "#c0283d" : "#a3166c"; g.fill();
              txt(g, item.name, bot.x, RAIL + 124, 17, "#1b1030", { font: BODY });
            } else emo(g, item.e, item.x, item.y, 40);
          }
          txt(g, hearts(lives), 16, 22, 16, "#fff", { align: "left", font: EMO });
          txt(g, `Sorted ${score}`, W - 16, 24, 20, "#3b2580", { align: "right" });
        },
      });
      stat();
    },
  };

  // =====================================================================
  // 5. Word Worm: spell the word by eating letters in order
  // =====================================================================
  const WORM_WORDS = [["PLANET", "Travels around a star"], ["OXYGEN", "Gas we breathe"], ["MAGNET", "Pulls iron towards it"], ["GALAXY", "A huge group of stars"],
    ["CASTLE", "Where a king or queen lives"], ["FOSSIL", "Ancient remains in rock"], ["JUNGLE", "Thick tropical forest"], ["ORBIT", "A path around a planet"],
    ["ENERGY", "Power to do work"], ["ISLAND", "Land with water all around"], ["PIXEL", "Tiny dot on a screen"], ["DESERT", "A very dry place"],
    ["COMET", "Icy ball with a glowing tail"], ["RIVER", "Water flowing to the sea"], ["SHADOW", "Made when light is blocked"], ["VOLCANO", "Mountain that can erupt"]];
  GAMES["word-worm"] = {
    best: "high", unit: "words",
    run(ctx) {
      const CELL = 25, COLS = 32, ROWS = 16, OY = 50;
      const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
      let worm, dir, nextDir, stepT = 0, stepMax = 0.16, items = [], word = "", clue = "", got = 0, score = 0, lives = 3, pause = 0, queue = shuffle(WORM_WORDS);
      const stat = () => ctx.status(`${hearts(lives)} · ${score} words`);
      const reset = () => { worm = [{ x: 8, y: 8 }, { x: 7, y: 8 }, { x: 6, y: 8 }, { x: 5, y: 8 }]; dir = { x: 1, y: 0 }; nextDir = dir; };
      const free = () => {
        for (;;) {
          const c = { x: rand(1, COLS - 2), y: rand(1, ROWS - 2) };
          if (worm.some(s => s.x === c.x && s.y === c.y) || items.some(i => Math.abs(i.x - c.x) + Math.abs(i.y - c.y) < 3)) continue;
          if (Math.abs(c.x - worm[0].x) + Math.abs(c.y - worm[0].y) < 4) continue;
          return c;
        }
      };
      function place() {
        items = [];
        const need = word[got];
        items.push({ ...free(), ch: need });
        const decoys = shuffle([...ABC].filter(c => c !== need)).slice(0, 3);
        for (const ch of decoys) items.push({ ...free(), ch });
      }
      function newWord() { if (!queue.length) queue = shuffle(WORM_WORDS); [word, clue] = queue.pop(); got = 0; place(); }
      function hurt(msg) {
        lives--; stat(); pause = 0.9;
        A.say(msg, W / 2, H / 2, "#ff8fa3", 24);
        if (lives <= 0) A.end(score, `You spelled ${score} ${score === 1 ? "word" : "words"}. The last one was ${word}.`);
      }
      const turn = (x, y) => { if (x !== -dir.x || y !== -dir.y) nextDir = { x, y }; };
      reset(); newWord();
      const A = arcade(ctx, {
        title: "Word Worm",
        help: ["Steer the worm with the arrow keys, by swiping, or with the buttons.", "Eat the letters in the right order to spell the word.", "Wrong letters, walls and your own tail cost a life."],
        buttons: [["left", "◀"], ["up", "▲"], ["down", "▼"], ["right", "▶"]],
        update(dt) {
          if (A.hit.has("left")) turn(-1, 0); if (A.hit.has("right")) turn(1, 0);
          if (A.hit.has("up")) turn(0, -1); if (A.hit.has("down")) turn(0, 1);
          if (A.ptr.release) {
            const dx = A.ptr.x - A.ptr.sx, dy = A.ptr.y - A.ptr.sy;
            if (Math.max(Math.abs(dx), Math.abs(dy)) > 24) Math.abs(dx) > Math.abs(dy) ? turn(Math.sign(dx), 0) : turn(0, Math.sign(dy));
          }
          if (pause > 0) { pause -= dt; return; }
          stepT -= dt;
          if (stepT > 0) return;
          stepT = stepMax;
          dir = nextDir;
          const head = { x: worm[0].x + dir.x, y: worm[0].y + dir.y };
          if (head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS || worm.slice(0, -1).some(s => s.x === head.x && s.y === head.y)) {
            hurt("Ouch! Watch the walls."); if (lives > 0) { reset(); place(); } return;
          }
          worm.unshift(head);
          const it = items.find(i => i.x === head.x && i.y === head.y);
          if (!it) { worm.pop(); return; }
          if (it.ch === word[got]) {
            got++; A.burst(head.x * CELL + CELL / 2, OY + head.y * CELL + CELL / 2, "#7dffb0", 10);
            if (got === word.length) { score++; stat(); A.say(`${word}! +1`, W / 2, H / 2, "#7dffb0", 30); stepMax = Math.max(0.085, stepMax - 0.008); newWord(); }
            else place();
          } else { worm.pop(); hurt(`Need the letter ${word[got]}, not ${it.ch}`); if (lives > 0) place(); }
        },
        draw(g) {
          g.fillStyle = "#7ccf6a"; g.fillRect(0, 0, W, H);
          for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if ((x + y) % 2) { g.fillStyle = "#72c460"; g.fillRect(x * CELL, OY + y * CELL, CELL, CELL); }
          for (const it of items) {
            const cx = it.x * CELL + CELL / 2, cy = OY + it.y * CELL + CELL / 2;
            g.fillStyle = "#fff6dc"; g.beginPath(); g.arc(cx, cy, 12, 0, TAU); g.fill();
            g.strokeStyle = "#c79a3a"; g.lineWidth = 2; g.stroke();
            txt(g, it.ch, cx, cy + 1, 16, "#3b2580");
          }
          for (let i = worm.length - 1; i >= 0; i--) {
            const s = worm[i], cx = s.x * CELL + CELL / 2, cy = OY + s.y * CELL + CELL / 2;
            g.fillStyle = i % 2 ? "#ff7ab8" : "#ff94c6"; g.beginPath(); g.arc(cx, cy, i ? 11 : 13, 0, TAU); g.fill();
          }
          const hd = worm[0], hx = hd.x * CELL + CELL / 2 + dir.x * 3, hy = OY + hd.y * CELL + CELL / 2 + dir.y * 3;
          for (const s of [-1, 1]) {
            const ex = hx + (dir.y ? s * 5 : 0), ey = hy + (dir.x ? s * 5 : 0) - (dir.y ? 0 : 2);
            g.fillStyle = "#fff"; g.beginPath(); g.arc(ex, ey, 4, 0, TAU); g.fill();
            g.fillStyle = "#1b1030"; g.beginPath(); g.arc(ex + dir.x * 1.5, ey + dir.y * 1.5, 2, 0, TAU); g.fill();
          }
          g.fillStyle = "#24164f"; g.fillRect(0, 0, W, OY);
          const shown = [...word].map((c, i) => i < got ? c : "_").join(" ");
          txt(g, shown, 24, OY / 2 + 1, 26, "#ffd36b", { align: "left" });
          txt(g, "Clue: " + clue, W - 20, OY / 2, 16, "#e4e3f8", { align: "right", font: BODY });
        },
      });
      stat();
    },
  };

  // =====================================================================
  // 6. Mole Mayhem: whack the moles holding the right type of word
  // =====================================================================
  const WORD_TYPES = {
    noun: { label: "NOUNS", hint: "naming words", words: ["river", "teacher", "castle", "apple", "city", "pencil", "dragon", "mountain", "island", "elephant", "window", "banana"] },
    verb: { label: "VERBS", hint: "doing words", words: ["write", "sing", "explore", "eat", "think", "arrive", "choose", "forget", "carry", "speak", "grow", "bring"] },
    adjective: { label: "ADJECTIVES", hint: "describing words", words: ["happy", "tiny", "clever", "bright", "noisy", "gentle", "purple", "fluffy", "ancient", "shiny", "huge", "cheerful"] },
  };
  GAMES["mole-mayhem"] = {
    best: "high", unit: "points",
    run(ctx) {
      const HX = [250, 400, 550], HY = [180, 290, 400];
      const holes = HY.flatMap(y => HX.map(x => ({ x, y })));
      const order = shuffle(Object.keys(WORD_TYPES));
      let moles = [], score = 0, spawnT = 0.4, mallet = null;
      const kind = () => order[Math.min(2, Math.floor(A.t / 20))];
      const left = () => Math.max(0, Math.ceil(60 - A.t));
      let shownLeft = -1;
      const stat = () => ctx.status(`⏱ ${left()}s · ${score} points`);
      function whack(m) {
        m.hit = true; m.t = Math.max(m.t, m.dur - 0.25);
        const k = kind();
        if (m.type === k) { score++; A.say("+1", m.x, m.y - 110, "#7dffb0"); A.burst(m.x, m.y - 60, "#ffd36b", 14); }
        else { score = Math.max(0, score - 1); A.say(`"${m.word}" is ${m.type === "adjective" ? "an" : "a"} ${m.type}`, m.x, m.y - 110, "#ff8fa3", 19); }
        stat();
      }
      const reach = m => clamp(Math.min(m.t / 0.15, (m.dur - m.t) / 0.15, 1), 0, 1);
      const A = arcade(ctx, {
        title: "Mole Mayhem",
        help: ["Moles pop up holding words. Whack the ones that match the rule!", "Click or tap a mole, or press keys 1 to 9 (1 is top left).", "Right word +1, wrong word −1. The rule changes every 20 seconds."],
        onKey(key) {
          const i = "123456789".indexOf(key);
          if (i < 0) return false;
          mallet = { x: holes[i].x + 30, y: holes[i].y - 70, t: 0.15 };
          const m = moles.find(o => o.hole === i && !o.hit && reach(o) > 0.4);
          if (m) whack(m);
          return true;
        },
        update(dt) {
          if (left() !== shownLeft) { shownLeft = left(); stat(); }
          if (A.t >= 60) return A.end(score, `Time's up! You scored ${score} points.`);
          if (mallet) mallet.t -= dt;
          spawnT -= dt;
          if (spawnT <= 0 && moles.length < 3) {
            const freeHoles = holes.map((_, i) => i).filter(i => !moles.some(m => m.hole === i));
            const i = pick(freeHoles), k = kind();
            const type = Math.random() < 0.5 ? k : pick(Object.keys(WORD_TYPES).filter(t => t !== k));
            moles.push({ hole: i, x: holes[i].x, y: holes[i].y, type, word: pick(WORD_TYPES[type].words), t: 0, dur: Math.max(1.2, 1.9 - A.t * 0.01), hit: false });
            spawnT = Math.max(0.4, 0.85 - A.t * 0.006);
          }
          if (A.ptr.tap) {
            mallet = { x: A.ptr.x + 20, y: A.ptr.y - 20, t: 0.15 };
            const m = moles.find(o => !o.hit && reach(o) > 0.4 && Math.abs(A.ptr.x - o.x) < 60 && A.ptr.y > o.y - 125 && A.ptr.y < o.y + 15);
            if (m) whack(m);
          }
          for (const m of moles) m.t += dt;
          moles = moles.filter(m => m.t < m.dur);
        },
        draw(g) {
          grad(g, "#8fd16a", "#4f9c3a");
          g.fillStyle = "rgba(255,255,255,.08)";
          for (let i = 0; i < 40; i++) { const x = (i * 97) % W, y = 70 + (i * 53) % 380; g.fillRect(x, y, 3, 10); }
          holes.forEach((h, i) => {
            g.fillStyle = "#3b2a1a"; g.beginPath(); g.ellipse(h.x, h.y, 64, 19, 0, 0, TAU); g.fill();
            const m = moles.find(o => o.hole === i);
            if (m) {
              const p = reach(m), cy = h.y + 36 - 72 * p;
              g.save(); g.beginPath(); g.rect(0, 0, W, h.y); g.clip();
              buddy(g, h.x, cy, 34, "#9a6a46", { mood: m.hit ? "ouch" : "", feet: "#7a4f32" });
              g.fillStyle = "#f2a0a0"; g.beginPath(); g.ellipse(h.x, cy - 2, 7, 5, 0, 0, TAU); g.fill();
              const sy = cy - 58;
              g.fillStyle = "#7a4f32"; g.fillRect(h.x - 3, sy, 6, 30);
              g.font = HEAD(20); const w = Math.max(90, g.measureText(m.word).width + 24);
              rr(g, h.x - w / 2, sy - 18, w, 34, 6); g.fillStyle = "#f6dfb2"; g.fill(); g.strokeStyle = "#a8773f"; g.lineWidth = 3; g.stroke();
              txt(g, m.word, h.x, sy, 20, "#3b2580");
              g.restore();
            }
            g.fillStyle = "#6b4a2c"; g.beginPath(); g.ellipse(h.x, h.y + 4, 68, 14, 0, 0, Math.PI); g.fill();
            txt(g, String(i + 1), h.x + 74, h.y + 10, 14, "rgba(255,255,255,.6)");
          });
          if (mallet && mallet.t > 0) {
            g.save(); g.translate(mallet.x, mallet.y); g.rotate(-0.6 + (0.15 - mallet.t) * 6);
            g.fillStyle = "#8a5526"; g.fillRect(-4, 0, 8, 60);
            rr(g, -26, -16, 52, 30, 8); g.fillStyle = "#e2493a"; g.fill();
            g.restore();
          }
          const T = WORD_TYPES[kind()];
          banner(g, `Whack the ${T.label} (${T.hint})`, 30, 22, "rgba(36,22,79,.9)");
          txt(g, `⏱ ${left()}`, W - 20, 30, 22, "#fff", { align: "right", stroke: "#24164f" });
        },
      });
      stat();
    },
  };

  // =====================================================================
  // 7. Monster Maths Quest: answer to attack, wrong answers let the monster hit back
  // =====================================================================
  const MONSTERS = [
    { name: "Slime", hp: 3, kind: "slime", color: "#3fcf6e" },
    { name: "Bat", hp: 4, kind: "bat", color: "#7a52c9" },
    { name: "Rock Golem", hp: 5, kind: "golem", color: "#8a8fa3" },
    { name: "Ice Slime", hp: 5, kind: "slime", color: "#7fd6ff" },
    { name: "Fire Dragon", hp: 7, kind: "dragon", color: "#e2493a" },
  ];
  function drawMonster(g, m, x, y, t, hurt) {
    g.save(); g.translate(x, y);
    if (hurt > 0) g.translate(Math.sin(hurt * 60) * 6, 0);
    const c = m.color, eye = (ex, ey, s = 1) => {
      g.fillStyle = "#fff"; g.beginPath(); g.arc(ex, ey, 9 * s, 0, TAU); g.fill();
      g.fillStyle = "#1b1030"; g.beginPath(); g.arc(ex - 2, ey + 1, 4.5 * s, 0, TAU); g.fill();
    };
    if (m.kind === "slime") {
      const s = 1 + Math.sin(t * 4) * 0.05;
      g.scale(1 / s, s);
      g.fillStyle = c; g.beginPath(); g.moveTo(-60, 50); g.quadraticCurveTo(-66, -50, 0, -56); g.quadraticCurveTo(66, -50, 60, 50); g.closePath(); g.fill();
      g.fillStyle = "rgba(255,255,255,.3)"; g.beginPath(); g.ellipse(-26, -26, 14, 9, -0.5, 0, TAU); g.fill();
      eye(-18, -4); eye(18, -4);
      g.strokeStyle = "#1b1030"; g.lineWidth = 4; g.beginPath(); g.arc(0, 14, 10, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke();
    } else if (m.kind === "bat") {
      const f = Math.sin(t * 12) * 0.4; g.translate(0, Math.sin(t * 3) * 10 - 30);
      g.fillStyle = c;
      for (const s of [-1, 1]) { g.save(); g.scale(s, 1); g.rotate(f); g.beginPath(); g.moveTo(20, -5); g.lineTo(95, -35); g.lineTo(80, 0); g.lineTo(95, 18); g.lineTo(60, 10); g.lineTo(20, 20); g.closePath(); g.fill(); g.restore(); }
      g.beginPath(); g.arc(0, 0, 34, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(-26, -20); g.lineTo(-18, -50); g.lineTo(-6, -28); g.moveTo(26, -20); g.lineTo(18, -50); g.lineTo(6, -28); g.fill();
      eye(-12, -4, 0.8); eye(12, -4, 0.8);
      g.fillStyle = "#fff"; g.beginPath(); g.moveTo(-8, 14); g.lineTo(-4, 24); g.lineTo(0, 14); g.moveTo(8, 14); g.lineTo(4, 24); g.lineTo(0, 14); g.fill();
    } else if (m.kind === "golem") {
      g.fillStyle = c;
      rr(g, -55, -40, 110, 92, 14); g.fill();
      rr(g, -38, -88, 76, 54, 12); g.fill();
      rr(g, -86, -30, 30, 70, 12); g.fill(); rr(g, 56, -30, 30, 70, 12); g.fill();
      g.fillStyle = "rgba(0,0,0,.18)"; g.beginPath(); g.arc(-20, 10, 8, 0, TAU); g.arc(22, 28, 6, 0, TAU); g.fill();
      g.fillStyle = "#ffd36b"; g.shadowColor = "#ffd36b"; g.shadowBlur = 12;
      g.fillRect(-24, -66, 14, 8); g.fillRect(10, -66, 14, 8); g.shadowBlur = 0;
    } else {
      g.fillStyle = "#b8322a";
      const f = Math.sin(t * 5) * 0.25;
      for (const s of [-1, 1]) { g.save(); g.scale(s, 1); g.rotate(-f); g.beginPath(); g.moveTo(10, -30); g.lineTo(100, -95); g.lineTo(85, -30); g.lineTo(60, -10); g.closePath(); g.fill(); g.restore(); }
      g.fillStyle = c; g.beginPath(); g.ellipse(0, 10, 62, 46, 0, 0, TAU); g.fill();
      g.beginPath(); g.arc(-48, -44, 36, 0, TAU); g.fill();
      g.fillStyle = "#ffd36b"; g.beginPath(); g.ellipse(0, 22, 36, 26, 0, 0, TAU); g.fill();
      g.fillStyle = "#fff4d6"; g.beginPath(); g.moveTo(-66, -72); g.lineTo(-74, -100); g.lineTo(-54, -78); g.moveTo(-36, -76); g.lineTo(-30, -104); g.lineTo(-22, -74); g.fill();
      eye(-58, -50, 0.9); eye(-34, -50, 0.9);
      g.fillStyle = "#1b1030"; g.beginPath(); g.arc(-80, -34, 3, 0, TAU); g.fill();
    }
    g.restore();
  }
  GAMES["monster-quest"] = {
    best: "high", unit: "points",
    run(ctx) {
      const HERO = { x: 210, y: 250 }, MON = { x: 590, y: 240 };
      let mi = 0, mon, monHp, heroHp = 5, score = 0, kills = 0, q = null, qT = 0, phase = "ask", anim = null, heroHurt = 0, monHurt = 0, msg = "";
      const stat = () => ctx.status(`${"❤️".repeat(heroHp)}${"🖤".repeat(5 - heroHp)} · ${score} points · ${kills} beaten`);
      function newMonster() {
        const base = MONSTERS[mi % MONSTERS.length];
        mon = { ...base, hp: base.hp + Math.floor(mi / MONSTERS.length) * 2 };
        monHp = mon.hp; msg = `A wild ${mon.name} appears!`;
      }
      function newQ() {
        let a, b, text, ans;
        if (mi === 0) { a = pick([2, 5, 10]); b = rand(1, 10); }
        else if (mi === 1) { a = pick([3, 4]); b = rand(2, 10); }
        else if (mi === 2) { a = rand(2, 9); b = rand(2, 9); }
        else { a = rand(2, 12); b = rand(2, 12); }
        if (mi >= 3 && Math.random() < 0.35) { ans = b; text = `${a * b} ÷ ${a}`; }
        else { ans = a * b; text = `${a} × ${b}`; }
        const opts = new Set([ans]);
        const near = ans === b ? [b + 1, b - 1, b + 2, a] : [ans + a, ans - a, ans + b, ans - b, ans + 1, ans - 1, ans + 10];
        for (const n of shuffle(near)) if (opts.size < 4 && n > 0) opts.add(n);
        while (opts.size < 4) opts.add(ans + rand(2, 12));
        q = { text, ans, opts: shuffle([...opts]) };
        qT = Math.max(6, 10 - mi * 0.5); phase = "ask";
      }
      function answer(i) {
        if (phase !== "ask") return;
        const right = q.opts[i] === q.ans;
        q.picked = i;
        if (right) { score++; anim = { who: "hero", t: 0 }; msg = "Correct! Attack!"; }
        else { anim = { who: "mon", t: 0 }; msg = i < 0 ? `Too slow! ${q.text} = ${q.ans}` : `Oops! ${q.text} = ${q.ans}`; }
        phase = "anim"; stat();
      }
      const BTN = i => ({ x: 40 + i * 185, y: 370, w: 170, h: 62 });
      newMonster(); newQ();
      const A = arcade(ctx, {
        title: "Monster Maths Quest",
        help: ["Your knight attacks when you answer correctly.", "Click an answer, or press 1, 2, 3 or 4.", "Wrong or too slow, and the monster hits back. You have 5 hearts."],
        onKey(key) { const i = "1234".indexOf(key); if (i < 0) return false; answer(i); return true; },
        update(dt) {
          heroHurt -= dt; monHurt -= dt;
          if (phase === "ask") {
            qT -= dt;
            if (qT <= 0) answer(-1);
            if (A.ptr.tap) for (let i = 0; i < 4; i++) { const b = BTN(i); if (A.ptr.x > b.x && A.ptr.x < b.x + b.w && A.ptr.y > b.y && A.ptr.y < b.y + b.h) answer(i); }
          } else if (phase === "anim") {
            const before = anim.t; anim.t += dt;
            if (before < 0.35 && anim.t >= 0.35) {
              if (anim.who === "hero") { monHp--; monHurt = 0.4; A.burst(MON.x, MON.y - 40, "#ffd36b", 16); A.say("-1", MON.x, MON.y - 120, "#ffd36b", 28); }
              else { heroHp--; heroHurt = 0.5; A.burst(HERO.x, HERO.y - 20, "#ff8fa3", 16); A.say("-1 ❤", HERO.x, HERO.y - 90, "#ff8fa3", 26); stat(); }
            }
            if (anim.t >= 0.9) {
              if (heroHp <= 0) { phase = "done"; return A.end(score, `You beat ${kills} ${kills === 1 ? "monster" : "monsters"} and got ${score} answers right.`); }
              if (monHp <= 0) { kills++; stat(); phase = "win"; anim.t = 0; msg = `You beat the ${mon.name}!`; A.burst(MON.x, MON.y - 30, mon.color, 40, 320); }
              else newQ();
            }
          } else if (phase === "win") {
            anim.t += dt;
            if (anim.t > 1.3) { mi++; newMonster(); newQ(); }
          }
        },
        draw(g) {
          grad(g, "#2a1a5e", "#6b3fa0");
          g.fillStyle = "rgba(255,255,255,.06)";
          for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(i * 160 - 40, 330); g.lineTo(i * 160 + 40, 140 + (i % 2) * 40); g.lineTo(i * 160 + 120, 330); g.fill(); }
          g.fillStyle = "#3b2a5a"; g.fillRect(0, 300, W, 150);
          g.fillStyle = "#4b3a70"; g.beginPath(); g.ellipse(HERO.x, 300, 110, 18, 0, 0, TAU); g.ellipse(MON.x, 300, 130, 20, 0, 0, TAU); g.fill();
          let hx = HERO.x, mx = MON.x;
          if (anim && phase === "anim") { const k = Math.sin(Math.min(1, anim.t / 0.7) * Math.PI); if (anim.who === "hero") hx += k * 230; else mx -= k * 230; }
          if (phase !== "win" || anim.t < 0.2) drawMonster(g, mon, mx, MON.y, A.t, monHurt);
          buddy(g, hx, HERO.y, 38, "#5b8cff", { hat: "knight", look: 1, mood: heroHurt > 0 ? "ouch" : "", step: phase === "anim" ? A.t * 20 : 0 });
          g.save(); g.translate(hx + 40, HERO.y + 6); g.rotate(anim && anim.who === "hero" && phase === "anim" ? -1.2 + anim.t * 3 : -0.5);
          g.fillStyle = "#d9dcef"; g.fillRect(-4, -62, 8, 58); g.fillStyle = "#ffd36b"; g.fillRect(-14, -6, 28, 6); g.fillStyle = "#8a5526"; g.fillRect(-3, 0, 6, 14);
          g.restore();
          // health bars
          const bar = (x, y, v, max, label, col) => {
            txt(g, label, x, y - 14, 16, "#fff", { font: BODY });
            rr(g, x - 70, y, 140, 12, 6); g.fillStyle = "rgba(0,0,0,.35)"; g.fill();
            rr(g, x - 70, y, 140 * Math.max(0, v) / max, 12, 6); g.fillStyle = col; g.fill();
          };
          bar(HERO.x, 140, heroHp, 5, "You", "#7dffb0");
          bar(MON.x, 110, monHp, mon.hp, mon.name, "#ff7a8c");
          // question and answers
          banner(g, phase === "ask" && q ? `${q.text} = ?` : msg, 36, 28, "rgba(13,14,34,.85)");
          if (phase === "ask") {
            const k = clamp(qT / Math.max(6, 10 - mi * 0.5), 0, 1);
            rr(g, W / 2 - 120, 62, 240, 6, 3); g.fillStyle = "rgba(255,255,255,.2)"; g.fill();
            rr(g, W / 2 - 120, 62, 240 * k, 6, 3); g.fillStyle = k < 0.3 ? "#ff7a8c" : "#19b3e0"; g.fill();
          }
          if (q) for (let i = 0; i < 4; i++) {
            const b = BTN(i);
            let col = "#f6dfb2";
            if (phase !== "ask" && q.opts[i] === q.ans) col = "#7dffb0"; else if (phase !== "ask" && i === q.picked) col = "#ff8fa3";
            rr(g, b.x, b.y, b.w, b.h, 12); g.fillStyle = col; g.fill(); g.strokeStyle = "#a8773f"; g.lineWidth = 3; g.stroke();
            txt(g, String(q.opts[i]), b.x + b.w / 2, b.y + b.h / 2 + 1, 28, "#24164f");
            txt(g, String(i + 1), b.x + 14, b.y + 14, 13, "#a8773f");
          }
        },
      });
      stat();
    },
  };

  // =====================================================================
  // 8. Sky Climber: bounce upward and pass famous landmarks
  // =====================================================================
  const LANDMARKS = [[5.5, "🦒", "a giraffe (about 5.5 m)"], [30, "🐋", "a blue whale standing on its tail (about 30 m)"], [93, "🗽", "the Statue of Liberty (93 m)"],
    [139, "🔺", "the Great Pyramid of Giza (about 139 m)"], [330, "🗼", "the Eiffel Tower (330 m)"], [443, "🏙️", "the Empire State Building (443 m)"],
    [828, "🏗️", "the Burj Khalifa (828 m), the world's tallest building"]];
  GAMES["sky-climber"] = {
    best: "high", unit: "m",
    run(ctx) {
      const START = 400, PX_PER_M = 10;
      const p = { x: W / 2, y: START, vy: 0, look: 0, squash: 1 };
      let plats = [{ x: W / 2 - 60, y: START + 2, w: 120, type: "n" }], camY = 0, topY = START, best = 0, passed = -1, bannerT = 0, bannerText = "";
      const clouds = Array.from({ length: 8 }, (_, i) => ({ x: rnd(0, W), y: i * 120, s: rnd(0.7, 1.3) }));
      const meters = () => Math.max(0, (START - p.y) / PX_PER_M);
      const stat = () => ctx.status(`⬆ ${Math.floor(best)} m`);
      function gen() {
        while (topY > camY - 140) {
          const h = (START - topY) / PX_PER_M;
          topY -= rnd(62, Math.min(128, 78 + h * 0.15));
          const w = Math.max(64, 104 - h * 0.05);
          const r = Math.random();
          plats.push({ x: rnd(10, W - w - 10), y: topY, w, type: h > 40 && r < 0.25 ? "move" : r > 0.92 ? "spring" : "n", dir: pick([-1, 1]) });
        }
      }
      gen();
      const A = arcade(ctx, {
        title: "Sky Climber",
        help: ["Your climber bounces by itself. Steer with ◀ ▶ (or hold the left or right side).", "Go off one edge and you come back on the other.", "Climb past real landmarks and learn how tall they are. Don't fall!"],
        buttons: [["left", "◀"], ["right", "▶"]],
        start() { p.vy = -640; },
        update(dt) {
          let dir = (A.held.has("right") ? 1 : 0) - (A.held.has("left") ? 1 : 0);
          if (A.ptr.down) dir = A.ptr.x < W / 2 ? -1 : 1;
          p.x += dir * 330 * dt; if (dir) p.look = dir;
          if (p.x < -20) p.x = W + 20; if (p.x > W + 20) p.x = -20;
          const prev = p.y;
          p.vy += 1300 * dt; p.y += p.vy * dt;
          p.squash += (1 - p.squash) * Math.min(1, dt * 12);
          for (const pl of plats) {
            if (pl.type === "move") { pl.x += pl.dir * 80 * dt; if (pl.x < 6 || pl.x + pl.w > W - 6) pl.dir *= -1; }
            if (p.vy > 0 && prev <= pl.y && p.y >= pl.y && p.x > pl.x - 14 && p.x < pl.x + pl.w + 14) {
              p.y = pl.y; p.vy = pl.type === "spring" ? -1020 : -640; p.squash = 0.7;
              if (pl.type === "spring") A.say("Boing!", p.x, p.y - camY - 60, "#ffd36b");
            }
          }
          if (p.y - camY < 190) camY = p.y - 190;
          gen();
          plats = plats.filter(pl => pl.y - camY < H + 60);
          const m = meters();
          if (m > best) {
            best = m; stat();
            while (passed + 1 < LANDMARKS.length && best >= LANDMARKS[passed + 1][0]) {
              passed++; bannerText = `${LANDMARKS[passed][1]} Higher than ${LANDMARKS[passed][2]}!`; bannerT = 3.2;
              A.burst(p.x, p.y - camY, "#ffd36b", 24);
            }
          }
          bannerT -= dt;
          if (p.y - camY > H + 40) {
            const lm = passed >= 0 ? ` You got higher than ${LANDMARKS[passed][2]}.` : "";
            A.end(Math.floor(best), `You climbed ${Math.floor(best)} metres.${lm}`);
          }
        },
        draw(g) {
          const k = clamp(best / 850, 0, 1);
          grad(g, mix("#7fd0ff", "#0b0b2a", k), mix("#e6f7ff", "#3b2580", k));
          if (k > 0.4) { g.fillStyle = "#fff"; for (let i = 0; i < 50; i++) { g.globalAlpha = (k - 0.4) * 1.5 * ((i % 3) / 3 + 0.3); g.fillRect((i * 151) % W, (i * 97 - camY * 0.05) % H < 0 ? ((i * 97 - camY * 0.05) % H) + H : (i * 97 - camY * 0.05) % H, 2, 2); } g.globalAlpha = 1; }
          g.fillStyle = `rgba(255,255,255,${0.85 - k * 0.6})`;
          for (const c of clouds) {
            let y = (c.y - camY * 0.4) % (H + 120); if (y < 0) y += H + 120; y -= 60;
            g.beginPath(); g.arc(c.x, y, 24 * c.s, 0, TAU); g.arc(c.x + 28 * c.s, y - 10 * c.s, 30 * c.s, 0, TAU); g.arc(c.x + 60 * c.s, y, 22 * c.s, 0, TAU); g.fill();
          }
          for (const [m, e, label] of LANDMARKS) {
            const y = START - m * PX_PER_M - camY;
            if (y < -20 || y > H + 20) continue;
            g.strokeStyle = "rgba(255,211,107,.8)"; g.setLineDash([10, 8]); g.lineWidth = 2; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); g.setLineDash([]);
            emo(g, e, 26, y - 18, 26);
            txt(g, `${m} m: ${label.replace(/ \(.*/, "")}`, 46, y - 16, 14, k > 0.4 ? "#fff" : "#24164f", { align: "left", font: BODY });
          }
          for (const pl of plats) {
            const y = pl.y - camY;
            rr(g, pl.x, y, pl.w, 14, 7);
            g.fillStyle = pl.type === "move" ? "#19b3e0" : "#6bb84a"; g.fill();
            g.fillStyle = "rgba(0,0,0,.15)"; g.fillRect(pl.x + 6, y + 9, pl.w - 12, 3);
            if (pl.type === "spring") {
              const sx = pl.x + pl.w / 2;
              g.strokeStyle = "#9aa0c8"; g.lineWidth = 3; g.beginPath();
              for (let i = 0; i < 4; i++) { g.moveTo(sx - 8, y - i * 4); g.lineTo(sx + 8, y - i * 4 - 2); }
              g.stroke(); g.fillStyle = "#e2493a"; g.fillRect(sx - 12, y - 18, 24, 5);
            }
          }
          buddy(g, p.x, p.y - camY - 26, 22, "#ff9f43", { hat: "cap", hatColor: "#a3166c", look: p.look, squash: p.squash, step: A.t * 8 });
          txt(g, `${Math.floor(meters())} m`, W - 18, 26, 24, k > 0.4 ? "#fff" : "#24164f", { align: "right" });
          if (bannerT > 0) banner(g, bannerText, 64, 18, "rgba(163,22,108,.92)");
        },
      });
      stat();
    },
  };

  // =====================================================================
  // 9. Treasure Grid: find the treasure using map coordinates
  // =====================================================================
  GAMES["treasure-grid"] = {
    best: "high", unit: "chests",
    run(ctx) {
      const COLS = 10, ROWS = 6, CELL = 58, OX = 190, OY = 74, LET = "ABCDEFGHIJ";
      const lab = (c, r) => LET[c] + (ROWS - r);
      const pal = Array.from({ length: 7 }, () => ({ c: rand(0, COLS - 1), r: rand(0, ROWS - 1) }));
      const pl = { c: 0, r: ROWS - 1, x: 0, y: 0, look: 1, inv: 0, step: 0 };
      let crabs = [], target, timeLeft = 12, timeMax = 12, score = 0, lives = 3, dest = null, walkT = 0, reveal = null;
      pl.x = OX + pl.c * CELL + CELL / 2; pl.y = OY + pl.r * CELL + CELL / 2;
      const stat = () => ctx.status(`${hearts(lives)} · ${score} chests`);
      function addCrab() { const r = rand(0, ROWS - 2); crabs.push({ c: rand(0, COLS - 1), r, dir: pick([-1, 1]), t: rnd(0, 0.6) }); }
      function newTarget() {
        let c, r;
        do { c = rand(0, COLS - 1); r = rand(0, ROWS - 1); } while (Math.abs(c - pl.c) + Math.abs(r - pl.r) < 4);
        target = { c, r };
        timeMax = Math.max(6, 13 - score * 0.4); timeLeft = timeMax;
      }
      function hurt(msg) {
        lives--; stat(); pl.inv = 1.5;
        A.say(msg, pl.x, pl.y - 40, "#ff8fa3");
        if (lives <= 0) A.end(score, `You dug up ${score} treasure ${score === 1 ? "chest" : "chests"}!`);
      }
      function move(dc, dr) {
        const c = clamp(pl.c + dc, 0, COLS - 1), r = clamp(pl.r + dr, 0, ROWS - 1);
        if (c === pl.c && r === pl.r) return;
        pl.c = c; pl.r = r; if (dc) pl.look = dc;
        check();
      }
      function check() {
        if (pl.c === target.c && pl.r === target.r) {
          score++; stat(); A.burst(pl.x, pl.y, "#ffd36b", 30, 260); A.say(`${lab(target.c, target.r)}: treasure! +1`, pl.x, pl.y - 40, "#ffd36b");
          if (score % 3 === 0 && crabs.length < 5) addCrab();
          dest = null; newTarget();
        }
        if (pl.inv <= 0 && crabs.some(k => k.c === pl.c && k.r === pl.r)) hurt("Pinched by a crab!");
      }
      addCrab(); addCrab(); newTarget();
      const A = arcade(ctx, {
        title: "Treasure Grid",
        help: ["Find the square the map tells you, like C4, and dig up the treasure.", "Letters go across ➜ and numbers go up ⬆.", "Move with the arrow keys or tap a square. Watch out for crabs!"],
        buttons: [["left", "◀"], ["up", "▲"], ["down", "▼"], ["right", "▶"]],
        update(dt) {
          pl.inv -= dt; timeLeft -= dt;
          if (A.hit.has("left")) { dest = null; move(-1, 0); }
          if (A.hit.has("right")) { dest = null; move(1, 0); }
          if (A.hit.has("up")) { dest = null; move(0, -1); }
          if (A.hit.has("down")) { dest = null; move(0, 1); }
          if (A.ptr.tap) {
            const c = Math.floor((A.ptr.x - OX) / CELL), r = Math.floor((A.ptr.y - OY) / CELL);
            if (c >= 0 && c < COLS && r >= 0 && r < ROWS) dest = { c, r };
          }
          if (dest && !A.over) {
            walkT -= dt;
            if (walkT <= 0) {
              walkT = 0.13;
              if (dest.c !== pl.c) move(Math.sign(dest.c - pl.c), 0);
              else if (dest.r !== pl.r) move(0, Math.sign(dest.r - pl.r));
              else dest = null;
            }
          }
          const tx = OX + pl.c * CELL + CELL / 2, ty = OY + pl.r * CELL + CELL / 2;
          if (Math.abs(tx - pl.x) + Math.abs(ty - pl.y) > 1) pl.step += dt * 20;
          pl.x += (tx - pl.x) * Math.min(1, dt * 18); pl.y += (ty - pl.y) * Math.min(1, dt * 18);
          for (const k of crabs) {
            k.t -= dt;
            if (k.t <= 0) {
              k.t = Math.max(0.35, 0.75 - score * 0.02);
              if (k.c + k.dir < 0 || k.c + k.dir >= COLS) k.dir *= -1;
              k.c += k.dir;
              if (pl.inv <= 0 && k.c === pl.c && k.r === pl.r && !A.over) hurt("Pinched by a crab!");
            }
          }
          if (reveal) { reveal.t -= dt; if (reveal.t <= 0) reveal = null; }
          if (timeLeft <= 0 && !A.over) {
            reveal = { ...target, t: 1.6 };
            hurt(`Too slow! It was at ${lab(target.c, target.r)}`);
            newTarget();
          }
        },
        draw(g) {
          grad(g, "#1f8fc7", "#0e5f8f");
          g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = 2;
          for (let i = 0; i < 12; i++) { const y = 20 + i * 40, o = Math.sin(A.t * 2 + i) * 10; g.beginPath(); g.moveTo(o, y); for (let x = 0; x <= W; x += 40) g.quadraticCurveTo(x + 20 + o, y - 6, x + 40 + o, y); g.stroke(); }
          rr(g, OX - 14, OY - 14, COLS * CELL + 28, ROWS * CELL + 28, 26); g.fillStyle = "#f2d59b"; g.fill();
          g.strokeStyle = "rgba(138,85,38,.35)"; g.lineWidth = 1.5; g.setLineDash([4, 5]);
          for (let c = 0; c <= COLS; c++) { g.beginPath(); g.moveTo(OX + c * CELL, OY); g.lineTo(OX + c * CELL, OY + ROWS * CELL); g.stroke(); }
          for (let r = 0; r <= ROWS; r++) { g.beginPath(); g.moveTo(OX, OY + r * CELL); g.lineTo(OX + COLS * CELL, OY + r * CELL); g.stroke(); }
          g.setLineDash([]);
          for (const t of pal) emo(g, "🌴", OX + t.c * CELL + 14, OY + t.r * CELL + 16, 18);
          for (let c = 0; c < COLS; c++) txt(g, LET[c], OX + c * CELL + CELL / 2, OY - 30, 18, "#fff", { stroke: "#0e5f8f", lw: 4 });
          for (let r = 0; r < ROWS; r++) txt(g, String(ROWS - r), OX - 32, OY + r * CELL + CELL / 2, 18, "#fff", { stroke: "#0e5f8f", lw: 4 });
          if (reveal) { const x = OX + reveal.c * CELL + CELL / 2, y = OY + reveal.r * CELL + CELL / 2; txt(g, "✕", x, y, 40, "#c0283d"); }
          if (dest) { g.strokeStyle = "rgba(163,22,108,.7)"; g.lineWidth = 3; rr(g, OX + dest.c * CELL + 4, OY + dest.r * CELL + 4, CELL - 8, CELL - 8, 8); g.stroke(); }
          for (const k of crabs) emo(g, "🦀", OX + k.c * CELL + CELL / 2, OY + k.r * CELL + CELL / 2 + Math.sin(A.t * 10 + k.r) * 2, 34);
          if (!(pl.inv > 0 && Math.floor(pl.inv * 10) % 2)) buddy(g, pl.x, pl.y - 2, 18, "#ffcf9e", { hat: "pirate", look: pl.look, step: pl.step });
          // map card
          rr(g, 14, 70, 140, 170, 14); g.fillStyle = "#fff4d6"; g.fill(); g.strokeStyle = "#a8773f"; g.lineWidth = 3; g.stroke();
          txt(g, "Dig at", 84, 98, 18, "#7a4f32", { font: BODY });
          txt(g, lab(target.c, target.r), 84, 148, 52, "#a3166c");
          const k = clamp(timeLeft / timeMax, 0, 1);
          rr(g, 30, 196, 108, 10, 5); g.fillStyle = "rgba(0,0,0,.12)"; g.fill();
          rr(g, 30, 196, 108 * k, 10, 5); g.fillStyle = k < 0.3 ? "#c0283d" : "#1a9b5a"; g.fill();
          txt(g, `You: ${lab(pl.c, pl.r)}`, 84, 222, 15, "#7a4f32", { font: BODY });
          txt(g, hearts(lives), 84, 268, 16, "#fff", { font: EMO });
          txt(g, `Chests: ${score}`, 84, 300, 18, "#fff", { stroke: "#0e5f8f", lw: 4 });
        },
      });
      stat();
    },
  };

  // =====================================================================
  // 10. Animal Run: collect the animals in the right group
  // =====================================================================
  const ANIMALS = {
    mammal: { label: "MAMMALS", list: [["🐒", "Monkey"], ["🐘", "Elephant"], ["🦁", "Lion"], ["🐬", "Dolphin"], ["🦇", "Bat"], ["🐻", "Bear"], ["🦒", "Giraffe"], ["🐋", "Whale"]] },
    bird: { label: "BIRDS", list: [["🦜", "Parrot"], ["🦉", "Owl"], ["🐧", "Penguin"], ["🦅", "Eagle"], ["🐔", "Chicken"], ["🦩", "Flamingo"], ["🦆", "Duck"]] },
    reptile: { label: "REPTILES", list: [["🐍", "Snake"], ["🐊", "Crocodile"], ["🦎", "Lizard"], ["🐢", "Turtle"]] },
    insect: { label: "INSECTS", list: [["🐝", "Bee"], ["🦋", "Butterfly"], ["🐞", "Ladybird"], ["🐜", "Ant"]] },
    fish: { label: "FISH", list: [["🐟", "Fish"], ["🐠", "Clownfish"], ["🦈", "Shark"]] },
    amphibian: { label: "AMPHIBIANS", list: [["🐸", "Frog"]] },
  };
  const NAME_ONE = { mammal: "a mammal", bird: "a bird", reptile: "a reptile", insect: "an insect", fish: "a fish", amphibian: "an amphibian" };
  GAMES["animal-run"] = {
    best: "high", unit: "animals",
    run(ctx) {
      const GY = 380, RULES = ["mammal", "bird", "reptile", "insect"];
      const p = { x: 150, y: GY, vy: 0, inv: 0, step: 0 };
      let items = [], score = 0, lives = 3, ruleIdx = 0, ruleHits = 0, gapT = 1.2, speed = 260, bannerT = 3, dist = 0;
      const trees = Array.from({ length: 9 }, (_, i) => ({ x: i * 110, h: rnd(120, 220), w: rnd(50, 80) }));
      const rule = () => RULES[ruleIdx % RULES.length];
      const stat = () => ctx.status(`${hearts(lives)} · ${score} animals`);
      function hurt(msg) {
        lives--; stat(); p.inv = 1;
        A.say(msg, p.x + 160, GY - 170, "#ff8fa3", 20);
        if (lives <= 0) A.end(score, `You collected ${score} animals. Great run!`);
      }
      const jump = () => { if (p.y >= GY) p.vy = -580; };
      const A = arcade(ctx, {
        title: "Animal Run",
        help: ["Your explorer runs by itself. Jump with Space, ▲ or a tap.", "Run into the animals that match the group at the top.", "Jump over (or duck under) the others. Don't miss a matching one!"],
        buttons: [["action", "Jump ▲"]],
        update(dt) {
          if (A.hit.has("action") || A.hit.has("up") || A.ptr.tap) jump();
          p.vy += 1500 * dt; p.y += p.vy * dt;
          if (p.y >= GY) { p.y = GY; p.vy = 0; }
          p.inv -= dt; bannerT -= dt;
          speed = Math.min(420, 260 + score * 6);
          p.step += dt * speed / 18;
          dist += speed * dt;
          for (const t of trees) { t.x -= speed * 0.35 * dt; if (t.x < -100) { t.x += 990; t.h = rnd(120, 220); } }
          gapT -= dt;
          if (gapT <= 0) {
            const match = Math.random() < 0.5, r = rule();
            const cls = match ? r : pick(Object.keys(ANIMALS).filter(k => k !== r));
            const [e, name] = pick(ANIMALS[cls].list), air = Math.random() < 0.4;
            items.push({ x: W + 40, y: air ? GY - 128 : GY - 24, e, name, cls, air, match });
            gapT = rnd(270, 430) / speed;
          }
          for (const it of items) {
            it.x -= speed * dt;
            if (!it.gone && Math.abs(it.x - p.x) < 34 && Math.abs(it.y - (p.y - 26)) < 40) {
              it.gone = true;
              if (it.match) { score++; ruleHits++; stat(); A.say(`+1 ${it.name}`, it.x, it.y - 40, "#7dffb0"); A.burst(it.x, it.y, "#7dffb0", 14); }
              else if (p.inv <= 0) hurt(`${it.e} ${it.name} is ${NAME_ONE[it.cls]}`);
            }
            if (!it.gone && it.x < p.x - 50) { it.gone = true; if (it.match && p.inv <= 0) hurt(`You missed the ${it.name}!`); }
          }
          items = items.filter(it => !it.gone && it.x > -60);
          if (ruleHits >= 6) { ruleIdx++; ruleHits = 0; bannerT = 3; items = items.filter(it => it.x > W); A.say("New group!", W / 2, H / 2 - 40, "#ffd36b", 30); }
        },
        draw(g) {
          grad(g, "#a8e6a0", "#4f9c3a");
          for (const t of trees) {
            g.fillStyle = "#5a3d22"; g.fillRect(t.x + t.w / 2 - 8, GY - t.h + 40, 16, t.h);
            g.fillStyle = "#2f7a2f"; g.beginPath(); g.arc(t.x + t.w / 2, GY - t.h + 30, t.w * 0.7, 0, TAU); g.arc(t.x + t.w / 2 - 30, GY - t.h + 60, t.w * 0.5, 0, TAU); g.arc(t.x + t.w / 2 + 30, GY - t.h + 60, t.w * 0.5, 0, TAU); g.fill();
          }
          g.strokeStyle = "#3d8a2f"; g.lineWidth = 3;
          for (let i = 0; i < 6; i++) { const x = ((i * 170 - dist * 0.6) % 1020 + 1020) % 1020 - 60; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + 20, 60, x, 110 + (i % 3) * 20); g.stroke(); }
          g.fillStyle = "#8a5a32"; g.fillRect(0, GY + 18, W, H - GY);
          g.fillStyle = "#6bb84a"; g.fillRect(0, GY + 12, W, 10);
          for (let x = -((dist) % 40); x < W; x += 40) { g.fillStyle = "#5aa53c"; g.beginPath(); g.moveTo(x, GY + 14); g.lineTo(x + 8, GY + 2); g.lineTo(x + 16, GY + 14); g.fill(); }
          for (const it of items) {
            const bob = it.air ? Math.sin(A.t * 6 + it.x * 0.02) * 6 : 0;
            if (!it.air) { g.fillStyle = "rgba(0,0,0,.18)"; g.beginPath(); g.ellipse(it.x, GY + 16, 22, 5, 0, 0, TAU); g.fill(); }
            emo(g, it.e, it.x, it.y + bob, 44);
          }
          const air = p.y < GY;
          if (!(p.inv > 0 && Math.floor(p.inv * 10) % 2)) buddy(g, p.x, p.y - 8, 26, "#f7c26b", { hat: "safari", look: 1, step: air ? 0 : p.step, squash: air ? 1.08 : 1 });
          banner(g, `Collect the ${ANIMALS[rule()].label}`, 30, bannerT > 0 && Math.floor(bannerT * 4) % 2 ? 26 : 22, "rgba(36,22,79,.88)");
          txt(g, hearts(lives), 16, H - 22, 16, "#fff", { align: "left", font: EMO });
        },
      });
      stat();
    },
  };

  // =====================================================================
  // 11. Number Fishing: catch fish that add up to the target
  // =====================================================================
  GAMES["number-fishing"] = {
    best: "high", unit: "targets",
    run(ctx) {
      const SEA = 132;
      const boat = { x: W / 2, look: 1 };
      const hook = { state: "up", x: W / 2, y: SEA - 6, fish: null };
      let fish = [], target = 0, total = 0, caught = [], score = 0, lives = 3;
      const COLORS = ["#ff9f43", "#19b3e0", "#ff7ab8", "#ffd36b", "#7dde6a", "#b28dff"];
      const stat = () => ctx.status(`${hearts(lives)} · ${score} targets`);
      const maxN = () => (score < 5 ? 9 : 12);
      function newTarget() { target = score < 3 ? rand(8, 15) : score < 7 ? rand(15, 25) : rand(20, 40); total = 0; caught = []; }
      function spawn(anywhere) {
        const dir = pick([-1, 1]), left = target - total;
        const n = Math.random() < 0.4 && left > 0 ? rand(1, Math.min(maxN(), left)) : rand(1, maxN());
        fish.push({ x: anywhere ? rnd(60, W - 60) : dir > 0 ? -40 : W + 40, y: rnd(SEA + 60, H - 45), dir, sp: rnd(45, 100) + score * 3, n, color: pick(COLORS), wig: rnd(0, TAU) });
      }
      function land(f) {
        total += f.n; caught.push(f.n);
        const sum = caught.join(" + ");
        if (total === target) {
          score++; stat(); A.burst(boat.x, SEA - 20, "#ffd36b", 30, 260);
          A.say(`${sum} = ${target}! 🎯`, boat.x, SEA - 70, "#7dffb0", 24);
          newTarget();
        } else if (total > target) {
          lives--; stat(); A.say(`${sum} = ${total}. Too much!`, boat.x, SEA - 70, "#ff8fa3", 22);
          if (lives <= 0) A.end(score, `You hit ${score} ${score === 1 ? "target" : "targets"} exactly. Great adding!`);
          total = 0; caught = [];
        } else A.say(`+${f.n}`, boat.x, SEA - 60, "#fff");
      }
      newTarget();
      for (let i = 0; i < 7; i++) spawn(true);
      const A = arcade(ctx, {
        title: "Number Fishing",
        help: ["Move the boat with ◀ ▶ (or drag) and drop your hook with Space (or let go).", "Catch fish whose numbers add up to the target exactly.", "Go over the target and you lose a life."],
        buttons: [["left", "◀"], ["action", "Drop hook"], ["right", "▶"]],
        update(dt) {
          if (hook.state === "up") {
            const dir = (A.held.has("right") ? 1 : 0) - (A.held.has("left") ? 1 : 0);
            boat.x += dir * 300 * dt;
            if (A.ptr.down) boat.x += clamp(A.ptr.x - boat.x, -360 * dt, 360 * dt);
            boat.x = clamp(boat.x, 60, W - 60);
            if (dir) boat.look = dir;
            hook.x = boat.x + 34;
            if (A.hit.has("action") || A.hit.has("down") || A.ptr.release) hook.state = "down";
          } else if (hook.state === "down") {
            hook.y += 300 * dt;
            const f = fish.find(o => !o.caught && Math.abs(o.x - hook.x) < 30 && Math.abs(o.y - hook.y) < 18);
            if (f) { f.caught = true; hook.fish = f; hook.state = "reel"; }
            else if (hook.y > H - 22) hook.state = "reel";
          } else {
            hook.y -= 360 * dt;
            if (hook.fish) { hook.fish.x = hook.x; hook.fish.y = hook.y + 16; }
            if (hook.y <= SEA - 6) {
              hook.y = SEA - 6; hook.state = "up";
              if (hook.fish) { const f = hook.fish; hook.fish = null; fish = fish.filter(o => o !== f); land(f); }
            }
          }
          for (const f of fish) if (!f.caught) { f.x += f.dir * f.sp * dt; f.wig += dt * 8; }
          fish = fish.filter(f => f.caught || (f.x > -60 && f.x < W + 60));
          while (fish.length < 8) spawn(false);
        },
        draw(g) {
          grad(g, "#8fd8ff", "#0b4f7a");
          g.fillStyle = "#bfeaff"; g.fillRect(0, 0, W, SEA);
          g.fillStyle = "#ffe48a"; g.beginPath(); g.arc(700, 50, 28, 0, TAU); g.fill();
          const sg = g.createLinearGradient(0, SEA, 0, H); sg.addColorStop(0, "#2aa6d9"); sg.addColorStop(1, "#0b3a63");
          g.fillStyle = sg; g.fillRect(0, SEA, W, H - SEA);
          g.fillStyle = "#e8cf8f"; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 40) g.lineTo(x, H - 18 - Math.sin(x * 0.03) * 8); g.lineTo(W, H); g.fill();
          g.strokeStyle = "#2f9a5a"; g.lineWidth = 5; g.lineCap = "round";
          for (const sx of [70, 230, 520, 690]) { g.beginPath(); g.moveTo(sx, H - 16); g.quadraticCurveTo(sx + Math.sin(A.t * 2 + sx) * 14, H - 60, sx, H - 95); g.stroke(); }
          for (const f of fish) {
            g.save(); g.translate(f.x, f.y + (f.caught ? 0 : Math.sin(f.wig) * 3));
            if (f.caught) g.rotate(-Math.PI / 2 * f.dir);
            g.scale(f.dir, 1);
            g.fillStyle = f.color;
            g.beginPath(); g.moveTo(-24, 0); g.lineTo(-40, -13 + Math.sin(f.wig) * 3); g.lineTo(-40, 13 + Math.sin(f.wig) * 3); g.closePath(); g.fill();
            g.beginPath(); g.ellipse(0, 0, 28, 18, 0, 0, TAU); g.fill();
            g.fillStyle = "#fff"; g.beginPath(); g.arc(15, -5, 5, 0, TAU); g.fill();
            g.fillStyle = "#1b1030"; g.beginPath(); g.arc(16, -5, 2.5, 0, TAU); g.fill();
            g.restore();
            txt(g, String(f.n), f.x - f.dir * 4, f.y + 2 + (f.caught ? 0 : Math.sin(f.wig) * 3), 18, "#fff", { stroke: "#1b1030", lw: 4 });
          }
          // waves
          g.fillStyle = "#2aa6d9"; g.beginPath(); g.moveTo(0, SEA);
          for (let x = 0; x <= W; x += 20) g.lineTo(x, SEA + Math.sin(x * 0.05 + A.t * 2) * 4);
          g.lineTo(W, SEA + 12); g.lineTo(0, SEA + 12); g.fill();
          // boat and fisher
          const by = SEA + Math.sin(A.t * 2) * 3;
          buddy(g, boat.x - 6, by - 34, 20, "#ffcf9e", { hat: "cap", hatColor: "#e2493a", look: boat.look });
          g.fillStyle = "#a0522d"; g.beginPath(); g.moveTo(boat.x - 58, by - 18); g.lineTo(boat.x + 58, by - 18); g.lineTo(boat.x + 40, by + 8); g.lineTo(boat.x - 40, by + 8); g.closePath(); g.fill();
          g.fillStyle = "#c97a46"; g.fillRect(boat.x - 54, by - 18, 108, 6);
          const tipX = boat.x + 34, tipY = by - 70;
          g.strokeStyle = "#5a3d22"; g.lineWidth = 4; g.beginPath(); g.moveTo(boat.x + 8, by - 26); g.lineTo(tipX, tipY); g.stroke();
          g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(tipX, tipY); g.lineTo(hook.x, hook.y); g.stroke();
          g.strokeStyle = "#cfd3e6"; g.lineWidth = 3; g.beginPath(); g.arc(hook.x - 5, hook.y + 4, 6, 0, Math.PI); g.lineTo(hook.x + 1, hook.y - 6); g.stroke();
          banner(g, `Make ${target}`, 28, 26, "rgba(13,14,34,.82)");
          if (caught.length) txt(g, `So far: ${caught.join(" + ")} = ${total}`, W / 2, 64, 17, "#0b3a63", { font: BODY });
          txt(g, hearts(lives), 16, 26, 16, "#fff", { align: "left", font: EMO });
        },
      });
      stat();
    },
  };

  // =====================================================================
  // 12. Hoop Shot: judge the angle the coach asks for and sink the ball
  // =====================================================================
  GAMES["hoop-shot"] = {
    best: "high", unit: "points",
    run(ctx) {
      const P = { x: 130, y: 352 }, R = 13, G = 900, SHOTS = 10, FLOOR = H - 28;
      const LX = P.x + 26, LY = P.y - 40;
      let armed = false, shot = 0, score = 0, angle = 45, power = 0, charging = false, chargeT = 0, ball = null, hoop, ask, msg = "", used = 0;
      const stat = () => ctx.status(`Ball ${Math.min(shot + 1, SHOTS)} of ${SHOTS} · ${score} points`);
      function newHoop() { hoop = { x: rand(500, 690), y: rand(170, 290) }; ask = pick([30, 35, 40, 45, 50, 55, 60, 65, 70]); }
      function fire() {
        const a = angle * Math.PI / 180, v = 380 + power * 600;
        used = Math.round(angle);
        ball = { x: LX, y: LY, vx: Math.cos(a) * v, vy: -Math.sin(a) * v, t: 0, scored: false, doneT: 0 };
      }
      function finish() {
        let pts = 0;
        const close = Math.abs(used - ask) <= 5;
        if (ball.scored) pts += 2;
        if (close) pts += 1;
        score += pts; shot++; stat();
        msg = `You shot at ${used}° (coach said ${ask}°)` + (pts ? `  +${pts}` : "");
        A.say(close ? "Great angle! +1" : `${Math.abs(used - ask)}° off`, LX + 120, LY - 60, close ? "#7dffb0" : "#ffd36b");
        ball = null;
        if (shot >= SHOTS) A.end(score, `You scored ${score} points from ${SHOTS} shots.`);
        else newHoop();
      }
      newHoop();
      const A = arcade(ctx, {
        title: "Hoop Shot",
        help: ["The coach asks for an angle, like 60°. Aim with ▲ ▼. The number is hidden: guess it!", "Hold Space (or hold down on the court) to power up, let go to shoot.", "Basket = 2 points. Within 5° of the coach's angle = +1 point."],
        buttons: [["down", "▼"], ["action", "Hold to shoot"], ["up", "▲"]],
        update(dt) {
          if (!ball) {
            if (!armed) { if (!A.ptr.down && !A.held.has("action")) armed = true; return; }
            if (A.held.has("up")) angle += 35 * dt;
            if (A.held.has("down")) angle -= 35 * dt;
            angle = clamp(angle, 10, 85);
            if (A.held.has("action") || A.ptr.down) { charging = true; chargeT += dt; power = 0.5 - 0.5 * Math.cos(chargeT * 3.2); }
            else if (charging) { charging = false; chargeT = 0; fire(); }
            return;
          }
          const b = ball, py = b.y;
          b.t += dt; b.vy += G * dt; b.x += b.vx * dt; b.y += b.vy * dt;
          for (const rx of [hoop.x - 28, hoop.x + 28]) {
            const dx = b.x - rx, dy = b.y - hoop.y, d = Math.hypot(dx, dy);
            if (d < R + 3 && d > 0) {
              const nx = dx / d, ny = dy / d, dot = b.vx * nx + b.vy * ny;
              b.x = rx + nx * (R + 3); b.y = hoop.y + ny * (R + 3);
              if (dot < 0) { b.vx -= 1.6 * dot * nx; b.vy -= 1.6 * dot * ny; }
            }
          }
          const bx = hoop.x + 36;
          if (b.vx > 0 && b.x + R > bx && b.x < bx + 10 && b.y > hoop.y - 85 && b.y < hoop.y + 12) { b.x = bx - R; b.vx *= -0.6; }
          if (!b.scored && b.vy > 0 && py < hoop.y && b.y >= hoop.y && Math.abs(b.x - hoop.x) < 22) {
            b.scored = true; A.burst(hoop.x, hoop.y + 20, "#ffd36b", 24); A.say("Swish! +2", hoop.x, hoop.y - 50, "#7dffb0", 26);
          }
          if (b.y > FLOOR) { b.y = FLOOR; b.vy *= -0.55; b.vx *= 0.8; }
          if (b.scored) b.doneT += dt;
          if (b.t > 3.5 || b.x > W + 40 || b.x < -40 || b.doneT > 0.9 || (b.y >= FLOOR - 1 && Math.abs(b.vx) < 90 && !b.scored)) finish();
        },
        draw(g) {
          grad(g, "#3b2580", "#6b3fa0");
          g.fillStyle = "rgba(255,255,255,.05)"; for (let i = 0; i < 8; i++) g.fillRect(i * 110, 0, 50, FLOOR);
          g.fillStyle = "#c98a4b"; g.fillRect(0, FLOOR + R, W, H - FLOOR);
          g.strokeStyle = "#a8702f"; g.lineWidth = 2; for (let x = 0; x < W; x += 60) { g.beginPath(); g.moveTo(x, FLOOR + R); g.lineTo(x, H); g.stroke(); }
          // hoop
          g.fillStyle = "#fff"; rr(g, hoop.x + 36, hoop.y - 85, 10, 98, 3); g.fill();
          g.strokeStyle = "#e2493a"; g.lineWidth = 3; g.strokeRect(hoop.x + 36, hoop.y - 40, 10, 30);
          g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 1.5;
          for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(hoop.x - 28 + i * 14, hoop.y); g.lineTo(hoop.x - 16 + i * 8, hoop.y + 34); g.stroke(); }
          g.strokeStyle = "#ff7a1a"; g.lineWidth = 5; g.beginPath(); g.moveTo(hoop.x - 30, hoop.y); g.lineTo(hoop.x + 36, hoop.y); g.stroke();
          // player
          buddy(g, P.x, P.y, 30, "#5b8cff", { hat: "cap", hatColor: "#ffd36b", look: 1, squash: charging ? 1 - power * 0.12 : 1 });
          // protractor and aim
          if (!ball) {
            g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 2; g.beginPath(); g.arc(LX, LY, 70, -Math.PI / 2, 0); g.stroke();
            for (let d = 0; d <= 90; d += 15) {
              const a = -d * Math.PI / 180, l = d % 45 === 0 ? 12 : 6;
              g.beginPath(); g.moveTo(LX + Math.cos(a) * 70, LY + Math.sin(a) * 70); g.lineTo(LX + Math.cos(a) * (70 - l), LY + Math.sin(a) * (70 - l)); g.stroke();
              if (d % 45 === 0) txt(g, `${d}°`, LX + Math.cos(a) * 88, LY + Math.sin(a) * 88, 13, "rgba(255,255,255,.7)", { font: BODY });
            }
            const a = -angle * Math.PI / 180;
            g.setLineDash([6, 6]); g.strokeStyle = "#ffd36b"; g.lineWidth = 3;
            g.beginPath(); g.moveTo(LX, LY); g.lineTo(LX + Math.cos(a) * 110, LY + Math.sin(a) * 110); g.stroke(); g.setLineDash([]);
            rr(g, 22, 150, 16, 180, 8); g.fillStyle = "rgba(0,0,0,.3)"; g.fill();
            rr(g, 22, 150 + 180 * (1 - power), 16, 180 * power, 8); g.fillStyle = power > 0.75 ? "#ff7a8c" : "#7dffb0"; g.fill();
            txt(g, "Power", 30, 345, 13, "#fff", { font: BODY });
          }
          const bx = ball ? ball.x : LX, byy = ball ? ball.y : LY;
          g.fillStyle = "#ff8a2a"; g.beginPath(); g.arc(bx, byy, R, 0, TAU); g.fill();
          g.strokeStyle = "#7a3a10"; g.lineWidth = 1.5; g.beginPath(); g.arc(bx, byy, R, 0, TAU); g.moveTo(bx - R, byy); g.lineTo(bx + R, byy); g.moveTo(bx, byy - R); g.lineTo(bx, byy + R); g.stroke();
          banner(g, `Coach says: shoot at ${ask}°`, 30, 24, "rgba(163,22,108,.9)");
          if (msg) txt(g, msg, W / 2, 68, 16, "#e4e3f8", { font: BODY });
        },
      });
      stat();
    },
  };

  // =====================================================================
  // 13. Planet Lander: land gently on worlds with different gravity
  // =====================================================================
  const PLANETS = [
    { name: "the Moon", g: 1.62, sky: ["#05050f", "#1a1a2e"], ground: "#9a9aa8", fact: "Moon gravity is 1.6 m/s², about 1/6 of Earth's." },
    { name: "Mars", g: 3.71, sky: ["#2a120a", "#b5603a"], ground: "#a5462a", fact: "Mars gravity is 3.7 m/s², about 3/8 of Earth's." },
    { name: "Venus", g: 8.87, sky: ["#4a3a12", "#d9b25a"], ground: "#8a6a3a", fact: "Venus gravity is 8.9 m/s², almost the same as Earth's." },
    { name: "Earth", g: 9.81, sky: ["#2f7fc4", "#bfe6ff"], ground: "#4f9c3a", fact: "Earth gravity is 9.8 m/s². Things fall fastest here!" },
  ];
  GAMES["planet-lander"] = {
    best: "high", unit: "landings",
    run(ctx) {
      const SAFE_V = 70, SAFE_H = 45;
      let pi = 0, score = 0, lives = 3, L, ground, pad, state = "fly", wait = 0, fuelMax = 100;
      const planet = () => PLANETS[pi % PLANETS.length];
      const stat = () => ctx.status(`${hearts(lives)} · ${score} landings`);
      function setup() {
        L = { x: rand(120, 680), y: 70, vx: rnd(-30, 30), vy: 0, fuel: fuelMax, thrust: false, side: 0 };
        ground = [];
        for (let x = 0; x <= W; x += 40) ground.push({ x, y: rnd(330, 420) });
        const i = rand(2, ground.length - 5), py = rnd(360, 400);
        for (let k = i; k <= i + 2; k++) ground[k].y = py;
        pad = { x0: ground[i].x, x1: ground[i + 2].x, y: py };
        state = "fly";
      }
      const heightAt = x => {
        const i = clamp(Math.floor(x / 40), 0, ground.length - 2), a = ground[i], b = ground[i + 1];
        return a.y + (b.y - a.y) * ((x - a.x) / 40);
      };
      setup();
      const A = arcade(ctx, {
        title: "Planet Lander",
        help: ["Fire the main engine with ▲ or Space (or hold the screen). Steer with ◀ ▶.", "Land gently on the flashing pad. Watch your speed and fuel!", "Each world has different gravity. Find out how strong it is."],
        buttons: [["left", "◀"], ["up", "▲ Thrust"], ["right", "▶"]],
        start() { A.say(`Landing on ${planet().name}: gravity ${planet().g} m/s²`, W / 2, 140, "#ffd36b", 22); },
        update(dt) {
          if (state !== "fly") {
            wait -= dt;
            if (wait <= 0) {
              if (state === "landed") { pi++; if (pi % PLANETS.length === 0) fuelMax = Math.max(60, fuelMax - 15); }
              setup(); A.say(`Landing on ${planet().name}: gravity ${planet().g} m/s²`, W / 2, 140, "#ffd36b", 22);
            }
            return;
          }
          L.thrust = (A.held.has("up") || A.held.has("action") || A.ptr.down) && L.fuel > 0;
          L.side = ((A.held.has("right") ? 1 : 0) - (A.held.has("left") ? 1 : 0)) * (L.fuel > 0 ? 1 : 0);
          L.vy += planet().g * 10 * dt;
          if (L.thrust) { L.vy -= 175 * dt; L.fuel -= 16 * dt; }
          if (L.side) { L.vx += L.side * 70 * dt; L.fuel -= 5 * dt; }
          L.fuel = Math.max(0, L.fuel);
          L.x += L.vx * dt; L.y += L.vy * dt;
          if (L.x < 20) { L.x = 20; L.vx = Math.abs(L.vx) * 0.5; }
          if (L.x > W - 20) { L.x = W - 20; L.vx = -Math.abs(L.vx) * 0.5; }
          if (L.y < 30) { L.y = 30; L.vy = Math.max(0, L.vy); }
          const feet = L.y + 22;
          if (feet >= heightAt(L.x - 16) || feet >= heightAt(L.x + 16)) {
            const onPad = L.x - 16 >= pad.x0 - 4 && L.x + 16 <= pad.x1 + 4;
            if (onPad && L.vy < SAFE_V && Math.abs(L.vx) < SAFE_H) {
              L.y = pad.y - 22; score++; stat(); state = "landed"; wait = 2.6;
              A.burst(L.x, pad.y, "#7dffb0", 30); A.say(planet().fact, W / 2, 200, "#7dffb0", 19);
            } else {
              lives--; stat(); state = "crashed"; wait = 1.6;
              A.burst(L.x, L.y, "#ffb43b", 40, 300);
              A.say(!onPad ? "Missed the pad!" : L.vy >= SAFE_V ? "Too fast! Slow down sooner." : "Too much sideways speed!", W / 2, 200, "#ff8fa3", 22);
              if (lives <= 0) A.end(score, `You made ${score} safe ${score === 1 ? "landing" : "landings"}.`);
            }
          }
        },
        draw(g) {
          const P = planet();
          grad(g, P.sky[0], P.sky[1]);
          if (P.g < 5) { g.fillStyle = "#fff"; for (let i = 0; i < 60; i++) { g.globalAlpha = 0.3 + (i % 4) * 0.15; g.fillRect((i * 137) % W, (i * 71) % 300, 2, 2); } g.globalAlpha = 1; }
          if (P.name === "the Moon") { g.fillStyle = "#2f7fc4"; g.beginPath(); g.arc(680, 80, 30, 0, TAU); g.fill(); g.fillStyle = "#4f9c3a"; g.beginPath(); g.arc(672, 74, 12, 0, TAU); g.fill(); }
          g.fillStyle = P.ground; g.beginPath(); g.moveTo(0, H);
          for (const p of ground) g.lineTo(p.x, p.y);
          g.lineTo(W, H); g.closePath(); g.fill();
          g.fillStyle = "rgba(0,0,0,.12)"; for (let i = 0; i < 12; i++) { g.beginPath(); g.ellipse((i * 71) % W, 425 + (i % 3) * 8, 14, 4, 0, 0, TAU); g.fill(); }
          g.fillStyle = "#d9dcef"; g.fillRect(pad.x0, pad.y - 4, pad.x1 - pad.x0, 6);
          g.fillStyle = Math.floor(A.t * 3) % 2 ? "#7dffb0" : "#1a9b5a";
          g.beginPath(); g.arc(pad.x0 + 4, pad.y - 8, 4, 0, TAU); g.arc(pad.x1 - 4, pad.y - 8, 4, 0, TAU); g.fill();
          if (state !== "crashed") {
            g.save(); g.translate(L.x, L.y);
            if (L.thrust) { g.fillStyle = "#ffb43b"; g.beginPath(); g.moveTo(-9, 16); g.lineTo(0, 16 + rnd(22, 36)); g.lineTo(9, 16); g.fill(); g.fillStyle = "#fff3a0"; g.beginPath(); g.moveTo(-4, 16); g.lineTo(0, 16 + rnd(10, 18)); g.lineTo(4, 16); g.fill(); }
            if (L.side) { g.fillStyle = "rgba(255,255,255,.8)"; g.beginPath(); g.arc(-L.side * 26, 2, rnd(3, 6), 0, TAU); g.fill(); }
            g.strokeStyle = "#cfd3e6"; g.lineWidth = 3;
            g.beginPath(); g.moveTo(-12, 10); g.lineTo(-18, 22); g.moveTo(12, 10); g.lineTo(18, 22); g.stroke();
            g.fillStyle = "#cfd3e6"; g.fillRect(-22, 20, 9, 3); g.fillRect(13, 20, 9, 3);
            rr(g, -20, -4, 40, 20, 6); g.fillStyle = "#a3166c"; g.fill();
            g.restore();
            buddy(g, L.x, L.y - 14, 13, "#7dde6a");
            g.fillStyle = "rgba(170,225,255,.35)"; g.beginPath(); g.arc(L.x, L.y - 12, 19, Math.PI, 0); g.fill();
          }
          // instruments
          rr(g, 12, 12, 210, 96, 12); g.fillStyle = "rgba(13,14,34,.75)"; g.fill();
          txt(g, `${P.name[0].toUpperCase() + P.name.slice(1)} · ${P.g} m/s²`, 24, 32, 16, "#fff", { align: "left" });
          const vOk = L.vy < SAFE_V, hOk = Math.abs(L.vx) < SAFE_H;
          txt(g, `Down speed: ${Math.max(0, Math.round(L.vy))}`, 24, 56, 14, vOk ? "#7dffb0" : "#ff8fa3", { align: "left", font: BODY });
          txt(g, `Side speed: ${Math.round(Math.abs(L.vx))}`, 24, 76, 14, hOk ? "#7dffb0" : "#ff8fa3", { align: "left", font: BODY });
          rr(g, 24, 90, 180, 8, 4); g.fillStyle = "rgba(255,255,255,.2)"; g.fill();
          rr(g, 24, 90, 180 * L.fuel / 100, 8, 4); g.fillStyle = L.fuel < 25 ? "#ff8fa3" : "#ffd36b"; g.fill();
          txt(g, hearts(lives), W - 16, 26, 16, "#fff", { align: "right", font: EMO });
        },
      });
      stat();
    },
  };

  // =====================================================================
  // 14. Germ Defender: be a white blood cell and eat the germs
  // =====================================================================
  const BODY_FACTS = ["White blood cells fight germs that make you ill.", "Red blood cells carry oxygen around your body.",
    "Viruses are much smaller than bacteria.", "A fever helps your body fight germs.", "Vaccines train your immune system.",
    "Washing your hands removes lots of germs.", "Your heart pumps blood all around your body.", "Not all bacteria are bad. Some help you digest food!"];
  GAMES["germ-defender"] = {
    best: "high", unit: "germs",
    run(ctx) {
      const TOPW = 56, BOTW = H - 56;
      const p = { x: 180, y: H / 2, r: 28 };
      let things = [], score = 0, health = 100, spawnT = 0.3, flow = [], factI = 0;
      for (let i = 0; i < 40; i++) flow.push({ x: rnd(0, W), y: rnd(TOPW, BOTW), s: rnd(0.5, 1.5) });
      const stat = () => ctx.status(`💪 ${Math.max(0, Math.round(health))}% health · ${score} germs`);
      function hit(amount, msg, x, y) {
        health -= amount; stat(); A.say(msg, x, y, "#ff8fa3", 19);
        if (health <= 0) A.end(score, `You ate ${score} germs. Your body says thank you!`);
      }
      const A = arcade(ctx, {
        title: "Germ Defender",
        help: ["You are a white blood cell! Move with the arrow keys or by dragging.", "Eat the green viruses and purple bacteria before they get past.", "Leave the red blood cells alone. They carry oxygen!"],
        buttons: [["left", "◀"], ["up", "▲"], ["down", "▼"], ["right", "▶"]],
        update(dt) {
          let dx = (A.held.has("right") ? 1 : 0) - (A.held.has("left") ? 1 : 0), dy = (A.held.has("down") ? 1 : 0) - (A.held.has("up") ? 1 : 0);
          const len = Math.hypot(dx, dy) || 1;
          p.x += dx / len * 280 * dt; p.y += dy / len * 280 * dt;
          if (A.ptr.down) { const ax = A.ptr.x - p.x, ay = A.ptr.y - p.y, d = Math.hypot(ax, ay); if (d > 4) { const m = Math.min(d, 320 * dt); p.x += ax / d * m; p.y += ay / d * m; } }
          p.x = clamp(p.x, 30, W - 30); p.y = clamp(p.y, TOPW + 26, BOTW - 26);
          const sp = 90 + score * 3;
          for (const f of flow) { f.x -= sp * f.s * dt; if (f.x < 0) f.x += W; }
          spawnT -= dt;
          if (spawnT <= 0) {
            const r = Math.random(), type = r < 0.32 ? "virus" : r < 0.6 ? "bacteria" : "rbc";
            things.push({ type, x: W + 30, y: rnd(TOPW + 30, BOTW - 30), r: type === "rbc" ? 22 : type === "virus" ? 16 : 18, vx: -(sp + rnd(-20, 40)), vy: rnd(-25, 25), rot: rnd(0, TAU) });
            spawnT = Math.max(0.35, 0.75 - score * 0.008);
          }
          for (const t of things) {
            t.x += t.vx * dt; t.y += t.vy * dt; t.rot += dt;
            if (t.y < TOPW + t.r || t.y > BOTW - t.r) t.vy *= -1;
            if (!t.gone && Math.hypot(t.x - p.x, t.y - p.y) < p.r + t.r - 4) {
              t.gone = true;
              if (t.type === "rbc") hit(20, "Not the red blood cells! They carry oxygen.", t.x, t.y - 30);
              else {
                score++; stat(); A.burst(t.x, t.y, t.type === "virus" ? "#7dde6a" : "#b28dff", 12);
                if (score % 6 === 0) { A.say(BODY_FACTS[factI++ % BODY_FACTS.length], W / 2, 100, "#7dffb0", 18); health = Math.min(100, health + 10); stat(); }
                else A.say("+1", t.x, t.y - 26, "#7dffb0");
              }
            }
            if (!t.gone && t.x < -30) { t.gone = true; if (t.type !== "rbc") hit(12, `A ${t.type === "virus" ? "virus" : "bacterium"} got past!`, 140, t.y); }
          }
          things = things.filter(t => !t.gone);
        },
        draw(g) {
          grad(g, "#5a0f1e", "#8a1a2e");
          g.fillStyle = "#c94a5a";
          g.beginPath(); g.moveTo(0, 0); for (let x = 0; x <= W; x += 20) g.lineTo(x, TOPW + Math.sin(x * 0.02 + A.t) * 6); g.lineTo(W, 0); g.fill();
          g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 20) g.lineTo(x, BOTW + Math.sin(x * 0.02 + A.t + 2) * 6); g.lineTo(W, H); g.fill();
          g.fillStyle = "rgba(255,180,190,.18)";
          for (const f of flow) { g.beginPath(); g.ellipse(f.x, f.y, 6 * f.s, 2, 0, 0, TAU); g.fill(); }
          for (const t of things) {
            g.save(); g.translate(t.x, t.y);
            if (t.type === "rbc") {
              g.fillStyle = "#e0343f"; g.beginPath(); g.ellipse(0, 0, t.r, t.r * 0.8, t.rot * 0.3, 0, TAU); g.fill();
              g.fillStyle = "#b51f2c"; g.beginPath(); g.ellipse(0, 0, t.r * 0.45, t.r * 0.35, t.rot * 0.3, 0, TAU); g.fill();
            } else if (t.type === "virus") {
              g.rotate(t.rot);
              g.strokeStyle = "#7dde6a"; g.lineWidth = 3; g.fillStyle = "#b6ff8a";
              for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; g.beginPath(); g.moveTo(Math.cos(a) * t.r, Math.sin(a) * t.r); g.lineTo(Math.cos(a) * (t.r + 9), Math.sin(a) * (t.r + 9)); g.stroke(); g.beginPath(); g.arc(Math.cos(a) * (t.r + 10), Math.sin(a) * (t.r + 10), 3, 0, TAU); g.fill(); }
              g.fillStyle = "#4fb83a"; g.beginPath(); g.arc(0, 0, t.r, 0, TAU); g.fill();
              g.rotate(-t.rot);
              g.fillStyle = "#1b1030"; g.beginPath(); g.arc(-5, -2, 2.6, 0, TAU); g.arc(5, -2, 2.6, 0, TAU); g.fill();
              g.strokeStyle = "#1b1030"; g.lineWidth = 2; g.beginPath(); g.arc(0, 7, 4, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
            } else {
              g.rotate(Math.sin(t.rot) * 0.3);
              g.strokeStyle = "#b28dff"; g.lineWidth = 2;
              for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(t.r + 6, i * 6); g.quadraticCurveTo(t.r + 16, i * 6 + Math.sin(A.t * 10 + i) * 6, t.r + 26, i * 8); g.stroke(); }
              rr(g, -t.r - 6, -t.r * 0.6, t.r * 2 + 12, t.r * 1.2, t.r * 0.6); g.fillStyle = "#8a5ad9"; g.fill();
              g.fillStyle = "#1b1030"; g.beginPath(); g.arc(-8, -2, 2.6, 0, TAU); g.arc(0, -2, 2.6, 0, TAU); g.fill();
            }
            g.restore();
          }
          buddy(g, p.x, p.y - 4, p.r, "#f1ecff", { feet: "#c9bff0", squash: 1 + Math.sin(A.t * 6) * 0.05, look: 1 });
          rr(g, W - 214, 14, 200, 14, 7); g.fillStyle = "rgba(0,0,0,.35)"; g.fill();
          rr(g, W - 214, 14, 200 * Math.max(0, health) / 100, 14, 7); g.fillStyle = health < 35 ? "#ff8fa3" : "#7dffb0"; g.fill();
          txt(g, "Health", W - 224, 22, 15, "#fff", { align: "right", font: BODY });
          txt(g, `Germs: ${score}`, 16, 24, 20, "#fff", { align: "left" });
        },
      });
      stat();
    },
  };

  // =====================================================================
  // 15. Fraction Racer: drive through the right fraction
  // =====================================================================
  const FRAC_SETS = [["1/2", ["2/4", "3/6", "4/8", "5/10", "50%", "0.5"]], ["1/4", ["2/8", "3/12", "25%", "0.25"]], ["3/4", ["6/8", "9/12", "75%", "0.75"]],
    ["1/3", ["2/6", "3/9", "4/12"]], ["2/3", ["4/6", "6/9", "8/12"]], ["1/5", ["2/10", "20%", "0.2"]], ["1/10", ["10%", "0.1", "2/20"]]];
  function drawFrac(g, s, x, y, size, color) {
    if (!s.includes("/")) return txt(g, s, x, y, size, color);
    const [n, d] = s.split("/");
    txt(g, n, x, y - size * 0.55, size * 0.85, color);
    g.fillStyle = color; g.fillRect(x - size * 0.6, y - 1.5, size * 1.2, 3);
    txt(g, d, x, y + size * 0.6, size * 0.85, color);
  }
  GAMES["fraction-racer"] = {
    best: "high", unit: "gates",
    run(ctx) {
      const LANES = [250, 400, 550], CAR_Y = 360, ROAD0 = 175, ROAD1 = 625;
      const car = { lane: 1, x: 400, tilt: 0 };
      let gates = [], score = 0, lives = 3, speed = 150, scroll = 0, inv = 0;
      const stat = () => ctx.status(`${hearts(lives)} · ${score} gates`);
      function makeGate() {
        let q, opts, right;
        if (Math.random() < 0.5) {
          const si = rand(0, FRAC_SETS.length - 1), [name, eq] = FRAC_SETS[si];
          const others = shuffle(FRAC_SETS.filter((_, i) => i !== si)).slice(0, 2).map(([n2, e2]) => pick([n2, ...e2]));
          const good = pick(eq);
          opts = shuffle([good, ...others]); right = opts.indexOf(good);
          q = `Drive through the one equal to ${name}`;
        } else {
          const big = Math.random() < 0.5, vals = [];
          while (vals.length < 3) {
            const d = rand(2, 10), n = rand(1, d - 1);
            if (!vals.some(v => Math.abs(v.v - n / d) < 0.001)) vals.push({ s: `${n}/${d}`, v: n / d });
          }
          const best = vals.reduce((a, b) => (big ? b.v > a.v : b.v < a.v) ? b : a);
          opts = vals.map(v => v.s); right = vals.indexOf(best);
          q = `Drive through the ${big ? "BIGGEST" : "SMALLEST"} fraction`;
        }
        return { y: -70, q, opts, right, done: false };
      }
      const A = arcade(ctx, {
        title: "Fraction Racer",
        help: ["Switch lanes with ◀ ▶, or tap a lane.", "Drive through the sign that answers the question at the top.", "Equal fractions, percentages and decimals all count!"],
        buttons: [["left", "◀"], ["right", "▶"]],
        update(dt) {
          if (A.hit.has("left")) car.lane = Math.max(0, car.lane - 1);
          if (A.hit.has("right")) car.lane = Math.min(2, car.lane + 1);
          if (A.ptr.tap) car.lane = A.ptr.x < 325 ? 0 : A.ptr.x < 475 ? 1 : 2;
          const tx = LANES[car.lane], dx = tx - car.x;
          car.x += clamp(dx, -600 * dt, 600 * dt); car.tilt = clamp(dx / 300, -0.25, 0.25);
          speed = Math.min(300, 150 + score * 6); inv -= dt;
          scroll = (scroll + speed * dt) % 80;
          if (!gates.length || gates[gates.length - 1].y > 250) gates.push(makeGate());
          for (const gt of gates) {
            gt.y += speed * dt;
            if (!gt.done && gt.y >= CAR_Y - 20) {
              gt.done = true;
              const lane = LANES.indexOf(LANES.reduce((a, b) => Math.abs(b - car.x) < Math.abs(a - car.x) ? b : a));
              gt.picked = lane;
              if (lane === gt.right) { score++; stat(); A.burst(car.x, CAR_Y - 30, "#7dffb0", 16); A.say("Correct! +1", car.x, CAR_Y - 70, "#7dffb0"); }
              else {
                lives--; stat(); inv = 1; A.burst(car.x, CAR_Y - 20, "#ff8fa3", 18);
                A.say(`The answer was ${gt.opts[gt.right]}`, car.x, CAR_Y - 70, "#ff8fa3", 20);
                if (lives <= 0) A.end(score, `You drove through ${score} correct ${score === 1 ? "gate" : "gates"}.`);
              }
            }
          }
          gates = gates.filter(gt => gt.y < H + 80);
        },
        draw(g) {
          g.fillStyle = "#5aa53c"; g.fillRect(0, 0, W, H);
          for (let y = -80 + scroll; y < H + 80; y += 80) {
            for (const tx of [80, 720]) { g.fillStyle = "#2f7a2f"; g.beginPath(); g.arc(tx + ((y / 80) % 2 ? 20 : -20), y, 26, 0, TAU); g.fill(); }
          }
          g.fillStyle = "#4a4d63"; g.fillRect(ROAD0, 0, ROAD1 - ROAD0, H);
          g.fillStyle = "#fff"; g.fillRect(ROAD0, 0, 6, H); g.fillRect(ROAD1 - 6, 0, 6, H);
          g.fillStyle = "rgba(255,255,255,.6)";
          for (const lx of [325, 475]) for (let y = -80 + scroll; y < H; y += 80) g.fillRect(lx - 3, y, 6, 40);
          for (const gt of gates) {
            g.fillStyle = "rgba(13,14,34,.5)"; g.fillRect(ROAD0, gt.y - 4, ROAD1 - ROAD0, 4);
            gt.opts.forEach((o, i) => {
              let col = "#f6dfb2";
              if (gt.done && i === gt.right) col = "#7dffb0"; else if (gt.done && i === gt.picked) col = "#ff8fa3";
              rr(g, LANES[i] - 52, gt.y - 74, 104, 70, 10); g.fillStyle = col; g.fill(); g.strokeStyle = "#a8773f"; g.lineWidth = 3; g.stroke();
              drawFrac(g, o, LANES[i], gt.y - 39, 26, "#24164f");
            });
          }
          if (!(inv > 0 && Math.floor(inv * 10) % 2)) {
            g.save(); g.translate(car.x, CAR_Y); g.rotate(car.tilt);
            g.fillStyle = "#1b1030"; for (const [wx, wy] of [[-26, -20], [26, -20], [-26, 22], [26, 22]]) { rr(g, wx - 7, wy - 11, 14, 22, 4); g.fill(); }
            rr(g, -24, -38, 48, 76, 14); g.fillStyle = "#a3166c"; g.fill();
            rr(g, -18, -24, 36, 16, 6); g.fillStyle = "#9be6ff"; g.fill();
            g.fillStyle = "#ffd36b"; g.fillRect(-18, -38, 8, 5); g.fillRect(10, -38, 8, 5);
            g.restore();
            buddy(g, car.x, CAR_Y + 4, 13, "#ffcf9e", { hat: "cap", hatColor: "#19b3e0" });
          }
          const next = gates.find(gt => !gt.done);
          banner(g, next ? next.q : "Get ready…", 28, 20, "rgba(13,14,34,.85)");
          txt(g, hearts(lives), 16, H - 20, 16, "#fff", { align: "left", font: EMO });
          txt(g, `Gates ${score}`, W - 16, H - 20, 20, "#fff", { align: "right", stroke: "#1b1030", lw: 4 });
        },
      });
      stat();
    },
  };

  // =====================================================================
  // 16. Shape Slicer: slice the shapes that match the rule
  // =====================================================================
  const SHAPE_NAMES = { 0: "circle", 3: "triangle", 4: "square", 5: "pentagon", 6: "hexagon", 8: "octagon" };
  const SLICE_RULES = [
    { text: "Slice the TRIANGLES (3 sides)", test: s => s.sides === 3 },
    { text: "Slice shapes with 4 sides", test: s => s.sides === 4 },
    { text: "Slice shapes with MORE than 4 sides", test: s => s.sides > 4 },
    { text: "Slice the HEXAGONS (6 sides)", test: s => s.sides === 6 },
    { text: "Slice shapes with NO corners", test: s => s.sides === 0 },
    { text: "Slice the PENTAGONS (5 sides)", test: s => s.sides === 5 },
  ];
  GAMES["shape-slicer"] = {
    best: "high", unit: "points",
    run(ctx) {
      const rules = shuffle(SLICE_RULES).slice(0, 4);
      let shapes = [], pieces = [], trail = [], score = 0, spawnT = 0.3, last = null, shown = -1;
      const COLORS = ["#ff7ab8", "#19b3e0", "#ffd36b", "#7dde6a", "#b28dff", "#ff9f43"];
      const rule = () => rules[Math.min(3, Math.floor(A.t / 15))];
      const left = () => Math.max(0, Math.ceil(60 - A.t));
      const stat = () => ctx.status(`⏱ ${left()}s · ${score} points`);
      const name = s => s.rect ? "rectangle" : SHAPE_NAMES[s.sides];
      function shapePath(g, s, r) {
        g.beginPath();
        if (s.sides === 0) g.arc(0, 0, r, 0, TAU);
        else if (s.rect) g.rect(-r * 1.25, -r * 0.7, r * 2.5, r * 1.4);
        else for (let i = 0; i < s.sides; i++) { const a = -Math.PI / 2 + i / s.sides * TAU + (s.sides === 4 ? Math.PI / 4 : 0); g[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); }
        g.closePath();
      }
      function cut(s) {
        s.cut = true;
        const ok = rule().test(s);
        if (ok) { score++; A.say(`+1 ${name(s)}`, s.x, s.y - 40, "#7dffb0"); }
        else { score = Math.max(0, score - 1); A.say(`That's a ${name(s)}${s.sides ? ` (${s.sides} sides)` : ""}`, s.x, s.y - 40, "#ff8fa3", 19); }
        stat();
        for (const side of [-1, 1]) pieces.push({ ...s, side, vx: s.vx + side * 120, vy: s.vy - 60, spin: side * 3, life: 1 });
        A.burst(s.x, s.y, s.color, 10);
      }
      const segDist = (px, py, ax, ay, bx, by) => {
        const vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy;
        const t = l ? clamp(((px - ax) * vx + (py - ay) * vy) / l, 0, 1) : 0;
        return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
      };
      const A = arcade(ctx, {
        title: "Shape Slicer",
        help: ["Swipe (or click) across shapes to slice them. Use a mouse or your finger.", "Only slice the shapes that match the rule at the top!", "Right shape +1, wrong shape −1. The rule changes every 15 seconds."],
        update(dt) {
          if (left() !== shown) { shown = left(); stat(); }
          if (A.t >= 60) return A.end(score, `Time's up! You scored ${score} points.`);
          spawnT -= dt;
          if (spawnT <= 0) {
            const want = Math.random() < 0.5, opts = [0, 3, 4, 5, 6, 8];
            let s;
            do { const sides = pick(opts); s = { sides, rect: sides === 4 && Math.random() < 0.4 }; } while (rule().test(s) !== want);
            const x = rnd(140, 660);
            shapes.push({ ...s, x, y: H + 40, vx: (400 - x) * rnd(0.15, 0.45), vy: -rnd(560, 660), r: 32, rot: rnd(0, TAU), spin: rnd(-2, 2), color: pick(COLORS) });
            spawnT = Math.max(0.45, 0.85 - A.t * 0.006);
          }
          for (const s of shapes) { s.vy += 600 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.rot += s.spin * dt; }
          if (A.ptr.down) {
            const cur = { x: A.ptr.x, y: A.ptr.y }, from = last || cur;
            for (const s of shapes) if (!s.cut && segDist(s.x, s.y, from.x, from.y, cur.x, cur.y) < s.r) cut(s);
            last = cur; trail.push({ ...cur, life: 0.2 });
          } else last = null;
          for (const t of trail) t.life -= dt;
          trail = trail.filter(t => t.life > 0);
          shapes = shapes.filter(s => !s.cut && s.y < H + 80);
          for (const p of pieces) { p.vy += 600 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt; p.life -= dt; }
          pieces = pieces.filter(p => p.life > 0);
        },
        draw(g) {
          grad(g, "#1b1238", "#4a2a7a");
          g.fillStyle = "#fff4d6"; g.beginPath(); g.arc(660, 90, 50, 0, TAU); g.fill();
          g.fillStyle = "#24164f";
          for (const bx of [30, 70, 740, 770]) { g.fillRect(bx, 120, 10, H); for (let y = 140; y < H; y += 50) g.fillRect(bx - 2, y, 14, 4); }
          g.fillStyle = "#2e1d5e"; g.fillRect(0, H - 40, W, 40);
          const draw1 = (s, clip) => {
            g.save(); g.translate(s.x, s.y); g.rotate(s.rot);
            if (clip) { g.beginPath(); g.rect(clip < 0 ? -80 : 0, -80, 80, 160); g.clip(); g.globalAlpha = clamp(s.life * 1.5, 0, 1); }
            shapePath(g, s, s.r); g.fillStyle = s.color; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 3; g.stroke();
            g.restore();
          };
          for (const s of shapes) draw1(s, 0);
          for (const p of pieces) draw1(p, p.side);
          if (trail.length > 1) {
            g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = 5; g.lineCap = "round"; g.beginPath();
            trail.forEach((t, i) => g[i ? "lineTo" : "moveTo"](t.x, t.y)); g.stroke();
          }
          const look = clamp((A.ptr.x - 400) / 200, -1, 1);
          buddy(g, 400, H - 62, 26, "#2b2b4a", { hat: "ninja", hatColor: "#e2493a", look, feet: "#14142a" });
          banner(g, rule().text, 28, 22, "rgba(163,22,108,.9)");
          txt(g, `⏱ ${left()}`, W - 18, 28, 22, "#fff", { align: "right" });
          txt(g, `Points ${score}`, 18, 28, 20, "#fff", { align: "left" });
        },
      });
      stat();
    },
  };

  // =====================================================================
  // ACTION GAMES: just for fun
  // =====================================================================
  const hit2 = (a, b, pad = 0) => Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r - pad;
  const edgeSpawn = (m = 24) => {
    const s = rand(0, 3);
    return s === 0 ? { x: rnd(0, W), y: -m } : s === 1 ? { x: W + m, y: rnd(0, H) } : s === 2 ? { x: rnd(0, W), y: H + m } : { x: -m, y: rnd(0, H) };
  };
  const moveInput = A => {
    let dx = (A.held.has("right") ? 1 : 0) - (A.held.has("left") ? 1 : 0), dy = (A.held.has("down") ? 1 : 0) - (A.held.has("up") ? 1 : 0);
    const l = Math.hypot(dx, dy) || 1;
    return { x: dx / l, y: dy / l, any: !!(dx || dy) };
  };
  const toward = (o, tx, ty, max) => { const ax = tx - o.x, ay = ty - o.y, d = Math.hypot(ax, ay); if (d > 3) { const m = Math.min(d, max); o.x += ax / d * m; o.y += ay / d * m; } };

  // ---------- A1. Neon Dodge ----------
  GAMES["neon-dodge"] = {
    best: "high", unit: "points",
    run(ctx) {
      const p = { x: W / 2, y: H / 2, r: 14, inv: 0, look: 0 };
      let foes = [], gems = [], lives = 3, gemsGot = 0, spawnT = 0.6, gemT = 1.5, sweepT = 10, shownSec = -1;
      const score = () => Math.floor(A.t * 10) + gemsGot * 50;
      const stat = () => ctx.status(`${hearts(lives)} · ${score()} points`);
      function spawnFoe() {
        const s = edgeSpawn(), seeker = A.t > 12 && Math.random() < 0.3;
        const a = Math.atan2(p.y - s.y, p.x - s.x) + rnd(-0.5, 0.5), sp = rnd(140, 200) + Math.min(120, A.t * 2.5);
        foes.push({ ...s, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: seeker ? 11 : rnd(9, 16), seeker, life: seeker ? 5 : rnd(4, 7), bounce: !seeker, color: seeker ? "#ff4d6d" : pick(["#ff7ad6", "#19b3e0", "#ffd36b", "#b28dff"]) });
      }
      function sweep() {
        const vertical = Math.random() < 0.5, dir = pick([-1, 1]), sp = 170 + Math.min(100, A.t * 1.5);
        const len = vertical ? H : W, gap = rnd(90, len - 90);
        for (let k = 20; k < len; k += 34) {
          if (Math.abs(k - gap) < 60) continue;
          foes.push(vertical
            ? { x: dir > 0 ? -20 : W + 20, y: k, vx: dir * sp, vy: 0, r: 11, life: 99, bounce: false, color: "#7dffb0" }
            : { x: k, y: dir > 0 ? -20 : H + 20, vx: 0, vy: dir * sp, r: 11, life: 99, bounce: false, color: "#7dffb0" });
        }
        A.say("Incoming wall!", W / 2, 60, "#7dffb0");
      }
      const A = arcade(ctx, {
        title: "Neon Dodge",
        help: ["Move with the arrow keys (or hold and drag). Dodge everything!", "Grab the yellow gems for +50 points.", "Red seekers chase you. Green walls have one gap. Find it!"],
        buttons: [["left", "◀"], ["up", "▲"], ["down", "▼"], ["right", "▶"]],
        update(dt) {
          const sec = Math.floor(A.t);
          if (sec !== shownSec) { shownSec = sec; stat(); }
          const m = moveInput(A);
          p.x += m.x * 300 * dt; p.y += m.y * 300 * dt;
          if (m.any) p.look = m.x;
          if (A.ptr.down) toward(p, A.ptr.x, A.ptr.y, 380 * dt);
          p.x = clamp(p.x, 16, W - 16); p.y = clamp(p.y, 16, H - 16); p.inv -= dt;
          spawnT -= dt; gemT -= dt; sweepT -= dt;
          if (spawnT <= 0) { spawnFoe(); spawnT = Math.max(0.22, 0.75 - A.t * 0.008); }
          if (sweepT <= 0) { sweep(); sweepT = rnd(9, 13); }
          if (gemT <= 0 && gems.length < 3) { gems.push({ x: rnd(40, W - 40), y: rnd(40, H - 40), r: 12, t: 0 }); gemT = 2.5; }
          for (const f of foes) {
            f.life -= dt;
            if (f.seeker) {
              const want = Math.atan2(p.y - f.y, p.x - f.x), cur = Math.atan2(f.vy, f.vx);
              let d = want - cur; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
              const a = cur + clamp(d, -2.2 * dt, 2.2 * dt);
              f.vx = Math.cos(a) * 175; f.vy = Math.sin(a) * 175;
              if (f.life <= 0) { f.gone = true; A.burst(f.x, f.y, f.color, 8); }
            }
            f.x += f.vx * dt; f.y += f.vy * dt;
            if (f.bounce && f.life > 0) {
              if (f.x < f.r && f.vx < 0 || f.x > W - f.r && f.vx > 0) f.vx *= -1;
              if (f.y < f.r && f.vy < 0 || f.y > H - f.r && f.vy > 0) f.vy *= -1;
            }
            if (f.x < -60 || f.x > W + 60 || f.y < -60 || f.y > H + 60) f.gone = true;
            if (!f.gone && p.inv <= 0 && hit2(p, f, 3)) {
              f.gone = true; lives--; p.inv = 1.5; stat(); A.burst(p.x, p.y, "#ff4d6d", 24, 260);
              if (lives <= 0) A.end(score(), `You survived ${Math.floor(A.t)} seconds and grabbed ${gemsGot} gems.`);
            }
          }
          foes = foes.filter(f => !f.gone);
          for (const gm of gems) {
            gm.t += dt;
            if (hit2(p, gm, -8)) { gm.gone = true; gemsGot++; stat(); A.say("+50", gm.x, gm.y - 20, "#ffd36b"); A.burst(gm.x, gm.y, "#ffd36b", 14); }
          }
          gems = gems.filter(gm => !gm.gone);
        },
        draw(g) {
          g.fillStyle = "#07071a"; g.fillRect(0, 0, W, H);
          g.strokeStyle = "rgba(25,179,224,.1)"; g.lineWidth = 1;
          const o = (A.t * 20) % 40;
          for (let x = -40 + o; x < W; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
          for (let y = -40 + o; y < H; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
          for (const gm of gems) {
            g.save(); g.translate(gm.x, gm.y); g.rotate(gm.t * 2); g.shadowColor = "#ffd36b"; g.shadowBlur = 16;
            g.fillStyle = "#ffd36b"; g.beginPath(); g.moveTo(0, -12); g.lineTo(10, 0); g.lineTo(0, 12); g.lineTo(-10, 0); g.closePath(); g.fill(); g.restore();
          }
          g.save();
          for (const f of foes) {
            g.shadowColor = f.color; g.shadowBlur = 14; g.fillStyle = f.color;
            g.globalAlpha = f.bounce && f.life < 0 ? 0.6 : 1;
            g.beginPath(); g.arc(f.x, f.y, f.r, 0, TAU); g.fill();
            if (f.seeker) { g.fillStyle = "#fff"; g.beginPath(); g.arc(f.x + f.vx / 60, f.y + f.vy / 60, 3.5, 0, TAU); g.fill(); }
          }
          g.restore();
          if (!(p.inv > 0 && Math.floor(p.inv * 12) % 2)) {
            g.save(); g.shadowColor = "#19b3e0"; g.shadowBlur = 20;
            buddy(g, p.x, p.y - 2, p.r + 2, "#5fe0ff", { look: p.look, feet: "#1a6a8a" });
            g.restore();
          }
          txt(g, `${score()}`, W - 16, 24, 24, "#fff", { align: "right" });
          txt(g, hearts(lives), 14, 24, 16, "#fff", { align: "left", font: EMO });
        },
      });
      stat();
    },
  };

  // ---------- A2. Sky Ace ----------
  GAMES["sky-ace"] = {
    best: "high", unit: "points",
    run(ctx) {
      const p = { x: 140, y: H / 2, r: 18, inv: 0, tilt: 0 };
      let shots = [], foes = [], ebul = [], pups = [], lives = 3, score = 0, kills = 0, fireT = 0, triple = 0, spawnT = 1, boss = null, nextBoss = 25;
      const clouds = Array.from({ length: 7 }, () => ({ x: rnd(0, W), y: rnd(20, H - 40), s: rnd(0.6, 1.4) }));
      const stat = () => ctx.status(`${hearts(lives)} · ${score} points`);
      function hurt() {
        if (p.inv > 0) return;
        lives--; p.inv = 1.6; stat(); A.burst(p.x, p.y, "#ff8fa3", 22, 260);
        if (lives <= 0) A.end(score, `You shot down ${kills} enemies.`);
      }
      function kill(f) {
        f.gone = true; kills++; score += f.value; stat();
        A.burst(f.x, f.y, f.color, 18, 240); A.say(`+${f.value}`, f.x, f.y - 20, "#ffd36b", 18);
        const r = Math.random();
        if (r < 0.08) pups.push({ x: f.x, y: f.y, r: 14, kind: "triple" });
        else if (r < 0.12) pups.push({ x: f.x, y: f.y, r: 14, kind: "heart" });
      }
      function spawn() {
        const k = Math.random(), y = rnd(50, H - 50);
        if (k < 0.5) foes.push({ type: "drone", x: W + 30, y, y0: y, ph: rnd(0, TAU), vx: -(150 + kills * 1.5), r: 17, hp: 1, value: 10, color: "#b28dff" });
        else if (k < 0.8) foes.push({ type: "diver", x: W + 30, y, vx: -(280 + kills * 2), vy: (p.y - y) * 0.4, r: 15, hp: 1, value: 15, color: "#ff7a8c" });
        else foes.push({ type: "gunner", x: W + 40, y, vx: -90, r: 22, hp: 3, value: 30, color: "#7a7f9a", fireT: 1 });
      }
      const A = arcade(ctx, {
        title: "Sky Ace",
        help: ["Fly with the arrow keys (or hold and drag). Your guns fire by themselves.", "Blast drones, divers and gunships. Grab ⭐ for triple shot and ❤️ for a life.", "Every 25 kills a giant airship boss shows up!"],
        buttons: [["left", "◀"], ["up", "▲"], ["down", "▼"], ["right", "▶"]],
        update(dt) {
          const m = moveInput(A);
          const oy = p.y;
          p.x += m.x * 330 * dt; p.y += m.y * 330 * dt;
          if (A.ptr.down) toward(p, A.ptr.x + 40, A.ptr.y, 420 * dt);
          p.x = clamp(p.x, 40, W * 0.6); p.y = clamp(p.y, 30, H - 30);
          p.tilt = clamp((p.y - oy) / dt / 900, -0.35, 0.35);
          p.inv -= dt; triple -= dt; fireT -= dt;
          for (const c of clouds) { c.x -= 60 * c.s * dt; if (c.x < -120) { c.x = W + 60; c.y = rnd(20, H - 40); } }
          if (fireT <= 0) {
            fireT = 0.15;
            shots.push({ x: p.x + 34, y: p.y + 4, vy: 0 }); sfx("laser");
            if (triple > 0) { shots.push({ x: p.x + 30, y: p.y + 4, vy: -170 }); shots.push({ x: p.x + 30, y: p.y + 4, vy: 170 }); }
          }
          for (const s of shots) { s.x += 720 * dt; s.y += s.vy * dt; }
          shots = shots.filter(s => s.x < W + 20 && s.y > -20 && s.y < H + 20 && !s.gone);
          if (!boss && kills >= nextBoss) {
            boss = { x: W + 140, y: H / 2, r: 60, hp: 40 + nextBoss, max: 40 + nextBoss, t: 0, fireT: 1.5, color: "#a3166c" };
            A.say("⚠ BOSS INCOMING ⚠", W / 2, H / 2, "#ff4d6d", 30);
          }
          if (!boss) { spawnT -= dt; if (spawnT <= 0) { spawn(); spawnT = Math.max(0.35, 1.1 - kills * 0.01); } }
          for (const f of foes) {
            f.x += f.vx * dt;
            if (f.type === "drone") { f.ph += dt * 3; f.y = f.y0 + Math.sin(f.ph) * 50; }
            if (f.type === "diver") f.y += f.vy * dt;
            if (f.type === "gunner") { f.fireT -= dt; if (f.fireT <= 0 && f.x < W - 20) { f.fireT = 1.6; const a = Math.atan2(p.y - f.y, p.x - f.x); ebul.push({ x: f.x - 20, y: f.y, vx: Math.cos(a) * 230, vy: Math.sin(a) * 230, r: 6 }); } }
            for (const s of shots) if (!s.gone && !f.gone && Math.hypot(s.x - f.x, s.y - f.y) < f.r + 6) { s.gone = true; f.hp--; f.flash = 0.08; if (f.hp <= 0) kill(f); }
            if (!f.gone && hit2(p, f, 4)) { f.gone = true; A.burst(f.x, f.y, f.color, 14); hurt(); }
            if (f.flash) f.flash -= dt;
            if (f.x < -60) f.gone = true;
          }
          foes = foes.filter(f => !f.gone);
          if (boss) {
            const b = boss; b.t += dt;
            b.x += (630 - b.x) * Math.min(1, dt * 1.2); b.y = H / 2 + Math.sin(b.t * 0.9) * 130;
            b.fireT -= dt;
            if (b.fireT <= 0 && b.x < 700) {
              b.fireT = 1.2;
              const a0 = Math.atan2(p.y - b.y, p.x - b.x);
              for (let i = -2; i <= 2; i++) ebul.push({ x: b.x - 50, y: b.y, vx: Math.cos(a0 + i * 0.22) * 240, vy: Math.sin(a0 + i * 0.22) * 240, r: 7 });
            }
            for (const s of shots) if (!s.gone && Math.abs(s.x - b.x) < 80 && Math.abs(s.y - b.y) < 42) { s.gone = true; b.hp--; b.flash = 0.06; }
            if (b.flash) b.flash -= dt;
            if (hit2(p, { x: b.x, y: b.y, r: 50 })) hurt();
            if (b.hp <= 0) {
              score += 500; kills++; stat();
              for (let i = 0; i < 5; i++) A.burst(b.x + rnd(-60, 60), b.y + rnd(-30, 30), pick(["#ffd36b", "#ff7a8c", "#fff"]), 20, 320);
              A.say("BOSS DOWN! +500", W / 2, H / 2, "#ffd36b", 30);
              pups.push({ x: b.x, y: b.y, r: 14, kind: "heart" });
              boss = null; nextBoss = kills + 30;
            }
          }
          for (const e of ebul) { e.x += e.vx * dt; e.y += e.vy * dt; if (hit2(p, e, 6)) { e.gone = true; hurt(); } }
          ebul = ebul.filter(e => !e.gone && e.x > -20 && e.x < W + 20 && e.y > -20 && e.y < H + 20);
          for (const u of pups) {
            u.x -= 110 * dt;
            if (hit2(p, u)) {
              u.gone = true;
              if (u.kind === "triple") { triple = 8; A.say("Triple shot!", p.x + 60, p.y - 30, "#ffd36b"); }
              else { lives = Math.min(5, lives + 1); stat(); A.say("+1 ❤", p.x + 60, p.y - 30, "#ff8fa3"); }
            }
          }
          pups = pups.filter(u => !u.gone && u.x > -30);
        },
        draw(g) {
          grad(g, "#4aa8ff", "#c9ecff");
          g.fillStyle = "rgba(255,255,255,.85)";
          for (const c of clouds) { const s = c.s * 22; g.beginPath(); g.arc(c.x, c.y, s, 0, TAU); g.arc(c.x + s * 1.2, c.y - s * 0.4, s * 1.3, 0, TAU); g.arc(c.x + s * 2.5, c.y, s, 0, TAU); g.fill(); }
          for (const u of pups) emo(g, u.kind === "triple" ? "⭐" : "❤️", u.x, u.y, 28);
          for (const f of foes) {
            g.save(); g.translate(f.x, f.y);
            if (f.type === "drone") {
              g.fillStyle = f.flash > 0 ? "#fff" : f.color; g.beginPath(); g.arc(0, 0, f.r, 0, TAU); g.fill();
              g.strokeStyle = "#5a3a99"; g.lineWidth = 3; g.beginPath(); g.moveTo(-14, -f.r - 4); g.lineTo(14, -f.r - 4); g.stroke();
              g.fillStyle = "#fff"; g.beginPath(); g.arc(-4, 0, 7, 0, TAU); g.fill(); g.fillStyle = "#e2493a"; g.beginPath(); g.arc(-6, 0, 3.5, 0, TAU); g.fill();
            } else if (f.type === "diver") {
              g.rotate(Math.atan2(f.vy, f.vx) + Math.PI);
              g.fillStyle = f.flash > 0 ? "#fff" : f.color; g.beginPath(); g.moveTo(-22, 0); g.lineTo(16, -14); g.lineTo(8, 0); g.lineTo(16, 14); g.closePath(); g.fill();
              g.fillStyle = "#ffd36b"; g.beginPath(); g.moveTo(16, -5); g.lineTo(16 + rnd(8, 16), 0); g.lineTo(16, 5); g.fill();
            } else {
              rr(g, -30, -16, 60, 32, 16); g.fillStyle = f.flash > 0 ? "#fff" : f.color; g.fill();
              g.fillStyle = "#4a4f6a"; g.fillRect(-42, -4, 16, 8);
              g.fillStyle = "#ffd36b"; g.beginPath(); g.arc(6, -4, 5, 0, TAU); g.fill();
            }
            g.restore();
          }
          if (boss) {
            const b = boss;
            g.save(); g.translate(b.x, b.y);
            g.fillStyle = b.flash > 0 ? "#fff" : b.color; g.beginPath(); g.ellipse(0, 0, 90, 46, 0, 0, TAU); g.fill();
            g.fillStyle = "#7f0f53"; g.beginPath(); g.moveTo(70, -20); g.lineTo(110, -46); g.lineTo(100, 0); g.lineTo(110, 46); g.lineTo(70, 20); g.fill();
            rr(g, -30, 34, 60, 22, 6); g.fillStyle = "#4a4f6a"; g.fill();
            g.fillStyle = "#fff"; g.beginPath(); g.arc(-50, -8, 12, 0, TAU); g.arc(-22, -8, 12, 0, TAU); g.fill();
            g.fillStyle = "#1b1030"; g.beginPath(); g.arc(-54, -6, 6, 0, TAU); g.arc(-26, -6, 6, 0, TAU); g.fill();
            g.strokeStyle = "#1b1030"; g.lineWidth = 4; g.beginPath(); g.moveTo(-64, -26); g.lineTo(-40, -20); g.moveTo(-8, -26); g.lineTo(-32, -20); g.stroke();
            g.restore();
            rr(g, W / 2 - 150, 14, 300, 12, 6); g.fillStyle = "rgba(0,0,0,.35)"; g.fill();
            rr(g, W / 2 - 150, 14, 300 * b.hp / b.max, 12, 6); g.fillStyle = "#ff4d6d"; g.fill();
          }
          g.fillStyle = "#ffd36b";
          for (const s of shots) { rr(g, s.x - 8, s.y - 2.5, 16, 5, 2.5); g.fill(); }
          g.fillStyle = "#ff4d6d";
          for (const e of ebul) { g.beginPath(); g.arc(e.x, e.y, e.r, 0, TAU); g.fill(); }
          if (!(p.inv > 0 && Math.floor(p.inv * 12) % 2)) {
            g.save(); g.translate(p.x, p.y); g.rotate(p.tilt);
            buddy(g, -4, -16, 11, "#ffcf9e", { hat: "cap", hatColor: "#e2493a", look: 1 });
            g.fillStyle = "#1252ad"; g.beginPath(); g.ellipse(0, 4, 34, 12, 0, 0, TAU); g.fill();
            g.fillStyle = "#19b3e0"; g.beginPath(); g.moveTo(-6, 4); g.lineTo(-18, 22); g.lineTo(8, 22); g.lineTo(10, 4); g.fill();
            g.fillStyle = "#1252ad"; g.beginPath(); g.moveTo(-26, 0); g.lineTo(-36, -14); g.lineTo(-24, -12); g.closePath(); g.fill();
            g.fillStyle = "#fff"; g.beginPath(); g.arc(34, 4, 5, 0, TAU); g.fill();
            g.strokeStyle = "#1b1030"; g.lineWidth = 3; const pr = Math.sin(A.t * 60) * 14;
            g.beginPath(); g.moveTo(38, 4 - pr); g.lineTo(38, 4 + pr); g.stroke();
            g.restore();
          }
          txt(g, `${score}`, W - 16, 24, 24, "#24164f", { align: "right" });
          txt(g, "❤️".repeat(lives), 14, 24, 16, "#fff", { align: "left", font: EMO });
          if (triple > 0) txt(g, `⭐ ${Math.ceil(triple)}s`, 14, 50, 16, "#24164f", { align: "left" });
        },
      });
      stat();
    },
  };

  // ---------- A3. Rooftop Ninja ----------
  GAMES["rooftop-ninja"] = {
    best: "high", unit: "points",
    run(ctx) {
      const PX = 170;
      const p = { y: 330, vy: 0, jumps: 0, ground: true, inv: 0, step: 0, squash: 1 };
      let blds = [{ x: -40, w: 700, y: 330, seed: 1, crates: [] }], coins = [], dist = 0, speed = 300, got = 0, lives = 3;
      const far = Array.from({ length: 14 }, (_, i) => ({ x: i * 70, h: rnd(80, 220), w: rnd(40, 70) }));
      const score = () => Math.floor(dist / 10) + got * 10;
      let shown = -1;
      const stat = () => ctx.status(`${hearts(lives)} · ${score()} points`);
      function gen() {
        let last = blds[blds.length - 1];
        while (last.x + last.w < W + 300) {
          const gap = rnd(70, Math.min(190, 100 + speed * 0.12));
          const y = clamp(last.y + rnd(-70, 80), 250, 400), w = rnd(240, 520), x = last.x + last.w + gap;
          const b = { x, w, y, seed: rand(1, 999), crates: [] };
          if (w > 300 && Math.random() < 0.45) b.crates.push({ dx: rnd(100, w - 80) });
          if (Math.random() < 0.6) for (let i = 0; i < 5; i++) { const t = i / 4; coins.push({ x: last.x + last.w + gap * t, y: Math.min(last.y, y) - 70 - Math.sin(t * Math.PI) * 60, r: 10 }); }
          else for (let i = 0; i < 4; i++) coins.push({ x: x + 60 + i * 34, y: y - 34, r: 10 });
          blds.push(b); last = b;
        }
      }
      gen();
      const jump = () => {
        if (p.ground) { p.vy = -640; p.ground = false; p.jumps = 1; }
        else if (p.jumps < 2) { p.vy = -560; p.jumps = 2; A.burst(PX, p.y, "#fff", 8, 120); }
      };
      const A = arcade(ctx, {
        title: "Rooftop Ninja",
        help: ["Run across the rooftops! Jump with Space, ▲ or a tap. Jump again in the air to double jump.", "Hold jump to go higher. Grab coins, hop over crates.", "Fall between buildings or smash into a wall and it's over!"],
        buttons: [["action", "Jump ▲"]],
        update(dt) {
          if (A.hit.has("action") || A.hit.has("up") || A.ptr.tap) jump();
          speed = Math.min(640, 300 + dist * 0.012);
          const dx = speed * dt; dist += dx;
          for (const b of blds) b.x -= dx;
          for (const c of coins) c.x -= dx;
          for (const f of far) { f.x -= dx * 0.2; if (f.x < -80) { f.x += 980; f.h = rnd(80, 220); } }
          blds = blds.filter(b => b.x + b.w > -60); coins = coins.filter(c => c.x > -30 && !c.gone);
          gen();
          const holding = A.held.has("action") || A.held.has("up") || A.ptr.down;
          const prev = p.y;
          p.vy += (holding && p.vy < 0 ? 1150 : 1900) * dt; p.y += p.vy * dt;
          p.inv -= dt; p.squash += (1 - p.squash) * Math.min(1, dt * 12);
          p.ground = false;
          for (const b of blds) {
            if (PX + 10 < b.x || PX - 10 > b.x + b.w) continue;
            if (p.vy >= 0 && prev <= b.y + 2 && p.y >= b.y) { p.y = b.y; p.vy = 0; if (!p.ground && prev < b.y - 2) p.squash = 0.75; p.ground = true; p.jumps = 0; }
            else if (p.y > b.y + 8 && PX + 10 >= b.x && PX < b.x + 14) { A.burst(PX, p.y - 20, "#ff8fa3", 30, 280); return A.end(score(), `Splat! You ran ${Math.floor(dist / 10)} m and grabbed ${got} coins.`); }
            for (const c of b.crates) {
              const cx = b.x + c.dx;
              if (!c.hit && p.inv <= 0 && Math.abs(cx - PX) < 26 && p.y > b.y - 34) {
                c.hit = true; lives--; p.inv = 1.2; stat(); A.burst(cx, b.y - 17, "#c97a46", 16);
                A.say("Ouch!", PX, p.y - 70, "#ff8fa3");
                if (lives <= 0) return A.end(score(), `You ran ${Math.floor(dist / 10)} m and grabbed ${got} coins.`);
              }
            }
          }
          if (p.ground) p.step += dt * speed / 22;
          for (const c of coins) if (Math.abs(c.x - PX) < 20 && Math.abs(c.y - (p.y - 22)) < 30) { c.gone = true; got++; A.burst(c.x, c.y, "#ffd36b", 6, 120); }
          if (p.y > H + 60) return A.end(score(), `You fell! You ran ${Math.floor(dist / 10)} m and grabbed ${got} coins.`);
          if (score() !== shown) { shown = score(); stat(); }
        },
        draw(g) {
          grad(g, "#1b1040", "#6b3fa0");
          g.fillStyle = "#fff4d6"; g.beginPath(); g.arc(640, 80, 40, 0, TAU); g.fill();
          g.fillStyle = "#2e1d5e";
          for (const f of far) g.fillRect(f.x, H - f.h - 60, f.w, f.h + 60);
          for (const b of blds) {
            g.fillStyle = "#14122e"; g.fillRect(b.x, b.y, b.w, H - b.y);
            g.fillStyle = "#3a2f6e"; g.fillRect(b.x - 4, b.y - 4, b.w + 8, 8);
            for (let wx = 18; wx < b.w - 24; wx += 34) for (let wy = 26; wy < H - b.y; wy += 40) {
              if ((wx * 7 + wy * 3 + b.seed) % 5 < 2) { g.fillStyle = "#ffd36b"; g.globalAlpha = 0.75; g.fillRect(b.x + wx, b.y + wy, 14, 18); g.globalAlpha = 1; }
            }
            for (const c of b.crates) if (!c.hit) {
              const cx = b.x + c.dx;
              g.fillStyle = "#c97a46"; g.fillRect(cx - 17, b.y - 34, 34, 34);
              g.strokeStyle = "#8a5526"; g.lineWidth = 3; g.strokeRect(cx - 17, b.y - 34, 34, 34);
              g.beginPath(); g.moveTo(cx - 17, b.y - 34); g.lineTo(cx + 17, b.y); g.moveTo(cx + 17, b.y - 34); g.lineTo(cx - 17, b.y); g.stroke();
            }
          }
          for (const c of coins) {
            const s = Math.abs(Math.cos(A.t * 5 + c.x * 0.02));
            g.fillStyle = "#ffd36b"; g.beginPath(); g.ellipse(c.x, c.y, c.r * Math.max(0.2, s), c.r, 0, 0, TAU); g.fill();
            g.strokeStyle = "#c79a3a"; g.lineWidth = 2; g.stroke();
          }
          if (!(p.inv > 0 && Math.floor(p.inv * 12) % 2)) buddy(g, PX, p.y - 22, 20, "#2b2b4a", { hat: "ninja", hatColor: "#e2493a", look: 1, step: p.ground ? p.step : 0, squash: p.ground ? p.squash : 1.08, feet: "#14142a" });
          txt(g, `${score()}`, W - 16, 26, 24, "#fff", { align: "right" });
          txt(g, hearts(lives), 14, 26, 16, "#fff", { align: "left", font: EMO });
        },
      });
      stat();
    },
  };

  // ---------- A4. Slime Siege ----------
  GAMES["slime-siege"] = {
    best: "high", unit: "slimes",
    run(ctx) {
      const p = { x: W / 2, y: H / 2, r: 22, inv: 0, look: 1, step: 0 };
      let bolts = [], slimes = [], pups = [], lives = 3, kills = 0, fireT = 0, spawnT = 1, rapid = 0, mouseAim = false, aim = { x: W, y: H / 2 };
      const stat = () => ctx.status(`${"❤️".repeat(lives)} · ${kills} slimes`);
      const TYPES = { normal: { r: 18, hp: 2, sp: 75, color: "#3fcf6e" }, fast: { r: 12, hp: 1, sp: 135, color: "#ffd36b" }, big: { r: 30, hp: 6, sp: 48, color: "#b28dff" } };
      const add = (type, x, y) => { const T = TYPES[type]; slimes.push({ type, x, y, r: T.r, hp: T.hp, sp: T.sp + kills * 0.6, color: T.color, ph: rnd(0, TAU), kx: 0, ky: 0 }); };
      const A = arcade(ctx, {
        title: "Slime Siege",
        help: ["Move with the arrow keys or WASD. Aim with the mouse, or let auto-aim pick the closest slime.", "On a phone: hold and drag to move. Your magic fires by itself.", "Big purple slimes split in two! Grab ❤️ and ⚡ when they drop."],
        buttons: [["left", "◀"], ["up", "▲"], ["down", "▼"], ["right", "▶"]],
        update(dt) {
          const m = moveInput(A);
          p.x += m.x * 250 * dt; p.y += m.y * 250 * dt;
          if (A.ptr.down && !mouseAim) toward(p, A.ptr.x, A.ptr.y, 260 * dt);
          if (m.any || A.ptr.down) p.step += dt * 14;
          p.x = clamp(p.x, 24, W - 24); p.y = clamp(p.y, 30, H - 24);
          p.inv -= dt; rapid -= dt; fireT -= dt;
          let target = null;
          if (mouseAim) target = { x: A.ptr.x, y: A.ptr.y };
          else { let best = 1e9; for (const s of slimes) { const d = Math.hypot(s.x - p.x, s.y - p.y); if (d < best) { best = d; target = s; } } }
          if (target) { aim = target; p.look = Math.sign(target.x - p.x) || 1; }
          if (target && fireT <= 0) {
            fireT = rapid > 0 ? 0.09 : 0.22;
            const a = Math.atan2(target.y - p.y, target.x - p.x);
            bolts.push({ x: p.x + Math.cos(a) * 20, y: p.y + Math.sin(a) * 20, vx: Math.cos(a) * 620, vy: Math.sin(a) * 620 }); sfx("zap");
          }
          for (const b of bolts) { b.x += b.vx * dt; b.y += b.vy * dt; }
          bolts = bolts.filter(b => !b.gone && b.x > -20 && b.x < W + 20 && b.y > -20 && b.y < H + 20);
          spawnT -= dt;
          if (spawnT <= 0) {
            const s = edgeSpawn(40), r = Math.random();
            add(kills > 8 && r < 0.15 ? "big" : r < 0.4 ? "fast" : "normal", s.x, s.y);
            spawnT = Math.max(0.3, 1.25 - kills * 0.012);
          }
          for (const s of slimes) {
            const a = Math.atan2(p.y - s.y, p.x - s.x);
            s.x += (Math.cos(a) * s.sp + s.kx) * dt; s.y += (Math.sin(a) * s.sp + s.ky) * dt;
            s.kx *= 1 - Math.min(1, dt * 6); s.ky *= 1 - Math.min(1, dt * 6); s.ph += dt * 8;
            if (s.flash) s.flash -= dt;
            for (const b of bolts) if (!b.gone && Math.hypot(b.x - s.x, b.y - s.y) < s.r + 5) {
              b.gone = true; s.hp--; s.flash = 0.08; s.kx += b.vx * 0.25; s.ky += b.vy * 0.25;
              if (s.hp <= 0 && !s.gone) {
                s.gone = true; kills++; stat(); A.burst(s.x, s.y, s.color, 16, 220);
                if (s.type === "big") { add("normal", s.x - 16, s.y); add("normal", s.x + 16, s.y); }
                const r = Math.random();
                if (r < 0.05) pups.push({ x: s.x, y: s.y, r: 14, kind: "heart", t: 8 });
                else if (r < 0.11) pups.push({ x: s.x, y: s.y, r: 14, kind: "rapid", t: 8 });
              }
            }
            if (!s.gone && p.inv <= 0 && hit2(p, s, 4)) {
              lives--; p.inv = 1.3; stat(); A.burst(p.x, p.y, "#ff8fa3", 20);
              s.kx = -Math.cos(a) * 500; s.ky = -Math.sin(a) * 500;
              if (lives <= 0) A.end(kills, `The slimes got you after you splatted ${kills} of them.`);
            }
          }
          slimes = slimes.filter(s => !s.gone);
          for (const u of pups) {
            u.t -= dt;
            if (hit2(p, u)) {
              u.gone = true;
              if (u.kind === "heart") { lives = Math.min(5, lives + 1); stat(); A.say("+1 ❤", p.x, p.y - 40, "#ff8fa3"); }
              else { rapid = 6; A.say("Rapid fire!", p.x, p.y - 40, "#ffd36b"); }
            }
          }
          pups = pups.filter(u => !u.gone && u.t > 0);
        },
        draw(g) {
          grad(g, "#5aa53c", "#3d7a2a");
          g.fillStyle = "rgba(0,0,0,.08)";
          for (let i = 0; i < 18; i++) { g.beginPath(); g.ellipse((i * 173) % W, (i * 97) % H, 26, 14, 0, 0, TAU); g.fill(); }
          for (const u of pups) { g.globalAlpha = u.t < 2 ? (Math.floor(u.t * 8) % 2 ? 1 : 0.3) : 1; emo(g, u.kind === "heart" ? "❤️" : "⚡", u.x, u.y, 28); g.globalAlpha = 1; }
          for (const s of slimes) {
            const sq = 1 + Math.sin(s.ph) * 0.08;
            g.save(); g.translate(s.x, s.y); g.scale(1 / sq, sq);
            g.fillStyle = s.flash > 0 ? "#fff" : s.color;
            g.beginPath(); g.moveTo(-s.r, s.r * 0.7); g.quadraticCurveTo(-s.r * 1.1, -s.r, 0, -s.r); g.quadraticCurveTo(s.r * 1.1, -s.r, s.r, s.r * 0.7); g.closePath(); g.fill();
            g.restore();
            const a = Math.atan2(p.y - s.y, p.x - s.x), e = s.r * 0.32;
            for (const k of [-1, 1]) {
              g.fillStyle = "#fff"; g.beginPath(); g.arc(s.x + k * e, s.y - s.r * 0.1, s.r * 0.22, 0, TAU); g.fill();
              g.fillStyle = "#1b1030"; g.beginPath(); g.arc(s.x + k * e + Math.cos(a) * 2, s.y - s.r * 0.1 + Math.sin(a) * 2, s.r * 0.11, 0, TAU); g.fill();
            }
          }
          g.save(); g.shadowColor = "#5fe0ff"; g.shadowBlur = 12; g.fillStyle = "#c9f6ff";
          for (const b of bolts) { g.beginPath(); g.arc(b.x, b.y, 5, 0, TAU); g.fill(); }
          g.restore();
          if (!(p.inv > 0 && Math.floor(p.inv * 12) % 2)) buddy(g, p.x, p.y - 4, p.r, "#5b8cff", { hat: "wizard", look: p.look, step: p.step });
          if (mouseAim) { g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 2; g.beginPath(); g.arc(aim.x, aim.y, 10, 0, TAU); g.moveTo(aim.x - 16, aim.y); g.lineTo(aim.x + 16, aim.y); g.moveTo(aim.x, aim.y - 16); g.lineTo(aim.x, aim.y + 16); g.stroke(); }
          txt(g, `Slimes: ${kills}`, W - 16, 24, 22, "#fff", { align: "right", stroke: "#1b1030", lw: 4 });
          txt(g, "❤️".repeat(lives), 14, 24, 16, "#fff", { align: "left", font: EMO });
          if (rapid > 0) txt(g, `⚡ ${Math.ceil(rapid)}s`, 14, 50, 16, "#fff", { align: "left", stroke: "#1b1030", lw: 4 });
        },
      });
      A.cv.addEventListener("pointermove", e => { if (e.pointerType === "mouse") mouseAim = true; });
      stat();
    },
  };

  // ---------- A5. Brick Blaster ----------
  GAMES["brick-blaster"] = {
    best: "high", unit: "points",
    run(ctx) {
      const TOP = 44, BW = 70, BH = 22, COLS = 10, OX = (W - COLS * (BW + 4)) / 2 + 2;
      const pad = { x: W / 2, w: 110, y: H - 40, wideT: 0 };
      let slowT = 0;
      const ROWC = ["#ff4d6d", "#ff9f43", "#ffd36b", "#7dde6a", "#19b3e0", "#b28dff", "#ff7ad6"];
      let balls = [], bricks = [], pups = [], lives = 3, score = 0, level = 1, mouse = false;
      const stat = () => ctx.status(`${hearts(lives)} · Level ${level} · ${score} points`);
      const baseSpeed = () => 360 + level * 25;
      function layout() {
        bricks = [];
        const rows = Math.min(7, 4 + level);
        for (let r = 0; r < rows; r++) for (let c = 0; c < COLS; c++) {
          const pat = (level - 1) % 4;
          if (pat === 1 && (r + c) % 2) continue;
          if (pat === 2 && (c < r / 1.5 || c > COLS - 1 - r / 1.5)) continue;
          if (pat === 3 && (c === 4 || c === 5) && r % 2) continue;
          bricks.push({ x: OX + c * (BW + 4), y: TOP + 20 + r * (BH + 4), hp: level > 1 && r < 2 ? 2 : 1, color: ROWC[r % ROWC.length] });
        }
      }
      const reset = () => { slowT = 0; balls = [{ x: pad.x, y: pad.y - 12, vx: 0, vy: 0, r: 8, stuck: true }]; };
      const launch = () => { for (const b of balls) if (b.stuck) { b.stuck = false; const a = rnd(-0.4, 0.4), s = baseSpeed(); b.vx = Math.sin(a) * s; b.vy = -Math.cos(a) * s; } };
      layout(); reset();
      const A = arcade(ctx, {
        title: "Brick Blaster",
        help: ["Move the board with ◀ ▶ or the mouse. Launch with Space or a click.", "Smash every brick to clear the level. Don't let the ball fall!", "Catch power-ups: ↔ wide board, ●●● multiball, 🐢 slow ball."],
        buttons: [["left", "◀"], ["action", "Launch"], ["right", "▶"]],
        update(dt) {
          const dir = (A.held.has("right") ? 1 : 0) - (A.held.has("left") ? 1 : 0);
          pad.x += dir * 560 * dt;
          if (mouse || A.ptr.down) pad.x += clamp(A.ptr.x - pad.x, -900 * dt, 900 * dt);
          pad.wideT -= dt; pad.w = pad.wideT > 0 ? 170 : 110;
          if (slowT > 0) { slowT -= dt; if (slowT <= 0) A.say("Normal speed", W / 2, H / 2, "#ffd36b"); }
          const want = baseSpeed() * (slowT > 0 ? 0.65 : 1);
          for (const b of balls) if (!b.stuck) { const s = Math.hypot(b.vx, b.vy) || 1; b.vx *= want / s; b.vy *= want / s; }
          pad.x = clamp(pad.x, pad.w / 2, W - pad.w / 2);
          if (A.hit.has("action") || A.hit.has("up") || A.ptr.tap) launch();
          for (const b of balls) {
            if (b.stuck) { b.x = pad.x; b.y = pad.y - 12; continue; }
            for (let k = 0; k < 3; k++) {
              const sdt = dt / 3;
              b.x += b.vx * sdt; b.y += b.vy * sdt;
              if (b.x < b.r && b.vx < 0) b.vx *= -1;
              if (b.x > W - b.r && b.vx > 0) b.vx *= -1;
              if (b.y < TOP + b.r && b.vy < 0) b.vy *= -1;
              if (b.vy > 0 && b.y + b.r >= pad.y && b.y - b.r < pad.y + 14 && Math.abs(b.x - pad.x) < pad.w / 2 + b.r) {
                const s = Math.hypot(b.vx, b.vy), a = clamp((b.x - pad.x) / (pad.w / 2), -1, 1) * 1.05;
                b.vx = Math.sin(a) * s; b.vy = -Math.abs(Math.cos(a) * s); b.y = pad.y - b.r;
              }
              for (const br of bricks) {
                if (br.gone) continue;
                const cx = clamp(b.x, br.x, br.x + BW), cy = clamp(b.y, br.y, br.y + BH), dx = b.x - cx, dy = b.y - cy;
                if (dx * dx + dy * dy > b.r * b.r) continue;
                if (Math.abs(dx) > Math.abs(dy)) { b.vx = Math.sign(dx || -b.vx) * Math.abs(b.vx); b.x = cx + Math.sign(dx || 1) * b.r; }
                else { b.vy = Math.sign(dy || -b.vy) * Math.abs(b.vy); b.y = cy + Math.sign(dy || 1) * b.r; }
                br.hp--; br.flash = 0.08;
                if (br.hp <= 0) {
                  br.gone = true; score += 10 * level; stat(); A.burst(br.x + BW / 2, br.y + BH / 2, br.color, 10, 180);
                  const r = Math.random();
                  if (r < 0.13) pups.push({ x: br.x + BW / 2, y: br.y + BH / 2, kind: pick(["wide", "multi", "slow"]) });
                }
                break;
              }
            }
            if (b.y > H + 20) b.gone = true;
          }
          balls = balls.filter(b => !b.gone);
          bricks = bricks.filter(br => !br.gone);
          for (const br of bricks) if (br.flash) br.flash -= dt;
          if (!balls.length) {
            lives--; stat();
            if (lives <= 0) return A.end(score, `You reached level ${level} with ${score} points.`);
            A.say("Ball lost!", W / 2, H / 2, "#ff8fa3", 26); reset();
          }
          if (!bricks.length) { level++; stat(); layout(); reset(); pups = []; A.say(`Level ${level}!`, W / 2, H / 2, "#ffd36b", 34); }
          for (const u of pups) {
            u.y += 170 * dt;
            if (u.y > pad.y - 8 && u.y < pad.y + 18 && Math.abs(u.x - pad.x) < pad.w / 2 + 10) {
              u.gone = true;
              if (u.kind === "wide") { pad.wideT = 12; A.say("Wide board!", pad.x, pad.y - 40, "#ffd36b"); }
              else if (u.kind === "slow") { slowT = 15; A.say("Slow ball for 15s!", pad.x, pad.y - 40, "#ffd36b"); }
              else {
                const extra = [];
                for (const b of balls) if (!b.stuck) for (const t of [-0.5, 0.5]) { const s = Math.hypot(b.vx, b.vy), a = Math.atan2(b.vy, b.vx) + t; extra.push({ ...b, vx: Math.cos(a) * s, vy: Math.sin(a) * s }); }
                balls.push(...extra.slice(0, 12)); A.say("Multiball!", pad.x, pad.y - 40, "#ffd36b");
              }
            }
          }
          pups = pups.filter(u => !u.gone && u.y < H + 20);
        },
        draw(g) {
          grad(g, "#0b0b24", "#24164f");
          g.strokeStyle = "rgba(178,141,255,.08)";
          for (let x = 0; x < W; x += 40) { g.beginPath(); g.moveTo(x, TOP); g.lineTo(x, H); g.stroke(); }
          g.fillStyle = "#3a2f6e"; g.fillRect(0, TOP - 4, W, 4);
          for (const br of bricks) {
            rr(g, br.x, br.y, BW, BH, 5); g.fillStyle = br.flash > 0 ? "#fff" : br.color; g.fill();
            g.fillStyle = "rgba(255,255,255,.3)"; g.fillRect(br.x + 4, br.y + 3, BW - 8, 4);
            if (br.hp > 1) { g.strokeStyle = "#fff"; g.lineWidth = 2; rr(g, br.x + 2, br.y + 2, BW - 4, BH - 4, 4); g.stroke(); }
          }
          for (const u of pups) {
            rr(g, u.x - 20, u.y - 11, 40, 22, 11); g.fillStyle = "#fff"; g.fill();
            if (u.kind === "slow") emo(g, "🐢", u.x, u.y + 1, 16); else txt(g, u.kind === "wide" ? "↔" : "●●●", u.x, u.y + 1, u.kind === "wide" ? 18 : 11, "#a3166c");
          }
          buddy(g, pad.x, pad.y - 28, 16, "#ff9f43", { hat: "cap", hatColor: "#1252ad", look: clamp((balls[0]?.x - pad.x) / 100 || 0, -1, 1) });
          rr(g, pad.x - pad.w / 2, pad.y, pad.w, 14, 7); g.fillStyle = "#19b3e0"; g.fill();
          g.fillStyle = "#a3166c"; g.fillRect(pad.x - pad.w / 2 + 10, pad.y + 5, pad.w - 20, 4);
          g.fillStyle = `rgba(25,179,224,${0.3 + Math.random() * 0.3})`; g.fillRect(pad.x - pad.w / 3, pad.y + 15, pad.w / 1.5, 4);
          g.save(); g.shadowColor = "#fff"; g.shadowBlur = 12; g.fillStyle = "#fff";
          for (const b of balls) { g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.fill(); }
          g.restore();
          txt(g, hearts(lives), 14, 22, 16, "#fff", { align: "left", font: EMO });
          txt(g, `Level ${level}`, W / 2, 22, 18, "#fff");
          txt(g, `${score}`, W - 16, 22, 20, "#fff", { align: "right" });
          if (slowT > 0) txt(g, `🐢 ${Math.ceil(slowT)}s`, 120, 22, 16, "#fff", { align: "left" });
          if (balls.some(b => b.stuck)) txt(g, "Press Space or click to launch", W / 2, H - 90, 18, "rgba(255,255,255,.7)", { font: BODY });
        },
      });
      A.cv.addEventListener("pointermove", e => { if (e.pointerType === "mouse") mouse = true; });
      stat();
    },
  };

  // ---------- A6. Sumo Bump ----------
  GAMES["sumo-bump"] = {
    best: "high", unit: "knockouts",
    run(ctx) {
      const C = { x: W / 2, y: 248 }, RING = 180;
      const COLORS = ["#ff4d6d", "#7dde6a", "#ff9f43", "#b28dff"];
      let round = 1, lives = 3, kos = 0, me, foes = [], wait = 0, state = "fight";
      const stat = () => ctx.status(`${hearts(lives)} · Round ${round} · ${kos} knockouts`);
      const body = (x, y, color, ai) => ({ x, y, vx: 0, vy: 0, r: 26, m: 1, color, ai, cd: rnd(0.5, 1.5), out: false, fall: 0, look: 1, step: 0, face: { x: 1, y: 0 } });
      function setup() {
        me = body(C.x - 110, C.y, "#5b8cff", false);
        const n = Math.min(3, 1 + Math.floor((round - 1) / 2));
        foes = [];
        for (let i = 0; i < n; i++) { const a = -0.6 + (n > 1 ? i * 1.2 / (n - 1) : 0.6); foes.push(body(C.x + Math.cos(a) * 110, C.y + Math.sin(a) * 110, COLORS[i % COLORS.length], true)); }
        state = "fight";
      }
      const dash = (b, dx, dy) => { if (b.cd > 0) return; const l = Math.hypot(dx, dy) || 1; b.vx += dx / l * 520; b.vy += dy / l * 520; b.cd = 1.1; A.burst(b.x - dx / l * 20, b.y - dy / l * 20, "#fff", 8, 140); };
      setup();
      const A = arcade(ctx, {
        title: "Sumo Bump",
        help: ["Push the other wrestlers out of the ring! Move with the arrow keys (or hold and drag).", "Press Space to do a big dash. It has a short cooldown.", "Don't fall out yourself! Each round brings more wrestlers."],
        buttons: [["left", "◀"], ["up", "▲"], ["down", "▼"], ["right", "▶"], ["action", "Dash"]],
        update(dt) {
          if (state !== "fight") {
            wait -= dt;
            for (const b of [me, ...foes]) if (b.out) b.fall += dt;
            if (wait <= 0) { if (state === "won") round++; setup(); stat(); A.say(`Round ${round}!`, W / 2, 120, "#ffd36b", 32); }
            return;
          }
          const all = [me, ...foes];
          const m = moveInput(A);
          let ax = m.x, ay = m.y;
          if (A.ptr.down) { const dx = A.ptr.x - me.x, dy = A.ptr.y - me.y, d = Math.hypot(dx, dy); if (d > 10) { ax = dx / d; ay = dy / d; } }
          if (ax || ay) me.face = { x: ax, y: ay };
          if (!me.out) {
            me.vx += ax * 900 * dt; me.vy += ay * 900 * dt;
            if (A.hit.has("action")) dash(me, me.face.x, me.face.y);
          }
          const pow = Math.min(1.2, 0.58 + round * 0.08);
          for (const f of foes) {
            if (f.out) continue;
            let tx = me.x - f.x, ty = me.y - f.y;
            const dc = Math.hypot(f.x - C.x, f.y - C.y);
            if (dc > RING * 0.72) { tx = (C.x - f.x) * 2 + tx * 0.3; ty = (C.y - f.y) * 2 + ty * 0.3; }
            const l = Math.hypot(tx, ty) || 1;
            f.vx += tx / l * 760 * pow * dt; f.vy += ty / l * 760 * pow * dt;
            const dm = Math.hypot(me.x - f.x, me.y - f.y);
            if (!me.out && dm < 170 && dm > 60 && f.cd <= 0 && Math.random() < dt * (round < 2 ? 0.5 : 1.3) * pow) dash(f, me.x - f.x, me.y - f.y);
          }
          for (const b of all) {
            if (b.out) { b.fall += dt; continue; }
            b.cd -= dt;
            const fr = 1 - Math.min(1, 2.4 * dt);
            b.vx *= fr; b.vy *= fr;
            const sp = Math.hypot(b.vx, b.vy), max = b.cd > 0.8 ? 700 : 290;
            if (sp > max) { b.vx *= max / sp; b.vy *= max / sp; }
            b.x += b.vx * dt; b.y += b.vy * dt;
            if (Math.abs(b.vx) > 5) b.look = Math.sign(b.vx);
            b.step += dt * sp / 20;
          }
          for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
            const a = all[i], b = all[j];
            if (a.out || b.out) continue;
            const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
            if (d === 0 || d >= a.r + b.r) continue;
            const nx = dx / d, ny = dy / d, ov = a.r + b.r - d;
            a.x -= nx * ov / 2; a.y -= ny * ov / 2; b.x += nx * ov / 2; b.y += ny * ov / 2;
            const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
            if (rel > 0) {
              const j = rel * 1.15;
              a.vx -= j * nx; a.vy -= j * ny; b.vx += j * nx; b.vy += j * ny;
              if (rel > 250) A.burst((a.x + b.x) / 2, (a.y + b.y) / 2, "#ffd36b", 8, 160);
            }
          }
          for (const b of all) {
            if (b.out || Math.hypot(b.x - C.x, b.y - C.y) < RING + b.r * 0.2) continue;
            b.out = true;
            if (b === me) {
              lives--; stat(); A.say("You're out!", W / 2, 120, "#ff8fa3", 30);
              if (lives <= 0) return A.end(kos, `You knocked ${kos} wrestlers out of the ring and reached round ${round}.`);
              state = "lost"; wait = 1.4;
            } else { kos++; stat(); A.say("Knockout! +1", b.x, b.y - 50, "#7dffb0"); }
          }
          if (state === "fight" && foes.every(f => f.out)) { state = "won"; wait = 1.4; A.say("Round won!", W / 2, 120, "#7dffb0", 30); }
        },
        draw(g) {
          g.fillStyle = "#3b2a1a"; g.fillRect(0, 0, W, H);
          g.strokeStyle = "rgba(0,0,0,.25)"; g.lineWidth = 2;
          for (let y = 0; y < H; y += 30) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
          g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.ellipse(C.x, C.y + 16, RING + 30, RING * 0.9 + 26, 0, 0, TAU); g.fill();
          g.fillStyle = "#e8cf8f"; g.beginPath(); g.arc(C.x, C.y, RING + 22, 0, TAU); g.fill();
          g.fillStyle = "#d9bc78"; g.beginPath(); g.arc(C.x, C.y, RING, 0, TAU); g.fill();
          g.strokeStyle = "#8a5a32"; g.lineWidth = 8; g.beginPath(); g.arc(C.x, C.y, RING, 0, TAU); g.stroke();
          g.strokeStyle = "#fff"; g.lineWidth = 4; g.beginPath(); g.moveTo(C.x - 30, C.y - 8); g.lineTo(C.x - 30, C.y + 8); g.moveTo(C.x + 30, C.y - 8); g.lineTo(C.x + 30, C.y + 8); g.stroke();
          const all = [me, ...foes].sort((a, b) => a.y - b.y);
          for (const b of all) {
            const s = b.out ? Math.max(0, 1 - b.fall * 1.6) : 1;
            if (s <= 0) continue;
            g.save(); g.translate(b.x, b.y); g.scale(s, s);
            g.fillStyle = "rgba(0,0,0,.2)"; g.beginPath(); g.ellipse(0, b.r * 0.9, b.r, 8, 0, 0, TAU); g.fill();
            buddy(g, 0, 0, b.r, b.color, { hat: "ninja", hatColor: b === me ? "#ffd36b" : "#1b1030", look: b.look, step: b.step, mood: b.out ? "ouch" : "" });
            g.fillStyle = b === me ? "#1252ad" : "#5a1048"; g.fillRect(-b.r * 0.9, b.r * 0.45, b.r * 1.8, b.r * 0.22);
            if (b.cd <= 0 && !b.out && b === me) { g.strokeStyle = "rgba(255,211,107,.8)"; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, b.r + 8, 0, TAU); g.stroke(); }
            g.restore();
          }
          if (me && !me.out) txt(g, "YOU", me.x, me.y - 52, 14, "#ffd36b", { stroke: "#1b1030", lw: 4 });
          txt(g, `Round ${round}`, W / 2, 24, 22, "#fff");
          txt(g, hearts(lives), 14, 24, 16, "#fff", { align: "left", font: EMO });
          txt(g, `KOs ${kos}`, W - 16, 24, 20, "#fff", { align: "right" });
          txt(g, me.cd > 0 ? "Dash recharging…" : "Dash ready!", W / 2, H - 16, 15, me.cd > 0 ? "rgba(255,255,255,.5)" : "#ffd36b", { font: BODY });
        },
      });
      stat();
    },
  };

  // =====================================================================
  // FEATURED GAMES: detailed characters, lighting and effects
  // =====================================================================
  function glow(g, x, y, r, color, alpha = 1) {
    g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = alpha;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, color); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
  }
  function vignette(g, a = 0.6) {
    const gr = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.72);
    gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, `rgba(0,0,0,${a})`); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  function layer(dpr, w, h, fn) {
    const c = document.createElement("canvas"); c.width = w * dpr; c.height = h * dpr;
    const x = c.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0); fn(x); return c;
  }
  const dark = (c, k = 0.4) => mix(c, "#000000", k);
  const light = (c, k = 0.35) => mix(c, "#ffffff", k);
  function seg(g, x1, y1, x2, y2, w, c) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
  // a tapered tube along a list of points (tails, necks)
  function taper(g, pts, w0, w1, fill) {
    const L = [], R = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const ang = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2, w = (w0 + (w1 - w0) * i / (pts.length - 1)) / 2;
      L.push({ x: pts[i].x + Math.cos(ang) * w, y: pts[i].y + Math.sin(ang) * w });
      R.push({ x: pts[i].x - Math.cos(ang) * w, y: pts[i].y - Math.sin(ang) * w });
    }
    g.beginPath(); g.moveTo(L[0].x, L[0].y);
    for (const p of L.slice(1)) g.lineTo(p.x, p.y);
    for (const p of R.reverse()) g.lineTo(p.x, p.y);
    g.closePath(); g.fillStyle = fill; g.fill();
  }
  const bez = (p0, p1, p2, n) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1), u = 1 - t; return { x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x, y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y }; });
  const ease = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

  // ---------- The warrior rig: an armoured fighter with animated limbs, cape and weapon ----------
  // o: face, ph (run phase), move (0..1), air, swordA (blade angle, 0 = forward), trail [a0,a1], hurt, scale,
  //    pal {armor, trim, cape, visor, cloth, blade}, helm: knight|hood|horned, weapon: sword|axe, glowWeapon, sit, alpha, flash
  function warrior(g, x, y, o) {
    const P = o.pal, s = o.scale || 1, m = o.move || 0, ph = o.ph || 0;
    g.save(); g.translate(x, y); g.scale((o.face || 1) * s, s);
    if (o.alpha != null) g.globalAlpha = o.alpha;
    // shadow
    if (!o.sit) { g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.ellipse(0, 2, 26, 6, 0, 0, TAU); g.fill(); }
    const bob = o.air || o.sit ? 0 : -Math.abs(Math.sin(ph)) * 3 * m + Math.sin(A_T() * 2) * 0.8 * (1 - m);
    const lean = o.hurt ? -0.28 : o.sit ? 0.05 : m * 0.16 + (o.lean || 0);
    const hipY = -42 + bob;
    const armorD = dark(P.armor, 0.45), armorL = light(P.armor, 0.3);
    // legs
    const legPose = side => {
      if (o.sit) return side > 0 ? [1.3, 1.6] : [1.1, 1.5];
      if (o.air) return side > 0 ? [0.7, 1.1] : [-0.25, 0.7];
      const p = ph + (side > 0 ? 0 : Math.PI);
      return [Math.sin(p) * 0.75 * m + (o.stance || 0) * side, Math.max(0, Math.sin(p + Math.PI / 2)) * 1.15 * m + 0.12];
    };
    const drawLeg = (side, col) => {
      const [a1, a2] = legPose(side), L = 21;
      const hx = side * 3, kx = hx + Math.sin(a1) * L, ky = hipY + Math.cos(a1) * L;
      const fx = kx + Math.sin(a1 - a2) * L, fy = ky + Math.cos(a1 - a2) * L;
      seg(g, hx, hipY, kx, ky, 10, col); seg(g, kx, ky, fx, fy, 8.5, col);
      g.fillStyle = dark(P.armor, 0.6); g.beginPath(); g.ellipse(fx + 4, fy - 1, 8, 4.5, 0, 0, TAU); g.fill();
      g.fillStyle = light(col.startsWith("#") ? col : P.armor, 0.2); g.beginPath(); g.arc(kx, ky, 5, 0, TAU); g.fill();
    };
    drawLeg(-1, armorD);
    // torso frame
    g.save(); g.translate(0, hipY); g.rotate(lean);
    const swA = o.swordA ?? -1.05;
    // back arm
    const ba = o.sit ? 0.6 : o.air ? -0.6 : -Math.sin(ph) * 0.6 * m + 0.15;
    seg(g, -3, -28, -3 + Math.sin(ba) * 14, -28 + Math.cos(ba) * 14, 8, armorD);
    seg(g, -3 + Math.sin(ba) * 14, -28 + Math.cos(ba) * 14, -3 + Math.sin(ba + 0.5) * 26, -28 + Math.cos(ba + 0.5) * 26, 7, armorD);
    // cape
    if (P.cape) {
      const flow = 8 + m * 14 + (o.air ? 10 : 0), sw = Math.sin(A_T() * 5 + ph) * 4;
      const cg = g.createLinearGradient(0, -30, -30, 26); cg.addColorStop(0, P.cape); cg.addColorStop(1, dark(P.cape, 0.55));
      g.fillStyle = cg; g.beginPath(); g.moveTo(-6, -30);
      g.quadraticCurveTo(-22 - flow * 0.5, -8 + sw, -18 - flow, 26 + sw);
      g.lineTo(-8 - flow * 0.6, 30 - sw); g.lineTo(-2 - flow * 0.3, 24);
      g.quadraticCurveTo(-6, 0, 6, -30); g.closePath(); g.fill();
    }
    // torso
    const tg = g.createLinearGradient(-12, -34, 12, 4); tg.addColorStop(0, armorL); tg.addColorStop(0.5, P.armor); tg.addColorStop(1, armorD);
    g.fillStyle = tg; g.beginPath(); g.moveTo(-11, -32); g.lineTo(12, -32); g.lineTo(9, -4); g.lineTo(-8, -4); g.closePath(); g.fill();
    g.strokeStyle = P.trim; g.lineWidth = 2; g.beginPath(); g.moveTo(-9, -30); g.lineTo(10, -30); g.moveTo(1, -30); g.lineTo(1, -8); g.stroke();
    g.fillStyle = dark(P.cloth || P.trim, 0.25); g.fillRect(-9, -6, 19, 5);
    g.fillStyle = P.trim; g.fillRect(-1, -6, 4, 5);
    // tabard
    g.fillStyle = P.cloth || P.trim; g.beginPath(); g.moveTo(-6, -1); g.lineTo(8, -1); g.lineTo(5 + Math.sin(ph) * 2 * m, 14); g.lineTo(-3 + Math.sin(ph) * 2 * m, 14); g.closePath(); g.fill();
    // head
    g.save(); g.translate(1, -40);
    const hg = g.createRadialGradient(-3, -4, 1, 0, 0, 12); hg.addColorStop(0, armorL); hg.addColorStop(1, armorD);
    if (o.helm === "hood") {
      g.fillStyle = dark(P.cloth || P.armor, 0.3); g.beginPath(); g.moveTo(-12, 8); g.quadraticCurveTo(-14, -14, 2, -14); g.quadraticCurveTo(14, -10, 11, 8); g.closePath(); g.fill();
      g.fillStyle = "#07060d"; g.beginPath(); g.ellipse(4, -1, 7, 8, 0, 0, TAU); g.fill();
    } else {
      g.fillStyle = hg; g.beginPath(); g.arc(0, 0, 11, 0, TAU); g.fill();
      g.fillStyle = armorD; g.beginPath(); g.moveTo(0, 2); g.lineTo(12, 1); g.lineTo(11, 9); g.lineTo(-2, 10); g.closePath(); g.fill();
      g.fillStyle = "#07060d"; g.fillRect(2, -3, 10, 3.5);
      if (o.helm === "horned") {
        g.fillStyle = "#e8dcc0";
        g.beginPath(); g.moveTo(-6, -8); g.quadraticCurveTo(-16, -20, -8, -28); g.quadraticCurveTo(-10, -18, -1, -10); g.fill();
        g.beginPath(); g.moveTo(5, -9); g.quadraticCurveTo(10, -22, 20, -24); g.quadraticCurveTo(12, -16, 9, -6); g.fill();
      } else {
        g.fillStyle = P.trim; g.fillRect(-1, -11, 3, 10);
        const pl = g.createLinearGradient(0, -12, -24, -2); pl.addColorStop(0, P.plume || P.cape || "#e2493a"); pl.addColorStop(1, dark(P.plume || P.cape || "#e2493a", 0.5));
        g.fillStyle = pl; g.beginPath(); g.moveTo(-2, -10); g.quadraticCurveTo(-14, -20 + Math.sin(A_T() * 6) * 2, -24 - m * 6, -6); g.quadraticCurveTo(-12, -10, -4, -4); g.closePath(); g.fill();
      }
    }
    // glowing eyes / visor
    g.save(); g.globalCompositeOperation = "lighter";
    g.fillStyle = P.visor; g.fillRect(4, -2.6, 7, 1.8);
    const vg = g.createRadialGradient(8, -2, 0, 8, -2, 10); vg.addColorStop(0, P.visor); vg.addColorStop(1, "rgba(0,0,0,0)");
    g.globalAlpha = o.eyeGlow ?? 0.7; g.fillStyle = vg; g.fillRect(-2, -12, 20, 20); g.restore();
    g.restore();
    // pauldron
    const pg = g.createRadialGradient(-2, -32, 1, 0, -28, 12); pg.addColorStop(0, armorL); pg.addColorStop(1, P.armor);
    g.fillStyle = pg; g.beginPath(); g.ellipse(2, -29, 10, 7, -0.2, 0, TAU); g.fill();
    g.strokeStyle = P.trim; g.lineWidth = 1.5; g.stroke();
    // front arm and weapon
    const fa = Math.PI / 2 - swA;
    const ex = 3 + Math.sin(fa - 0.35) * 13, ey = -27 + Math.cos(fa - 0.35) * 13;
    const hx = ex + Math.sin(fa) * 13, hy = ey + Math.cos(fa) * 13;
    seg(g, 3, -27, ex, ey, 8, P.armor); seg(g, ex, ey, hx, hy, 7, armorL);
    // swing trail
    if (o.trail) {
      const [a0, a1] = o.trail;
      g.save(); g.globalCompositeOperation = "lighter";
      const tr = g.createRadialGradient(hx, hy, 10, hx, hy, 62);
      tr.addColorStop(0, "rgba(0,0,0,0)"); tr.addColorStop(0.7, P.blade || "#9be6ff"); tr.addColorStop(1, "rgba(255,255,255,0.9)");
      g.globalAlpha = 0.55; g.fillStyle = tr; g.beginPath(); g.moveTo(hx, hy);
      g.arc(hx, hy, 60, Math.min(a0, a1), Math.max(a0, a1)); g.closePath(); g.fill(); g.restore();
    }
    g.save(); g.translate(hx, hy); g.rotate(swA);
    if (o.weapon === "rifle") {
      g.fillStyle = "#2a2e3a"; g.fillRect(-12, -3, 14, 7);
      g.fillStyle = "#3a4050"; rr(g, -2, -5, 34, 10, 2); g.fill();
      g.fillStyle = "#1a1d26"; g.fillRect(30, -2.5, 18, 5); g.fillRect(8, 4, 6, 9);
      g.fillStyle = P.visor; g.fillRect(6, -8, 12, 3);
      if (o.muzzle) glow(g, 52, 0, 28, "rgba(255,210,120,1)", o.muzzle);
    } else if (o.weapon === "axe") {
      g.fillStyle = "#5a3d22"; g.fillRect(-10, -2.5, 58, 5);
      const ag = g.createLinearGradient(40, -22, 56, 18); ag.addColorStop(0, "#e6e9f5"); ag.addColorStop(1, "#6b7099");
      g.fillStyle = ag; g.beginPath(); g.moveTo(38, -3); g.quadraticCurveTo(46, -26, 60, -20); g.quadraticCurveTo(54, 0, 60, 20); g.quadraticCurveTo(46, 26, 38, 3); g.closePath(); g.fill();
    } else {
      g.fillStyle = "#3a2a1a"; g.fillRect(-9, -2, 10, 4);
      g.fillStyle = P.trim; g.fillRect(0, -7, 3.5, 14); g.beginPath(); g.arc(-10, 0, 3, 0, TAU); g.fill();
      const bg = g.createLinearGradient(4, -3, 4, 3); bg.addColorStop(0, "#ffffff"); bg.addColorStop(0.5, P.blade || "#cfe6ff"); bg.addColorStop(1, "#6b7099");
      g.fillStyle = bg; g.beginPath(); g.moveTo(4, -3); g.lineTo(46, -2); g.lineTo(53, 0); g.lineTo(46, 2); g.lineTo(4, 3); g.closePath(); g.fill();
      if (o.glowWeapon) { g.globalCompositeOperation = "lighter"; g.globalAlpha = o.glowWeapon; g.strokeStyle = P.blade || "#9be6ff"; g.lineWidth = 4; g.beginPath(); g.moveTo(6, 0); g.lineTo(50, 0); g.stroke(); }
    }
    g.restore();
    g.restore(); // torso frame
    drawLeg(1, P.armor);
    if (o.flash) { g.globalCompositeOperation = "lighter"; g.globalAlpha = o.flash; g.fillStyle = "#fff"; g.beginPath(); g.ellipse(0, -40, 22, 44, 0, 0, TAU); g.fill(); }
    g.restore();
  }
  let __t = 0; const A_T = () => __t;

  // ---------- F1. Shadow Blade ----------
  const GHOST_PAL = { armor: "#2a6a9a", trim: "#5fe0ff", cape: "#1a4a7a", visor: "#5fe0ff", cloth: "#1a3a5a", blade: "#9be6ff", plume: "#5fe0ff" };
  const HERO_PAL = { armor: "#5b6a9a", trim: "#ffd36b", cape: "#a3166c", visor: "#5fe0ff", cloth: "#2b2b5a", blade: "#9be6ff", plume: "#e2493a" };
  const FOE_TYPES = {
    soldier: { hp: 3, sp: 105, range: 58, dmg: 10, wind: 0.5, scale: 1, helm: "hood", weapon: "sword", pts: 50, pal: { armor: "#4a4350", trim: "#8a7a6a", cape: "#3a1a2a", visor: "#ff3b3b", cloth: "#2a1a24", blade: "#ff8a8a" } },
    fast: { hp: 3, sp: 175, range: 55, dmg: 8, wind: 0.32, scale: 0.95, helm: "hood", weapon: "sword", pts: 70, pal: { armor: "#2e3a4a", trim: "#5fe0ff", cape: "#14324a", visor: "#7dffb0", cloth: "#0e1a2a", blade: "#7dffb0" } },
    brute: { hp: 9, sp: 68, range: 82, dmg: 22, wind: 0.8, scale: 1.4, helm: "horned", weapon: "axe", pts: 150, pal: { armor: "#6a4a3a", trim: "#c9a06a", cape: null, visor: "#ff7a1a", cloth: "#3a2418", blade: "#ffb43b" } },
  };
  GAMES["shadow-blade"] = {
    best: "high", unit: "points",
    run(ctx) {
      const GY = 376;
      const P = { x: 220, y: GY, vx: 0, vy: 0, face: 1, hp: 100, ph: 0, air: false, atk: null, queue: false, dashT: 0, dashCd: 0, inv: 0, hurtT: 0, ghosts: [], ghostT: 0 };
      let foes = [], wave = 0, score = 0, kills = 0, waveT = 1.2, bannerT = 0, combo = 0, comboT = 0;
      const embers = Array.from({ length: 60 }, () => ({ x: rnd(0, W), y: rnd(0, H), v: rnd(15, 50), s: rnd(1, 2.6), ph: rnd(0, TAU) }));
      const torches = [120, 400, 680];
      const stat = () => ctx.status(`❤ ${Math.max(0, Math.ceil(P.hp))} · Wave ${wave} · ${score} points`);
      let bg;
      const swordFor = (n, p) => {
        const e = ease(clamp(p, 0, 1));
        if (n === 1) return -2.5 + e * 3.2;
        if (n === 2) return 0.9 - e * 3.1;
        return -3.0 + e * 4.2;
      };
      function spawnWave() {
        wave++;
        const n = 1 + wave;
        for (let i = 0; i < n; i++) {
          let type = "soldier";
          if (wave >= 3 && i % 3 === 2) type = "brute";
          else if (wave >= 4 && Math.random() < 0.35) type = "fast";
          const T = FOE_TYPES[type], side = i % 2 ? -1 : 1;
          foes.push({ type, ...T, x: side > 0 ? W + 50 + i * 70 : -50 - i * 70, y: GY, vx: 0, face: -side, hp: T.hp + Math.floor(wave / 4), max: T.hp + Math.floor(wave / 4), ph: rnd(0, TAU), state: "walk", t: 0, cd: rnd(0.6, 1.6), hurtT: 0, dead: 0, flash: 0 });
        }
        bannerT = 2.2; stat();
      }
      function startAtk(n) { sfx("swish"); P.atk = { n, p: 0, dur: n === 3 ? 0.4 : 0.27, hit: new Set() }; P.queue = false; }
      const A = arcade(ctx, {
        title: "Shadow Blade",
        help: ["Move with ◀ ▶. Jump with ▲. Dash through attacks with ▼ (or Shift).", "Press Space to swing. Keep pressing for a 3-hit combo. The third hit is a heavy finisher.", "Enemies flash red before they strike. Dash away, then strike back!"],
        buttons: [["left", "◀"], ["right", "▶"], ["up", "Jump"], ["down", "Dash"], ["action", "⚔ Attack"]],
        onKey(k) { if (k === "Shift") { A.hit.add("down"); return true; } return false; },
        update(dt) {
          __t = A.t;
          const dir = (A.held.has("right") ? 1 : 0) - (A.held.has("left") ? 1 : 0);
          P.dashCd -= dt; P.inv -= dt; comboT -= dt; if (comboT <= 0) combo = 0;
          if (A.hit.has("down") && P.dashCd <= 0 && P.hurtT <= 0) { P.dashT = 0.2; P.dashCd = 0.6; P.inv = 0.3; P.atk = null; if (dir) P.face = dir; A.sparks(P.x, P.y - 30, "#5fe0ff", 10, 200, { dir: P.face < 0 ? 0 : Math.PI, spread: 0.4, g: 0 }); }
          if (P.dashT > 0) {
            P.dashT -= dt; P.vx = P.face * 760; P.ghostT -= dt;
            if (P.ghostT <= 0) { P.ghostT = 0.025; P.ghosts.push({ x: P.x, y: P.y, face: P.face, ph: P.ph, life: 0.25 }); }
          } else if (P.hurtT > 0) { P.hurtT -= dt; P.vx *= 0.9; }
          else { P.vx = dir * (P.atk ? 60 : 270); if (dir && !P.atk) P.face = dir; }
          if (A.hit.has("up") && !P.air && P.hurtT <= 0) { P.vy = -640; P.air = true; }
          if (A.hit.has("action") && P.hurtT <= 0 && P.dashT <= 0) { if (!P.atk) startAtk(1); else if (P.atk.p > 0.4 && P.atk.n < 3) P.queue = true; }
          if (P.atk) {
            const a = P.atk; a.p += dt / a.dur;
            if (a.p > 0.15 && a.p < 0.4) P.vx += P.face * (a.n === 3 ? 260 : 140);
            if (a.p > 0.3 && a.p < 0.7) {
              const reach = a.n === 3 ? 100 : 82;
              for (const f of foes) {
                if (f.dead || a.hit.has(f)) continue;
                const dx = (f.x - P.x) * P.face;
                if (dx > -18 && dx < reach + 12 * f.scale && Math.abs(f.y - P.y) < 70) {
                  a.hit.add(f);
                  const heavy = a.n === 3;
                  f.hp -= heavy ? 2 : 1; f.flash = 1; f.hurtT = f.type === "brute" && !heavy ? 0.12 : 0.32; f.state = "walk"; f.t = 0;
                  f.vx = P.face * (heavy ? 520 : 240) / (f.type === "brute" ? 2.2 : 1);
                  combo++; comboT = 1.6; score += 10 * a.n * Math.max(1, Math.floor(combo / 3)); stat();
                  A.hitstop(heavy ? 0.09 : 0.045); A.shake(heavy ? 9 : 4);
                  A.sparks(f.x - P.face * 8, f.y - 42 * f.scale, "#ffd36b", heavy ? 26 : 14, heavy ? 460 : 320, { dir: P.face > 0 ? 0 : Math.PI, spread: 1.1 });
                  A.sparks(f.x, f.y - 42 * f.scale, "#ffffff", 6, 200, { g: 0 });
                  if (f.hp <= 0) {
                    f.dead = 0.001; kills++; score += f.pts; stat(); A.hitstop(0.1); A.shake(12);
                    A.sparks(f.x, f.y - 40 * f.scale, "#b28dff", 40, 260, { g: -120, life: 1, rmax: 5 });
                  }
                }
              }
            }
            if (a.p >= 1) { if (P.queue) startAtk(a.n + 1); else P.atk = null; }
          }
          P.vy += 1750 * dt; P.y += P.vy * dt;
          if (P.y >= GY) { if (P.air) A.sparks(P.x, GY, "#c9b8a0", 6, 120, { dir: -Math.PI / 2, spread: 1.4 }); P.y = GY; P.vy = 0; P.air = false; }
          P.x = clamp(P.x + P.vx * dt, 30, W - 30);
          P.ph += dt * (Math.abs(P.vx) / 270) * 11;
          for (const gh of P.ghosts) gh.life -= dt;
          P.ghosts = P.ghosts.filter(gh => gh.life > 0);
          for (const e of embers) { e.y -= e.v * dt; e.x += Math.sin(A.t + e.ph) * 12 * dt; if (e.y < -10) { e.y = H + 10; e.x = rnd(0, W); } }
          // enemies
          for (const f of foes) {
            f.flash = Math.max(0, f.flash - dt * 6);
            if (f.dead) { f.dead += dt; continue; }
            f.cd -= dt;
            if (f.hurtT > 0) { f.hurtT -= dt; f.x += f.vx * dt; f.vx *= 0.86; continue; }
            const dx = P.x - f.x; f.face = Math.sign(dx) || 1;
            for (const o of foes) if (o !== f && !o.dead && Math.abs(o.x - f.x) < 38) f.x += Math.sign(f.x - o.x || 1) * 60 * dt;
            if (f.state === "walk") {
              if (Math.abs(dx) > f.range - 6) { f.x += f.face * f.sp * dt; f.ph += dt * f.sp / 18; f.moving = 1; }
              else { f.moving = 0; if (f.cd <= 0) { f.state = "wind"; f.t = 0; } }
            } else if (f.state === "wind") {
              f.t += dt; f.moving = 0;
              if (f.t >= f.wind) { f.state = "strike"; f.t = 0; f.struck = false; }
            } else if (f.state === "strike") {
              f.t += dt;
              if (f.t < 0.15) f.x += f.face * (f.type === "brute" ? 90 : 230) * dt;
              if (!f.struck && f.t > 0.09) {
                f.struck = true;
                if (f.type === "brute") { A.shake(10); A.sparks(f.x + f.face * 60, GY, "#ffb43b", 20, 300, { dir: -Math.PI / 2, spread: 1.2 }); }
                if (Math.abs(P.x - f.x) < f.range + 14 && P.y > GY - 70 && P.inv <= 0 && P.dashT <= 0) {
                  P.hp -= f.dmg; P.hurtT = 0.28; P.vx = f.face * 320; P.vy = -200; P.inv = 0.7; P.atk = null;
                  combo = 0; A.shake(11); A.hitstop(0.06); stat();
                  A.sparks(P.x, P.y - 45, "#ff4d6d", 22, 340);
                  if (P.hp <= 0) A.end(score, `You fell on wave ${wave} after defeating ${kills} enemies.`);
                }
              }
              if (f.t > 0.38) { f.state = "walk"; f.cd = rnd(0.9, 1.9); }
            }
            f.x = clamp(f.x, -80, W + 80);
          }
          foes = foes.filter(f => !f.dead || f.dead < 0.7);
          if (!foes.some(f => !f.dead)) { waveT -= dt; if (waveT <= 0) { spawnWave(); waveT = 2.2; } }
          bannerT -= dt;
        },
        draw(g) {
          __t = A.t;
          if (!bg) bg = layer(A.dpr, W, H, x => {
            const sk = x.createLinearGradient(0, 0, 0, H); sk.addColorStop(0, "#14061e"); sk.addColorStop(0.55, "#6b1630"); sk.addColorStop(0.8, "#d9532a"); sk.addColorStop(1, "#2a0d14");
            x.fillStyle = sk; x.fillRect(0, 0, W, H);
            const sun = x.createRadialGradient(560, 250, 10, 560, 250, 260); sun.addColorStop(0, "rgba(255,200,120,.95)"); sun.addColorStop(0.15, "rgba(255,140,60,.6)"); sun.addColorStop(1, "rgba(0,0,0,0)");
            x.fillStyle = sun; x.fillRect(0, 0, W, H);
            const ridge = (yb, amp, col, seed) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= 40; i++) { const px = i * W / 40; x.lineTo(px, yb - Math.abs(Math.sin(i * 0.7 + seed) * amp) - Math.sin(i * 0.23 + seed) * amp * 0.5); } x.lineTo(W, H); x.fill(); };
            ridge(300, 70, "#3a1028", 1); ridge(330, 50, "#26091c", 4);
            // ruined temple
            x.fillStyle = "#180712";
            for (const px of [60, 200, 600, 740]) { x.fillRect(px - 16, 170 + (px % 3) * 20, 32, 220); x.fillRect(px - 24, 160 + (px % 3) * 20, 48, 14); }
            x.beginPath(); x.moveTo(170, 170); x.quadraticCurveTo(130, 120, 90, 170); x.lineTo(90, 182); x.quadraticCurveTo(130, 136, 170, 182); x.fill();
            const fl = x.createLinearGradient(0, GY - 6, 0, H); fl.addColorStop(0, "#3a2a2e"); fl.addColorStop(1, "#120a0e");
            x.fillStyle = fl; x.fillRect(0, GY - 6, W, H - GY + 6);
            x.strokeStyle = "rgba(255,170,120,.12)"; x.lineWidth = 1;
            for (let i = -10; i <= 10; i++) { x.beginPath(); x.moveTo(W / 2 + i * 40, GY - 6); x.lineTo(W / 2 + i * 120, H); x.stroke(); }
            for (const yy of [GY + 14, GY + 38, GY + 68]) { x.beginPath(); x.moveTo(0, yy); x.lineTo(W, yy); x.stroke(); }
            x.fillStyle = "rgba(255,190,140,.25)"; x.fillRect(0, GY - 6, W, 2);
          });
          g.drawImage(bg, 0, 0, W, H);
          for (const tx of torches) {
            const fl = 0.75 + Math.sin(A.t * 13 + tx) * 0.12 + Math.random() * 0.08;
            g.fillStyle = "#2a1a14"; g.fillRect(tx - 3, GY - 120, 6, 40);
            glow(g, tx, GY - 126, 120 * fl, "rgba(255,140,50,.55)");
            g.fillStyle = "#ffd36b"; g.beginPath(); g.ellipse(tx, GY - 128, 5, 10 * fl, 0, 0, TAU); g.fill();
          }
          g.save(); g.globalCompositeOperation = "lighter";
          for (const e of embers) { g.globalAlpha = 0.5 + Math.sin(A.t * 3 + e.ph) * 0.3; g.fillStyle = "#ff9a4a"; g.beginPath(); g.arc(e.x, e.y, e.s, 0, TAU); g.fill(); }
          g.restore();
          const actors = [...foes.map(f => ({ f })), { p: true }].sort((a, b) => (a.p ? P.y : a.f.y) - (b.p ? P.y : b.f.y));
          for (const gh of P.ghosts) warrior(g, gh.x, gh.y, { face: gh.face, ph: gh.ph, move: 1, pal: GHOST_PAL, alpha: gh.life * 1.4, helm: "knight", eyeGlow: 0.3 });
          for (const a of actors) {
            if (a.p) {
              const at = P.atk, sw = at ? swordFor(at.n, at.p) : P.air ? -1.6 : -1.05 + Math.sin(A.t * 2) * 0.05;
              const trail = at && at.p > 0.12 && at.p < 0.9 ? [swordFor(at.n, at.p - 0.28), sw] : null;
              const blink = P.inv > 0 && P.dashT <= 0 && Math.floor(P.inv * 14) % 2;
              warrior(g, P.x, P.y, { face: P.face, ph: P.ph, move: clamp(Math.abs(P.vx) / 270, 0, 1), air: P.air, swordA: sw, trail, hurt: P.hurtT > 0, pal: HERO_PAL, helm: "knight", glowWeapon: at ? 0.9 : 0.35, alpha: blink ? 0.4 : 1 });
            } else {
              const f = a.f;
              if (f.dead) { warrior(g, f.x, f.y, { face: f.face, pal: f.pal, scale: f.scale, helm: f.helm, weapon: f.weapon, alpha: Math.max(0, 1 - f.dead * 1.5), hurt: true, flash: 0.5, swordA: 1 }); continue; }
              let sw = -0.9, eye = 0.7, trail = null;
              if (f.state === "wind") { sw = -2.4 - f.t / f.wind * 0.5; eye = 1; }
              if (f.state === "strike") { const p = clamp(f.t / 0.2, 0, 1); sw = -2.9 + ease(p) * 3.7; if (p < 1) trail = [sw - 1.2, sw]; }
              if (f.state === "wind") glow(g, f.x, f.y - 46 * f.scale, 60 * f.scale, "rgba(255,40,60,.5)", 0.5 + Math.sin(A.t * 30) * 0.3);
              warrior(g, f.x, f.y, { face: f.face, ph: f.ph, move: f.moving || 0, swordA: sw, trail, hurt: f.hurtT > 0, pal: f.pal, scale: f.scale, helm: f.helm, weapon: f.weapon, eyeGlow: eye, flash: f.flash * 0.7, glowWeapon: f.state !== "walk" ? 0.8 : 0 });
              if (f.hp < f.max) { rr(g, f.x - 22, f.y - 104 * f.scale, 44, 5, 2); g.fillStyle = "rgba(0,0,0,.5)"; g.fill(); rr(g, f.x - 22, f.y - 104 * f.scale, 44 * f.hp / f.max, 5, 2); g.fillStyle = "#ff4d6d"; g.fill(); }
            }
          }
          const fog = g.createLinearGradient(0, GY - 60, 0, H); fog.addColorStop(0, "rgba(120,40,60,0)"); fog.addColorStop(1, "rgba(60,20,30,.5)");
          g.fillStyle = fog; g.fillRect(0, GY - 60, W, H);
        },
        post(g) {
          vignette(g, 0.65);
          rr(g, 18, 16, 210, 14, 7); g.fillStyle = "rgba(0,0,0,.55)"; g.fill();
          const hpg = g.createLinearGradient(18, 0, 228, 0); hpg.addColorStop(0, "#ff4d6d"); hpg.addColorStop(1, "#ffb43b");
          rr(g, 18, 16, 210 * Math.max(0, P.hp) / 100, 14, 7); g.fillStyle = hpg; g.fill();
          txt(g, `Wave ${wave}`, 18, 46, 16, "#fff", { align: "left" });
          txt(g, `${score}`, W - 18, 26, 26, "#fff", { align: "right", stroke: "#2a0d14", lw: 5 });
          if (combo >= 2) txt(g, `${combo} HIT COMBO`, W - 18, 56, 18 + Math.min(10, combo), "#ffd36b", { align: "right", stroke: "#2a0d14", lw: 5 });
          if (bannerT > 0) { g.globalAlpha = clamp(bannerT, 0, 1); txt(g, `WAVE ${wave}`, W / 2, 150, 54, "#fff", { stroke: "#a3166c", lw: 8 }); g.globalAlpha = 1; }
          if (P.dashCd > 0) { rr(g, 18, 58, 80, 5, 2); g.fillStyle = "rgba(255,255,255,.2)"; g.fill(); rr(g, 18, 58, 80 * (1 - P.dashCd / 0.6), 5, 2); g.fillStyle = "#5fe0ff"; g.fill(); }
        },
      });
      stat();
    },
  };

  // ---------- F2. Velocity GP: a 3-lap Grand Prix from the cockpit ----------
  function rearCar(g, x, y, w, L) {
    const h = w * 0.42;
    g.save(); g.translate(x, y);
    g.fillStyle = "rgba(0,0,0,.4)"; g.beginPath(); g.ellipse(0, 0, w * 0.55, h * 0.1, 0, 0, TAU); g.fill();
    const tyre = tx => { g.fillStyle = "#111116"; rr(g, tx - w * 0.11, -h * 0.62, w * 0.22, h * 0.62, w * 0.03); g.fill(); g.fillStyle = "#2a2a32"; g.fillRect(tx - w * 0.1, -h * 0.35, w * 0.2, h * 0.04); };
    tyre(-w * 0.39); tyre(w * 0.39);
    const bg = g.createLinearGradient(0, -h, 0, 0); bg.addColorStop(0, light(L.a, 0.2)); bg.addColorStop(1, dark(L.a, 0.4));
    g.fillStyle = bg; g.beginPath(); g.moveTo(-w * 0.26, -h * 0.08); g.lineTo(-w * 0.2, -h * 0.5); g.lineTo(-w * 0.06, -h * 0.82); g.lineTo(w * 0.06, -h * 0.82); g.lineTo(w * 0.2, -h * 0.5); g.lineTo(w * 0.26, -h * 0.08); g.closePath(); g.fill();
    g.fillStyle = L.b; g.fillRect(-w * 0.04, -h * 0.8, w * 0.08, h * 0.7);
    g.fillStyle = "#14141a"; g.fillRect(-w * 0.3, -h * 0.98, w * 0.6, h * 0.12);
    g.fillStyle = L.b; g.fillRect(-w * 0.3, -h * 1.06, w * 0.6, h * 0.08);
    g.fillStyle = "#14141a"; g.fillRect(-w * 0.31, -h * 1.06, w * 0.03, h * 0.5); g.fillRect(w * 0.28, -h * 1.06, w * 0.03, h * 0.5);
    g.fillStyle = "#ff2a2a"; g.fillRect(-w * 0.03, -h * 0.2, w * 0.06, h * 0.06);
    g.fillStyle = L.h; g.beginPath(); g.arc(0, -h * 0.92, w * 0.045, 0, TAU); g.fill();
    g.restore();
  }
  GAMES["velocity-gp"] = {
    best: "low", unit: "s",
    run(ctx) {
      const LAPS = 3, SEG = 200, RUMBLE = 3, ROAD_W = 1900, CAM_H = 560, DRAW = 170, depth = 1 / Math.tan(50 * Math.PI / 180);
      const playerZ = CAM_H * depth, MAX = SEG * 62, ACCEL = MAX / 4.2, BRAKE = -MAX * 0.9, DECEL = -MAX / 7, OFF_DECEL = -MAX / 1.5, OFF_LIMIT = MAX / 4, CENTRI = 0.33;
      const segs = [];
      const lastY = () => segs.length ? segs[segs.length - 1].p2.world.y : 0;
      const addSeg = (curve, y) => { const n = segs.length; segs.push({ i: n, p1: { world: { y: lastY(), z: n * SEG }, camera: {}, screen: {} }, p2: { world: { y, z: (n + 1) * SEG }, camera: {}, screen: {} }, curve, sprites: [], cars: [], dark: Math.floor(n / RUMBLE) % 2 }); };
      function road(enter, hold, leave, curve, hill) {
        const y0 = lastY(), y1 = y0 + hill * SEG, total = enter + hold + leave;
        const io = (a, b, p) => a + (b - a) * (-Math.cos(p * Math.PI) / 2 + 0.5), ei = (a, b, p) => a + (b - a) * p * p;
        for (let n = 0; n < enter; n++) addSeg(ei(0, curve, n / enter), io(y0, y1, n / total));
        for (let n = 0; n < hold; n++) addSeg(curve, io(y0, y1, (enter + n) / total));
        for (let n = 0; n < leave; n++) addSeg(io(curve, 0, n / leave), io(y0, y1, (enter + hold + n) / total));
      }
      road(60, 60, 60, 0, 0);                 // main straight
      road(20, 30, 20, 7, 0);                 // turn 1 hairpin right
      road(30, 40, 30, 0, 15);
      road(30, 50, 30, -3, 0);                // fast left
      road(25, 25, 25, 3.5, -10);
      road(25, 25, 25, -3.5, 0);              // esses
      road(40, 60, 40, 0, 20);                // back straight, uphill
      road(20, 40, 20, -6, -15);              // tight left
      road(30, 40, 30, 2, 0);
      road(20, 30, 20, 5.5, -10);             // right
      road(40, 40, 40, 0, 0);
      road(30, 60, 30, -2.5, 0);              // long sweeper
      road(20, 25, 20, -7, 0);                // final hairpin
      road(40, 40, 40, 0, -lastY() / SEG);    // back to the line
      const N = segs.length, TRACK = N * SEG;
      for (let n = 0; n < N; n++) {
        const s = segs[n], near = n < 70 || n > N - 70;
        if (near && n % 8 === 0 && n < 70) { s.sprites.push({ k: "stand", off: -2.6 }); s.sprites.push({ k: "stand", off: 2.6 }); }
        else if (n % 5 === 0) s.sprites.push({ k: "tree", off: (n % 10 ? -1 : 1) * rnd(2.2, 4.5), s: rnd(0.8, 1.4) });
        if (n % 40 === 20) s.sprites.push({ k: "board", off: pick([-1.6, 1.6]), c: pick(["#a3166c", "#1252ad", "#e2493a", "#1fae8a", "#ff8a1a"]) });
        if (Math.abs(s.curve) > 4 && n % 6 === 0) s.sprites.push({ k: "tyres", off: -Math.sign(s.curve) * 1.45 });
      }
      const LIV = [{ a: "#d91e2a", b: "#f1ecff", h: "#ffd36b", n: "ROSSA" }, { a: "#1a2a6a", b: "#ff2fb3", h: "#ffffff", n: "AZUR" }, { a: "#1fae8a", b: "#0b2a2a", h: "#c9cde4", n: "VERDE" }, { a: "#ff8a1a", b: "#1a1a2a", h: "#5fe0ff", n: "ARANCIO" }, { a: "#c9cde4", b: "#2a2a3a", h: "#e2493a", n: "ARGENTO" }];
      const cars = LIV.map((L, k) => ({ L, name: L.n, dist: (5 - k) * SEG * 4 + SEG * 4, off: k % 2 ? 0.45 : -0.45, base: k % 2 ? 0.45 : -0.45, speed: 0, start: (5 - k) * SEG * 4 + SEG * 4, top: MAX * (0.86 - k * 0.012) * rnd(0.98, 1.02), done: false }));
      let dist = 0, px = 0.45, speed = 0, steer = 0, state = "lights", lightsT = 0, goAt = 3 + rnd(0.3, 0.9), raceT = 0, lapStart = 0, bestLap = 0, lap = 0, endT = 0, finishPos = 0, finished = [], rumble = 0, skyX = 0, shown = "";
      const findSeg = z => segs[Math.floor(((z % TRACK) + TRACK) % TRACK / SEG) % N];
      const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;
      const position = () => 1 + cars.filter(c => c.dist > dist).length;
      const stat = () => { const s = `Lap ${Math.min(LAPS, lap + 1)}/${LAPS} · P${position()} of 6`; if (s !== shown) { shown = s; ctx.status(s); } };
      function project(p, cx, cy, cz) {
        p.camera.x = -cx; p.camera.y = p.world.y - cy; p.camera.z = p.world.z - cz;
        p.screen.scale = depth / p.camera.z;
        p.screen.x = W / 2 + p.screen.scale * p.camera.x * W / 2;
        p.screen.y = H / 2 - p.screen.scale * p.camera.y * H / 2;
        p.screen.w = p.screen.scale * ROAD_W * W / 2;
      }
      const poly = (g, x1, y1, x2, y2, x3, y3, x4, y4, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineTo(x3, y3); g.lineTo(x4, y4); g.closePath(); g.fill(); };
      let sky;
      const A = arcade(ctx, {
        title: "Velocity GP",
        help: ["You're in the cockpit! 3 laps against 5 rival teams. Wait for the red lights to go out.", "▲ throttle, ▼ brake, ◀ ▶ steer. On a phone, hold the left or right side to steer and go.", "Brake for the hairpins or you'll slide onto the grass. Can you finish P1?"],
        buttons: [["left", "◀"], ["down", "Brake"], ["up", "Gas"], ["right", "▶"]],
        update(dt) {
          __t = A.t;
          if (state === "lights") {
            lightsT += dt; if (lightsT >= goAt) { state = "race"; A.say("GO! GO! GO!", W / 2, 150, "#7dffb0", 36); }
            for (const sg of segs) sg.cars.length = 0;
            for (const c of cars) findSeg(c.dist).cars.push(c);
            stat(); return;
          }
          raceT += dt;
          const pos = dist % TRACK, pseg = findSeg(pos + playerZ), pct = speed / MAX, dx = dt * 2.1 * pct;
          window.AG_SFX && window.AG_SFX.hum(pct);
          let dir = (A.held.has("right") ? 1 : 0) - (A.held.has("left") ? 1 : 0);
          if (A.ptr.down) dir = A.ptr.x < W / 3 ? -1 : A.ptr.x > W * 2 / 3 ? 1 : 0;
          steer += (dir - steer) * Math.min(1, dt * 9);
          if (state === "race") {
            px += steer * dx - dx * pct * pseg.curve * CENTRI;
            if (A.held.has("down")) speed += BRAKE * dt;
            else if (A.held.has("up") || A.ptr.down) speed += ACCEL * (1 - pct * 0.55) * dt;
            else speed += DECEL * dt;
          } else { speed += BRAKE * 0.35 * dt; px += (0 - px) * dt; }
          rumble = 0;
          if (Math.abs(px) > 1) { if (speed > OFF_LIMIT) speed += OFF_DECEL * dt; rumble = 3; }
          else if (Math.abs(px) > 0.88) rumble = 1.2;
          if (rumble) A.shake(rumble * Math.min(1, pct * 1.5));
          speed = clamp(speed, 0, MAX); px = clamp(px, -2.2, 2.2);
          const before = Math.floor(dist / TRACK);
          dist += speed * dt;
          if (Math.floor(dist / TRACK) > before) {
            lap++; const lt = raceT - lapStart; lapStart = raceT; if (!bestLap || lt < bestLap) bestLap = lt;
            if (lap >= LAPS && state === "race") { state = "done"; endT = 3; finishPos = finished.length + 1; A.say(finishPos === 1 ? "🏆 VICTORY!" : `Finished P${finishPos}`, W / 2, 140, "#ffd36b", 42); }
            else if (state === "race") A.say(lap === LAPS - 1 ? "FINAL LAP" : `LAP ${lap + 1}`, W / 2, 140, "#ffd36b", 34);
          }
          skyX += pseg.curve * pct * dt * 30;
          for (const c of cars) {
            const cs = findSeg(c.dist), ahead = findSeg(c.dist + SEG * 12);
            const tgt = c.done ? MAX * 0.4 : c.top * (1 - Math.min(0.5, Math.max(Math.abs(cs.curve), Math.abs(ahead.curve)) * 0.06));
            c.speed += clamp(tgt - c.speed, -MAX * 0.8 * dt, ACCEL * 0.9 * dt);
            const rel = c.dist - dist;
            let want = c.base;
            if (rel > -SEG * 2 && rel < SEG * 10 && Math.abs(c.off - px) < 0.6) want = px > 0 ? -0.5 : 0.5;
            c.off += clamp(want - c.off, -dt * 0.8, dt * 0.8);
            c.dist += c.speed * dt;
            if (!c.done && c.dist - c.start >= LAPS * TRACK) { c.done = true; finished.push(c); }
            const gap = c.dist - (dist + playerZ);
            if (state === "race" && gap > 0 && gap < SEG * 0.9 && Math.abs(c.off - px) < 0.42 && speed > c.speed) {
              speed = c.speed * 0.8; dist = c.dist - playerZ - SEG * 0.95; A.shake(12); A.hitstop(0.06);
              A.sparks(W / 2, H * 0.55, "#ffd36b", 24, 380); A.say("CONTACT!", W / 2, 190, "#ff4d6d", 26);
            }
          }
          for (const s of segs) s.cars.length = 0;
          for (const c of cars) findSeg(c.dist).cars.push(c);
          stat();
          if (state === "done") { endT -= dt; if (endT <= 0) A.end(Math.round(raceT * 10) / 10, `You finished P${finishPos} of 6 in ${fmt(raceT)}. Best lap ${fmt(bestLap)}.`); }
        },
        draw(g) {
          __t = A.t;
          if (!sky) sky = layer(A.dpr, W * 2, H / 2 + 30, x => {
            const sk = x.createLinearGradient(0, 0, 0, H / 2 + 30); sk.addColorStop(0, "#2f7fd1"); sk.addColorStop(1, "#cfeaff");
            x.fillStyle = sk; x.fillRect(0, 0, W * 2, H / 2 + 30);
            for (let i = 0; i < 16; i++) { const cx = (i * 127) % (W * 2), cy = 30 + (i * 41) % 90, r = 26 + (i * 13) % 30; const cg = x.createRadialGradient(cx, cy, 0, cx, cy, r * 1.6); cg.addColorStop(0, "rgba(255,255,255,.95)"); cg.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = cg; x.fillRect(cx - r * 2, cy - r * 2, r * 4, r * 4); }
            x.fillStyle = "#7aa8c8"; x.beginPath(); x.moveTo(0, H / 2 + 30); for (let i = 0; i <= 40; i++) x.lineTo(i * W / 20, H / 2 - 10 - Math.abs(Math.sin(i * 0.9)) * 50 - Math.sin(i * 0.37) * 20); x.lineTo(W * 2, H / 2 + 30); x.fill();
            x.fillStyle = "#5a8a5a"; x.beginPath(); x.moveTo(0, H / 2 + 30); for (let i = 0; i <= 40; i++) x.lineTo(i * W / 20, H / 2 + 8 - Math.abs(Math.sin(i * 1.7 + 1)) * 22); x.lineTo(W * 2, H / 2 + 30); x.fill();
          });
          const sx0 = -(((skyX % (W * 2)) + W * 2) % (W * 2));
          g.fillStyle = "#4f9c3a"; g.fillRect(0, 0, W, H);
          g.drawImage(sky, sx0, -20, W * 2, H / 2 + 30); g.drawImage(sky, sx0 + W * 2, -20, W * 2, H / 2 + 30);
          const pos = dist % TRACK, base = findSeg(pos), bp = (pos % SEG) / SEG, pseg = findSeg(pos + playerZ), pp = ((pos + playerZ) % SEG) / SEG;
          const py = pseg.p1.world.y + (pseg.p2.world.y - pseg.p1.world.y) * pp;
          let maxy = H, xx = 0, dx = -(base.curve * bp);
          for (let n = 0; n < DRAW; n++) {
            const s = segs[(base.i + n) % N], looped = s.i < base.i;
            s.clip = maxy; s.fog = 1 / Math.pow(Math.E, Math.pow(n / DRAW, 2) * 3);
            project(s.p1, px * ROAD_W - xx, py + CAM_H, pos - (looped ? TRACK : 0));
            project(s.p2, px * ROAD_W - xx - dx, py + CAM_H, pos - (looped ? TRACK : 0));
            xx += dx; dx += s.curve;
            if (s.p1.camera.z <= depth || s.p2.screen.y >= s.p1.screen.y || s.p2.screen.y >= maxy) continue;
            const a = s.p1.screen, b = s.p2.screen, start = s.i < 3;
            poly(g, 0, b.y, W, b.y, W, a.y, 0, a.y, s.dark ? "#4a9638" : "#55a642");
            const r1 = a.w / 7, r2 = b.w / 7;
            poly(g, a.x - a.w - r1, a.y, a.x - a.w, a.y, b.x - b.w, b.y, b.x - b.w - r2, b.y, s.dark ? "#e2252a" : "#f4f4f4");
            poly(g, a.x + a.w + r1, a.y, a.x + a.w, a.y, b.x + b.w, b.y, b.x + b.w + r2, b.y, s.dark ? "#e2252a" : "#f4f4f4");
            poly(g, a.x - a.w, a.y, a.x + a.w, a.y, b.x + b.w, b.y, b.x - b.w, b.y, s.dark ? "#55565e" : "#5c5d66");
            const e1 = a.w / 50, e2 = b.w / 50;
            poly(g, a.x - a.w, a.y, a.x - a.w + e1 * 2, a.y, b.x - b.w + e2 * 2, b.y, b.x - b.w, b.y, "#f4f4f4");
            poly(g, a.x + a.w, a.y, a.x + a.w - e1 * 2, a.y, b.x + b.w - e2 * 2, b.y, b.x + b.w, b.y, "#f4f4f4");
            if (start) { const cells = 16; for (let c = 0; c < cells; c++) if ((c + s.i) % 2) { const t0 = c / cells, t1 = (c + 1) / cells; poly(g, a.x - a.w + a.w * 2 * t0, a.y, a.x - a.w + a.w * 2 * t1, a.y, b.x - b.w + b.w * 2 * t1, b.y, b.x - b.w + b.w * 2 * t0, b.y, "#111"); } }
            if (s.fog < 1) { g.globalAlpha = 1 - s.fog; poly(g, 0, b.y, W, b.y, W, a.y, 0, a.y, "#cfeaff"); g.globalAlpha = 1; }
            maxy = b.y;
          }
          for (let n = DRAW - 1; n > 0; n--) {
            const s = segs[(base.i + n) % N], sc = s.p1.screen;
            if (!sc.scale || s.p1.camera.z <= depth) continue;
            g.save(); g.beginPath(); g.rect(0, 0, W, s.clip); g.clip();
            const k = sc.scale * W / 2;
            for (const sp of s.sprites) {
              const sx = sc.x + k * sp.off * ROAD_W, y = sc.y;
              if (sx < -400 || sx > W + 400) continue;
              if (sp.k === "tree") {
                const h = 1500 * k * sp.s, w = 900 * k * sp.s;
                g.fillStyle = "#5a3d22"; g.fillRect(sx - w * 0.06, y - h * 0.45, w * 0.12, h * 0.45);
                g.fillStyle = "#2f6a2a"; g.beginPath(); g.arc(sx, y - h * 0.62, w * 0.5, 0, TAU); g.fill();
                g.fillStyle = "#3f8a36"; g.beginPath(); g.arc(sx - w * 0.12, y - h * 0.72, w * 0.32, 0, TAU); g.fill();
              } else if (sp.k === "stand") {
                const w = 2600 * k, h = 1100 * k, x0 = sx - w / 2;
                g.fillStyle = "#3a3a4a"; g.fillRect(x0, y - h, w, h);
                g.fillStyle = "#c9cde4"; g.fillRect(x0 - w * 0.03, y - h * 1.12, w * 1.06, h * 0.12);
                if (k > 0.03) { for (let r = 0; r < 5; r++) for (let c = 0; c < 22; c++) { g.fillStyle = ["#e2493a", "#ffd36b", "#5fe0ff", "#f1ecff", "#ff7ad6"][(r * 7 + c * 3 + s.i) % 5]; g.fillRect(x0 + (c + 0.3) * w / 22, y - h + (r + 0.3) * h / 5.5, w / 40, h / 12); } }
              } else if (sp.k === "board") {
                const w = 1700 * k, h = 520 * k;
                g.fillStyle = "#2a2a34"; g.fillRect(sx - w * 0.4, y - h * 1.6, w * 0.04, h * 1.6); g.fillRect(sx + w * 0.36, y - h * 1.6, w * 0.04, h * 1.6);
                g.fillStyle = sp.c; g.fillRect(sx - w / 2, y - h * 1.7, w, h);
                if (h > 10) txt(g, "VELOCITY GP", sx, y - h * 1.2, Math.max(6, h * 0.5), "#fff", { font: HEAD });
              } else if (sp.k === "tyres") {
                const w = 700 * k, h = 260 * k;
                for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? "#e2252a" : "#1a1a20"; g.fillRect(sx - w / 2 + i * w / 4, y - h, w / 4 - 1, h); }
              }
            }
            for (const c of s.cars) {
              const cp = (((c.dist % TRACK) + TRACK) % TRACK % SEG) / SEG, cs = sc.scale + (s.p2.screen.scale - sc.scale) * cp;
              const cx = sc.x + (s.p2.screen.x - sc.x) * cp + cs * W / 2 * c.off * ROAD_W, cy = sc.y + (s.p2.screen.y - sc.y) * cp;
              rearCar(g, cx, cy, cs * W / 2 * 760, c.L);
            }
            g.restore();
          }
          // cockpit
          const vib = speed > 0 ? Math.sin(A.t * 47) * speed / MAX * 1.2 : 0;
          g.save(); g.translate(0, vib);
          const tyreSpin = (dist / 40) % 20;
          for (const sd of [-1, 1]) {
            const tx = W / 2 + sd * 335, ty = H - 108;
            seg(g, W / 2 + sd * 120, H - 70, tx - sd * 50, ty - 10, 7, "#1a1a20");
            seg(g, W / 2 + sd * 120, H - 40, tx - sd * 50, ty + 22, 7, "#1a1a20");
            g.fillStyle = "#121216"; rr(g, tx - 58, ty - 62, 116, 130, 26); g.fill();
            g.save(); g.beginPath(); rr(g, tx - 58, ty - 62, 116, 130, 26); g.clip();
            g.strokeStyle = "#26262e"; g.lineWidth = 3;
            for (let i = 0; i < 7; i++) { const yy = ty - 62 + ((i * 22 + tyreSpin * 1.4) % 140); g.beginPath(); g.moveTo(tx - 58, yy); g.lineTo(tx + 58, yy); g.stroke(); }
            g.restore();
            g.fillStyle = "#ffd36b"; g.fillRect(tx - sd * 56 - 3, ty - 20, 6, 34);
            const sh = g.createLinearGradient(tx - 58, 0, tx + 58, 0); sh.addColorStop(sd > 0 ? 0 : 1, "rgba(255,255,255,.08)"); sh.addColorStop(0.5, "rgba(0,0,0,0)");
            g.fillStyle = sh; rr(g, tx - 58, ty - 62, 116, 130, 26); g.fill();
          }
          const nose = g.createLinearGradient(0, H - 120, 0, H); nose.addColorStop(0, "#c21a6a"); nose.addColorStop(1, "#5a0a30");
          g.fillStyle = nose; g.beginPath(); g.moveTo(W / 2 - 46, H - 120); g.lineTo(W / 2 + 46, H - 120); g.lineTo(W / 2 + 190, H); g.lineTo(W / 2 - 190, H); g.closePath(); g.fill();
          g.fillStyle = "#19b3e0"; g.beginPath(); g.moveTo(W / 2 - 8, H - 120); g.lineTo(W / 2 + 8, H - 120); g.lineTo(W / 2 + 24, H); g.lineTo(W / 2 - 24, H); g.fill();
          g.fillStyle = "#14141a"; g.beginPath(); g.moveTo(0, H); g.lineTo(0, H - 38); g.quadraticCurveTo(140, H - 60, 260, H - 40); g.lineTo(W / 2 - 190, H); g.closePath(); g.fill();
          g.beginPath(); g.moveTo(W, H); g.lineTo(W, H - 38); g.quadraticCurveTo(W - 140, H - 60, W - 260, H - 40); g.lineTo(W / 2 + 190, H); g.closePath(); g.fill();
          // halo
          const hg = g.createLinearGradient(W / 2 - 14, 0, W / 2 + 14, 0); hg.addColorStop(0, "#0a0a0e"); hg.addColorStop(0.5, "#3a3a44"); hg.addColorStop(1, "#0a0a0e");
          g.fillStyle = hg; g.beginPath(); g.moveTo(W / 2 - 9, H - 120); g.lineTo(W / 2 - 15, 62); g.lineTo(W / 2 + 15, 62); g.lineTo(W / 2 + 9, H - 120); g.closePath(); g.fill();
          g.strokeStyle = "#16161c"; g.lineWidth = 30; g.lineCap = "round"; g.beginPath(); g.moveTo(-20, 120); g.quadraticCurveTo(W / 2, -30, W + 20, 120); g.stroke();
          g.strokeStyle = "rgba(255,255,255,.12)"; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 104); g.quadraticCurveTo(W / 2, -44, W, 104); g.stroke();
          // mirrors
          for (const sd of [-1, 1]) {
            const mx = W / 2 + sd * 205, my = H - 150;
            seg(g, mx - sd * 10, my + 16, mx - sd * 40, my + 46, 6, "#1a1a20");
            rr(g, mx - 46, my - 18, 92, 36, 12); g.fillStyle = "#16161c"; g.fill();
            const mg2 = g.createLinearGradient(0, my - 14, 0, my + 14); mg2.addColorStop(0, "#6aa8e0"); mg2.addColorStop(0.55, "#cfeaff"); mg2.addColorStop(0.56, "#5c5d66"); mg2.addColorStop(1, "#3a3b42");
            rr(g, mx - 40, my - 13, 80, 26, 9); g.fillStyle = mg2; g.fill();
          }
          // steering wheel
          g.save(); g.translate(W / 2, H - 42); g.rotate(steer * 0.5);
          g.fillStyle = "#1a1a20";
          g.beginPath(); g.moveTo(-130, -40); g.quadraticCurveTo(-150, 10, -118, 46); g.lineTo(-84, 46); g.lineTo(-80, -6); g.lineTo(80, -6); g.lineTo(84, 46); g.lineTo(118, 46); g.quadraticCurveTo(150, 10, 130, -40); g.quadraticCurveTo(0, -78, -130, -40); g.closePath(); g.fill();
          g.fillStyle = "#2a2a34"; rr(g, -142, -36, 34, 74, 14); g.fill(); rr(g, 108, -36, 34, 74, 14); g.fill();
          g.fillStyle = "#e8e8f0"; rr(g, -146, -30, 30, 54, 12); g.fill(); rr(g, 116, -30, 30, 54, 12); g.fill();
          g.fillStyle = "#c21a6a"; g.fillRect(-146, -6, 30, 8); g.fillRect(116, -6, 30, 8);
          const pct = speed / MAX, gear = state === "lights" ? "N" : String(Math.min(8, 1 + Math.floor(pct * 7.99)));
          rr(g, -62, -48, 124, 52, 6); g.fillStyle = "#05060a"; g.fill();
          txt(g, gear, 0, -20, 26, "#ffd36b");
          txt(g, `${Math.round(pct * 330)}`, -38, -20, 14, "#fff", { font: BODY });
          txt(g, `P${position()}`, 38, -30, 12, "#7dffb0", { font: BODY });
          txt(g, `L${Math.min(LAPS, lap + 1)}`, 38, -12, 12, "#5fe0ff", { font: BODY });
          const revs = (pct * 7.99) % 1, lit = Math.round((state === "lights" ? 0.3 : revs) * 12);
          for (let i = 0; i < 12; i++) { const col = i < 4 ? "#3aff6a" : i < 8 ? "#ff3a3a" : "#3a8aff"; g.fillStyle = i < lit ? col : "#1a1a22"; g.beginPath(); g.arc(-55 + i * 10, -60, 3.6, 0, TAU); g.fill(); if (i < lit) glow(g, -55 + i * 10, -60, 9, col); }
          g.fillStyle = "#ff8a1a"; g.beginPath(); g.arc(-96, 26, 6, 0, TAU); g.fill(); g.fillStyle = "#19b3e0"; g.beginPath(); g.arc(96, 26, 6, 0, TAU); g.fill();
          g.restore();
          g.restore();
        },
        post(g) {
          rr(g, 14, 12, 150, 60, 10); g.fillStyle = "rgba(10,10,20,.7)"; g.fill();
          txt(g, `P${position()}`, 26, 40, 30, "#ffd36b", { align: "left" });
          txt(g, "/6", 76, 46, 14, "#cfd3e6", { align: "left" });
          txt(g, `LAP ${Math.min(LAPS, lap + 1)}/${LAPS}`, 152, 30, 14, "#fff", { align: "right" });
          txt(g, fmt(state === "lights" ? 0 : raceT - lapStart), 152, 52, 14, "#fff", { align: "right", font: BODY });
          rr(g, W - 164, 12, 150, 44, 10); g.fillStyle = "rgba(10,10,20,.7)"; g.fill();
          txt(g, `Total ${fmt(raceT)}`, W - 26, 28, 13, "#fff", { align: "right", font: BODY });
          txt(g, bestLap ? `Best ${fmt(bestLap)}` : "Best --", W - 26, 46, 13, "#b28dff", { align: "right", font: BODY });
          if (state === "lights") {
            const on = Math.min(5, Math.floor(lightsT / 0.6) + 1);
            rr(g, W / 2 - 130, 90, 260, 60, 12); g.fillStyle = "#0b0b12"; g.fill();
            for (let i = 0; i < 5; i++) { const lit = i < on; g.fillStyle = lit ? "#ff2a2a" : "#2a1418"; g.beginPath(); g.arc(W / 2 - 100 + i * 50, 120, 17, 0, TAU); g.fill(); if (lit) glow(g, W / 2 - 100 + i * 50, 120, 40, "rgba(255,40,40,.7)"); }
          }
        },
      });
      stat();
    },
  };

  // ---------- F3. Aura Clash: an anime energy fighter ----------
  function aura(g, x, y, s, col, power, t) {
    if (power <= 0.02) return;
    g.save(); g.globalCompositeOperation = "lighter";
    for (let layer2 = 0; layer2 < 2; layer2++) {
      const sc = (1 - layer2 * 0.35) * s;
      g.globalAlpha = power * (layer2 ? 0.9 : 0.45);
      const ag = g.createRadialGradient(x, y - 10 * s, 10 * s, x, y - 20 * s, 85 * sc); ag.addColorStop(0, layer2 ? "#ffffff" : col); ag.addColorStop(0.5, col); ag.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = ag; g.beginPath();
      const n = 16;
      for (let i = 0; i <= n; i++) {
        const a = Math.PI + i / n * Math.PI, flick = 1 + Math.sin(t * 22 + i * 2.1 + layer2) * 0.18 + Math.random() * 0.12;
        const rx = 42 * sc * flick, ry = (i % 2 ? 95 : 70) * sc * flick;
        const px = x + Math.cos(a) * rx, py = y + 30 * s + Math.sin(a) * ry * (a > 1.25 * Math.PI && a < 1.75 * Math.PI ? 1.2 : 1);
        i ? g.lineTo(px, py) : g.moveTo(px, py);
      }
      g.quadraticCurveTo(x, y + 60 * s, x - 42 * sc, y + 30 * s); g.closePath(); g.fill();
    }
    g.restore();
  }
  // o: pal {skin, hair, gi, gi2, sash, aura}, hair: spiky|horns|mohawk, pose, face, t, scale, alpha, flash, lean
  function anime(g, x, y, o) {
    const P = o.pal, s = o.scale || 1, t = o.t || 0, pose = o.pose || "idle";
    g.save(); g.translate(x, y); g.scale((o.face || 1) * s, s); g.rotate(o.lean || 0);
    if (o.alpha != null) g.globalAlpha = o.alpha;
    const bob = Math.sin(t * 3) * 3, skinD = dark(P.skin, 0.25), giD = dark(P.gi, 0.35), pantsD = dark(P.gi2, 0.3);
    // pose table: [backArm a1,a2], [frontArm a1,a2], [backLeg a1,a2], [frontLeg a1,a2]
    const POSES = {
      idle: [[0.9, 1.9], [1.3, 1.8], [-0.35, 0.5], [0.25, 0.9]],
      move: [[0.4, 1.0], [0.9, 1.4], [-0.7, 0.4], [-0.2, 0.9]],
      punch1: [[0.7, 1.9], [1.62, 0.05], [-0.5, 0.5], [0.3, 0.7]],
      punch2: [[1.62, 0.05], [0.6, 1.9], [-0.3, 0.5], [0.1, 0.9]],
      kick: [[0.6, 1.6], [0.2, 1.5], [-0.5, 0.6], [1.55, 0.05]],
      blast: [[0.5, 1.4], [1.57, 0.0], [-0.4, 0.5], [0.2, 0.8]],
      charge: [[-0.5, 0.9], [-0.35, 0.9], [-0.45, 0.3], [0.45, 0.3]],
      beamc: [[-0.9, 1.6], [-0.7, 1.6], [-0.5, 0.4], [0.4, 0.6]],
      beam: [[1.5, 0.1], [1.57, 0.0], [-0.6, 0.4], [0.3, 0.6]],
      hurt: [[-0.6, 0.6], [-0.3, 0.8], [-0.7, 0.8], [-0.3, 1.0]],
    };
    const [BA, FA, BL, FL] = POSES[pose] || POSES.idle;
    const hipY = 6 + bob, shY = -32 + bob;
    const limb = (sx, sy, a1, a2, L1, L2, w1, w2, c1, c2, end) => {
      const ex = sx + Math.sin(a1) * L1, ey = sy + Math.cos(a1) * L1, hx = ex + Math.sin(a1 + a2 * (end === "foot" ? -1 : 1)) * L2, hy = ey + Math.cos(a1 + a2 * (end === "foot" ? -1 : 1)) * L2;
      seg(g, sx, sy, ex, ey, w1, c1); seg(g, ex, ey, hx, hy, w2, c2);
      if (end === "fist") { g.fillStyle = c2 === P.skin ? skinD : c2; g.beginPath(); g.arc(hx, hy, w2 * 0.75, 0, TAU); g.fill(); g.fillStyle = P.skin; g.beginPath(); g.arc(hx - 1, hy - 1, w2 * 0.6, 0, TAU); g.fill(); }
      else { g.fillStyle = "#1a1a24"; g.beginPath(); g.ellipse(hx + 4, hy, 8, 4.5, Math.sin(a1) * 0.3, 0, TAU); g.fill(); }
      return { x: hx, y: hy };
    };
    // back limbs
    limb(-2, hipY, BL[0], BL[1], 22, 22, 13, 10, pantsD, pantsD, "foot");
    limb(-4, shY + 2, BA[0], BA[1], 17, 16, 9, 8, giD, skinD, "fist");
    // sash tails
    const st = Math.sin(t * 6) * 4;
    g.fillStyle = dark(P.sash, 0.2); g.beginPath(); g.moveTo(-6, hipY - 4); g.quadraticCurveTo(-22, hipY + 4 + st, -30, hipY + 12 - st); g.lineTo(-24, hipY + 16 - st); g.quadraticCurveTo(-16, hipY + 6, -4, hipY); g.fill();
    // torso
    const tg = g.createLinearGradient(-12, shY, 12, hipY); tg.addColorStop(0, light(P.gi, 0.2)); tg.addColorStop(1, giD);
    g.fillStyle = tg; g.beginPath(); g.moveTo(-13, shY - 2); g.quadraticCurveTo(0, shY - 6, 14, shY - 2); g.lineTo(10, hipY - 2); g.lineTo(-9, hipY - 2); g.closePath(); g.fill();
    g.fillStyle = P.skin; g.beginPath(); g.moveTo(-3, shY - 3); g.lineTo(7, shY - 3); g.lineTo(3, shY + 12); g.closePath(); g.fill();
    g.strokeStyle = skinD; g.lineWidth = 1; g.beginPath(); g.moveTo(2, shY + 1); g.lineTo(2.5, shY + 9); g.stroke();
    g.fillStyle = P.sash; g.fillRect(-10, hipY - 6, 21, 6);
    // pants
    g.fillStyle = P.gi2; g.beginPath(); g.moveTo(-10, hipY); g.lineTo(11, hipY); g.lineTo(13, hipY + 12); g.lineTo(-12, hipY + 12); g.closePath(); g.fill();
    limb(2, hipY + 2, FL[0], FL[1], 22, 22, 13, 10, P.gi2, P.gi2, "foot");
    // head
    g.save(); g.translate(2, shY - 14);
    if (o.hair === "spiky" || o.hair === "mohawk") {
      g.fillStyle = P.hair;
      const spikes = o.hair === "spiky" ? [[-14, -10, -30, -16], [-10, -15, -22, -32], [-3, -17, -8, -38], [4, -16, 6, -34], [9, -12, 18, -26], [-14, -2, -30, 0], [-12, 4, -24, 12]] : [[-6, -14, -10, -34], [0, -16, 2, -40], [6, -13, 12, -32]];
      for (const [ax, ay, tx, ty] of spikes) { g.beginPath(); g.moveTo(ax - 5, ay + 6); g.lineTo(tx + Math.sin(t * 4 + tx) * 1.5, ty); g.lineTo(ax + 6, ay + 4); g.closePath(); g.fill(); }
    }
    const fg = g.createLinearGradient(-8, -10, 10, 12); fg.addColorStop(0, light(P.skin, 0.1)); fg.addColorStop(1, skinD);
    g.fillStyle = fg; g.beginPath(); g.moveTo(-9, -6); g.quadraticCurveTo(-9, -14, 0, -14); g.quadraticCurveTo(10, -14, 10, -4); g.lineTo(9, 4); g.quadraticCurveTo(6, 11, 1, 11); g.quadraticCurveTo(-7, 10, -9, 2); g.closePath(); g.fill();
    if (o.hair === "spiky") { g.fillStyle = P.hair; g.beginPath(); g.moveTo(-10, -4); g.quadraticCurveTo(-8, -18, 4, -16); g.quadraticCurveTo(12, -14, 11, -7); g.lineTo(6, -9); g.lineTo(3, -5); g.lineTo(0, -9); g.lineTo(-4, -4); g.closePath(); g.fill(); }
    else if (o.hair === "horns") {
      g.fillStyle = P.hair; g.beginPath(); g.moveTo(-10, -2); g.quadraticCurveTo(-8, -16, 4, -15); g.quadraticCurveTo(11, -13, 10, -8); g.lineTo(-4, -8); g.closePath(); g.fill();
      g.fillStyle = "#e8dcc0"; g.beginPath(); g.moveTo(-6, -12); g.quadraticCurveTo(-14, -26, -4, -34); g.quadraticCurveTo(-8, -24, -1, -14); g.fill(); g.beginPath(); g.moveTo(3, -13); g.quadraticCurveTo(4, -28, 14, -32); g.quadraticCurveTo(8, -22, 7, -12); g.fill();
    } else { g.fillStyle = P.hair; g.fillRect(-9, -14, 19, 5); }
    g.fillStyle = "#fff"; g.beginPath(); g.moveTo(3, -4); g.lineTo(9, -5); g.lineTo(8, -1.5); g.lineTo(3.5, -1.5); g.closePath(); g.fill();
    g.fillStyle = o.eyes || "#1b1030"; g.fillRect(5.5, -4.2, 2.4, 2.6);
    g.strokeStyle = dark(P.hair, 0.2); g.lineWidth = 2; g.beginPath(); g.moveTo(2, -7.5); g.lineTo(10, -6); g.stroke();
    g.strokeStyle = skinD; g.lineWidth = 1.4; g.beginPath(); g.moveTo(4, 6); g.lineTo(8, 5.5); g.stroke();
    if (pose === "hurt") { g.strokeStyle = "#1b1030"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(4, -5); g.lineTo(9, -2); g.moveTo(9, -5); g.lineTo(4, -2); g.stroke(); }
    g.restore();
    // front arm
    const fh = limb(5, shY + 2, FA[0], FA[1], 17, 16, 9, 8, P.gi, P.skin, "fist");
    g.restore();
    const f = o.face || 1;
    return { hand: { x: x + fh.x * f * s, y: y + fh.y * s } };
  }
  const FIGHTERS = [
    { name: "VEX", hair: "horns", hp: 100, speed: 250, aggr: 0.55, pal: { skin: "#9a7ad9", hair: "#2a1a4a", gi: "#2a1a3a", gi2: "#4a2a6a", sash: "#ffd36b", aura: "#ff4d6d" }, eyes: "#ff2a4a" },
    { name: "BRAKKA", hair: "mohawk", hp: 140, speed: 215, aggr: 0.6, scale: 1.18, pal: { skin: "#6a9a4a", hair: "#2a1a0a", gi: "#5a3a1a", gi2: "#2a2a2a", sash: "#e2493a", aura: "#ff9a2a" } },
    { name: "NYX", hair: "spiky", hp: 120, speed: 290, aggr: 0.8, pal: { skin: "#e8d0c0", hair: "#1a1a2a", gi: "#14141e", gi2: "#2a1a3a", sash: "#b28dff", aura: "#b28dff" }, eyes: "#b28dff" },
  ];
  GAMES["aura-clash"] = {
    best: "high", unit: "points",
    run(ctx) {
      const TOP = 70, FLOOR = 380;
      const HERO = { name: "KAIRO", hair: "spiky", hp: 120, speed: 300, pal: { skin: "#f0c8a0", hair: "#e8ecff", gi: "#1f8f9a", gi2: "#0d3a42", sash: "#b8322a", aura: "#5fe0ff" } };
      const mk = (d, x, face, ai, lvl = 0) => ({ ...d, hp: d.hp + lvl * 25, max: d.hp + lvl * 25, aggr: Math.min(1, (d.aggr || 0) + lvl * 0.12), x, y: 260, vx: 0, vy: 0, face, ai, ki: 40, cd: 0, combo: 0, comboT: 0, hurtT: 0, inv: 0, atk: null, beam: null, charging: false, ko: false, pose: "idle", rushT: 0, think: 0, intent: {} });
      let me = mk(HERO, 220, 1, false), foe, round = 0, score = 0, shots = [], clash = null, state = "intro", stateT = 1.6, bannerTxt = "", mash = 0, rocks = [], bg;
      const stat = () => ctx.status(`❤ ${Math.max(0, Math.ceil(me.hp))} · Round ${round} vs ${foe ? foe.name : "?"} · ${score} points`);
      function next() { const d = FIGHTERS[round % FIGHTERS.length], lvl = Math.floor(round / FIGHTERS.length); round++; foe = mk(d, 600, -1, true, lvl); state = "intro"; stateT = 1.8; bannerTxt = `ROUND ${round}`; shots = []; clash = null; me.beam = null; stat(); }
      next();
      function hit(att, def, dmg, kb, kvy, stop) {
        if (def.inv > 0 || def.ko) return false;
        def.hp -= dmg; def.hurtT = kb > 400 ? 0.5 : 0.25; def.vx = att.face * kb; def.vy = kvy; def.beam = null; def.charging = false; def.atk = null;
        att.ki = Math.min(100, att.ki + 3);
        A.hitstop(stop); A.shake(kb > 400 ? 12 : 5);
        const hx = def.x - att.face * 6, hy = def.y - 30;
        A.sparks(hx, hy, "#ffffff", 8, 240, { g: 0 }); A.sparks(hx, hy, att.pal.aura, 14, 380, { g: 0, dir: att.face > 0 ? 0 : Math.PI, spread: 1 });
        A.parts.push({ x: hx, y: hy, vx: 0, vy: 0, r: 26, color: "#ffffff", life: 0.12, max: 0.12, add: true, grow: 1.4 });
        if (def.hp <= 0) ko(def);
        stat(); return true;
      }
      function ko(f) {
        f.ko = true; f.hp = 0; A.hitstop(0.35); A.shake(18);
        A.sparks(f.x, f.y - 30, f.pal.aura, 60, 500, { g: 0, life: 0.9, rmax: 6 });
        if (f === foe) { score += 1000 + Math.round(me.hp) * 5; state = "ko"; stateT = 2.4; bannerTxt = "K.O.!"; stat(); }
        else { state = "lost"; stateT = 2; bannerTxt = "K.O."; }
      }
      function fire(f, o) {
        const hy = f.y - 30;
        shots.push({ x: f.x + f.face * 34, y: hy, vx: f.face * 640, vy: clamp((o.y - f.y) * 1.2, -260, 260), r: 11, owner: f, col: f.pal.aura }); sfx("blast");
      }
      function act(f, o, it, dt) {
        f.cd -= dt; f.inv -= dt; f.comboT -= dt; if (f.comboT <= 0) f.combo = 0;
        if (f.ko) { f.vy += 600 * dt; f.y = Math.min(FLOOR + 10, f.y + f.vy * dt); f.x += f.vx * dt; f.vx *= 0.96; f.pose = "hurt"; return; }
        f.ki = Math.min(100, f.ki + 3 * dt);
        if (f.hurtT > 0) { f.hurtT -= dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 0.9; f.vy *= 0.9; f.pose = "hurt"; clampF(f); return; }
        f.face = Math.sign(o.x - f.x) || f.face;
        if (f.beam) {
          const b = f.beam; b.t += dt; f.vx *= 0.8; f.vy *= 0.8;
          if (b.phase === "charge") { f.pose = "beamc"; if (b.t >= 0.6) { b.phase = "fire"; b.t = 0; A.shake(8); } }
          else { f.pose = "beam"; b.len = Math.min(W * 1.2, b.len + 1500 * dt); if (!clash && b.t > 1.3) f.beam = null; }
          return;
        }
        f.charging = !!it.charge;
        if (f.charging) { f.ki = Math.min(100, f.ki + 42 * dt); f.vx *= 0.85; f.vy *= 0.85; f.pose = "charge"; if (Math.random() < 0.4) rocks.push({ x: f.x + rnd(-80, 80), y: FLOOR + 10, vy: -rnd(80, 200), r: rnd(3, 8), life: 1.5 }); if (f === me) A.shake(2); return; }
        if (f.atk) {
          const a = f.atk; a.t += dt; f.pose = a.n === 3 ? "kick" : a.n === 2 ? "punch2" : "punch1";
          if (!a.done && a.t > 0.07) {
            a.done = true;
            if (Math.abs(o.x - f.x) < 72 * (f.scale || 1) && Math.abs(o.y - f.y) < 55) hit(f, o, a.n === 3 ? 9 : 4, a.n === 3 ? 640 : 140, a.n === 3 ? -160 : 0, a.n === 3 ? 0.12 : 0.05);
          }
          if (a.t > (a.n === 3 ? 0.32 : 0.2)) f.atk = null;
          f.vx *= 0.8; f.vy *= 0.8; clampF(f); f.x += f.vx * dt; f.y += f.vy * dt; return;
        }
        if (f.rushT > 0) { f.rushT -= dt; f.x += f.vx * dt; f.y += f.vy * dt; f.pose = "punch1"; if (Math.abs(o.x - f.x) < 70 && Math.abs(o.y - f.y) < 50) { f.rushT = 0; f.atk = { n: 1, t: 0.05 }; f.vx = 0; } clampF(f); return; }
        f.vx += (it.mx || 0) * 1700 * dt; f.vy += (it.my || 0) * 1700 * dt;
        f.vx *= 1 - Math.min(1, dt * 5); f.vy *= 1 - Math.min(1, dt * 5);
        const sp = Math.hypot(f.vx, f.vy); if (sp > f.speed) { f.vx *= f.speed / sp; f.vy *= f.speed / sp; }
        f.x += f.vx * dt; f.y += f.vy * dt; clampF(f);
        f.pose = sp > 60 ? "move" : "idle";
        const d = Math.hypot(o.x - f.x, o.y - f.y);
        if (it.punch && f.cd <= 0) {
          if (d > 120) { f.rushT = 0.22; const a = Math.atan2(o.y - f.y, o.x - f.x); f.vx = Math.cos(a) * 950; f.vy = Math.sin(a) * 950; f.cd = 0.35; A.sparks(f.x, f.y - 20, f.pal.aura, 6, 160, { g: 0, dir: Math.atan2(-f.vy, -f.vx), spread: 0.3 }); }
          else { f.combo++; f.comboT = 0.7; const n = ((f.combo - 1) % 3) + 1; f.atk = { n, t: 0 }; f.cd = n === 3 ? 0.42 : 0.2; sfx("swish"); f.vx += f.face * 120; }
        }
        if (it.blast && f.cd <= 0 && f.ki >= 8) { f.ki -= 8; f.cd = 0.26; f.pose = "blast"; fire(f, o); }
        if (it.beam && f.ki >= 50 && !f.beam) { f.ki -= 50; f.beam = { phase: "charge", t: 0, len: 0 }; }
        if (it.vanish && f.ki >= 20 && f.cd <= 0) {
          f.ki -= 20; f.cd = 0.35; f.inv = 0.35;
          A.sparks(f.x, f.y - 20, f.pal.aura, 18, 200, { g: 0 });
          f.x = clamp(o.x - o.face * 80, 40, W - 40); f.y = clamp(o.y + rnd(-20, 20), TOP, FLOOR); f.face = Math.sign(o.x - f.x) || 1;
          A.sparks(f.x, f.y - 20, f.pal.aura, 18, 200, { g: 0 });
        }
      }
      const clampF = f => { f.x = clamp(f.x, 40, W - 40); f.y = clamp(f.y, TOP + 50, FLOOR); };
      function brain(f, o, dt) {
        const it = {}, dx = o.x - f.x, dy = o.y - f.y, d = Math.hypot(dx, dy), ag = f.aggr;
        f.think -= dt;
        const danger = shots.some(s => s.owner === o && Math.sign(s.vx) === Math.sign(f.x - s.x) && Math.abs(s.y - (f.y - 30)) < 40 && Math.abs(s.x - f.x) < 220);
        const beamIn = o.beam && o.beam.phase === "fire" && Math.abs((o.y - 30) - (f.y - 30)) < 50;
        if (beamIn) { if (f.ki >= 50 && !f.beam && Math.random() < 0.6) it.beam = true; else if (f.ki >= 20) it.vanish = true; else it.my = f.y > 220 ? -1 : 1; return it; }
        if (danger && Math.random() < ag * 2.5 * dt * 10 && f.ki >= 20) it.vanish = true;
        if (f.ki < 25 && d > 260 && f.hp > 30) { it.charge = true; return it; }
        if (f.ki >= 60 && Math.abs(dy) < 40 && d > 220 && Math.random() < 0.5 * ag * dt) it.beam = true;
        if (d > 210) { it.mx = Math.sign(dx) * 0.7; it.my = clamp(dy / 80, -1, 1); if (Math.random() < 1.6 * ag * dt) it.blast = true; if (Math.random() < 0.6 * ag * dt) it.punch = true; }
        else { it.mx = Math.abs(dx) > 55 ? Math.sign(dx) : 0; it.my = clamp(dy / 40, -1, 1); if (d < 80 && Math.random() < (2.2 + ag * 4) * dt) it.punch = true; }
        return it;
      }
      function beamGeom(f) { const b = f.beam, x0 = f.x + f.face * 36, y = f.y - 30; return { x0, y, tip: x0 + f.face * b.len }; }
      const A = arcade(ctx, {
        title: "Aura Clash",
        help: ["Fly with the arrows. Space: punch combo (rush in from far away). X: energy blast.", "Hold C to charge your power. Z: super beam (needs 50 power). Shift: vanish behind your rival.", "Beam meets beam? CLASH! Mash Space as fast as you can to win the struggle!"],
        buttons: [["left", "◀"], ["up", "▲"], ["down", "▼"], ["right", "▶"], ["action", "Punch"], ["b1", "Blast"], ["b2", "Charge"], ["b3", "Beam"], ["b4", "Vanish"]],
        update(dt) {
          __t = A.t;
          for (const r of rocks) { r.y += r.vy * dt; r.life -= dt; }
          rocks = rocks.filter(r => r.life > 0);
          if (state === "intro") { stateT -= dt; if (stateT <= 0) { state = "fight"; bannerTxt = "FIGHT!"; stateT = 0.9; } act(me, foe, {}, dt); act(foe, me, {}, dt); return; }
          if (state === "ko" || state === "lost") {
            stateT -= dt; act(me, foe, {}, dt); act(foe, me, {}, dt);
            if (stateT <= 0) { if (state === "lost") return A.end(score, `You beat ${round - 1} ${round - 1 === 1 ? "rival" : "rivals"} before ${foe.name} took you down.`); me.hp = Math.min(me.max, me.hp + me.max * 0.5); me.ki = Math.max(me.ki, 40); next(); }
            return;
          }
          stateT -= dt;
          const m = moveInput(A);
          const it = { mx: m.x, my: m.y, punch: A.hit.has("action"), blast: A.hit.has("b1"), charge: A.held.has("b2"), beam: A.hit.has("b3"), vanish: A.hit.has("b4") };
          if (A.ptr.down) { const dx = A.ptr.x - me.x, dy = A.ptr.y - (me.y - 20), d = Math.hypot(dx, dy); if (d > 20) { it.mx = dx / d; it.my = dy / d; } }
          if (A.ptr.tap) it.punch = true;
          if (clash) { it.punch = false; it.beam = false; if (A.hit.has("action") || A.hit.has("b3") || A.ptr.tap) mash += 1; }
          act(me, foe, it, dt);
          act(foe, me, clash ? {} : brain(foe, me, dt), dt);
          // shots
          for (const s of shots) {
            s.x += s.vx * dt; s.y += s.vy * dt;
            const tgt = s.owner === me ? foe : me;
            if (!s.gone && Math.hypot(s.x - tgt.x, s.y - (tgt.y - 30)) < 34 * (tgt.scale || 1)) { s.gone = true; hit(s.owner, tgt, 6, 220, 0, 0.04); A.sparks(s.x, s.y, s.col, 16, 260, { g: 0 }); }
            for (const o of shots) if (o !== s && !o.gone && !s.gone && o.owner !== s.owner && Math.hypot(o.x - s.x, o.y - s.y) < 22) { o.gone = s.gone = true; A.sparks(s.x, s.y, "#fff", 14, 240, { g: 0 }); }
          }
          shots = shots.filter(s => !s.gone && s.x > -30 && s.x < W + 30 && s.y > -30 && s.y < H + 30);
          // beams
          const mb = me.beam && me.beam.phase === "fire", fb = foe.beam && foe.beam.phase === "fire";
          if (mb && fb && !clash && me.face !== foe.face && Math.abs(beamGeom(me).y - beamGeom(foe).y) < 46) {
            const a = beamGeom(me), b = beamGeom(foe);
            if ((a.tip - b.tip) * me.face >= 0) { clash = { cp: (a.x0 + b.x0) / 2, t: 0 }; mash = 0; A.shake(14); A.hitstop(0.12); A.say("CLASH!", W / 2, 120, "#ffd36b", 40); }
          }
          if (clash) {
            if (!me.beam || !foe.beam) clash = null;
            else {
              clash.t += dt;
              const mine = mash * 1.0, theirs = (2.5 + foe.aggr * 4) * dt * (0.7 + Math.random() * 0.6);
              clash.cp += (mine - theirs) * me.face * 55; mash = 0;
              const a = beamGeom(me), b = beamGeom(foe);
              me.beam.len = Math.abs(clash.cp - a.x0); foe.beam.len = Math.abs(clash.cp - b.x0);
              if (Math.random() < 0.5) A.sparks(clash.cp, a.y, pick([me.pal.aura, foe.pal.aura, "#ffffff"]), 4, 380, { g: 0, life: 0.4 });
              A.shake(4);
              const meLost = Math.abs(clash.cp - a.x0) < 24, foeLost = Math.abs(clash.cp - b.x0) < 24;
              if (meLost || foeLost || clash.t > 6) {
                const loser = clash.t > 6 ? (Math.abs(clash.cp - a.x0) < Math.abs(clash.cp - b.x0) ? me : foe) : meLost ? me : foe, winner = loser === me ? foe : me;
                A.sparks(loser.x, loser.y - 30, "#ffffff", 50, 520, { g: 0, life: 0.8, rmax: 7 });
                me.beam = null; foe.beam = null; clash = null;
                loser.inv = 0; hit(winner, loser, 32, 700, -200, 0.25);
              }
            }
          } else {
            for (const [f, o] of [[me, foe], [foe, me]]) {
              if (!f.beam || f.beam.phase !== "fire") continue;
              const b = beamGeom(f), lo = Math.min(b.x0, b.tip), hi = Math.max(b.x0, b.tip);
              if (o.x > lo && o.x < hi && Math.abs((o.y - 30) - b.y) < 38 && o.inv <= 0 && !o.ko) {
                o.hp -= 42 * dt; o.hurtT = 0.12; o.vx = f.face * 260; o.beam = null; o.charging = false; A.shake(6);
                if (Math.random() < 0.5) A.sparks(o.x, o.y - 30, f.pal.aura, 4, 300, { g: 0 });
                if (o.hp <= 0) ko(o);
                stat();
              }
            }
          }
          if (Math.random() < 0.04) stat();
        },
        draw(g) {
          __t = A.t;
          if (!bg) bg = layer(A.dpr, W, H, x => {
            const sk = x.createLinearGradient(0, 0, 0, H); sk.addColorStop(0, "#1a4a8a"); sk.addColorStop(0.5, "#6ab0d8"); sk.addColorStop(0.8, "#f2d0a0"); sk.addColorStop(1, "#d9a066");
            x.fillStyle = sk; x.fillRect(0, 0, W, H);
            for (let i = 0; i < 18; i++) { const cx = (i * 131) % W, cy = 40 + (i * 37) % 140, r = 30 + (i * 23) % 50; const cg = x.createRadialGradient(cx, cy, 0, cx, cy, r); cg.addColorStop(0, "rgba(255,255,255,.7)"); cg.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = cg; x.fillRect(cx - r, cy - r, r * 2, r * 2); }
            const mesa = (mx, w, h, col, colL) => {
              x.fillStyle = col; x.beginPath(); x.moveTo(mx - w / 2 - 20, FLOOR + 40); x.lineTo(mx - w / 2, FLOOR + 40 - h); x.lineTo(mx + w / 2, FLOOR + 40 - h); x.lineTo(mx + w / 2 + 24, FLOOR + 40); x.fill();
              x.fillStyle = colL; x.beginPath(); x.moveTo(mx - w / 2, FLOOR + 40 - h); x.lineTo(mx + w / 2, FLOOR + 40 - h); x.lineTo(mx + w / 2 - 6, FLOOR + 52 - h); x.lineTo(mx - w / 2 + 4, FLOOR + 50 - h); x.fill();
            };
            mesa(120, 120, 190, "#b97a4a", "#e0a86a"); mesa(700, 150, 240, "#a8693e", "#d9975a"); mesa(420, 80, 120, "#c98a56", "#ecb878");
            const gd = x.createLinearGradient(0, FLOOR + 20, 0, H); gd.addColorStop(0, "#c9905a"); gd.addColorStop(1, "#7a4a2a");
            x.fillStyle = gd; x.fillRect(0, FLOOR + 30, W, H - FLOOR - 30);
            x.strokeStyle = "rgba(60,30,10,.35)"; x.lineWidth = 2;
            for (let i = 0; i < 14; i++) { let cx = (i * 97) % W, cy = FLOOR + 40 + (i * 13) % 30; x.beginPath(); x.moveTo(cx, cy); for (let k = 0; k < 4; k++) { cx += rnd(10, 30); cy += rnd(-6, 6); x.lineTo(cx, cy); } x.stroke(); }
          });
          g.drawImage(bg, 0, 0, W, H);
          g.fillStyle = "#8a5a3a"; for (const r of rocks) { g.globalAlpha = clamp(r.life, 0, 1); g.beginPath(); g.arc(r.x, r.y, r.r, 0, TAU); g.fill(); } g.globalAlpha = 1;
          for (const f of [me, foe]) {
            const power = f.charging ? 1 : f.beam ? 0.85 : f.rushT > 0 ? 0.7 : f.ki >= 90 ? 0.45 : 0.15;
            aura(g, f.x, f.y - 20, f.scale || 1, f.pal.aura, f.ko ? 0 : power, A.t + (f === me ? 0 : 2));
          }
          // beams
          for (const f of [me, foe]) {
            if (!f.beam) continue;
            const b = beamGeom(f);
            if (f.beam.phase === "charge") { const r = 8 + f.beam.t * 30; glow(g, b.x0 - f.face * 20, b.y + 8, r * 2.5, f.pal.aura); glow(g, b.x0 - f.face * 20, b.y + 8, r, "#ffffff"); continue; }
            const lo = Math.min(b.x0, b.tip), hi = Math.max(b.x0, b.tip), wob = Math.sin(A.t * 40) * 3;
            const bw = 26 + wob, ad = dark(f.pal.aura, 0.45);
            const bg2 = g.createLinearGradient(0, b.y - bw, 0, b.y + bw);
            bg2.addColorStop(0, "rgba(0,0,0,0)"); bg2.addColorStop(0.12, ad); bg2.addColorStop(0.32, f.pal.aura); bg2.addColorStop(0.5, "#ffffff"); bg2.addColorStop(0.68, f.pal.aura); bg2.addColorStop(0.88, ad); bg2.addColorStop(1, "rgba(0,0,0,0)");
            g.fillStyle = bg2; g.fillRect(lo, b.y - bw, hi - lo, bw * 2);
            g.save(); g.globalAlpha = 0.6; g.strokeStyle = "#ffffff"; g.lineWidth = 2;
            for (let i = 0; i < 3; i++) { g.beginPath(); for (let xx = lo; xx <= hi; xx += 24) g.lineTo(xx, b.y + Math.sin(xx * 0.05 + A.t * 30 + i * 2) * (8 + i * 5)); g.stroke(); }
            g.restore();
            glow(g, b.x0, b.y, 50, f.pal.aura); glow(g, b.tip, b.y, 70 + wob * 3, f.pal.aura); glow(g, b.tip, b.y, 30, "#ffffff");
          }
          if (clash) { glow(g, clash.cp, beamGeom(me).y, 120 + Math.sin(A.t * 30) * 20, "#ffffff", 0.9); }
          for (const s of shots) { glow(g, s.x, s.y, 30, s.col); g.fillStyle = dark(s.col, 0.3); g.beginPath(); g.arc(s.x, s.y, 12, 0, TAU); g.fill(); g.fillStyle = s.col; g.beginPath(); g.arc(s.x, s.y, 9, 0, TAU); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(s.x, s.y, 5, 0, TAU); g.fill(); }
          for (const f of [foe, me]) {
            const blink = f.inv > 0 && !f.ko && Math.floor(f.inv * 20) % 2;
            const ln = f.pose === "move" ? clamp(f.vx * f.face / 1000, -0.15, 0.3) : f.pose === "hurt" ? -0.35 : 0;
            anime(g, f.x, f.y, { pal: f.pal, hair: f.hair, eyes: f.eyes, face: f.face, pose: f.pose, t: A.t + (f === me ? 0 : 1.3), scale: f.scale || 1, alpha: blink ? 0.35 : 1, lean: f.ko ? A.t * 8 : ln });
            if (f.pose === "blast") glow(g, f.x + f.face * 40, f.y - 30, 30, f.pal.aura);
          }
        },
        post(g) {
          vignette(g, 0.45);
          const bar = (x, w, f, right) => {
            rr(g, x, 16, w, 16, 4); g.fillStyle = "rgba(0,0,0,.6)"; g.fill();
            const k = Math.max(0, f.hp) / f.max, hg = g.createLinearGradient(x, 0, x + w, 0); hg.addColorStop(0, "#ffd36b"); hg.addColorStop(1, "#ff7a1a");
            rr(g, right ? x + w * (1 - k) : x, 16, w * k, 16, 4); g.fillStyle = hg; g.fill();
            rr(g, x, 36, w * 0.7, 7, 3); g.fillStyle = "rgba(0,0,0,.5)"; g.fill();
            rr(g, right ? x + w * 0.3 + w * 0.7 * (1 - f.ki / 100) : x, 36, w * 0.7 * f.ki / 100, 7, 3); g.fillStyle = f.ki >= 50 ? f.pal.aura : "#8a8fa3"; g.fill();
            txt(g, f.name, right ? x + w : x, 56, 16, "#fff", { align: right ? "right" : "left", stroke: "#0b0b1a", lw: 4 });
          };
          bar(16, 320, me, false); bar(W - 336, 320, foe, true);
          txt(g, "VS", W / 2, 26, 22, "#ffd36b", { stroke: "#0b0b1a", lw: 5 });
          txt(g, `${score}`, W / 2, 52, 14, "#fff", { font: BODY, stroke: "#0b0b1a", lw: 4 });
          if (clash) { txt(g, "MASH SPACE!", W / 2, H - 40, 30 + Math.sin(A.t * 20) * 3, "#ffffff", { stroke: "#a3166c", lw: 7 }); }
          if ((state === "intro" || state === "ko" || state === "lost" || (state === "fight" && stateT > 0)) && bannerTxt) {
            txt(g, bannerTxt, W / 2, H / 2 - 40, state === "ko" || state === "lost" ? 72 : 60, "#ffffff", { stroke: state === "lost" ? "#5a0a14" : "#a3166c", lw: 10 });
            if (state === "intro") txt(g, `vs ${foe.name}`, W / 2, H / 2 + 10, 26, "#ffd36b", { stroke: "#0b0b1a", lw: 6 });
          }
        },
      });
      stat();
    },
  };

  // ---------- F4. Dead Light: survive the dark with a flashlight ----------
  GAMES["dead-light"] = {
    best: "high", unit: "kills",
    run(ctx) {
      const P = { x: 400, y: 230, r: 15, hp: 100, aim: 0, ammo: 12, reloadT: 0, fireT: 0, inv: 0, step: 0, flashT: 0 };
      const WALLS = [{ x: 150, y: 110, w: 70, h: 50 }, { x: 580, y: 100, w: 60, h: 60 }, { x: 120, y: 300, w: 60, h: 70 }, { x: 600, y: 290, w: 80, h: 50 }, { x: 360, y: 60, w: 80, h: 30 }, { x: 370, y: 370, w: 60, h: 34 }];
      const DOORS = [{ x: W / 2, y: -20 }, { x: W / 2, y: H + 20 }, { x: -20, y: H / 2 }, { x: W + 20, y: H / 2 }];
      const LAMPS = [{ x: 200, y: 230 }, { x: 610, y: 210 }];
      let zs = [], tracers = [], meds = [], kills = 0, wave = 0, toSpawn = 0, spawnT = 0, breakT = 1.5, bannerT = 0, mouseAim = false, firing = false;
      const stat = () => ctx.status(`❤ ${Math.max(0, Math.ceil(P.hp))} · Wave ${wave} · ${kills} kills`);
      let floor, mask, mg;
      const ZT = { walker: { hp: 3, sp: 52, r: 15, dmg: 12, color: "#4a5a3a" }, runner: { hp: 2, sp: 120, r: 13, dmg: 8, color: "#5a4a3a" }, tank: { hp: 14, sp: 38, r: 24, dmg: 25, color: "#3a3a4a" } };
      function solve(o) {
        for (const w of WALLS) {
          const cx = clamp(o.x, w.x, w.x + w.w), cy = clamp(o.y, w.y, w.y + w.h), dx = o.x - cx, dy = o.y - cy, d = Math.hypot(dx, dy);
          if (d < o.r) { if (d === 0) { o.y = w.y - o.r; continue; } o.x = cx + dx / d * o.r; o.y = cy + dy / d * o.r; }
        }
      }
      function rayHit(x, y, a, maxD) {
        const dx = Math.cos(a), dy = Math.sin(a);
        let best = maxD, hitZ = null;
        for (const w of WALLS) {
          const t1 = (w.x - x) / dx, t2 = (w.x + w.w - x) / dx, t3 = (w.y - y) / dy, t4 = (w.y + w.h - y) / dy;
          const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4)), tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4));
          if (tmax >= 0 && tmin <= tmax && tmin > 0 && tmin < best) best = tmin;
        }
        for (const z of zs) {
          const fx = z.x - x, fy = z.y - y, t = fx * dx + fy * dy;
          if (t < 0 || t > best) continue;
          const px = fx - dx * t, py = fy - dy * t;
          if (px * px + py * py < z.r * z.r) { best = t; hitZ = z; }
        }
        return { d: best, z: hitZ };
      }
      function startWave() { wave++; toSpawn = 4 + wave * 3; spawnT = 0.5; bannerT = 2.4; stat(); }
      function shoot() {
        if (P.reloadT > 0 || P.fireT > 0) return;
        if (P.ammo <= 0) { P.reloadT = 1.1; return; }
        P.ammo--; P.fireT = 0.16; P.flashT = 0.06;
        const a = P.aim + rnd(-0.04, 0.04), mx = P.x + Math.cos(P.aim) * 24, my = P.y + Math.sin(P.aim) * 24;
        const h = rayHit(mx, my, a, 900);
        tracers.push({ x1: mx, y1: my, x2: mx + Math.cos(a) * h.d, y2: my + Math.sin(a) * h.d, life: 0.08 });
        A.shake(2.5);
        if (h.z) {
          const z = h.z; z.hp--; z.flash = 1; z.kx += Math.cos(a) * 200; z.ky += Math.sin(a) * 200;
          A.sparks(mx + Math.cos(a) * h.d, my + Math.sin(a) * h.d, "#9adf6a", 8, 200, { add: false, g: 0 });
          if (z.hp <= 0) {
            z.dead = true; kills++; stat(); A.hitstop(0.03);
            A.sparks(z.x, z.y, "#6a8a4a", 18, 220, { g: 0, life: 0.6 });
            if (Math.random() < 0.07) meds.push({ x: z.x, y: z.y, r: 12, t: 12 });
          }
        } else A.sparks(mx + Math.cos(a) * h.d, my + Math.sin(a) * h.d, "#ffd36b", 6, 160, { g: 0 });
        if (P.ammo === 0) P.reloadT = 1.1;
      }
      const A = arcade(ctx, {
        title: "Dead Light",
        help: ["Move with the arrow keys or WASD. Aim with the mouse and hold the button to shoot.", "No mouse? Auto-aim targets what's in your light. R reloads. On a phone, drag to move.", "Survive the waves in the dark. Grab medkits when they drop."],
        buttons: [["left", "◀"], ["up", "▲"], ["down", "▼"], ["right", "▶"], ["action", "Shoot"]],
        onKey(k) { if ((k === "r" || k === "R") && P.ammo < 12 && P.reloadT <= 0) { P.reloadT = 1.1; return true; } return false; },
        update(dt) {
          __t = A.t;
          const m = moveInput(A);
          P.x += m.x * 190 * dt; P.y += m.y * 190 * dt;
          if (A.ptr.down && !mouseAim) toward(P, A.ptr.x, A.ptr.y, 190 * dt);
          if (m.any || (A.ptr.down && !mouseAim)) P.step += dt * 12;
          P.x = clamp(P.x, 18, W - 18); P.y = clamp(P.y, 18, H - 18); solve(P);
          P.inv -= dt; P.fireT -= dt; P.flashT -= dt;
          if (P.reloadT > 0) { P.reloadT -= dt; if (P.reloadT <= 0) P.ammo = 12; }
          let auto = null;
          if (mouseAim) P.aim = Math.atan2(A.ptr.y - P.y, A.ptr.x - P.x);
          else {
            let best = 1e9;
            for (const z of zs) { const d = Math.hypot(z.x - P.x, z.y - P.y); if (d < 380 && d < best) { const h = rayHit(P.x, P.y, Math.atan2(z.y - P.y, z.x - P.x), d + z.r); if (h.z === z || h.d >= d - z.r) { best = d; auto = z; } } }
            const want = auto ? Math.atan2(auto.y - P.y, auto.x - P.x) : m.any ? Math.atan2(m.y, m.x) : P.aim;
            let d = want - P.aim; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
            P.aim += clamp(d, -8 * dt, 8 * dt);
          }
          if ((mouseAim && (A.ptr.down || A.held.has("action"))) || (!mouseAim && (A.held.has("action") || auto))) shoot();
          if (!toSpawn && !zs.length) { breakT -= dt; if (breakT <= 0) { startWave(); breakT = 3; } }
          if (toSpawn > 0) {
            spawnT -= dt;
            if (spawnT <= 0) {
              toSpawn--; spawnT = Math.max(0.35, 1.3 - wave * 0.08);
              const d = pick(DOORS), r = Math.random(), type = wave >= 3 && r < 0.12 ? "tank" : wave >= 2 && r < 0.4 ? "runner" : "walker", T = ZT[type];
              zs.push({ type, ...T, x: d.x + rnd(-30, 30), y: d.y + rnd(-30, 30), hp: T.hp, max: T.hp, ph: rnd(0, TAU), cd: 0, kx: 0, ky: 0, flash: 0, sp: T.sp * rnd(0.85, 1.15) + wave * 2 });
            }
          }
          for (const z of zs) {
            const a = Math.atan2(P.y - z.y, P.x - z.x);
            z.x += (Math.cos(a) * z.sp + z.kx) * dt; z.y += (Math.sin(a) * z.sp + z.ky) * dt;
            z.kx *= 1 - Math.min(1, dt * 8); z.ky *= 1 - Math.min(1, dt * 8); z.ph += dt * z.sp / 14; z.a = a; z.flash = Math.max(0, z.flash - dt * 8); z.cd -= dt;
            if (z.x > 0 && z.x < W && z.y > 0 && z.y < H) solve(z);
            for (const o of zs) if (o !== z) { const dx = z.x - o.x, dy = z.y - o.y, d = Math.hypot(dx, dy); if (d > 0 && d < z.r + o.r) { z.x += dx / d * 30 * dt; z.y += dy / d * 30 * dt; } }
            if (Math.hypot(z.x - P.x, z.y - P.y) < z.r + P.r + 2 && z.cd <= 0) {
              z.cd = 0.9; P.hp -= z.dmg; A.shake(9); A.hitstop(0.04); stat();
              A.sparks(P.x, P.y, "#ff4d6d", 14, 240, { g: 0 });
              P.x -= Math.cos(a) * 14; P.y -= Math.sin(a) * 14;
              if (P.hp <= 0) A.end(kills, `You survived to wave ${wave} with ${kills} kills.`);
            }
          }
          zs = zs.filter(z => !z.dead);
          for (const t of tracers) t.life -= dt;
          tracers = tracers.filter(t => t.life > 0);
          for (const md of meds) { md.t -= dt; if (Math.hypot(md.x - P.x, md.y - P.y) < 26) { md.gone = true; P.hp = Math.min(100, P.hp + 35); stat(); A.say("+35 ❤", P.x, P.y - 30, "#7dffb0"); } }
          meds = meds.filter(md => !md.gone && md.t > 0);
          bannerT -= dt;
        },
        draw(g) {
          __t = A.t;
          if (!floor) floor = layer(A.dpr, W, H, x => {
            x.fillStyle = "#3a3c42"; x.fillRect(0, 0, W, H);
            for (let ty = 0; ty < H; ty += 50) for (let tx = 0; tx < W; tx += 50) { x.fillStyle = (tx + ty) % 100 ? "#36383e" : "#3e4046"; x.fillRect(tx + 1, ty + 1, 48, 48); }
            for (let i = 0; i < 26; i++) { const sx = (i * 173) % W, sy = (i * 97) % H, r = 8 + (i * 13) % 30; const sg = x.createRadialGradient(sx, sy, 0, sx, sy, r); sg.addColorStop(0, "rgba(20,18,16,.45)"); sg.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = sg; x.fillRect(sx - r, sy - r, r * 2, r * 2); }
            x.strokeStyle = "rgba(0,0,0,.35)"; x.lineWidth = 1.5;
            for (let i = 0; i < 12; i++) { let cx = (i * 211) % W, cy = (i * 131) % H; x.beginPath(); x.moveTo(cx, cy); for (let k = 0; k < 5; k++) { cx += rnd(-18, 18); cy += rnd(-18, 18); x.lineTo(cx, cy); } x.stroke(); }
            for (const d of DOORS) { const vx = d.x < 0 ? 0 : d.x > W ? W - 14 : d.x - 50, vy = d.y < 0 ? 0 : d.y > H ? H - 14 : d.y - 50, vw = d.x < 0 || d.x > W ? 14 : 100, vh = d.y < 0 || d.y > H ? 14 : 100;
              x.fillStyle = "#111"; x.fillRect(vx, vy, vw, vh);
              for (let k = 0; k < 6; k++) { x.fillStyle = k % 2 ? "#e0b020" : "#1a1a1a"; if (vw > vh) x.fillRect(vx + k * 17, vy, 9, vh); else x.fillRect(vx, vy + k * 17, vw, 9); } }
          });
          g.drawImage(floor, 0, 0, W, H);
          for (const w of WALLS) {
            g.fillStyle = "rgba(0,0,0,.45)"; g.fillRect(w.x + 6, w.y + 8, w.w, w.h);
            const cg = g.createLinearGradient(w.x, w.y, w.x + w.w, w.y + w.h); cg.addColorStop(0, "#8a6a42"); cg.addColorStop(1, "#4a361e");
            g.fillStyle = cg; g.fillRect(w.x, w.y, w.w, w.h);
            g.strokeStyle = "#2e2010"; g.lineWidth = 3; g.strokeRect(w.x + 1.5, w.y + 1.5, w.w - 3, w.h - 3);
            g.beginPath(); g.moveTo(w.x, w.y); g.lineTo(w.x + w.w, w.y + w.h); g.stroke();
          }
          for (const md of meds) { rr(g, md.x - 11, md.y - 9, 22, 18, 3); g.fillStyle = "#f1ecff"; g.fill(); g.fillStyle = "#e2493a"; g.fillRect(md.x - 2, md.y - 6, 4, 12); g.fillRect(md.x - 6, md.y - 2, 12, 4); }
          for (const z of zs) {
            g.save(); g.translate(z.x, z.y); g.rotate(z.a || 0);
            const s = z.r / 15, sw = Math.sin(z.ph) * 4;
            g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.ellipse(3, 4, z.r * 1.1, z.r * 0.9, 0, 0, TAU); g.fill();
            seg(g, 4 * s, -9 * s, (22 + sw) * s, -8 * s, 5 * s, "#7a8a5a"); seg(g, 4 * s, 9 * s, (22 - sw) * s, 8 * s, 5 * s, "#7a8a5a");
            const bg2 = g.createRadialGradient(-3, -3, 1, 0, 0, z.r * 1.1); bg2.addColorStop(0, light(z.color, 0.2)); bg2.addColorStop(1, dark(z.color, 0.4));
            g.fillStyle = bg2; g.beginPath(); g.ellipse(0, 0, z.r * 0.8, z.r * 1.05, 0, 0, TAU); g.fill();
            g.fillStyle = "#7a8a5a"; g.beginPath(); g.arc(3 * s, 0, 8 * s, 0, TAU); g.fill();
            g.fillStyle = "#3a4a2a"; g.beginPath(); g.arc(1 * s, -1 * s, 7 * s, Math.PI * 0.6, Math.PI * 1.5); g.fill();
            if (z.flash) { g.fillStyle = `rgba(255,255,255,${z.flash * 0.7})`; g.beginPath(); g.arc(0, 0, z.r, 0, TAU); g.fill(); }
            g.restore();
          }
          // player (top-down survivor)
          g.save(); g.translate(P.x, P.y); g.rotate(P.aim);
          g.fillStyle = "rgba(0,0,0,.4)"; g.beginPath(); g.ellipse(3, 5, 18, 15, 0, 0, TAU); g.fill();
          const lg = Math.sin(P.step) * 5;
          g.fillStyle = "#2a2e3a"; g.beginPath(); g.ellipse(lg, -6, 6, 4, 0, 0, TAU); g.ellipse(-lg, 6, 6, 4, 0, 0, TAU); g.fill();
          g.fillStyle = "#4a3a2a"; rr(g, -15, -9, 9, 18, 3); g.fill();
          const jg = g.createRadialGradient(-3, -4, 1, 0, 0, 16); jg.addColorStop(0, "#5a7a6a"); jg.addColorStop(1, "#24342e");
          g.fillStyle = jg; g.beginPath(); g.ellipse(0, 0, 10, 15, 0, 0, TAU); g.fill();
          seg(g, 4, -9, 18, -3, 5, "#3a4a44"); seg(g, 4, 9, 18, 3, 5, "#3a4a44");
          g.fillStyle = "#1a1a1e"; g.fillRect(14, -3, 16, 6); g.fillStyle = "#cfd3e6"; g.fillRect(26, -2, 4, 4);
          g.fillStyle = "#c89a76"; g.beginPath(); g.arc(2, 0, 7.5, 0, TAU); g.fill();
          g.fillStyle = "#2a1a12"; g.beginPath(); g.arc(0, 0, 7.5, Math.PI * 0.55, Math.PI * 1.45); g.fill();
          g.restore();
          // darkness with flashlight
          if (!mask) { mask = document.createElement("canvas"); mask.width = W * A.dpr; mask.height = H * A.dpr; mg = mask.getContext("2d"); mg.setTransform(A.dpr, 0, 0, A.dpr, 0, 0); }
          mg.globalCompositeOperation = "source-over"; mg.clearRect(0, 0, W, H);
          mg.fillStyle = "rgba(2,3,8,.95)"; mg.fillRect(0, 0, W, H);
          mg.globalCompositeOperation = "destination-out";
          const cone = (r, spread, a) => { const cg = mg.createRadialGradient(P.x, P.y, 10, P.x, P.y, r); cg.addColorStop(0, `rgba(0,0,0,${a})`); cg.addColorStop(0.7, `rgba(0,0,0,${a * 0.75})`); cg.addColorStop(1, "rgba(0,0,0,0)"); mg.fillStyle = cg; mg.beginPath(); mg.moveTo(P.x, P.y); mg.arc(P.x, P.y, r, P.aim - spread, P.aim + spread); mg.closePath(); mg.fill(); };
          cone(440, 0.42, 1); cone(300, 0.6, 0.5);
          const amb = mg.createRadialGradient(P.x, P.y, 0, P.x, P.y, 80); amb.addColorStop(0, "rgba(0,0,0,.75)"); amb.addColorStop(1, "rgba(0,0,0,0)"); mg.fillStyle = amb; mg.fillRect(P.x - 80, P.y - 80, 160, 160);
          for (const L of LAMPS) { const fl = Math.sin(A.t * 23 + L.x) > -0.85 ? 1 : 0.2; const lg2 = mg.createRadialGradient(L.x, L.y, 0, L.x, L.y, 110); lg2.addColorStop(0, `rgba(0,0,0,${0.7 * fl})`); lg2.addColorStop(1, "rgba(0,0,0,0)"); mg.fillStyle = lg2; mg.fillRect(L.x - 110, L.y - 110, 220, 220); }
          if (P.flashT > 0) { const fg = mg.createRadialGradient(P.x, P.y, 0, P.x, P.y, 260); fg.addColorStop(0, "rgba(0,0,0,1)"); fg.addColorStop(1, "rgba(0,0,0,0)"); mg.fillStyle = fg; mg.fillRect(P.x - 260, P.y - 260, 520, 520); }
          g.drawImage(mask, 0, 0, W, H);
          g.save(); g.globalCompositeOperation = "lighter";
          const warm = g.createRadialGradient(P.x, P.y, 10, P.x, P.y, 420); warm.addColorStop(0, "rgba(255,230,180,.12)"); warm.addColorStop(1, "rgba(0,0,0,0)");
          g.fillStyle = warm; g.beginPath(); g.moveTo(P.x, P.y); g.arc(P.x, P.y, 420, P.aim - 0.42, P.aim + 0.42); g.closePath(); g.fill();
          for (const L of LAMPS) glow(g, L.x, L.y, 40, "rgba(255,200,120,.5)", Math.sin(A.t * 23 + L.x) > -0.85 ? 1 : 0.2);
          for (const z of zs) { const ex = z.x + Math.cos(z.a || 0) * z.r * 0.5, ey = z.y + Math.sin(z.a || 0) * z.r * 0.5, nx = -Math.sin(z.a || 0) * 3, ny = Math.cos(z.a || 0) * 3; g.fillStyle = "rgba(255,50,40,.9)"; g.beginPath(); g.arc(ex + nx, ey + ny, 1.8, 0, TAU); g.arc(ex - nx, ey - ny, 1.8, 0, TAU); g.fill(); }
          for (const t of tracers) { g.strokeStyle = `rgba(255,220,140,${t.life * 10})`; g.lineWidth = 2; g.beginPath(); g.moveTo(t.x1, t.y1); g.lineTo(t.x2, t.y2); g.stroke(); }
          if (P.flashT > 0) glow(g, P.x + Math.cos(P.aim) * 30, P.y + Math.sin(P.aim) * 30, 40, "rgba(255,220,140,1)");
          g.restore();
          if (mouseAim) { g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 1.5; g.beginPath(); g.arc(A.ptr.x, A.ptr.y, 8, 0, TAU); g.stroke(); }
        },
        post(g) {
          vignette(g, 0.5);
          if (P.hp < 35) { g.fillStyle = `rgba(160,0,20,${(0.35 - P.hp / 100) * (0.6 + Math.sin(A.t * 6) * 0.4)})`; g.fillRect(0, 0, W, H); }
          rr(g, 18, 16, 180, 12, 6); g.fillStyle = "rgba(0,0,0,.6)"; g.fill();
          rr(g, 18, 16, 180 * Math.max(0, P.hp) / 100, 12, 6); g.fillStyle = P.hp < 35 ? "#ff4d6d" : "#7dffb0"; g.fill();
          for (let i = 0; i < 12; i++) { g.fillStyle = i < P.ammo ? "#ffd36b" : "rgba(255,255,255,.15)"; g.fillRect(18 + i * 9, 36, 6, 14); }
          if (P.reloadT > 0) txt(g, "RELOADING…", 130, 44, 13, "#ffd36b", { align: "left", font: BODY });
          txt(g, `Wave ${wave}`, W - 18, 24, 20, "#fff", { align: "right" });
          txt(g, `${kills} kills`, W - 18, 48, 15, "#cfd3e6", { align: "right", font: BODY });
          if (bannerT > 0) { g.globalAlpha = clamp(bannerT, 0, 1); txt(g, `WAVE ${wave}`, W / 2, 140, 54, "#fff", { stroke: "#5a0a14", lw: 8 }); g.globalAlpha = 1; }
        },
      });
      A.cv.addEventListener("pointermove", e => { if (e.pointerType === "mouse") mouseAim = true; });
      stat();
    },
  };

  // =====================================================================
  // MORE ACTION GAMES (detailed)
  // =====================================================================

  // ---------- Tank Assault ----------
  GAMES["tank-assault"] = {
    best: "high", unit: "kills",
    run(ctx) {
      const CS = 30, GW = 26, GH = 15, OX = 10;
      const grid = Array.from({ length: GH }, () => Array(GW).fill(0)), bhp = Array.from({ length: GH }, () => Array(GW).fill(0));
      const setB = (c, r, v) => { if (c >= 0 && c < GW && r >= 0 && r < GH) { grid[r][c] = v; bhp[r][c] = v === 1 ? 3 : 0; } };
      for (const [c, r] of [[5, 3], [6, 3], [5, 4], [6, 4], [19, 3], [20, 3], [19, 4], [20, 4], [5, 10], [6, 10], [5, 11], [6, 11], [19, 10], [20, 10], [19, 11], [20, 11], [12, 7], [13, 7]]) setB(c, r, 2);
      for (let c = 9; c <= 16; c++) if (c !== 12 && c !== 13) { setB(c, 4, 1); setB(c, 10, 1); }
      for (let r = 6; r <= 8; r++) { setB(9, r, 1); setB(16, r, 1); }
      for (let i = 0; i < 16; i++) { const c = rand(3, GW - 4), r = rand(1, GH - 2); if (Math.abs(c - 12.5) < 3 && r > 11) continue; if (!grid[r][c]) setB(c, r, 1); }
      const cellAt = (x, y) => { const c = Math.floor((x - OX) / CS), r = Math.floor(y / CS); if (c < 0 || c >= GW || r < 0 || r >= GH) return { c, r, v: 2, out: true }; return { c, r, v: grid[r][c] }; };
      const blocked = (x, y, rad) => { for (const [dx, dy] of [[-rad, -rad], [rad, -rad], [-rad, rad], [rad, rad], [0, -rad], [0, rad], [-rad, 0], [rad, 0]]) if (cellAt(x + dx, y + dy).v) return true; return false; };
      const los = (a, b) => { const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(d / 10); for (let i = 1; i < n; i++) if (cellAt(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n).v) return false; return true; };
      const angTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
      const turn = (cur, want, max) => { let d = want - cur; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return cur + clamp(d, -max, max); };
      const adiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return Math.abs(d); };
      const mkTank = (x, y, type) => {
        const T = { player: { hp: 100, sp: 135, r: 16, c1: "#4a6a3a", c2: "#5fe0ff", fire: 0.45, dmg: 1, s: 1 }, light: { hp: 2, sp: 105, r: 15, c1: "#b8945a", c2: "#5a3a1a", fire: 1.7, dmg: 12, s: 0.95 }, heavy: { hp: 5, sp: 58, r: 19, c1: "#4a4a54", c2: "#e2493a", fire: 2.3, dmg: 22, s: 1.22 } }[type];
        return { type, x, y, hull: -Math.PI / 2, tur: -Math.PI / 2, ...T, max: T.hp, fireT: rnd(0.5, 1.5), recoil: 0, tread: 0, goal: 0, goalT: 0, flash: 0, markD: 0 };
      };
      const me = mkTank(W / 2, H - 40, "player");
      let tanks = [me], shells = [], kits = [], wave = 0, toSpawn = 0, spawnT = 0, kills = 0, breakT = 1, bannerT = 0, mouseAim = false, ground, gx;
      const SPAWNS = [{ x: 40, y: 40 }, { x: W - 40, y: 40 }, { x: 40, y: H / 2 }, { x: W - 40, y: H / 2 }];
      const stat = () => ctx.status(`❤ ${Math.max(0, Math.ceil(me.hp))} · Wave ${wave} · ${kills} kills`);
      const ensureGround = () => {
        if (ground) return;
        ground = document.createElement("canvas"); ground.width = W * A.dpr; ground.height = H * A.dpr; gx = ground.getContext("2d"); gx.setTransform(A.dpr, 0, 0, A.dpr, 0, 0);
        gx.fillStyle = "#c9a96e"; gx.fillRect(0, 0, W, H);
        for (let i = 0; i < 70; i++) { const x = rnd(0, W), y = rnd(0, H), r = rnd(20, 80); const gr2 = gx.createRadialGradient(x, y, 0, x, y, r); gr2.addColorStop(0, `rgba(${pick(["120,90,50", "210,180,120", "150,120,70"])},.25)`); gr2.addColorStop(1, "rgba(0,0,0,0)"); gx.fillStyle = gr2; gx.fillRect(x - r, y - r, r * 2, r * 2); }
        for (let i = 0; i < 400; i++) { gx.fillStyle = `rgba(80,60,30,${rnd(0.05, 0.18)})`; gx.fillRect(rnd(0, W), rnd(0, H), 2, 2); }
      };
      const scorch = (x, y, r) => { ensureGround(); const s = gx.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, "rgba(30,20,10,.55)"); s.addColorStop(1, "rgba(0,0,0,0)"); gx.fillStyle = s; gx.fillRect(x - r, y - r, r * 2, r * 2); };
      function boom(x, y, big) {
        A.sparks(x, y, "#ffd36b", big ? 30 : 12, big ? 360 : 220, { g: 0 }); A.sparks(x, y, "#ff7a1a", big ? 20 : 8, 260, { g: 0 });
        for (let i = 0; i < (big ? 10 : 4); i++) A.parts.push({ x: x + rnd(-10, 10), y: y + rnd(-10, 10), vx: rnd(-40, 40), vy: rnd(-40, 40), r: rnd(6, 12), color: "rgba(60,55,50,.55)", life: rnd(0.6, 1.2), max: 1.2, g: -20, grow: 2 });
        scorch(x, y, big ? 44 : 22); A.shake(big ? 10 : 3);
      }
      function moveTank(t, ang, sp, dt) {
        const nx = t.x + Math.cos(ang) * sp * dt, ny = t.y + Math.sin(ang) * sp * dt;
        let moved = false;
        if (!blocked(nx, t.y, t.r * 0.85)) { t.x = nx; moved = true; }
        if (!blocked(t.x, ny, t.r * 0.85)) { t.y = ny; moved = true; }
        if (moved) {
          t.tread += sp * dt; t.markD += sp * dt;
          if (t.markD > 10) { t.markD = 0; ensureGround(); gx.save(); gx.translate(t.x, t.y); gx.rotate(t.hull); gx.fillStyle = "rgba(90,65,35,.16)"; gx.fillRect(-4, -15 * t.s, 6, 5); gx.fillRect(-4, 10 * t.s, 6, 5); gx.restore(); }
        }
        return moved;
      }
      function fire(t) {
        const bx = t.x + Math.cos(t.tur) * 26 * t.s, by = t.y + Math.sin(t.tur) * 26 * t.s;
        if (cellAt(bx, by).v) return;
        shells.push({ x: bx, y: by, vx: Math.cos(t.tur) * 400, vy: Math.sin(t.tur) * 400, team: t === me ? 0 : 1, dmg: t.dmg, bounce: 1, life: 3 });
        t.recoil = 1; t.fireT = t.fire; sfx("cannon");
        A.sparks(bx, by, "#ffd36b", 6, 160, { g: 0, dir: t.tur, spread: 0.5 });
        A.parts.push({ x: bx, y: by, vx: 0, vy: 0, r: 10, color: "#ffe2a0", life: 0.08, max: 0.08, add: true, grow: 1 });
        if (t === me) A.shake(2.5);
      }
      function drawTank(g, t) {
        const s = t.s;
        g.save(); g.translate(t.x, t.y); g.rotate(t.hull); g.scale(s, s);
        g.fillStyle = "rgba(0,0,0,.35)"; rr(g, -18, -14, 42, 34, 7); g.fill();
        for (const sd of [-1, 1]) {
          g.fillStyle = "#1e1e22"; rr(g, -21, sd * 13 - 4.5, 42, 9, 3); g.fill();
          g.strokeStyle = "#3a3a42"; g.lineWidth = 1.5;
          for (let x = -21 + (t.tread % 6); x < 21; x += 6) { g.beginPath(); g.moveTo(x, sd * 13 - 4); g.lineTo(x, sd * 13 + 4); g.stroke(); }
        }
        const hg = g.createLinearGradient(0, -10, 0, 10); hg.addColorStop(0, light(t.c1, 0.25)); hg.addColorStop(1, dark(t.c1, 0.3));
        g.fillStyle = t.flash > 0 ? "#fff" : hg; rr(g, -17, -10, 34, 20, 4); g.fill();
        g.strokeStyle = dark(t.c1, 0.45); g.lineWidth = 1; g.strokeRect(-12, -7, 10, 14); g.beginPath(); g.moveTo(8, -8); g.lineTo(8, 8); g.stroke();
        g.fillStyle = t.c2; g.fillRect(14, -6, 3, 3); g.fillRect(14, 3, 3, 3);
        g.restore();
        g.save(); g.translate(t.x, t.y); g.rotate(t.tur); g.scale(s, s);
        const rc = t.recoil * 6;
        g.fillStyle = "#2a2a30"; g.fillRect(4 - rc, -2.8, 22, 5.6); g.fillRect(23 - rc, -3.8, 5, 7.6);
        const tg = g.createRadialGradient(-3, -3, 1, 0, 0, 12); tg.addColorStop(0, light(t.c1, 0.35)); tg.addColorStop(1, dark(t.c1, 0.35));
        g.fillStyle = t.flash > 0 ? "#fff" : tg; g.beginPath(); g.arc(0, 0, 10.5, 0, TAU); g.fill();
        g.fillStyle = dark(t.c1, 0.5); g.beginPath(); g.arc(-3, 0, 4, 0, TAU); g.fill();
        g.fillStyle = t.c2; g.fillRect(-9, -1.5, 3, 3);
        g.restore();
        if (t !== me && t.hp < t.max) { rr(g, t.x - 18, t.y - 30, 36, 4, 2); g.fillStyle = "rgba(0,0,0,.5)"; g.fill(); rr(g, t.x - 18, t.y - 30, 36 * t.hp / t.max, 4, 2); g.fillStyle = "#ff4d6d"; g.fill(); }
      }
      const A = arcade(ctx, {
        title: "Tank Assault",
        help: ["Drive with the arrow keys or WASD. Aim with the mouse and click (or Space) to fire.", "No mouse? Your turret locks onto the nearest enemy it can see. On a phone, drag to drive.", "Shells bounce once off steel walls. Brick walls can be blasted apart!"],
        buttons: [["left", "◀"], ["up", "▲"], ["down", "▼"], ["right", "▶"], ["action", "Fire"]],
        update(dt) {
          __t = A.t;
          for (const t of tanks) { t.fireT -= dt; t.recoil = Math.max(0, t.recoil - dt * 5); t.flash = Math.max(0, t.flash - dt * 6); }
          const m = moveInput(A);
          let mx = m.x, my = m.y;
          if (A.ptr.down && !mouseAim) { const dx = A.ptr.x - me.x, dy = A.ptr.y - me.y, d = Math.hypot(dx, dy); if (d > 12) { mx = dx / d; my = dy / d; } }
          if (mx || my) { const want = Math.atan2(my, mx); me.hull = turn(me.hull, want, 4.5 * dt); moveTank(me, me.hull, me.sp * Math.max(0, Math.cos(adiff(me.hull, want))), dt); }
          let target = null;
          if (mouseAim) me.tur = turn(me.tur, Math.atan2(A.ptr.y - me.y, A.ptr.x - me.x), 9 * dt);
          else {
            let best = 1e9; for (const t of tanks) if (t !== me) { const d = Math.hypot(t.x - me.x, t.y - me.y); if (d < best && los(me, t)) { best = d; target = t; } }
            if (target) me.tur = turn(me.tur, angTo(me, target), 6 * dt);
          }
          const wantFire = (mouseAim && A.ptr.down) || A.held.has("action") || (!mouseAim && target && adiff(me.tur, angTo(me, target)) < 0.1);
          if (wantFire && me.fireT <= 0) fire(me);
          if (!toSpawn && tanks.length === 1) { breakT -= dt; if (breakT <= 0) { wave++; toSpawn = 2 + wave; spawnT = 0.3; bannerT = 2.2; stat(); breakT = 2.5; } }
          if (toSpawn > 0) { spawnT -= dt; if (spawnT <= 0) { const sp = pick(SPAWNS); if (Math.hypot(sp.x - me.x, sp.y - me.y) > 160) { tanks.push(mkTank(sp.x, sp.y, wave >= 2 && Math.random() < 0.3 ? "heavy" : "light")); toSpawn--; spawnT = Math.max(0.8, 2 - wave * 0.15); } } }
          for (const t of tanks) {
            if (t === me) continue;
            t.goalT -= dt;
            if (t.goalT <= 0) { t.goal = Math.random() < 0.7 ? angTo(t, me) + rnd(-0.7, 0.7) : rnd(0, TAU); t.goalT = rnd(1, 2.4); }
            t.hull = turn(t.hull, t.goal, 2.6 * dt);
            if (Math.hypot(me.x - t.x, me.y - t.y) > 90 && !moveTank(t, t.hull, t.sp * Math.max(0, Math.cos(adiff(t.hull, t.goal))), dt)) t.goalT = 0;
            t.tur = turn(t.tur, angTo(t, me), 2.4 * dt);
            if (t.fireT <= 0 && adiff(t.tur, angTo(t, me)) < 0.14 && los(t, me)) fire(t);
          }
          for (let i = 0; i < tanks.length; i++) for (let j = i + 1; j < tanks.length; j++) {
            const a = tanks[i], b = tanks[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), md = a.r + b.r;
            if (d > 0 && d < md) { const ox = dx / d * (md - d) / 2, oy = dy / d * (md - d) / 2; if (!blocked(a.x - ox, a.y - oy, a.r * 0.85)) { a.x -= ox; a.y -= oy; } if (!blocked(b.x + ox, b.y + oy, b.r * 0.85)) { b.x += ox; b.y += oy; } }
          }
          for (const s of shells) {
            s.life -= dt; if (s.life <= 0) s.gone = true;
            for (let k = 0; k < 3 && !s.gone; k++) {
              const nx = s.x + s.vx * dt / 3, ny = s.y + s.vy * dt / 3, cl = cellAt(nx, ny);
              if (cl.v) {
                if (cl.v === 1) {
                  bhp[cl.r][cl.c]--; A.sparks(nx, ny, "#c96a4a", 8, 180, { g: 0, add: false });
                  if (bhp[cl.r][cl.c] <= 0) { grid[cl.r][cl.c] = 0; for (let q = 0; q < 8; q++) A.parts.push({ x: OX + cl.c * CS + 15, y: cl.r * CS + 15, vx: rnd(-160, 160), vy: rnd(-160, 160), r: rnd(2, 4), color: "#8a4a32", life: 0.6, max: 0.6, g: 0 }); scorch(OX + cl.c * CS + 15, cl.r * CS + 15, 26); }
                  boom(nx, ny, false); s.gone = true; break;
                }
                if (s.bounce > 0) {
                  s.bounce--; const cx = cellAt(nx, s.y).v, cy = cellAt(s.x, ny).v;
                  if (cx) s.vx *= -1; if (cy) s.vy *= -1; if (!cx && !cy) { s.vx *= -1; s.vy *= -1; }
                  A.sparks(s.x, s.y, "#fff", 5, 160, { g: 0 }); continue;
                }
                boom(s.x, s.y, false); s.gone = true; break;
              }
              s.x = nx; s.y = ny;
              for (const t of tanks) {
                if ((t === me ? 0 : 1) === s.team || Math.hypot(t.x - s.x, t.y - s.y) > t.r * t.s + 3) continue;
                s.gone = true; t.flash = 1; boom(s.x, s.y, false);
                if (t === me) { me.hp -= s.dmg; stat(); A.hitstop(0.05); A.shake(9); if (me.hp <= 0) { boom(me.x, me.y, true); A.end(kills, `Your tank was destroyed on wave ${wave} after ${kills} kills.`); } }
                else { t.hp -= s.dmg; if (t.hp <= 0) { t.dead = true; kills++; stat(); boom(t.x, t.y, true); A.hitstop(0.06); if (Math.random() < 0.15) kits.push({ x: t.x, y: t.y, t: 10 }); } }
                break;
              }
            }
          }
          shells = shells.filter(s => !s.gone);
          tanks = tanks.filter(t => !t.dead);
          for (const k of kits) { k.t -= dt; if (Math.hypot(k.x - me.x, k.y - me.y) < 24) { k.gone = true; me.hp = Math.min(100, me.hp + 30); stat(); A.say("+30 ❤", me.x, me.y - 30, "#7dffb0"); } }
          kits = kits.filter(k => !k.gone && k.t > 0);
          bannerT -= dt;
        },
        draw(g) {
          __t = A.t; ensureGround();
          g.drawImage(ground, 0, 0, W, H);
          for (let r = 0; r < GH; r++) for (let c = 0; c < GW; c++) {
            const v = grid[r][c]; if (!v) continue;
            const x = OX + c * CS, y = r * CS;
            g.fillStyle = "rgba(0,0,0,.3)"; g.fillRect(x + 4, y + 5, CS, CS);
            if (v === 2) {
              const sg = g.createLinearGradient(x, y, x + CS, y + CS); sg.addColorStop(0, "#9aa0b4"); sg.addColorStop(1, "#4a4e5e");
              g.fillStyle = sg; g.fillRect(x, y, CS, CS); g.strokeStyle = "#2e3240"; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, CS - 2, CS - 2);
              g.fillStyle = "#c9cde4"; for (const [a, b] of [[5, 5], [CS - 5, 5], [5, CS - 5], [CS - 5, CS - 5]]) { g.beginPath(); g.arc(x + a, y + b, 1.6, 0, TAU); g.fill(); }
            } else {
              g.fillStyle = "#a8583a"; g.fillRect(x, y, CS, CS);
              g.strokeStyle = "#6a3220"; g.lineWidth = 1.5;
              for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x, y + k * 10); g.lineTo(x + CS, y + k * 10); g.stroke(); const o = k % 2 ? 7 : 15; g.beginPath(); g.moveTo(x + o, y + k * 10); g.lineTo(x + o, y + k * 10 + 10); g.stroke(); }
              if (bhp[r][c] < 3) { g.strokeStyle = "rgba(20,10,5,.7)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + 6, y + 4); g.lineTo(x + 14, y + 14); g.lineTo(x + 10, y + 24); if (bhp[r][c] < 2) { g.moveTo(x + 22, y + 6); g.lineTo(x + 16, y + 16); } g.stroke(); }
            }
          }
          for (const k of kits) { rr(g, k.x - 11, k.y - 9, 22, 18, 3); g.fillStyle = "#f1ecff"; g.fill(); g.fillStyle = "#e2493a"; g.fillRect(k.x - 2, k.y - 6, 4, 12); g.fillRect(k.x - 6, k.y - 2, 12, 4); }
          for (const t of tanks) drawTank(g, t);
          for (const s of shells) { glow(g, s.x, s.y, 12, s.team ? "rgba(255,90,60,.9)" : "rgba(120,230,255,.9)"); g.fillStyle = "#fff4d6"; g.beginPath(); g.arc(s.x, s.y, 3, 0, TAU); g.fill(); }
          if (mouseAim) { g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 1.5; g.beginPath(); g.arc(A.ptr.x, A.ptr.y, 9, 0, TAU); g.moveTo(A.ptr.x - 14, A.ptr.y); g.lineTo(A.ptr.x + 14, A.ptr.y); g.moveTo(A.ptr.x, A.ptr.y - 14); g.lineTo(A.ptr.x, A.ptr.y + 14); g.stroke(); }
        },
        post(g) {
          vignette(g, 0.4);
          rr(g, 14, H - 30, 180, 14, 7); g.fillStyle = "rgba(0,0,0,.55)"; g.fill();
          rr(g, 14, H - 30, 180 * Math.max(0, me.hp) / 100, 14, 7); g.fillStyle = me.hp < 35 ? "#ff4d6d" : "#7dffb0"; g.fill();
          txt(g, `Wave ${wave} · ${kills} kills`, W - 14, H - 22, 16, "#fff", { align: "right", stroke: "#2a1a0a", lw: 4 });
          if (bannerT > 0) { g.globalAlpha = clamp(bannerT, 0, 1); txt(g, `WAVE ${wave}`, W / 2, 150, 54, "#fff", { stroke: "#4a3a1a", lw: 8 }); g.globalAlpha = 1; }
        },
      });
      A.cv.addEventListener("pointermove", e => { if (e.pointerType === "mouse") mouseAim = true; });
      stat();
    },
  };

  // ---------- Mega Rampage ----------
  function kaiju(g, x, y, o) {
    const s = o.scale || 1, ph = o.ph || 0, t = o.t || 0, rage = o.rage || 0;
    g.save(); g.translate(x, y); g.scale((o.face || 1) * s, s);
    if (o.flash) g.globalAlpha = 0.85;
    const skin = "#2f5a52", skinD = "#173a34", belly = "#9ab88a";
    g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.ellipse(0, 2, 110, 14, 0, 0, TAU); g.fill();
    const sway = Math.sin(t * 2.2) * 10;
    taper(g, bez({ x: -40, y: -80 }, { x: -130, y: -40 + sway }, { x: -230, y: -12 - sway }, 16), 64, 8, skinD);
    const legA = Math.sin(ph) * 0.4 * (o.walk || 0);
    const leg = (ox, a, col) => {
      g.save(); g.translate(ox, -78); g.rotate(a);
      g.fillStyle = col; g.beginPath(); g.ellipse(0, 26, 26, 40, 0, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(4, 62, 18, 22, 0.2, 0, TAU); g.fill();
      g.fillStyle = "#e8dcc0"; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(10 + i * 8, 80); g.lineTo(18 + i * 8, 86); g.lineTo(12 + i * 8, 76); g.fill(); }
      g.restore();
    };
    leg(-18, -legA, skinD);
    const bg = g.createLinearGradient(-60, -220, 60, -40); bg.addColorStop(0, "#4a8a7a"); bg.addColorStop(0.5, skin); bg.addColorStop(1, skinD);
    g.fillStyle = bg; g.beginPath(); g.ellipse(0, -128, 62, 92, 0.12, 0, TAU); g.fill();
    g.fillStyle = belly; g.beginPath(); g.ellipse(22, -118, 28, 70, 0.18, 0, TAU); g.fill();
    g.strokeStyle = "rgba(60,80,50,.45)"; g.lineWidth = 2;
    for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(4, -170 + i * 18); g.quadraticCurveTo(24, -164 + i * 18, 44, -172 + i * 18); g.stroke(); }
    // dorsal plates
    for (let i = 0; i < 7; i++) {
      const px = -40 - i * 6 + i * i * 0.3, py = -200 + i * 22, sz = 26 - i * 2;
      g.fillStyle = rage > 0.3 ? mix("#a8c8e0", "#5fe0ff", rage) : "#a8c8d0";
      g.beginPath(); g.moveTo(px + 8, py + 6); g.lineTo(px - sz, py - sz * 0.4); g.lineTo(px - 2, py + 16); g.closePath(); g.fill();
      if (rage > 0.3) glow(g, px - sz * 0.4, py, sz * 1.4, "rgba(95,224,255,.8)", rage * (0.6 + Math.sin(t * 10 + i) * 0.2));
    }
    leg(18, legA, skin);
    // arm
    const swing = o.swipe ? Math.sin(Math.min(1, o.swipe) * Math.PI) * 1.6 - 0.4 : Math.sin(t * 2) * 0.1;
    g.save(); g.translate(38, -156); g.rotate(-0.4 + swing);
    g.fillStyle = skin; g.beginPath(); g.ellipse(14, 4, 22, 11, 0.5, 0, TAU); g.fill();
    g.fillStyle = "#e8dcc0"; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(30, -2 + i * 7); g.lineTo(44, -6 + i * 9); g.lineTo(32, 4 + i * 7); g.fill(); }
    g.restore();
    if (o.swipe) { g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.5 * Math.sin(o.swipe * Math.PI); g.strokeStyle = "#fff"; g.lineWidth = 6; g.beginPath(); g.arc(40, -150, 110, -1.2, 0.9); g.stroke(); g.restore(); }
    // head
    const jaw = o.jaw || 0;
    g.save(); g.translate(48, -214);
    g.fillStyle = skin; g.beginPath(); g.moveTo(-26, 10); g.quadraticCurveTo(-24, -26, 10, -24); g.quadraticCurveTo(46, -20, 62, -2); g.lineTo(60, 6); g.lineTo(-8, 14); g.closePath(); g.fill();
    g.save(); g.translate(-4, 10); g.rotate(jaw * 0.55);
    g.fillStyle = skinD; g.beginPath(); g.moveTo(-14, 0); g.lineTo(58, -2); g.quadraticCurveTo(52, 16, 0, 18); g.closePath(); g.fill();
    g.fillStyle = "#f4ecd8"; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(8 + i * 8, -2); g.lineTo(12 + i * 8, -9); g.lineTo(16 + i * 8, -2); g.fill(); }
    g.restore();
    if (jaw > 0.2) { g.fillStyle = "#5a1020"; g.beginPath(); g.moveTo(-4, 8); g.lineTo(56, 2); g.lineTo(50, 14); g.closePath(); g.fill(); }
    g.fillStyle = "#f4ecd8"; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(10 + i * 8, 4); g.lineTo(14 + i * 8, 11); g.lineTo(18 + i * 8, 4); g.fill(); }
    g.fillStyle = "#ffd36b"; g.beginPath(); g.ellipse(18, -10, 6, 4, -0.2, 0, TAU); g.fill();
    g.fillStyle = "#1b1030"; g.fillRect(17, -13, 2.5, 7);
    g.restore();
    glow(g, 66, -224, 18, "rgba(255,200,80,.9)");
    g.restore();
  }
  GAMES["mega-rampage"] = {
    best: "high", unit: "$M",
    run(ctx) {
      const GY = 404;
      const M = { x: 300, y: GY, vy: 0, face: 1, hp: 100, rage: 0, ph: 0, swipe: 0, air: false, jaw: 0, roar: 1.4, walk: 0 };
      let cam = 0, blds = [], nextBX = 520, tanks = [], helis = [], jets = [], shells = [], missiles = [], bombs = [], dmg = 0, tankT = 3, heliT = 8, jetT = 25, mouseAim = false, breath = false, sky, city;
      const stat = () => ctx.status(`❤ ${Math.max(0, Math.ceil(M.hp))} · $${dmg.toFixed(1)}M damage`);
      const BCOL = ["#5a6a8a", "#7a6a5a", "#4a5a6a", "#8a7a8a", "#5a7a7a", "#6a5a7a"];
      function gen() { while (nextBX < cam + W + 500) { const w = rand(80, 150), h = rand(140, 250) + Math.min(80, nextBX / 60); blds.push({ x: nextBX, w, h, hp: h / 7, max: h / 7, col: pick(BCOL), seed: rand(1, 999), dead: 0, shake: 0, roof: rand(0, 2) }); nextBX += w + rand(8, 40); } }
      gen();
      const sx = wx => wx - cam;
      function hurtB(b, d) {
        if (b.dead) return;
        b.hp -= d; b.shake = 0.25; M.rage = Math.min(1, M.rage + d * 0.004);
        if (b.hp <= 0) {
          b.dead = 0.001; const v = b.w * b.h * 0.0009; dmg += v; stat(); A.shake(10);
          A.say(`+$${v.toFixed(1)}M`, sx(b.x + b.w / 2), GY - b.h - 20, "#ffd36b", 20);
          for (let i = 0; i < 14; i++) A.parts.push({ x: sx(b.x + rnd(0, b.w)), y: GY - rnd(0, b.h), vx: rnd(-80, 80), vy: rnd(-200, 0), r: rnd(3, 7), color: b.col, life: 1.2, max: 1.2, g: 600 });
        }
      }
      function hurtM(d) { if (M.hp <= 0) return; M.hp -= d; M.flash = 0.15; stat(); A.shake(4); if (M.hp <= 0) { A.say("DEFEATED", W / 2, 140, "#ff4d6d", 40); A.end(Math.round(dmg * 10) / 10, `You caused $${dmg.toFixed(1)}M of damage before the army brought you down.`); } }
      function blast(wx, wy, big) { const X = sx(wx); A.sparks(X, wy, "#ffd36b", big ? 26 : 10, big ? 320 : 200, { g: 0 }); A.sparks(X, wy, "#ff7a1a", big ? 16 : 6, 240, { g: 0 }); for (let i = 0; i < (big ? 6 : 2); i++) A.parts.push({ x: X, y: wy, vx: rnd(-30, 30), vy: rnd(-60, -10), r: rnd(6, 12), color: "rgba(60,55,50,.5)", life: 1, max: 1, g: -20, grow: 2 }); }
      const killUnit = (u, pts) => { u.dead = true; dmg += pts; stat(); blast(u.x, u.y, true); M.rage = Math.min(1, M.rage + 0.08); };
      const A = arcade(ctx, {
        title: "Mega Rampage",
        help: ["You're a giant monster! Walk with ◀ ▶. Space swipes your claws. ▲ jumps for a ground-shaking stomp.", "Hold X to fire your energy breath. It uses rage, which you build by smashing things.", "Tanks, helicopters and jets will fight back. Cause as much damage as you can!"],
        buttons: [["left", "◀"], ["right", "▶"], ["up", "Stomp"], ["action", "Swipe"], ["b1", "Breath"]],
        start() { A.shake(14); A.say("ROOOAAAR!", W / 2, 130, "#ffd36b", 40); },
        update(dt) {
          __t = A.t;
          M.roar = Math.max(0, M.roar - dt); M.flash = Math.max(0, (M.flash || 0) - dt);
          const dir = (A.held.has("right") ? 1 : 0) - (A.held.has("left") ? 1 : 0);
          if (dir) M.face = dir;
          M.walk = dir ? 1 : 0;
          if (!M.air) { M.x = Math.max(120, M.x + dir * 130 * dt); if (dir) { M.ph += dt * 5; if (Math.abs(Math.sin(M.ph)) < 0.06) A.shake(3); } }
          else M.x = Math.max(120, M.x + dir * 160 * dt);
          if (A.hit.has("up") && !M.air) { M.vy = -520; M.air = true; }
          if (M.air) { M.vy += 1300 * dt; M.y += M.vy * dt; if (M.y >= GY) { M.y = GY; M.air = false; A.shake(18); A.hitstop(0.06);
            A.sparks(sx(M.x), GY, "#c9b8a0", 30, 300, { dir: -Math.PI / 2, spread: 1.4, add: false });
            for (const b of blds) if (Math.abs(b.x + b.w / 2 - M.x) < 190) hurtB(b, 7);
            for (const t of tanks) if (!t.dead && Math.abs(t.x - M.x) < 230) killUnit(t, 0.8); } }
          if (A.hit.has("action") && M.swipe <= 0) M.swipe = 0.001;
          if (M.swipe > 0) {
            const before = M.swipe; M.swipe += dt / 0.38;
            if (before < 0.35 && M.swipe >= 0.35) {
              const x0 = M.x + M.face * 30, x1 = M.x + M.face * 190, lo = Math.min(x0, x1), hi = Math.max(x0, x1);
              let hitAny = false;
              for (const b of blds) if (!b.dead && b.x < hi && b.x + b.w > lo) { hurtB(b, 6); hitAny = true; }
              for (const u of [...tanks, ...helis]) if (!u.dead && u.x > lo && u.x < hi && u.y > GY - 300) { killUnit(u, 1.2); hitAny = true; }
              if (hitAny) { A.hitstop(0.05); A.shake(8); }
            }
            if (M.swipe >= 1) M.swipe = 0;
          }
          breath = A.held.has("b1") && M.rage > 0.02;
          M.jaw += ((breath || M.roar > 0 || M.swipe > 0 ? 1 : 0) - M.jaw) * Math.min(1, dt * 10);
          const mouth = { x: M.x + M.face * 110, y: M.y - 205 };
          let ba = M.face > 0 ? 0.15 : Math.PI - 0.15;
          if (mouseAim) ba = Math.atan2(A.ptr.y - mouth.y, A.ptr.x + cam - mouth.x);
          else { const h = helis.filter(u => !u.dead && (u.x - M.x) * M.face > 0 && Math.abs(u.x - M.x) < 520).sort((a, b) => Math.abs(a.x - M.x) - Math.abs(b.x - M.x))[0]; if (h) ba = Math.atan2(h.y - mouth.y, h.x - mouth.x); }
          M.beam = breath ? { x: mouth.x, y: mouth.y, a: ba } : null;
          if (breath) {
            M.rage = Math.max(0, M.rage - 0.3 * dt); A.shake(3);
            for (let d = 30; d < 560; d += 20) {
              const px = mouth.x + Math.cos(ba) * d, py = mouth.y + Math.sin(ba) * d;
              for (const b of blds) if (!b.dead && px > b.x && px < b.x + b.w && py > GY - b.h) hurtB(b, 12 * dt);
              for (const u of [...tanks, ...helis, ...jets]) if (!u.dead && Math.hypot(u.x - px, u.y - py) < 30) killUnit(u, 1.5);
              for (const ms of missiles) if (Math.hypot(ms.x - px, ms.y - py) < 24) ms.dead = true;
            }
          }
          for (const b of blds) { if (b.dead) b.dead += dt; b.shake = Math.max(0, b.shake - dt); }
          for (const b of blds) if (!b.dead && !M.air && Math.abs(b.x + b.w / 2 - M.x) < b.w / 2 + 30 && b.h < 170) hurtB(b, 10 * dt);
          blds = blds.filter(b => (!b.dead || b.dead < 1.6) && b.x + b.w > cam - 300);
          cam += (M.x - 320 - cam) * Math.min(1, dt * 3); cam = Math.max(0, cam);
          gen();
          tankT -= dt; heliT -= dt; jetT -= dt;
          const lvl = Math.min(3, A.t / 60);
          if (tankT <= 0) { const side = Math.random() < 0.7 ? 1 : -1; tanks.push({ x: side > 0 ? cam + W + 40 : cam - 40, y: GY - 6, dir: -side, fireT: rnd(1, 2), dead: false, tread: 0 }); tankT = Math.max(2, 5 - lvl); }
          if (heliT <= 0) { const side = Math.random() < 0.6 ? 1 : -1; helis.push({ x: side > 0 ? cam + W + 60 : cam - 60, y: rnd(110, 210), vx: 0, fireT: 2, dead: false, t: 0 }); heliT = Math.max(4, 10 - lvl * 2); }
          if (jetT <= 0) { const side = pick([-1, 1]); jets.push({ x: side > 0 ? cam - 100 : cam + W + 100, y: 70, vx: side * 520, dropped: 0, dead: false }); jetT = rnd(18, 26) - lvl * 3; A.say("✈ AIR STRIKE!", W / 2, 90, "#ff8fa3"); }
          for (const t of tanks) {
            if (t.dead) continue;
            const dx = M.x - t.x, d = Math.abs(dx);
            t.dir = Math.sign(dx);
            if (d > 300) { t.x += t.dir * 70 * dt; t.tread += dt * 70; }
            else if (d < 200) { t.x -= t.dir * 50 * dt; t.tread -= dt * 50; }
            t.fireT -= dt;
            if (t.fireT <= 0 && d < 520) { t.fireT = rnd(2, 3); const vy = -360, tt = 2 * 360 / 700 * 0.75, vx = (M.x - t.x) / Math.max(0.6, tt * 1.3); shells.push({ x: t.x + t.dir * 20, y: t.y - 14, vx, vy, dead: false }); }
            if (!M.air && d < 60) killUnit(t, 0.8);
          }
          for (const h of helis) {
            if (h.dead) continue;
            h.t += dt; const want = M.x + (h.x > M.x ? 260 : -260);
            h.x += clamp(want - h.x, -110 * dt, 110 * dt); h.y += Math.sin(h.t * 2) * 20 * dt;
            h.fireT -= dt;
            if (h.fireT <= 0) { h.fireT = rnd(2.2, 3.2); const a = Math.atan2(M.y - 180 - h.y, M.x - h.x); missiles.push({ x: h.x, y: h.y + 10, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300, dead: false }); }
          }
          for (const j of jets) { j.x += j.vx * dt; if (!j.dropped && Math.abs(j.x - M.x) < 40) { j.dropped = 1; for (let i = 0; i < 4; i++) bombs.push({ x: j.x + i * Math.sign(j.vx) * 24, y: j.y, vy: 60 + i * 20, vx: j.vx * 0.3, dead: false }); } if (Math.abs(j.x - cam - W / 2) > W) j.dead = true; }
          const body = () => ({ x: M.x, y: M.y - 130 });
          for (const s of shells) { s.vy += 700 * dt; s.x += s.vx * dt; s.y += s.vy * dt; const b = body(); if (Math.abs(s.x - b.x) < 60 && Math.abs(s.y - b.y) < 110) { s.dead = true; hurtM(3); blast(s.x, s.y, false); } if (s.y > GY) { s.dead = true; blast(s.x, GY - 4, false); } }
          for (const ms of missiles) { ms.x += ms.vx * dt; ms.y += ms.vy * dt; const b = body(); if (Math.abs(ms.x - b.x) < 60 && Math.abs(ms.y - b.y) < 120) { ms.dead = true; hurtM(4); blast(ms.x, ms.y, false); } if (Math.random() < 0.5) A.parts.push({ x: sx(ms.x), y: ms.y, vx: 0, vy: 0, r: 3, color: "rgba(200,200,200,.5)", life: 0.5, max: 0.5, g: 0, grow: 1.5 }); if (ms.y > GY || Math.abs(ms.x - M.x) > 900) ms.dead = true; }
          for (const bo of bombs) { bo.vy += 600 * dt; bo.x += bo.vx * dt; bo.y += bo.vy * dt; const b = body(); if (Math.abs(bo.x - b.x) < 70 && Math.abs(bo.y - b.y) < 120) { bo.dead = true; hurtM(6); blast(bo.x, bo.y, true); } if (bo.y > GY) { bo.dead = true; blast(bo.x, GY - 4, true); } }
          tanks = tanks.filter(u => !u.dead); helis = helis.filter(u => !u.dead); jets = jets.filter(u => !u.dead);
          shells = shells.filter(u => !u.dead); missiles = missiles.filter(u => !u.dead); bombs = bombs.filter(u => !u.dead);
          M.rage = Math.min(1, M.rage + 0.012 * dt);
        },
        draw(g) {
          __t = A.t;
          if (!sky) {
            sky = layer(A.dpr, W, H, x => {
              const sk = x.createLinearGradient(0, 0, 0, H); sk.addColorStop(0, "#2a1a4a"); sk.addColorStop(0.5, "#b8424a"); sk.addColorStop(0.85, "#ffb070"); sk.addColorStop(1, "#ffd0a0");
              x.fillStyle = sk; x.fillRect(0, 0, W, H);
              const sn = x.createRadialGradient(600, 330, 0, 600, 330, 220); sn.addColorStop(0, "rgba(255,230,180,.95)"); sn.addColorStop(0.15, "rgba(255,170,100,.5)"); sn.addColorStop(1, "rgba(0,0,0,0)");
              x.fillStyle = sn; x.fillRect(0, 0, W, H);
            });
            city = layer(A.dpr, W * 2, 220, x => {
              for (let i = 0; i < 60; i++) { const bx = i * 28, bh = 60 + (i * 53) % 150, bw = 22 + (i % 4) * 6; x.fillStyle = i % 2 ? "#3a2a4a" : "#4a3254"; x.fillRect(bx, 220 - bh, bw, bh); for (let wy = 226 - bh; wy < 214; wy += 10) for (let wx = bx + 3; wx < bx + bw - 3; wx += 7) if ((wx + wy * 3 + i) % 4 === 0) { x.fillStyle = "rgba(255,210,140,.7)"; x.fillRect(wx, wy, 3, 4); } }
            });
          }
          g.drawImage(sky, 0, 0, W, H);
          const co = -((cam * 0.3) % (W * 2));
          g.drawImage(city, co, GY - 230, W * 2, 220); g.drawImage(city, co + W * 2, GY - 230, W * 2, 220);
          g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.12;
          for (let i = 0; i < 3; i++) { const bx = ((i * 300 - cam * 0.5) % 900 + 900) % 900, a = -1.6 + Math.sin(A.t * 0.6 + i * 2) * 0.4; g.fillStyle = "#fff6d0"; g.beginPath(); g.moveTo(bx, GY); g.lineTo(bx + Math.cos(a - 0.06) * 600, GY + Math.sin(a - 0.06) * 600); g.lineTo(bx + Math.cos(a + 0.06) * 600, GY + Math.sin(a + 0.06) * 600); g.fill(); }
          g.restore();
          for (const b of blds) {
            const X = sx(b.x) + (b.shake > 0 ? rnd(-3, 3) : 0), k = b.dead ? Math.max(0, 1 - b.dead / 1.4) : 1, h = b.h * k;
            if (X > W + 20 || X + b.w < -20) continue;
            const bgr = g.createLinearGradient(X, 0, X + b.w, 0); bgr.addColorStop(0, light(b.col, 0.15)); bgr.addColorStop(1, dark(b.col, 0.35));
            g.fillStyle = bgr; g.fillRect(X, GY - h, b.w, h);
            for (let wy = GY - h + 12; wy < GY - 14; wy += 18) for (let wx = X + 8; wx < X + b.w - 12; wx += 16) {
              const on = ((wx - X) * 7 + wy * 3 + b.seed) % 5 < 2; g.fillStyle = on ? "rgba(255,220,150,.85)" : "rgba(20,20,40,.55)"; g.fillRect(wx, wy, 8, 10);
            }
            if (!b.dead) {
              g.fillStyle = dark(b.col, 0.4); g.fillRect(X - 3, GY - h - 6, b.w + 6, 6);
              if (b.roof === 1) { g.fillStyle = "#5a4a3a"; g.fillRect(X + b.w * 0.6, GY - h - 26, 18, 20); g.fillRect(X + b.w * 0.6 + 2, GY - h - 6, 3, 6); }
              if (b.roof === 2) { seg(g, X + b.w / 2, GY - h - 6, X + b.w / 2, GY - h - 40, 2, "#2a2a34"); glow(g, X + b.w / 2, GY - h - 40, 8, "rgba(255,60,60,1)", Math.sin(A.t * 4) > 0 ? 1 : 0.2); }
              if (b.hp < b.max * 0.6) { g.strokeStyle = "rgba(20,10,10,.7)"; g.lineWidth = 2; g.beginPath(); g.moveTo(X + b.w * 0.3, GY - h); g.lineTo(X + b.w * 0.45, GY - h * 0.7); g.lineTo(X + b.w * 0.35, GY - h * 0.5); g.stroke(); }
              if (b.hp < b.max * 0.3) { glow(g, X + b.w * 0.5, GY - h * 0.6, 40, "rgba(255,120,40,.7)", 0.6 + Math.random() * 0.3); }
            } else if (Math.random() < 0.6) A.parts.push({ x: X + rnd(0, b.w), y: GY - h, vx: rnd(-20, 20), vy: rnd(-40, -10), r: rnd(8, 14), color: "rgba(150,130,110,.4)", life: 1, max: 1, g: -10, grow: 2 });
          }
          g.fillStyle = "#3a3440"; g.fillRect(0, GY, W, H - GY);
          g.fillStyle = "#ffd36b"; for (let x = -((cam) % 80); x < W; x += 80) g.fillRect(x, GY + 22, 40, 4);
          for (const t of tanks) {
            const X = sx(t.x); g.save(); g.translate(X, t.y); g.scale(t.dir, 1);
            g.fillStyle = "#1e1e22"; rr(g, -22, -6, 44, 12, 5); g.fill();
            g.fillStyle = "#5a6a3a"; rr(g, -18, -16, 36, 11, 3); g.fill();
            g.fillStyle = "#4a5a2a"; g.beginPath(); g.arc(-2, -18, 8, Math.PI, 0); g.fill();
            g.fillStyle = "#2a2a30"; g.save(); g.translate(2, -20); g.rotate(-0.35); g.fillRect(0, -2, 24, 4); g.restore();
            g.restore();
          }
          for (const h of helis) {
            const X = sx(h.x), f = h.x > M.x ? -1 : 1;
            g.save(); g.translate(X, h.y); g.scale(f, 1);
            g.fillStyle = "#3a4a3a"; g.beginPath(); g.ellipse(0, 0, 24, 11, 0, 0, TAU); g.fill();
            g.fillRect(-44, -3, 26, 5); g.fillRect(-46, -10, 4, 12);
            g.fillStyle = "#9be6ff"; g.beginPath(); g.ellipse(12, -2, 9, 6, 0, 0, TAU); g.fill();
            g.strokeStyle = "#1a1a20"; g.lineWidth = 3; const r = Math.sin(A.t * 50) * 34; g.beginPath(); g.moveTo(-r, -14); g.lineTo(r, -14); g.stroke(); seg(g, 0, -11, 0, -14, 3, "#1a1a20");
            seg(g, -10, 12, 14, 12, 2, "#1a1a20");
            g.restore();
          }
          for (const j of jets) { const X = sx(j.x), f = Math.sign(j.vx); g.save(); g.translate(X, j.y); g.scale(f, 1); g.fillStyle = "#7a7f9a"; g.beginPath(); g.moveTo(30, 0); g.lineTo(-20, -6); g.lineTo(-30, -14); g.lineTo(-26, 0); g.lineTo(-30, 8); g.lineTo(-20, 6); g.closePath(); g.fill(); g.fillStyle = "#4a4f6a"; g.beginPath(); g.moveTo(4, 0); g.lineTo(-14, -20); g.lineTo(-8, 0); g.fill(); glow(g, -32, 0, 16, "rgba(255,160,80,.9)"); g.restore(); }
          kaiju(g, sx(M.x), M.y, { face: M.face, ph: M.ph, walk: M.walk, t: A.t, rage: M.rage, swipe: M.swipe, jaw: M.jaw, flash: M.flash > 0 });
          if (M.beam) {
            const bx = sx(M.beam.x), by = M.beam.y, ex = bx + Math.cos(M.beam.a) * 560, ey = by + Math.sin(M.beam.a) * 560;
            g.save(); g.lineCap = "round";
            g.strokeStyle = "rgba(40,120,200,.6)"; g.lineWidth = 34; g.beginPath(); g.moveTo(bx, by); g.lineTo(ex, ey); g.stroke();
            g.strokeStyle = "#5fe0ff"; g.lineWidth = 20; g.stroke();
            g.strokeStyle = "#ffffff"; g.lineWidth = 8; g.stroke();
            g.restore(); glow(g, bx, by, 60, "rgba(95,224,255,.9)"); glow(g, ex, ey, 70, "rgba(95,224,255,.8)");
          }
          for (const s of shells) { g.fillStyle = "#ffd36b"; g.beginPath(); g.arc(sx(s.x), s.y, 4, 0, TAU); g.fill(); }
          for (const ms of missiles) { g.save(); g.translate(sx(ms.x), ms.y); g.rotate(Math.atan2(ms.vy, ms.vx)); g.fillStyle = "#e8e8f0"; g.fillRect(-8, -2, 16, 4); g.fillStyle = "#e2493a"; g.fillRect(6, -2, 4, 4); g.restore(); glow(g, sx(ms.x) - Math.cos(Math.atan2(ms.vy, ms.vx)) * 10, ms.y - Math.sin(Math.atan2(ms.vy, ms.vx)) * 10, 10, "rgba(255,170,80,.9)"); }
          for (const bo of bombs) { g.fillStyle = "#2a2a30"; g.beginPath(); g.ellipse(sx(bo.x), bo.y, 4, 7, 0, 0, TAU); g.fill(); }
          if (mouseAim) { g.strokeStyle = "rgba(255,255,255,.6)"; g.lineWidth = 1.5; g.beginPath(); g.arc(A.ptr.x, A.ptr.y, 8, 0, TAU); g.stroke(); }
        },
        post(g) {
          vignette(g, 0.45);
          rr(g, 16, 16, 220, 14, 7); g.fillStyle = "rgba(0,0,0,.55)"; g.fill();
          rr(g, 16, 16, 220 * Math.max(0, M.hp) / 100, 14, 7); g.fillStyle = "#7dffb0"; g.fill();
          rr(g, 16, 36, 220, 8, 4); g.fillStyle = "rgba(0,0,0,.55)"; g.fill();
          rr(g, 16, 36, 220 * M.rage, 8, 4); g.fillStyle = "#5fe0ff"; g.fill();
          txt(g, "RAGE", 244, 40, 12, "#9be6ff", { align: "left", font: BODY });
          txt(g, `$${dmg.toFixed(1)}M`, W - 16, 28, 26, "#ffd36b", { align: "right", stroke: "#2a1a2a", lw: 5 });
          txt(g, "damage", W - 16, 52, 12, "#fff", { align: "right", font: BODY });
        },
      });
      A.cv.addEventListener("pointermove", e => { if (e.pointerType === "mouse") mouseAim = true; });
      stat();
    },
  };

  // ---------- Street Shred ----------
  function skater(g, x, y, o) {
    const crouch = o.crouch || 0, flip = o.flip || 0, spin = o.spin || 0;
    g.save(); g.translate(x, y);
    if (o.tumble) g.rotate(o.tumble);
    g.fillStyle = "rgba(0,0,0,.3)"; if (!o.air) { g.beginPath(); g.ellipse(0, 2, 34, 5, 0, 0, TAU); g.fill(); }
    // board
    g.save(); g.translate(0, -6 - (o.boardLift || 0)); g.scale(Math.cos(spin) || 0.05, Math.cos(flip) || 0.08);
    g.fillStyle = "#1a1a20"; rr(g, -34, -3, 68, 6, 3); g.fill();
    g.fillStyle = Math.cos(flip) < 0 ? "#e2493a" : "#2a2a34"; rr(g, -34, -3, 68, 3, 2); g.fill();
    g.fillStyle = "#c9cde4"; g.fillRect(-24, 3, 8, 2); g.fillRect(16, 3, 8, 2);
    g.fillStyle = "#ffd36b"; g.beginPath(); g.arc(-20, 7, 4.5, 0, TAU); g.arc(20, 7, 4.5, 0, TAU); g.fill();
    g.restore();
    const hipY = -46 + crouch * 14, kn = 0.5 + crouch * 0.6;
    const leg = (fx, col) => { const kx = fx * 0.6 + 6, ky = (hipY - 10) / 2 - 2 + crouch * 6; seg(g, fx * 0.25, hipY, kx + fx * 0.2, ky, 8, col); seg(g, kx + fx * 0.2, ky, fx, -12 - (o.boardLift || 0), 7, col); g.fillStyle = "#f1ecff"; rr(g, fx - 7, -16 - (o.boardLift || 0), 15, 6, 3); g.fill(); g.fillStyle = "#e2493a"; g.fillRect(fx - 7, -12 - (o.boardLift || 0), 15, 2); };
    leg(-16, "#2a3a6a"); leg(16, "#34467a");
    // torso (hoodie)
    const lean = (o.lean || 0) + crouch * 0.25;
    g.save(); g.translate(0, hipY); g.rotate(lean);
    const hg = g.createLinearGradient(-12, -38, 12, 0); hg.addColorStop(0, "#ff7ad6"); hg.addColorStop(1, "#a3166c");
    g.fillStyle = hg; g.beginPath(); g.moveTo(-12, 2); g.lineTo(-13, -30); g.quadraticCurveTo(0, -40, 13, -30); g.lineTo(12, 2); g.closePath(); g.fill();
    g.fillStyle = "rgba(0,0,0,.15)"; g.fillRect(-8, -12, 16, 8);
    const arm = (side, a) => { const sx2 = side * 11, sy = -28; const ex = sx2 + Math.cos(a) * 15, ey = sy + Math.sin(a) * 15; seg(g, sx2, sy, ex, ey, 7, "#c21a6a"); seg(g, ex, ey, ex + Math.cos(a + side * 0.4) * 13, ey + Math.sin(a + side * 0.4) * 13, 6, "#d8a888"); };
    if (o.grab) { arm(-1, Math.PI * 0.75); arm(1, Math.PI * 0.45); }
    else { arm(-1, Math.PI * 0.85 + Math.sin(o.t * 3) * 0.1); arm(1, -0.2 + Math.sin(o.t * 3 + 1) * 0.1); }
    // head
    g.fillStyle = "#d8a888"; g.beginPath(); g.arc(1, -46, 10, 0, TAU); g.fill();
    g.fillStyle = "#1a1a24"; g.beginPath(); g.arc(-1, -49, 10, Math.PI * 1.05, Math.PI * 1.95); g.fill(); g.fillRect(-14, -50, 8, 3);
    g.fillStyle = "#2a1a12"; g.fillRect(5, -48, 2.5, 3);
    g.restore();
    g.restore();
  }
  GAMES["street-shred"] = {
    best: "high", unit: "points",
    run(ctx) {
      const GY = 382, PX = 230;
      const S = { y: GY, vy: 0, ground: true, grind: null, trick: null, done: [], lives: 3, bail: 0, tumble: 0, land: 0 };
      let feats = [], lastX = 700, dist = 0, speed = 300, score = 0, combo = 0, bg, wall, msg = "", msgT = 0;
      const stat = () => ctx.status(`${hearts(S.lives)} · ${score} points`);
      const TRICKS = { left: ["Kickflip", 0.42, 100], right: ["Heelflip", 0.42, 100], down: ["Indy Grab", 0.5, 150], b1: ["360 Shove-it", 0.55, 200] };
      function gen() {
        while (lastX < dist + W + 700) {
          const r = Math.random(), x = lastX + rnd(320, 540);
          if (r < 0.28) feats.push({ k: "rail", x, len: rnd(200, 360), y: GY - 46 });
          else if (r < 0.48) feats.push({ k: "kicker", x, w: 90, h: 42 });
          else if (r < 0.64) feats.push({ k: "gap", x, w: rnd(90, 150) });
          else if (r < 0.82) feats.push({ k: "cone", x, w: 22, h: 30 });
          else feats.push({ k: "box", x, w: 80, h: 34 });
          const f = feats[feats.length - 1]; lastX = x + (f.len || f.w);
        }
      }
      gen();
      const at = () => dist;
      function bail(why) {
        if (S.bail > 0) return;
        S.lives--; S.bail = 1.3; S.trick = null; S.done = []; combo = 0; S.grind = null; stat();
        A.shake(10); A.say(why, PX, S.y - 90, "#ff4d6d", 26);
        for (const f of feats) if (f.x + (f.len || f.w) > dist - 50 && f.x < dist + 260) f.cleared = true;
        if (S.lives <= 0) A.end(score, `You scored ${score} points before your last bail.`);
      }
      function landTricks() {
        if (!S.done.length) return;
        const pts = S.done.reduce((s, t) => s + t[1], 0) * S.done.length;
        combo++; const total = pts * Math.min(5, combo); score += total; stat();
        msg = `${S.done.map(t => t[0]).join(" + ")}  +${total}${combo > 1 ? `  x${Math.min(5, combo)}` : ""}`; msgT = 2;
        A.sparks(PX, GY - 30, "#ffd36b", 16, 220, { g: 300 });
        S.done = [];
      }
      const A = arcade(ctx, {
        title: "Street Shred",
        help: ["Jump (ollie) with Space or ▲. Land on rails to grind. Hit ramps for big air.", "In the air: ◀ kickflip, ▶ heelflip, ▼ grab, X 360 shove-it. Chain tricks for big combos!", "Land before a trick finishes and you bail. Jump the gaps, cones and boxes!"],
        buttons: [["left", "Kickflip"], ["down", "Grab"], ["b1", "360"], ["right", "Heelflip"], ["action", "Ollie"]],
        update(dt) {
          __t = A.t;
          msgT -= dt;
          if (S.bail > 0) { S.bail -= dt; S.tumble += dt * 9; S.y = GY; dist += speed * 0.3 * dt; if (S.bail <= 0) { S.tumble = 0; S.ground = true; S.vy = 0; } return; }
          speed = Math.min(560, 300 + dist * 0.006);
          const prevY = S.y;
          dist += speed * dt; gen();
          feats = feats.filter(f => f.x + (f.len || f.w) > dist - 400);
          if ((A.hit.has("action") || A.hit.has("up") || A.ptr.tap) && (S.ground || S.grind)) { S.vy = -600; if (S.grind) { landTricks(); S.grind = null; } S.ground = false; }
          if (!S.ground && !S.grind && !S.trick) for (const k of ["left", "right", "down", "b1"]) if (A.hit.has(k)) { const [n, d, p] = TRICKS[k]; S.trick = { k, n, d, p, t: 0 }; break; }
          if (S.trick) { S.trick.t += dt; if (S.trick.t >= S.trick.d) { S.done.push([S.trick.n, S.trick.p]); A.say(S.trick.n, PX + 40, S.y - 110, "#5fe0ff", 18); S.trick = null; } }
          if (S.grind) {
            const f = S.grind; S.y = f.y; score += Math.round(120 * dt * Math.max(1, combo)); if (Math.random() < 0.6) A.sparks(PX - 10, f.y - 2, "#ffd36b", 2, 160, { dir: Math.PI, spread: 0.6, g: 300 });
            if (at() > f.x + f.len) { S.grind = null; S.done.push(["Rail grind", 150]); }
          } else if (!S.ground) {
            S.vy += 1550 * dt; S.y += S.vy * dt;
            for (const f of feats) if (f.k === "rail" && at() > f.x && at() < f.x + f.len && S.vy > 0 && prevY <= f.y + 2 && S.y >= f.y) {
              if (S.trick) { bail("BAIL!"); return; }
              S.grind = f; S.y = f.y; S.vy = 0; A.shake(3);
            }
            const inGap = feats.some(f => f.k === "gap" && !f.cleared && at() > f.x + 6 && at() < f.x + f.w - 6);
            if (!S.grind && S.y >= GY && S.vy > 0 && !inGap) {
              S.y = GY; S.vy = 0; S.ground = true; S.land = 0.15;
              if (S.trick) { bail("BAIL!"); return; }
              landTricks(); A.shake(2);
            }
            if (S.y > H + 40) { bail("Into the gap!"); return; }
          } else {
            S.y = GY;
            const k = feats.find(f => f.k === "kicker" && at() > f.x && at() < f.x + f.w);
            if (k) { S.y = GY - k.h * (at() - k.x) / k.w; if (at() + speed * dt >= k.x + k.w) { S.ground = false; S.vy = -speed * 1.45; A.say("BIG AIR!", PX, S.y - 100, "#7dffb0", 20); } }
            if (feats.some(f => f.k === "gap" && !f.cleared && at() > f.x + 6 && at() < f.x + f.w - 6)) { S.ground = false; S.vy = 0; }
          }
          S.land = Math.max(0, S.land - dt);
          for (const f of feats) if ((f.k === "cone" || f.k === "box") && !f.cleared && at() > f.x - 4 && at() < f.x + f.w && S.y > GY - f.h + 6 && !S.grind) { f.cleared = true; bail(f.k === "cone" ? "Wiped out on a cone!" : "Slammed the box!"); return; }
        },
        draw(g) {
          __t = A.t;
          if (!bg) {
            bg = layer(A.dpr, W, H, x => {
              const sk = x.createLinearGradient(0, 0, 0, H); sk.addColorStop(0, "#3a2a7a"); sk.addColorStop(0.5, "#ff6a8a"); sk.addColorStop(0.8, "#ffc070"); sk.addColorStop(1, "#ffe0a0");
              x.fillStyle = sk; x.fillRect(0, 0, W, H);
              const sn = x.createRadialGradient(560, 250, 0, 560, 250, 150); sn.addColorStop(0, "rgba(255,245,200,1)"); sn.addColorStop(0.3, "rgba(255,220,140,.6)"); sn.addColorStop(1, "rgba(0,0,0,0)");
              x.fillStyle = sn; x.fillRect(0, 0, W, H);
            });
            wall = layer(A.dpr, W * 2, 170, x => {
              x.fillStyle = "#6a6a7a"; x.fillRect(0, 0, W * 2, 170);
              for (let i = 0; i < 28; i++) { const cx = (i * 61) % (W * 2), cy = 30 + (i * 37) % 110, r = 20 + (i * 13) % 40; x.fillStyle = ["#ff2fb3", "#19b3e0", "#ffd36b", "#7dffb0", "#b28dff", "#ff7a1a"][i % 6]; x.globalAlpha = 0.85; x.beginPath(); x.ellipse(cx, cy, r, r * 0.6, (i % 5) * 0.4, 0, TAU); x.fill(); x.globalAlpha = 1; x.strokeStyle = "#1a1a24"; x.lineWidth = 4; x.stroke(); }
              for (let i = 0; i < 14; i++) { x.strokeStyle = ["#fff", "#1a1a24"][i % 2]; x.lineWidth = 6; x.beginPath(); x.moveTo((i * 117) % (W * 2), 20 + (i * 23) % 120); x.bezierCurveTo((i * 117) % (W * 2) + 40, 0, (i * 117) % (W * 2) + 80, 160, (i * 117) % (W * 2) + 120, 60); x.stroke(); }
              x.fillStyle = "rgba(0,0,0,.25)"; x.fillRect(0, 0, W * 2, 10);
              for (let bx = 0; bx < W * 2; bx += 90) { x.fillStyle = "rgba(0,0,0,.12)"; x.fillRect(bx, 0, 2, 170); }
            });
          }
          g.drawImage(bg, 0, 0, W, H);
          g.fillStyle = "#4a2a5a";
          for (let i = 0; i < 9; i++) { const bx = ((i * 140 - dist * 0.1) % 1260 + 1260) % 1260 - 140, bh = 80 + (i * 47) % 120; g.fillRect(bx, GY - 170 - bh, 70, bh + 10); }
          for (let i = 0; i < 6; i++) {
            const px = ((i * 220 - dist * 0.3) % 1320 + 1320) % 1320 - 160, ph2 = 180 + (i % 3) * 30;
            g.strokeStyle = "#2a1a3a"; g.lineWidth = 7; g.beginPath(); g.moveTo(px, GY - 160); g.quadraticCurveTo(px + 10, GY - 160 - ph2 / 2, px - 6, GY - 160 - ph2); g.stroke();
            g.fillStyle = "#2a1a3a"; for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + (k - 2.5) * 0.5; g.beginPath(); g.ellipse(px - 6 + Math.cos(a) * 26, GY - 160 - ph2 + Math.sin(a) * 12 + 8, 30, 7, a, 0, TAU); g.fill(); }
          }
          const wo = -((dist * 0.6) % (W * 2));
          g.drawImage(wall, wo, GY - 170, W * 2, 170); g.drawImage(wall, wo + W * 2, GY - 170, W * 2, 170);
          const gg = g.createLinearGradient(0, GY, 0, H); gg.addColorStop(0, "#b8b4c0"); gg.addColorStop(1, "#7a7684");
          g.fillStyle = gg; g.fillRect(0, GY, W, H - GY);
          g.fillStyle = "rgba(0,0,0,.15)"; for (let x = -(dist % 120); x < W; x += 120) g.fillRect(x, GY, 2, H - GY);
          g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(0, GY, W, 2);
          for (const f of feats) {
            const X = f.x - dist + PX;
            if (X > W + 50 || X + (f.len || f.w) < -50) continue;
            if (f.k === "gap") {
              g.fillStyle = "#14121a"; g.fillRect(X, GY, f.w, H - GY);
              for (let i = 0; i < 2; i++) { const ex = i ? X + f.w - 8 : X; for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? "#ffd36b" : "#1a1a24"; g.fillRect(ex, GY + k * 8, 8, 8); } }
            } else if (f.k === "rail") {
              for (let px = X + 16; px < X + f.len; px += 80) { g.fillStyle = "#3a3a44"; g.fillRect(px, f.y, 5, GY - f.y); }
              const rg = g.createLinearGradient(0, f.y - 4, 0, f.y + 4); rg.addColorStop(0, "#ffffff"); rg.addColorStop(0.5, "#9aa0c8"); rg.addColorStop(1, "#4a4f6a");
              g.fillStyle = rg; rr(g, X, f.y - 4, f.len, 8, 4); g.fill();
            } else if (f.k === "kicker") {
              const kg = g.createLinearGradient(X, GY - f.h, X + f.w, GY); kg.addColorStop(0, "#d9a066"); kg.addColorStop(1, "#8a5526");
              g.fillStyle = kg; g.beginPath(); g.moveTo(X, GY); g.lineTo(X + f.w, GY - f.h); g.lineTo(X + f.w, GY); g.closePath(); g.fill();
              g.strokeStyle = "rgba(60,30,10,.4)"; g.lineWidth = 1.5; for (let k = 1; k < 5; k++) { g.beginPath(); g.moveTo(X + f.w * k / 5, GY - f.h * k / 5); g.lineTo(X + f.w * k / 5, GY); g.stroke(); }
              g.fillStyle = "#c9cde4"; g.fillRect(X + f.w - 3, GY - f.h, 3, f.h);
            } else if (f.k === "cone") {
              g.fillStyle = "#ff7a1a"; g.beginPath(); g.moveTo(X + 11, GY - f.h); g.lineTo(X + 22, GY); g.lineTo(X, GY); g.closePath(); g.fill();
              g.fillStyle = "#fff"; g.fillRect(X + 5, GY - 16, 12, 4); g.fillStyle = "#3a3a44"; g.fillRect(X - 3, GY - 3, 28, 3);
            } else {
              const bg2 = g.createLinearGradient(0, GY - f.h, 0, GY); bg2.addColorStop(0, "#9a96a6"); bg2.addColorStop(1, "#5a5664");
              g.fillStyle = bg2; g.fillRect(X, GY - f.h, f.w, f.h); g.fillStyle = "#c9cde4"; g.fillRect(X, GY - f.h, f.w, 3);
            }
          }
          if (speed > 420) { g.save(); g.globalAlpha = 0.25; g.strokeStyle = "#fff"; g.lineWidth = 2; for (let i = 0; i < 8; i++) { const y = rnd(40, GY); const x = rnd(0, W); g.beginPath(); g.moveTo(x, y); g.lineTo(x - 60, y); g.stroke(); } g.restore(); }
          const tr = S.trick, p = tr ? tr.t / tr.d : 0;
          skater(g, PX, S.y, { t: A.t, air: !S.ground && !S.grind, crouch: S.bail > 0 ? 0 : S.grind ? 0.5 : S.land > 0 ? 1 : !S.ground ? 0.7 : 0.25, flip: tr && (tr.k === "left" || tr.k === "right") ? p * TAU * (tr.k === "left" ? 1 : -1) : 0, spin: tr && tr.k === "b1" ? p * TAU : 0, grab: tr && tr.k === "down", boardLift: tr ? Math.sin(p * Math.PI) * 10 : 0, lean: S.grind ? -0.1 : 0, tumble: S.bail > 0 ? S.tumble : 0 });
        },
        post(g) {
          vignette(g, 0.35);
          txt(g, `${score}`, W - 18, 30, 30, "#fff", { align: "right", stroke: "#3a2a7a", lw: 6 });
          if (combo > 1) txt(g, `COMBO x${Math.min(5, combo)}`, W - 18, 60, 18, "#ffd36b", { align: "right", stroke: "#3a2a7a", lw: 5 });
          txt(g, "❤️".repeat(Math.max(0, S.lives)), 16, 26, 18, "#fff", { align: "left", font: EMO });
          if (msgT > 0) { g.globalAlpha = clamp(msgT, 0, 1); txt(g, msg, W / 2, 110, 22, "#ffffff", { stroke: "#a3166c", lw: 6 }); g.globalAlpha = 1; }
          if (S.done.length && !S.ground) txt(g, S.done.map(t => t[0]).join(" + "), W / 2, 150, 16, "#5fe0ff", { stroke: "#1a1a3a", lw: 4 });
        },
      });
      stat();
    },
  };

  // ---------- Iron Vanguard ----------
  GAMES["iron-vanguard"] = {
    best: "high", unit: "points",
    run(ctx) {
      const GY = 386, LEVEL = 3400, ARENA = LEVEL - 160;
      const PAL = { armor: "#3a6a7a", trim: "#ffd36b", cape: "#b8322a", visor: "#5fe0ff", cloth: "#1a2a34", blade: "#9be6ff", plume: "#5fe0ff" };
      const EPAL = { armor: "#5a4a4a", trim: "#8a7a6a", cape: null, visor: "#ff3b3b", cloth: "#2a1a1a", blade: "#ff8a8a" };
      const plats = [{ x: 520, y: 300, w: 160 }, { x: 860, y: 260, w: 140 }, { x: 1250, y: 300, w: 200 }, { x: 1650, y: 250, w: 160 }, { x: 2050, y: 300, w: 180 }, { x: 2450, y: 270, w: 160 }, { x: 2800, y: 300, w: 200 }];
      const P = { x: 80, y: GY, vx: 0, vy: 0, face: 1, hp: 100, air: false, fireT: 0, ph: 0, inv: 0, aim: 0, muzzle: 0, gren: 3 };
      const SPAWNS = [[400, "soldier"], [700, "drone"], [900, "soldier"], [1150, "turret", 300], [1300, "soldier"], [1500, "drone"], [1600, "drone"], [1750, "soldier"], [1900, "soldier"], [2000, "turret", 300], [2300, "drone"], [2400, "soldier"], [2550, "soldier"], [2700, "drone"], [2900, "soldier"], [3000, "turret"]];
      let foes = [], bullets = [], ebul = [], grenades = [], meds = [], cam = 0, score = 0, spawnI = 0, boss = null, bossDone = false, mouseAim = false, bg, mid, smoke = [];
      const stat = () => ctx.status(`❤ ${Math.max(0, Math.ceil(P.hp))} · ${score} points${boss ? " · BOSS" : ""}`);
      const groundAt = (x, y, vy) => { let gy = GY; for (const p of plats) if (x > p.x && x < p.x + p.w && y <= p.y + 4 && vy >= 0) gy = Math.min(gy, p.y); return gy; };
      function hurt(d) { if (P.inv > 0) return; P.hp -= d; P.inv = 0.6; A.shake(8); A.hitstop(0.04); stat(); A.sparks(P.x - cam, P.y - 40, "#ff4d6d", 14, 240); if (P.hp <= 0) A.end(score, boss ? `The spider mech got you. Final score ${score}.` : `You fell in battle with ${score} points.`); }
      function killFoe(f, pts) { f.dead = true; score += pts; stat(); A.sparks(f.x - cam, f.y - 30, "#ffd36b", 24, 300); A.sparks(f.x - cam, f.y - 30, "#ff7a1a", 14, 240); A.shake(5); if (Math.random() < 0.12) meds.push({ x: f.x, y: f.y - 20 }); }
      const A = arcade(ctx, {
        title: "Iron Vanguard",
        help: ["Run with ◀ ▶, jump with ▲. Hold Space to fire (aim with the mouse if you have one).", "X throws a grenade (you have 3). Grab ➕ health packs from fallen enemies.", "Fight to the end of the factory and destroy the giant spider mech. Hit its glowing core!"],
        buttons: [["left", "◀"], ["right", "▶"], ["up", "Jump"], ["action", "Fire"], ["b1", "Grenade"]],
        update(dt) {
          __t = A.t;
          const dir = (A.held.has("right") ? 1 : 0) - (A.held.has("left") ? 1 : 0);
          P.vx = dir * 230; if (dir && !mouseAim) P.face = dir;
          if (A.hit.has("up") && !P.air) { P.vy = -640; P.air = true; }
          const prevY = P.y;
          P.vy += 1700 * dt; P.y += P.vy * dt; P.x += P.vx * dt;
          P.x = clamp(P.x, cam + 20, boss ? ARENA + W - 20 : LEVEL + 400);
          const gy = groundAt(P.x, prevY, P.vy);
          if (P.y >= gy) { P.y = gy; P.vy = 0; P.air = false; } else P.air = true;
          P.ph += dt * Math.abs(P.vx) / 230 * 11; P.inv -= dt; P.fireT -= dt; P.muzzle = Math.max(0, P.muzzle - dt * 12);
          const chest = { x: P.x + P.face * 10, y: P.y - 50 };
          if (mouseAim) { P.aim = Math.atan2(A.ptr.y - chest.y, A.ptr.x + cam - chest.x); P.face = Math.cos(P.aim) >= 0 ? 1 : -1; }
          else { const tgt = boss && !boss.dead ? { x: boss.x - 10, y: boss.y + (boss.core ? 40 : 30) } : foes.filter(f => !f.dead && Math.abs(f.x - P.x) < 520 && Math.sign(f.x - P.x) === P.face).sort((a, b) => Math.abs(a.x - P.x) - Math.abs(b.x - P.x))[0]; P.aim = tgt ? Math.atan2(tgt.y - 30 - chest.y, tgt.x - chest.x) : P.face > 0 ? 0 : Math.PI; if (tgt) { const c = Math.cos(P.aim); if (Math.sign(c) !== P.face) P.aim = P.face > 0 ? 0 : Math.PI; } }
          if ((A.held.has("action") || (mouseAim && A.ptr.down)) && P.fireT <= 0) {
            P.fireT = 0.12; P.muzzle = 1;
            const a = P.aim + rnd(-0.03, 0.03), mx = chest.x + Math.cos(P.aim) * 40, my = chest.y + Math.sin(P.aim) * 40;
            bullets.push({ x: mx, y: my, vx: Math.cos(a) * 850, vy: Math.sin(a) * 850, life: 0.9 }); sfx("shoot");
          }
          if (A.hit.has("b1") && P.gren > 0) { P.gren--; grenades.push({ x: chest.x, y: chest.y, vx: P.face * 330 + P.vx * 0.5, vy: -420, t: 1.2 }); }
          if (!boss) cam += (P.x - 260 - cam) * Math.min(1, dt * 4); else cam += (ARENA - cam) * Math.min(1, dt * 3);
          cam = Math.max(0, cam);
          while (spawnI < SPAWNS.length && SPAWNS[spawnI][0] < cam + W + 60) {
            const [x, k, py] = SPAWNS[spawnI++];
            if (k === "soldier") foes.push({ k, x: x + W * 0.2, y: py || GY, hp: 3, face: -1, fireT: rnd(1, 2), burst: 0, ph: 0, flash: 0 });
            if (k === "drone") foes.push({ k, x: x + W * 0.25, y: 160, y0: 160, hp: 2, t: rnd(0, 5), fireT: 2, flash: 0 });
            if (k === "turret") foes.push({ k, x: x + W * 0.2, y: py || GY, hp: 6, a: Math.PI, fireT: 1.5, flash: 0 });
          }
          if (!boss && !bossDone && P.x > ARENA + 120) {
            boss = { x: ARENA + 600, y: 230, hp: 160, max: 160, state: "intro", t: 0, core: false, laserA: 0, legs: 0, vy: 0, baseY: 230, flash: 0 };
            A.say("⚠ WARNING: ARACHNID MK-IV ⚠", W / 2, 120, "#ff4d6d", 26); A.shake(10); stat();
          }
          for (const f of foes) {
            if (f.dead) continue;
            f.flash = Math.max(0, f.flash - dt * 8); f.fireT -= dt;
            const dx = P.x - f.x;
            if (f.k === "soldier") {
              f.face = Math.sign(dx) || -1;
              if (Math.abs(dx) > 300) { f.x += f.face * 80 * dt; f.ph += dt * 8; f.moving = 1; } else f.moving = 0;
              if (f.fireT <= 0 && Math.abs(dx) < 560) { f.burst = 3; f.fireT = 2.2; }
              if (f.burst > 0 && (f.bt = (f.bt || 0) - dt) <= 0) { f.burst--; f.bt = 0.12; const a = Math.atan2(P.y - 45 - (f.y - 48), dx); ebul.push({ x: f.x + f.face * 30, y: f.y - 48, vx: Math.cos(a) * 400, vy: Math.sin(a) * 400, r: 4 }); f.muz = 1; }
              f.muz = Math.max(0, (f.muz || 0) - dt * 10);
            } else if (f.k === "drone") {
              f.t += dt; f.x += clamp(P.x + 200 * Math.sign(-dx || 1) - f.x, -90 * dt, 90 * dt); f.y = f.y0 + Math.sin(f.t * 2) * 40;
              if (f.fireT <= 0) { f.fireT = 2.4; const a = Math.atan2(P.y - 45 - f.y, dx); ebul.push({ x: f.x, y: f.y, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, r: 7, orb: true }); }
            } else {
              const want = Math.atan2(P.y - 45 - (f.y - 30), dx); f.a += clamp(want - f.a, -2 * dt, 2 * dt);
              if (f.fireT <= 0 && Math.abs(dx) < 600) { f.fireT = 1.4; ebul.push({ x: f.x + Math.cos(f.a) * 30, y: f.y - 30 + Math.sin(f.a) * 30, vx: Math.cos(f.a) * 420, vy: Math.sin(f.a) * 420, r: 5 }); }
            }
          }
          if (boss && !boss.dead) {
            const b = boss; b.t += dt; b.flash = Math.max(0, b.flash - dt * 8); b.legs += dt * 3;
            if (b.state === "intro") { b.x += (ARENA + 560 - b.x) * dt; if (b.t > 2) { b.state = "idle"; b.t = 0; } }
            else if (b.state === "idle") { b.y = b.baseY + Math.sin(A.t * 2) * 8; b.core = b.t > 0 && b.t < 2.2 && b.wasAttack; if (b.t > 2.4) { b.wasAttack = true; b.state = pick(["laser", "missiles", "stomp"]); b.t = 0; b.core = false; } }
            else if (b.state === "laser") { b.laserA = -2.6 + clamp((b.t - 0.6) / 1.6, 0, 1) * 1.2 * (b.x > P.x ? 1 : -1) * -1; if (b.t > 2.4) { b.state = "idle"; b.t = 0; }
              if (b.t > 0.6 && b.t < 2.2) { const ex = b.x - 40, ey = b.y - 10, a = b.x > P.x ? Math.PI - 0.9 + clamp((b.t - 0.6) / 1.6, 0, 1) * 1.1 : 0.9 - clamp((b.t - 0.6) / 1.6, 0, 1) * 1.1; b.laserA = a; const px = P.x - ex, py = P.y - 40 - ey, t2 = px * Math.cos(a) + py * Math.sin(a); if (t2 > 0 && Math.abs(-px * Math.sin(a) + py * Math.cos(a)) < 22) hurt(14); } }
            else if (b.state === "missiles") { if (b.t > 0.4 && (b.mT = (b.mT || 0) - dt) <= 0 && (b.mN = (b.mN ?? 6)) > 0) { b.mN--; b.mT = 0.22; ebul.push({ x: b.x, y: b.y - 50, vx: rnd(-120, 120), vy: -320, r: 8, missile: true, hp: 1 }); } if (b.t > 3) { b.state = "idle"; b.t = 0; b.mN = 6; } }
            else if (b.state === "stomp") {
              if (b.t < 0.5) b.y = b.baseY - b.t * 300; else if (b.t < 0.9) { b.x += (P.x - b.x) * dt * 3; b.y = b.baseY - 150; } else { b.vy += 2600 * dt; b.y = Math.min(b.baseY, b.y + b.vy * dt); if (b.y >= b.baseY && !b.landed) { b.landed = true; A.shake(18); A.hitstop(0.08); ebul.push({ x: b.x, y: GY - 10, vx: -420, vy: 0, r: 12, wave: true }); ebul.push({ x: b.x, y: GY - 10, vx: 420, vy: 0, r: 12, wave: true }); } }
              if (b.t > 1.8) { b.state = "idle"; b.t = 0; b.vy = 0; b.landed = false; }
              b.x = clamp(b.x, ARENA + 120, ARENA + W - 120);
            }
          }
          for (const s of bullets) {
            s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
            for (const f of foes) if (!f.dead && !s.gone && Math.abs(s.x - f.x) < (f.k === "drone" ? 20 : 18) && s.y > f.y - (f.k === "drone" ? 18 : 80) && s.y < f.y + (f.k === "drone" ? 18 : 0)) { s.gone = true; f.hp--; f.flash = 1; A.sparks(s.x - cam, s.y, "#ffd36b", 4, 160, { g: 0 }); if (f.hp <= 0) killFoe(f, f.k === "turret" ? 150 : f.k === "drone" ? 80 : 100); }
            for (const e of ebul) if (e.missile && !s.gone && Math.hypot(e.x - s.x, e.y - s.y) < 14) { s.gone = true; e.gone = true; A.sparks(e.x - cam, e.y, "#ff7a1a", 10, 200, { g: 0 }); score += 20; }
            const onCore = boss && boss.core && Math.hypot(s.x - (boss.x - 10), s.y - (boss.y + 10)) < 30;
            if (boss && !boss.dead && !s.gone && (onCore || (!boss.core && Math.abs(s.x - boss.x) < 90 && Math.abs(s.y - boss.y) < 60))) {
              s.gone = true;
              if (onCore) { boss.hp -= 2; boss.flash = 1; score += 10; A.sparks(s.x - cam, s.y, "#ff7a1a", 8, 240, { g: 0 }); if (boss.hp <= 0) { boss.dead = true; bossDone = true; score += 5000 + Math.round(P.hp) * 20; stat(); for (let i = 0; i < 8; i++) A.sparks(boss.x - cam + rnd(-80, 80), boss.y + rnd(-50, 50), pick(["#ffd36b", "#ff7a1a", "#fff"]), 26, 420, { life: 1 }); A.shake(24); A.hitstop(0.3); A.say("MISSION COMPLETE!", W / 2, 140, "#7dffb0", 36); A.end(score, `Mission complete! You destroyed the spider mech. Score ${score}.`); } }
              else A.sparks(s.x - cam, s.y, "#c9cde4", 3, 120, { g: 0 });
            }
            if (s.life <= 0 || s.y > GY + 5) s.gone = true;
          }
          bullets = bullets.filter(s => !s.gone);
          for (const e of ebul) {
            if (e.missile) { e.vy += 400 * dt; const a = Math.atan2(P.y - 40 - e.y, P.x - e.x); if (e.vy > 0) { e.vx += Math.cos(a) * 500 * dt; e.vy = Math.min(e.vy, 300); } if (Math.random() < 0.5) A.parts.push({ x: e.x - cam, y: e.y, vx: 0, vy: 0, r: 3, color: "rgba(200,200,200,.5)", life: 0.4, max: 0.4, g: 0, grow: 1.4 }); }
            e.x += e.vx * dt; e.y += e.vy * dt;
            if (!e.gone && Math.abs(e.x - P.x) < (e.wave ? 20 : 16) && e.y > P.y - (e.wave ? 20 : 80) && e.y < P.y) { e.gone = true; hurt(e.wave ? 18 : e.missile ? 12 : e.orb ? 10 : 8); }
            if (e.y > GY + 10 || e.x < cam - 50 || e.x > cam + W + 50) { if (e.missile) A.sparks(e.x - cam, GY, "#ff7a1a", 10, 200); e.gone = true; }
          }
          ebul = ebul.filter(e => !e.gone);
          for (const gr2 of grenades) {
            gr2.vy += 1200 * dt; gr2.x += gr2.vx * dt; gr2.y += gr2.vy * dt; gr2.t -= dt;
            if (gr2.y > GY - 4) { gr2.y = GY - 4; gr2.vy *= -0.4; gr2.vx *= 0.7; }
            if (gr2.t <= 0) {
              gr2.gone = true; A.sparks(gr2.x - cam, gr2.y, "#ffd36b", 30, 360); A.sparks(gr2.x - cam, gr2.y, "#ff7a1a", 20, 260); A.shake(12);
              for (const f of foes) if (!f.dead && Math.hypot(f.x - gr2.x, f.y - 30 - gr2.y) < 110) { f.hp -= 4; if (f.hp <= 0) killFoe(f, 120); }
              if (boss && !boss.dead && Math.hypot(boss.x - gr2.x, boss.y - gr2.y) < 140) { boss.hp -= boss.core ? 12 : 4; boss.flash = 1; }
            }
          }
          grenades = grenades.filter(x => !x.gone);
          for (const m of meds) if (Math.abs(m.x - P.x) < 24 && Math.abs(m.y - (P.y - 20)) < 40) { m.gone = true; P.hp = Math.min(100, P.hp + 30); stat(); A.say("+30 ❤", P.x - cam, P.y - 80, "#7dffb0"); }
          meds = meds.filter(m => !m.gone);
          foes = foes.filter(f => !f.dead && f.x > cam - 200);
          for (const s of smoke) { s.y -= 20 * dt; s.r += 6 * dt; s.a -= 0.1 * dt; }
          smoke = smoke.filter(s => s.a > 0);
          if (Math.random() < 0.15) smoke.push({ x: pick([120, 330, 600]) + rnd(-4, 4), y: 150, r: 8, a: 0.4 });
        },
        draw(g) {
          __t = A.t;
          if (!bg) {
            bg = layer(A.dpr, W, H, x => {
              const sk = x.createLinearGradient(0, 0, 0, H); sk.addColorStop(0, "#2a0e1a"); sk.addColorStop(0.55, "#8a2a2a"); sk.addColorStop(0.85, "#e07a3a"); sk.addColorStop(1, "#f2b070");
              x.fillStyle = sk; x.fillRect(0, 0, W, H);
              const sn = x.createRadialGradient(470, 300, 0, 470, 300, 200); sn.addColorStop(0, "rgba(255,220,160,.9)"); sn.addColorStop(0.2, "rgba(255,140,80,.4)"); sn.addColorStop(1, "rgba(0,0,0,0)");
              x.fillStyle = sn; x.fillRect(0, 0, W, H);
              x.fillStyle = "#2a141e";
              for (const [cx, w, h] of [[80, 90, 170], [300, 120, 130], [560, 100, 190], [720, 80, 120]]) { x.fillRect(cx, GY - h, w, h); }
              for (const cx of [120, 330, 600]) x.fillRect(cx - 7, 150, 14, GY - 150);
            });
            mid = layer(A.dpr, W * 2, 200, x => {
              x.strokeStyle = "#3a1e24"; x.lineWidth = 14;
              for (let i = 0; i < 8; i++) { x.beginPath(); x.moveTo(i * 200, 200); x.lineTo(i * 200, 60 + (i % 3) * 20); x.lineTo(i * 200 + 120, 60 + (i % 3) * 20); x.stroke(); }
              for (let i = 0; i < 10; i++) { x.fillStyle = "#4a2a2e"; x.beginPath(); x.ellipse(i * 170 + 60, 160, 40, 40, 0, 0, TAU); x.fill(); x.fillRect(i * 170 + 20, 160, 80, 40); }
            });
          }
          g.drawImage(bg, 0, 0, W, H);
          for (const s of smoke) { g.fillStyle = `rgba(80,60,70,${s.a})`; g.beginPath(); g.arc(s.x, s.y, s.r, 0, TAU); g.fill(); }
          const mo = -((cam * 0.4) % (W * 2));
          g.drawImage(mid, mo, GY - 200, W * 2, 200); g.drawImage(mid, mo + W * 2, GY - 200, W * 2, 200);
          const fl = g.createLinearGradient(0, GY, 0, H); fl.addColorStop(0, "#4a4650"); fl.addColorStop(1, "#24222a");
          g.fillStyle = fl; g.fillRect(0, GY, W, H - GY);
          for (let x = -(cam % 60); x < W; x += 60) { g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(x, GY, 2, H - GY); }
          for (let x = -(cam % 40); x < W; x += 40) { g.fillStyle = (Math.floor((x + cam) / 40) % 2) ? "#ffd36b" : "#1a1a22"; g.fillRect(x, GY, 40, 5); }
          for (const p of plats) {
            const X = p.x - cam; if (X > W || X + p.w < 0) continue;
            g.fillStyle = "#2a2830"; g.fillRect(X + 12, p.y, 6, GY - p.y); g.fillRect(X + p.w - 18, p.y, 6, GY - p.y);
            const pg = g.createLinearGradient(0, p.y, 0, p.y + 14); pg.addColorStop(0, "#8a8698"); pg.addColorStop(1, "#4a4656");
            g.fillStyle = pg; g.fillRect(X, p.y, p.w, 14);
            g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 1; for (let k = X + 6; k < X + p.w; k += 10) { g.beginPath(); g.moveTo(k, p.y + 3); g.lineTo(k, p.y + 12); g.stroke(); }
          }
          for (const m of meds) { const X = m.x - cam; rr(g, X - 11, m.y - 9, 22, 18, 3); g.fillStyle = "#f1ecff"; g.fill(); g.fillStyle = "#e2493a"; g.fillRect(X - 2, m.y - 6, 4, 12); g.fillRect(X - 6, m.y - 2, 12, 4); }
          for (const f of foes) {
            const X = f.x - cam;
            if (f.k === "soldier") warrior(g, X, f.y, { face: f.face, ph: f.ph, move: f.moving || 0, pal: EPAL, helm: "knight", weapon: "rifle", swA: Math.atan2(P.y - f.y, Math.abs(P.x - f.x)) * 0.5, muzzle: f.muz, flash: f.flash * 0.6, eyeGlow: 1 });
            else if (f.k === "drone") {
              g.save(); g.translate(X, f.y);
              g.fillStyle = f.flash > 0 ? "#fff" : "#4a4a58"; g.beginPath(); g.ellipse(0, 0, 20, 12, 0, 0, TAU); g.fill();
              g.strokeStyle = "#2a2a34"; g.lineWidth = 3; for (const s2 of [-1, 1]) { g.beginPath(); g.moveTo(s2 * 12, -6); g.lineTo(s2 * 22, -14); g.stroke(); const r = Math.sin(A.t * 60) * 10; g.beginPath(); g.moveTo(s2 * 22 - r, -15); g.lineTo(s2 * 22 + r, -15); g.stroke(); }
              g.restore(); glow(g, X, f.y + 2, 14, "rgba(255,60,60,1)");
            } else {
              g.fillStyle = "#3a3a44"; rr(g, X - 22, f.y - 24, 44, 24, 6); g.fill();
              g.save(); g.translate(X, f.y - 30); g.rotate(f.a); g.fillStyle = f.flash > 0 ? "#fff" : "#5a5a66"; g.beginPath(); g.arc(0, 0, 13, 0, TAU); g.fill(); g.fillStyle = "#2a2a30"; g.fillRect(6, -3.5, 24, 7); g.restore();
              glow(g, X, f.y - 30, 8, "rgba(255,60,60,1)");
            }
          }
          if (boss) {
            const b = boss, X = b.x - cam;
            if (!b.dead) {
              for (let i = 0; i < 4; i++) for (const sd of [-1, 1]) {
                const hipX = X + sd * (20 + i * 14), hipY = b.y + 10, ph = b.legs + i * 1.3 + (sd > 0 ? 0 : Math.PI);
                const footX = X + sd * (110 + i * 30) + Math.sin(ph) * 10, footY = GY, kx = (hipX + footX) / 2 + sd * 20, ky = Math.min(hipY, footY) - 70 + Math.cos(ph) * 6;
                seg(g, hipX, hipY, kx, ky, 10, "#3a3a46"); seg(g, kx, ky, footX, footY, 7, "#2a2a34"); g.fillStyle = "#e2493a"; g.beginPath(); g.arc(kx, ky, 5, 0, TAU); g.fill();
              }
              const bg3 = g.createLinearGradient(X, b.y - 60, X, b.y + 50); bg3.addColorStop(0, "#7a7a8a"); bg3.addColorStop(1, "#2a2a34");
              g.fillStyle = b.flash > 0 ? "#fff" : bg3; g.beginPath(); g.moveTo(X - 100, b.y); g.lineTo(X - 60, b.y - 56); g.lineTo(X + 70, b.y - 56); g.lineTo(X + 100, b.y); g.lineTo(X + 70, b.y + 46); g.lineTo(X - 60, b.y + 46); g.closePath(); g.fill();
              g.strokeStyle = "rgba(0,0,0,.4)"; g.lineWidth = 2; g.beginPath(); g.moveTo(X - 40, b.y - 56); g.lineTo(X - 30, b.y + 46); g.moveTo(X + 40, b.y - 56); g.lineTo(X + 30, b.y + 46); g.stroke();
              g.fillStyle = "#14141a"; g.fillRect(X - 84, b.y - 20, 56, 12);
              glow(g, X - 56, b.y - 14, 34, "rgba(255,40,40,1)", 0.8 + Math.sin(A.t * 8) * 0.2); g.fillStyle = "#ff3b3b"; g.fillRect(X - 80, b.y - 17, 48, 5);
              const open = b.core ? 1 : 0;
              g.fillStyle = "#1a1a22"; g.beginPath(); g.arc(X - 10, b.y + 10, 26, 0, TAU); g.fill();
              if (open) { glow(g, X - 10, b.y + 10, 70, "rgba(255,140,40,1)", 0.8 + Math.sin(A.t * 12) * 0.2); g.fillStyle = "#ffd36b"; g.beginPath(); g.arc(X - 10, b.y + 10, 16, 0, TAU); g.fill(); }
              else { g.fillStyle = "#4a4a58"; g.fillRect(X - 36, b.y - 2, 52, 24); g.strokeStyle = "#2a2a34"; g.beginPath(); g.moveTo(X - 10, b.y - 2); g.lineTo(X - 10, b.y + 22); g.stroke(); }
              g.fillStyle = "#3a3a46"; g.fillRect(X + 40, b.y - 76, 30, 22); g.fillStyle = "#14141a"; for (let i = 0; i < 3; i++) g.fillRect(X + 44 + i * 8, b.y - 72, 5, 14);
              if (b.state === "laser" && b.t > 0.6 && b.t < 2.2) {
                const ex = X - 40, ey = b.y - 10, lx = ex + Math.cos(b.laserA) * 900, ly = ey + Math.sin(b.laserA) * 900;
                g.save(); g.lineCap = "round"; g.strokeStyle = "rgba(255,40,40,.5)"; g.lineWidth = 26; g.beginPath(); g.moveTo(ex, ey); g.lineTo(lx, ly); g.stroke(); g.strokeStyle = "#ff6a6a"; g.lineWidth = 12; g.stroke(); g.strokeStyle = "#fff"; g.lineWidth = 4; g.stroke(); g.restore();
              } else if (b.state === "laser") glow(g, X - 40, b.y - 10, 30 + b.t * 30, "rgba(255,40,40,1)");
            }
          }
          for (const e of ebul) {
            const X = e.x - cam;
            if (e.missile) { g.save(); g.translate(X, e.y); g.rotate(Math.atan2(e.vy, e.vx)); g.fillStyle = "#c9cde4"; g.fillRect(-9, -3, 18, 6); g.fillStyle = "#e2493a"; g.fillRect(7, -3, 4, 6); g.restore(); glow(g, X, e.y, 12, "rgba(255,160,60,.9)"); }
            else if (e.wave) { g.fillStyle = "rgba(255,200,120,.8)"; g.beginPath(); g.ellipse(X, e.y, 16, 12, 0, 0, TAU); g.fill(); glow(g, X, e.y, 30, "rgba(255,140,40,.8)"); }
            else { glow(g, X, e.y, e.orb ? 18 : 10, "rgba(255,60,60,.9)"); g.fillStyle = "#ffe0e0"; g.beginPath(); g.arc(X, e.y, e.orb ? 5 : 3, 0, TAU); g.fill(); }
          }
          for (const s of bullets) { const X = s.x - cam; g.save(); g.globalCompositeOperation = "lighter"; g.strokeStyle = "rgba(255,230,150,.9)"; g.lineWidth = 3; g.beginPath(); g.moveTo(X, s.y); g.lineTo(X - s.vx * 0.02, s.y - s.vy * 0.02); g.stroke(); g.restore(); }
          for (const gr2 of grenades) { g.fillStyle = "#3a4a2a"; g.beginPath(); g.arc(gr2.x - cam, gr2.y, 5, 0, TAU); g.fill(); if (Math.floor(gr2.t * 8) % 2) glow(g, gr2.x - cam, gr2.y, 8, "rgba(255,60,60,1)"); }
          const rel = P.face > 0 ? P.aim : Math.PI - P.aim;
          let ra = rel; while (ra > Math.PI) ra -= TAU; while (ra < -Math.PI) ra += TAU;
          const blink = P.inv > 0 && Math.floor(P.inv * 14) % 2;
          warrior(g, P.x - cam, P.y, { face: P.face, ph: P.ph, move: Math.abs(P.vx) / 230, air: P.air, pal: PAL, helm: "knight", weapon: "rifle", swA: clamp(ra, -1.4, 1.2), muzzle: P.muzzle, alpha: blink ? 0.45 : 1 });
          if (mouseAim) { g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 1.5; g.beginPath(); g.arc(A.ptr.x, A.ptr.y, 9, 0, TAU); g.moveTo(A.ptr.x - 14, A.ptr.y); g.lineTo(A.ptr.x + 14, A.ptr.y); g.moveTo(A.ptr.x, A.ptr.y - 14); g.lineTo(A.ptr.x, A.ptr.y + 14); g.stroke(); }
        },
        post(g) {
          vignette(g, 0.5);
          rr(g, 16, 16, 200, 14, 7); g.fillStyle = "rgba(0,0,0,.55)"; g.fill();
          rr(g, 16, 16, 200 * Math.max(0, P.hp) / 100, 14, 7); g.fillStyle = P.hp < 35 ? "#ff4d6d" : "#7dffb0"; g.fill();
          for (let i = 0; i < 3; i++) { g.fillStyle = i < P.gren ? "#7a9a4a" : "rgba(255,255,255,.15)"; g.beginPath(); g.arc(26 + i * 18, 44, 6, 0, TAU); g.fill(); }
          txt(g, `${score}`, W - 18, 28, 26, "#fff", { align: "right", stroke: "#2a0e1a", lw: 5 });
          if (!boss) { const k = clamp(P.x / ARENA, 0, 1); rr(g, W / 2 - 120, 16, 240, 6, 3); g.fillStyle = "rgba(255,255,255,.2)"; g.fill(); rr(g, W / 2 - 120, 16, 240 * k, 6, 3); g.fillStyle = "#ffd36b"; g.fill(); txt(g, "☠", W / 2 + 132, 20, 14, "#ff4d6d", { font: EMO }); }
          else if (!boss.dead) { rr(g, W / 2 - 180, 16, 360, 12, 6); g.fillStyle = "rgba(0,0,0,.55)"; g.fill(); rr(g, W / 2 - 180, 16, 360 * boss.hp / boss.max, 12, 6); g.fillStyle = "#ff4d6d"; g.fill(); txt(g, "ARACHNID MK-IV", W / 2, 40, 13, "#fff", { font: BODY, stroke: "#2a0e1a", lw: 4 }); if (boss.core) txt(g, "CORE EXPOSED! SHOOT IT!", W / 2, 62, 16, "#ffd36b", { stroke: "#2a0e1a", lw: 4 }); }
        },
      });
      A.cv.addEventListener("pointermove", e => { if (e.pointerType === "mouse") mouseAim = true; });
      stat();
    },
  };
})();
