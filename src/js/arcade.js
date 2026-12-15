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
    } else if (kind === "cap") {
      g.fillStyle = color || "#1252ad"; g.beginPath(); g.arc(0, r * 0.32, r * 0.78, Math.PI, 0); g.fill();
      g.fillRect(0, r * 0.2, r * 1.15, r * 0.14);
    }
    g.restore();
  }

  // ---------- The engine: canvas, controls, loop, particles, start screen ----------
  const KEYS = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", a: "left", d: "right", w: "up", s: "down", " ": "action" };

  function arcade(ctx, cfg) {
    const wrap = document.createElement("div"); wrap.className = "g-cv-wrap";
    const cv = document.createElement("canvas"); cv.className = "g-cv";
    cv.setAttribute("role", "img"); cv.setAttribute("aria-label", cfg.title + " game");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr;
    const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    wrap.append(cv);

    const A = { g, t: 0, held: new Set(), hit: new Set(), ptr: { x: W / 2, y: H / 2, sx: 0, sy: 0, down: false, tap: false, release: false }, started: false, over: false, parts: [] };
    const begin = () => { if (!A.started && !A.over) { A.started = true; cfg.start && cfg.start(); } };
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

    A.burst = (x, y, color, n = 14, sp = 200) => {
      for (let i = 0; i < n; i++) { const a = rnd(0, TAU), s = rnd(sp * 0.3, sp); A.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, r: rnd(2, 5), color, life: rnd(0.4, 0.8), max: 0.8, g: 400 }); }
    };
    A.say = (text, x, y, color = "#fff", size = 22) => A.parts.push({ text, x: clamp(x, 120, W - 120), y, vx: 0, vy: -45, life: 1.5, max: 1.5, color, size });
    A.end = (score, msg) => { if (A.over) return; A.over = true; ctx.after(1000, () => ctx.finish(score, msg)); };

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
      if (A.started && !A.over) { A.t += dt; cfg.update(dt); }
      for (const p of A.parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt; }
      A.parts = A.parts.filter(p => p.life > 0);
      g.save();
      cfg.draw(g);
      for (const p of A.parts) {
        g.globalAlpha = clamp(p.life / p.max * 1.6, 0, 1);
        if (p.text) txt(g, p.text, p.x, p.y, p.size, p.color, { stroke: "#120a2a", lw: 5 });
        else { g.fillStyle = p.color; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); }
      }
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
          if ((A.held.has("action") || A.ptr.down) && fireT <= 0) { shots.push({ x: ship.x, y: ship.y - 26 }); fireT = 0.28; }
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
})();
