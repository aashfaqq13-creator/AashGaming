// AashGaming: the ten learning games on games.html.
// Each game is a function that gets a "ctx" (the play area and helpers) and builds itself.
(() => {
  "use strict";

  // ---------- Small helpers ----------
  const h = (tag, attrs = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
    return el;
  };
  const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = arr => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const flash = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

  const store = {
    get(id) { try { const v = localStorage.getItem("ag-game-" + id); return v == null ? null : Number(v); } catch { return null; } },
    set(id, v) { try { localStorage.setItem("ag-game-" + id, String(v)); } catch { /* private mode */ } },
  };

  // ---------- The games ----------
  // Each entry: { best: "high" | "low", unit, run(ctx) }

  const GAMES = (window.AG_GAMES = window.AG_GAMES || {});

  // 1. Quick Maths
  GAMES["quick-maths"] = {
    best: "high", unit: "correct",
    run(ctx) {
      let score = 0, answer = 0;
      const q = h("p", { class: "g-big" });
      const input = h("input", { class: "g-input", type: "text", inputmode: "numeric", autocomplete: "off", "aria-label": "Your answer" });
      const fb = h("p", { class: "g-fb", "aria-live": "polite" });
      const form = h("form", { class: "g-row", onsubmit: e => { e.preventDefault(); check(); } },
        input, h("button", { class: "btn", type: "submit", text: "Check" }));
      ctx.body.append(q, form, fb);

      function next() {
        const level = 1 + Math.floor(score / 5);
        const ops = level < 2 ? ["+", "−"] : level < 3 ? ["+", "−", "×"] : ["+", "−", "×", "÷"];
        const op = pick(ops), top = 10 * level;
        let a, b;
        if (op === "+") { a = rand(1, top); b = rand(1, top); answer = a + b; }
        else if (op === "−") { a = rand(2, top); b = rand(1, a); answer = a - b; }
        else if (op === "×") { a = rand(2, Math.min(12, 3 + level * 2)); b = rand(2, 12); answer = a * b; }
        else { b = rand(2, 12); answer = rand(2, 12); a = b * answer; }
        q.textContent = `${a} ${op} ${b} = ?`;
        input.value = "";
        input.focus();
      }
      function check() {
        const v = input.value.trim();
        if (v === "") return;
        if (Number(v) === answer) { score++; fb.textContent = "Correct!"; fb.className = "g-fb ok"; }
        else { fb.textContent = `Not quite, it was ${answer}.`; fb.className = "g-fb bad"; flash(q, "shake"); }
        next();
      }
      ctx.countdown(45, left => ctx.status(`⏱ ${left}s · Score ${score}`), () => ctx.finish(score, `You got ${score} sums right in 45 seconds.`));
      next();
    },
  };

  // 2. Type Sprint
  const TYPE_WORDS = "level quest player score combo arcade pixel boss jump shield sword potion castle dragon rocket planet galaxy orbit energy gravity battery circuit keyboard monitor console controller victory journey puzzle shadow thunder crystal forest island ocean river mountain volcano desert jungle science history library teacher student lesson answer question number letter".split(" ");
  GAMES["type-sprint"] = {
    best: "high", unit: "WPM",
    run(ctx) {
      let words = 0, chars = 0, word = "";
      const show = h("p", { class: "g-big g-word" });
      const input = h("input", { class: "g-input", type: "text", autocomplete: "off", autocapitalize: "off", spellcheck: "false", "aria-label": "Type the word" });
      const tip = h("p", { class: "g-fb", text: "Type the word shown. It moves on by itself when you get it right." });
      ctx.body.append(show, input, tip);
      const next = () => { word = pick(TYPE_WORDS.filter(w => w !== word)); show.textContent = word; input.value = ""; };
      input.addEventListener("input", () => {
        const v = input.value.trim().toLowerCase();
        input.classList.toggle("wrong", !word.startsWith(v));
        if (v === word) { words++; chars += word.length + 1; next(); }
      });
      ctx.countdown(30, left => ctx.status(`⏱ ${left}s · ${words} words`), () => {
        const wpm = Math.round(chars / 5 / 0.5);
        ctx.finish(wpm, `${words} words in 30 seconds. That's about ${wpm} words per minute.`);
      });
      next();
      input.focus();
    },
  };

  // 3. Capital Quest
  const CAPITALS = [
    ["Australia", "Canberra"], ["Canada", "Ottawa"], ["Brazil", "Brasília"], ["Turkey", "Ankara"], ["Nigeria", "Abuja"],
    ["Japan", "Tokyo"], ["Egypt", "Cairo"], ["Kenya", "Nairobi"], ["India", "New Delhi"], ["Bangladesh", "Dhaka"],
    ["Pakistan", "Islamabad"], ["Argentina", "Buenos Aires"], ["Mexico", "Mexico City"], ["Spain", "Madrid"], ["Italy", "Rome"],
    ["Germany", "Berlin"], ["France", "Paris"], ["Norway", "Oslo"], ["Sweden", "Stockholm"], ["Finland", "Helsinki"],
    ["Poland", "Warsaw"], ["Portugal", "Lisbon"], ["Greece", "Athens"], ["South Korea", "Seoul"], ["China", "Beijing"],
    ["Thailand", "Bangkok"], ["Vietnam", "Hanoi"], ["Philippines", "Manila"], ["New Zealand", "Wellington"], ["Peru", "Lima"],
    ["Chile", "Santiago"], ["Colombia", "Bogotá"], ["Morocco", "Rabat"], ["Ghana", "Accra"], ["Ethiopia", "Addis Ababa"],
    ["Saudi Arabia", "Riyadh"], ["Iran", "Tehran"], ["Ireland", "Dublin"], ["Netherlands", "Amsterdam"], ["Switzerland", "Bern"],
    ["Austria", "Vienna"], ["Hungary", "Budapest"], ["Nepal", "Kathmandu"], ["Malaysia", "Kuala Lumpur"], ["Cuba", "Havana"],
    ["Russia", "Moscow"], ["United States", "Washington, D.C."], ["United Kingdom", "London"], ["Scotland", "Edinburgh"], ["Denmark", "Copenhagen"],
  ];
  // Shared runner for "pick one of these buttons" quizzes
  function quiz(ctx, rounds, make) {
    let i = 0, score = 0;
    const q = h("p", { class: "g-q" });
    const opts = h("div", { class: "g-opts" });
    const fb = h("p", { class: "g-fb", "aria-live": "polite" });
    ctx.body.append(q, opts, fb);
    function round() {
      if (i === rounds.length) return ctx.finish(score, `You scored ${score} out of ${rounds.length}.`);
      ctx.status(`Question ${i + 1} of ${rounds.length} · Score ${score}`);
      const r = make(rounds[i]);
      q.textContent = r.question;
      fb.textContent = ""; fb.className = "g-fb";
      opts.replaceChildren(...r.options.map(o => h("button", { class: "g-opt", type: "button", text: o.label, onclick: e => choose(e.currentTarget, o, r) })));
      opts.firstChild.focus({ preventScroll: true });
    }
    function choose(btn, o, r) {
      [...opts.children].forEach((b, k) => { b.disabled = true; if (r.options[k].right) b.classList.add("ok"); });
      if (o.right) { score++; fb.textContent = r.yes; fb.className = "g-fb ok"; }
      else { btn.classList.add("bad"); fb.textContent = r.no; fb.className = "g-fb bad"; }
      ctx.status(`Question ${i + 1} of ${rounds.length} · Score ${score}`);
      i++;
      ctx.after(o.right ? 900 : 1700, round);
    }
    round();
  }
  GAMES["capital-quest"] = {
    best: "high", unit: "/ 10",
    run(ctx) {
      quiz(ctx, shuffle(CAPITALS).slice(0, 10), ([country, city]) => {
        const wrong = shuffle(CAPITALS.filter(c => c[1] !== city)).slice(0, 3).map(c => ({ label: c[1] }));
        return {
          question: `What is the capital of ${country}?`,
          options: shuffle([{ label: city, right: true }, ...wrong]),
          yes: `Yes! ${city} is the capital of ${country}.`,
          no: `The capital of ${country} is ${city}.`,
        };
      });
    },
  };

  // 4. Element Match
  const ELEMENTS = [["H", "Hydrogen"], ["He", "Helium"], ["C", "Carbon"], ["O", "Oxygen"], ["Na", "Sodium"], ["K", "Potassium"],
    ["Fe", "Iron"], ["Cu", "Copper"], ["Ag", "Silver"], ["Au", "Gold"], ["Pb", "Lead"], ["Hg", "Mercury"], ["N", "Nitrogen"], ["Ca", "Calcium"]];
  GAMES["element-match"] = {
    best: "low", unit: "moves",
    run(ctx) {
      const pairs = shuffle(ELEMENTS).slice(0, 8);
      const cards = shuffle(pairs.flatMap(([sym, name], k) => [{ k, text: sym, sym: true }, { k, text: name }]));
      let open = [], moves = 0, found = 0, lock = false;
      const grid = h("div", { class: "g-mem" });
      const fb = h("p", { class: "g-fb", "aria-live": "polite", text: "Match each symbol to its element name." });
      cards.forEach(c => {
        c.el = h("button", { class: "g-tile" + (c.sym ? " sym" : ""), type: "button", "aria-label": "Hidden card", onclick: () => flip(c) },
          h("span", { text: c.text }));
        grid.append(c.el);
      });
      ctx.body.append(grid, fb);
      const status = () => ctx.status(`Moves ${moves} · Pairs ${found} of 8`);
      status();
      function flip(c) {
        if (lock || c.done || open.includes(c)) return;
        c.el.classList.add("up"); c.el.setAttribute("aria-label", c.text);
        open.push(c);
        if (open.length < 2) return;
        moves++;
        const [a, b] = open;
        if (a.k === b.k) {
          a.done = b.done = true; a.el.classList.add("done"); b.el.classList.add("done");
          found++; open = [];
          const [sym, name] = pairs[a.k];
          fb.textContent = `${sym} is ${name}.`;
          status();
          if (found === 8) ctx.after(600, () => ctx.finish(moves, `You matched all 8 elements in ${moves} moves.`));
        } else {
          lock = true; status();
          ctx.after(900, () => {
            [a, b].forEach(x => { x.el.classList.remove("up"); x.el.setAttribute("aria-label", "Hidden card"); });
            open = []; lock = false;
          });
        }
      }
    },
  };

  // 5. Word Scramble
  const SCRAMBLE = [["PLANET", "Travels around a star"], ["OXYGEN", "The gas we need to breathe"], ["VOLCANO", "Mountain that can erupt"],
    ["GRAVITY", "Force that pulls things down"], ["PIXEL", "Tiny dot that makes up a screen image"], ["ENERGY", "The power to do work"],
    ["FOSSIL", "Remains of an ancient living thing in rock"], ["MAGNET", "Pulls iron towards it"], ["GALAXY", "A huge group of stars"],
    ["CONSOLE", "A games machine you plug into a TV"], ["DIAMOND", "Hardest natural material"], ["THUNDER", "The sound after lightning"],
    ["ALGEBRA", "Maths that uses letters for numbers"], ["PYRAMID", "Ancient Egyptian tomb"], ["JUPITER", "Largest planet in our solar system"],
    ["CLIMATE", "Weather patterns over a long time"], ["MUSCLE", "Body tissue that helps you move"], ["DESERT", "A very dry place"],
    ["PROTEIN", "Nutrient that builds muscle"], ["SATURN", "Planet famous for its rings"], ["CONTROLLER", "What you hold to play a game"],
    ["EQUATOR", "Imaginary line around the middle of Earth"], ["HABITAT", "The natural home of an animal"], ["ISLAND", "Land with water all around it"]];
  GAMES["word-scramble"] = {
    best: "high", unit: "words",
    run(ctx) {
      let score = 0, word = "", queue = shuffle(SCRAMBLE);
      const letters = h("p", { class: "g-big g-letters" });
      const clue = h("p", { class: "g-q" });
      const input = h("input", { class: "g-input", type: "text", autocomplete: "off", autocapitalize: "characters", spellcheck: "false", "aria-label": "Your answer" });
      const fb = h("p", { class: "g-fb", "aria-live": "polite" });
      const form = h("form", { class: "g-row", onsubmit: e => { e.preventDefault(); check(); } },
        input, h("button", { class: "btn", type: "submit", text: "Check" }),
        h("button", { class: "btn ghost-light", type: "button", text: "Skip", onclick: () => { fb.textContent = `It was ${word}.`; fb.className = "g-fb bad"; next(); } }));
      ctx.body.append(letters, clue, form, fb);
      function next() {
        if (!queue.length) queue = shuffle(SCRAMBLE);
        const [w, c] = queue.pop();
        word = w;
        let mixed;
        do { mixed = shuffle([...w]).join(""); } while (mixed === w);
        letters.textContent = mixed.split("").join(" ");
        clue.textContent = "Clue: " + c;
        input.value = ""; input.focus();
      }
      function check() {
        if (input.value.trim().toUpperCase() === word) { score++; fb.textContent = `Yes, ${word}!`; fb.className = "g-fb ok"; next(); }
        else { fb.textContent = "Not that one. Try again or skip."; fb.className = "g-fb bad"; flash(letters, "shake"); }
      }
      ctx.countdown(60, left => ctx.status(`⏱ ${left}s · Score ${score}`), () => ctx.finish(score, `You unscrambled ${score} words. The last one was ${word}.`));
      next();
    },
  };

  // 6. Binary Bits
  GAMES["binary-bits"] = {
    best: "high", unit: "solved",
    run(ctx) {
      let score = 0, target = 0, bits = Array(8).fill(0);
      const goal = h("p", { class: "g-q" });
      const now = h("p", { class: "g-big" });
      const row = h("div", { class: "g-bits" });
      const fb = h("p", { class: "g-fb", text: "Each switch is worth the number above it. Turn on the ones that add up to the target." });
      const btns = [128, 64, 32, 16, 8, 4, 2, 1].map((v, i) => {
        const b = h("button", { class: "g-bit", type: "button", "aria-pressed": "false", "aria-label": `Bit worth ${v}`, onclick: () => toggle(i) },
          h("small", { text: v }), h("b", { text: "0" }));
        row.append(b); return b;
      });
      ctx.body.append(goal, row, now, fb);
      const value = () => bits.reduce((s, b, i) => s + b * (128 >> i), 0);
      function draw() {
        btns.forEach((b, i) => { b.setAttribute("aria-pressed", String(!!bits[i])); b.querySelector("b").textContent = bits[i]; });
        now.textContent = `${bits.join("")} = ${value()}`;
      }
      function next() {
        const max = score < 3 ? 15 : score < 6 ? 63 : 255;
        let t; do { t = rand(1, max); } while (t === target);
        target = t; bits.fill(0);
        goal.textContent = `Make the number ${target}`;
        draw();
      }
      function toggle(i) {
        bits[i] ^= 1; draw();
        if (value() === target) { score++; fb.textContent = `Nice! ${target} in binary is ${bits.join("")}.`; fb.className = "g-fb ok"; ctx.after(500, next); }
      }
      ctx.countdown(60, left => ctx.status(`⏱ ${left}s · Solved ${score}`), () => ctx.finish(score, `You built ${score} binary numbers in 60 seconds.`));
      next();
    },
  };

  // 7. Sort It Out
  const SORTS = [
    { q: "Planets, closest to the Sun first", items: ["Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"] },
    { q: "Planets, biggest first", items: ["Jupiter", "Saturn", "Uranus", "Neptune", "Earth", "Venus", "Mars", "Mercury"] },
    { q: "Computer data, smallest first", items: ["Bit", "Byte", "Kilobyte", "Megabyte", "Gigabyte", "Terabyte"] },
    { q: "Time, shortest first", items: ["Second", "Minute", "Hour", "Day", "Week", "Year", "Decade", "Century"] },
    { q: "Length, shortest first", items: ["Millimetre", "Centimetre", "Metre", "Kilometre"] },
    { q: "Rainbow colours, from the top", items: ["Red", "Orange", "Yellow", "Green", "Blue", "Indigo", "Violet"] },
    { q: "Life cycle of a frog, first to last", items: ["Egg", "Tadpole", "Froglet", "Adult frog"] },
    { q: "Numbers, smallest first", items: ["0.05", "0.5", "5", "50", "500", "5,000"] },
  ];
  GAMES["sort-it-out"] = {
    best: "high", unit: "points",
    run(ctx) {
      const rounds = shuffle(SORTS).slice(0, 5);
      let r = 0, step = 0, score = 0;
      const q = h("p", { class: "g-q" });
      const done = h("ol", { class: "g-done" });
      const opts = h("div", { class: "g-opts g-sort" });
      const fb = h("p", { class: "g-fb", "aria-live": "polite", text: "Tap them in order. +10 for each right tap, −5 for a wrong one." });
      ctx.body.append(q, opts, done, fb);
      const status = () => ctx.status(`Round ${r + 1} of ${rounds.length} · ${score} points`);
      function round() {
        if (r === rounds.length) return ctx.finish(score, `You finished all ${rounds.length} rounds with ${score} points.`);
        step = 0; status();
        q.textContent = rounds[r].q;
        done.replaceChildren();
        opts.replaceChildren(...shuffle(rounds[r].items).map(t => h("button", { class: "g-opt", type: "button", text: t, onclick: e => tap(e.currentTarget, t) })));
      }
      function tap(btn, t) {
        const want = rounds[r].items[step];
        if (t === want) {
          score += 10; step++;
          btn.remove(); done.append(h("li", { text: t }));
          if (step === rounds[r].items.length) { fb.textContent = "Round complete!"; fb.className = "g-fb ok"; r++; ctx.after(900, round); }
        } else {
          score = Math.max(0, score - 5);
          flash(btn, "shake");
          fb.textContent = `Not yet. What comes next after ${step ? rounds[r].items[step - 1] : "the start"}?`; fb.className = "g-fb bad";
        }
        status();
      }
      round();
    },
  };

  // 8. Code Breaker
  const PEGS = [["🔴", "Red"], ["🟠", "Orange"], ["🟡", "Yellow"], ["🟢", "Green"], ["🔵", "Blue"], ["🟣", "Purple"]];
  GAMES["code-breaker"] = {
    best: "low", unit: "guesses",
    run(ctx) {
      const secret = Array.from({ length: 4 }, () => rand(0, 5));
      let guess = [], tries = 0;
      const board = h("ol", { class: "g-board" });
      const cur = h("p", { class: "g-big g-cur", "aria-live": "polite" });
      const pal = h("div", { class: "g-pal" }, PEGS.map(([e, n], i) => h("button", { class: "g-peg", type: "button", "aria-label": n, text: e, onclick: () => add(i) })));
      const ctrls = h("div", { class: "g-row" },
        h("button", { class: "btn ghost-light", type: "button", text: "Undo", onclick: () => { guess.pop(); draw(); } }),
        h("button", { class: "btn", type: "button", text: "Guess", onclick: submit }));
      const help = h("p", { class: "g-fb", text: "The code has 4 colours (colours can repeat). ✔ = right colour in the right spot. ◐ = right colour, wrong spot." });
      ctx.body.append(help, board, cur, pal, ctrls);
      const status = () => ctx.status(`Guess ${Math.min(tries + 1, 10)} of 10`);
      const draw = () => { cur.textContent = [0, 1, 2, 3].map(i => guess[i] != null ? PEGS[guess[i]][0] : "⚪").join(" "); };
      function add(i) { if (guess.length < 4) guess.push(i); draw(); }
      function submit() {
        if (guess.length < 4) { flash(cur, "shake"); return; }
        tries++;
        let exact = 0, near = 0;
        const s = [], g = [];
        guess.forEach((c, i) => { if (c === secret[i]) exact++; else { s.push(secret[i]); g.push(c); } });
        g.forEach(c => { const k = s.indexOf(c); if (k > -1) { near++; s.splice(k, 1); } });
        board.append(h("li", {}, h("span", { text: guess.map(c => PEGS[c][0]).join(" ") }), h("small", { text: `✔ ${exact}  ◐ ${near}` })));
        guess = []; draw(); status();
        const code = secret.map(c => PEGS[c][0]).join(" ");
        if (exact === 4) ctx.after(400, () => ctx.finish(tries, `You cracked ${code} in ${tries} ${tries === 1 ? "guess" : "guesses"}!`));
        else if (tries === 10) ctx.after(400, () => ctx.finish(null, `Out of guesses. The code was ${code}.`));
      }
      status(); draw();
    },
  };

  // 9. Which Came First?
  const HISTORY = [["Pong", 1972], ["Space Invaders", 1978], ["Pac-Man", 1980], ["Donkey Kong", 1981], ["Tetris", 1984],
    ["Super Mario Bros.", 1985], ["The Legend of Zelda", 1986], ["Sonic the Hedgehog", 1991], ["Doom", 1993],
    ["Pokémon Red and Green", 1996], ["Half-Life", 1998], ["The Sims", 2000], ["Halo: Combat Evolved", 2001],
    ["World of Warcraft", 2004], ["Wii Sports", 2006], ["Portal", 2007], ["The Elder Scrolls V: Skyrim", 2011],
    ["Grand Theft Auto V", 2013], ["The Witcher 3: Wild Hunt", 2015], ["Fortnite", 2017], ["Among Us", 2018],
    ["Elden Ring", 2022], ["Baldur's Gate 3", 2023]];
  GAMES["which-came-first"] = {
    best: "high", unit: "/ 10",
    run(ctx) {
      const rounds = [];
      while (rounds.length < 10) {
        const [a, b] = shuffle(HISTORY);
        if (a[1] !== b[1] && !rounds.some(([x, y]) => x === a && y === b)) rounds.push([a, b]);
      }
      quiz(ctx, rounds, ([a, b]) => {
        const first = a[1] < b[1] ? a : b, later = first === a ? b : a;
        return {
          question: "Which game came out first?",
          options: [a, b].map(g => ({ label: g[0], right: g === first })),
          yes: `Right! ${first[0]} (${first[1]}) came before ${later[0]} (${later[1]}).`,
          no: `${first[0]} came out in ${first[1]}, before ${later[0]} in ${later[1]}.`,
        };
      });
    },
  };

  // 10. Word Guess
  const GUESS_WORDS = [["ASTRONAUT", "Space"], ["TELESCOPE", "Space"], ["ECLIPSE", "Space"], ["COMET", "Space"],
    ["SKELETON", "Human body"], ["LUNGS", "Human body"], ["HEART", "Human body"], ["KIDNEY", "Human body"],
    ["CONTINENT", "Geography"], ["PENINSULA", "Geography"], ["GLACIER", "Geography"], ["CANYON", "Geography"],
    ["TRIANGLE", "Maths"], ["FRACTION", "Maths"], ["DIAMETER", "Maths"], ["PERIMETER", "Maths"],
    ["ALGORITHM", "Computing"], ["PROCESSOR", "Computing"], ["KEYBOARD", "Computing"], ["PASSWORD", "Computing"],
    ["CHAMELEON", "Animals"], ["PENGUIN", "Animals"], ["OCTOPUS", "Animals"], ["CHEETAH", "Animals"],
    ["LEADERBOARD", "Gaming"], ["CHECKPOINT", "Gaming"], ["MULTIPLAYER", "Gaming"], ["ACHIEVEMENT", "Gaming"]];
  GAMES["word-guess"] = {
    best: "high", unit: "words",
    run(ctx) {
      let solved = 0, word = "", cat = "", lives = 6, used = new Set(), queue = shuffle(GUESS_WORDS), busy = false;
      const topic = h("p", { class: "g-q" });
      const shown = h("p", { class: "g-big g-letters" });
      const fb = h("p", { class: "g-fb", "aria-live": "polite" });
      const keys = h("div", { class: "g-keys" });
      const keyBtns = {};
      for (const ch of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
        keyBtns[ch] = h("button", { class: "g-key", type: "button", text: ch, onclick: () => guess(ch) });
        keys.append(keyBtns[ch]);
      }
      ctx.body.append(topic, shown, keys, fb);
      ctx.on(document, "keydown", e => {
        if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
        const k = e.key.toUpperCase();
        if (/^[A-Z]$/.test(k)) { e.preventDefault(); guess(k); }
      });
      const status = () => ctx.status(`${"❤️".repeat(lives)}${"🖤".repeat(6 - lives)} · ${solved} solved`);
      const draw = () => { shown.textContent = [...word].map(c => used.has(c) ? c : "_").join(" "); };
      function next() {
        if (!queue.length) queue = shuffle(GUESS_WORDS);
        [word, cat] = queue.pop();
        lives = 6; used = new Set(); busy = false;
        Object.values(keyBtns).forEach(b => { b.disabled = false; b.className = "g-key"; });
        topic.textContent = `Topic: ${cat} · ${word.length} letters`;
        fb.textContent = "Tap a letter or use your keyboard."; fb.className = "g-fb";
        draw(); status();
      }
      function guess(ch) {
        if (busy || used.has(ch)) return;
        used.add(ch);
        const b = keyBtns[ch]; b.disabled = true;
        if (word.includes(ch)) b.classList.add("ok");
        else { b.classList.add("bad"); lives--; flash(shown, "shake"); }
        draw(); status();
        if ([...word].every(c => used.has(c))) {
          solved++; busy = true; status();
          fb.textContent = `You got it: ${word}!`; fb.className = "g-fb ok";
          ctx.after(1200, next);
        } else if (lives === 0) {
          busy = true;
          used = new Set(word); draw();
          ctx.after(1200, () => ctx.finish(solved, `The word was ${word}. You solved ${solved} ${solved === 1 ? "word" : "words"} in a row.`));
        }
      }
      next();
    },
  };

  // ---------- The arcade: opening, closing and scoring ----------
  const stage = document.getElementById("g-stage");
  const hub = document.getElementById("g-hub");
  if (!stage || !hub) return;
  const $title = document.getElementById("g-title");
  const $subject = document.getElementById("g-subject");
  const $status = document.getElementById("g-status");
  const $body = document.getElementById("g-body");
  let cleanup = [];
  const sfx = name => window.AG_SFX && window.AG_SFX.play(name);
  const $sound = document.getElementById("g-sound");
  if ($sound && window.AG_SFX) window.AG_SFX.bind($sound); else if ($sound) $sound.hidden = true;

  // Quiz sounds: the quizzes mark answers with "ok" / "bad" / "shake" classes, so listen for those
  new MutationObserver(list => {
    let mark = null;
    for (const m of list) {
      const was = ` ${m.oldValue || ""} `, now = ` ${m.target.className} `;
      for (const c of ["ok", "bad", "shake", "wrong"]) if (now.includes(` ${c} `) && !was.includes(` ${c} `)) mark = mark === "bad" || c !== "ok" ? "bad" : "good";
    }
    if (mark) sfx(mark);
  }).observe(document.getElementById("g-body"), { subtree: true, attributes: true, attributeFilter: ["class"], attributeOldValue: true });
  document.getElementById("g-body").addEventListener("click", e => { if (e.target.closest("button:not(:disabled)") && !e.target.closest(".g-cv-wrap")) sfx("click"); });

  const fmtBest = (g, v) => `${v} ${g.unit}`;
  function showBests() {
    document.querySelectorAll("[data-best]").forEach(el => {
      const g = GAMES[el.dataset.best], v = store.get(el.dataset.best);
      el.textContent = g && v != null ? `Your best: ${fmtBest(g, v)}` : "";
    });
  }

  function stop() { cleanup.forEach(fn => fn()); cleanup = []; }

  function start(id) {
    const g = GAMES[id], card = hub.querySelector(`[data-game="${id}"]`);
    if (!g || !card) return close();
    stop();
    $title.textContent = card.querySelector("strong").textContent;
    $subject.textContent = card.querySelector(".g-meta span").textContent;
    $status.textContent = "";
    $body.replaceChildren();
    stage.style.setProperty("--c", card.style.getPropertyValue("--c"));
    hub.hidden = true; stage.hidden = false;

    const ctx = {
      body: h("div", { class: "g-play-area" }),
      status: t => { $status.textContent = t; },
      after(ms, fn) { const t = setTimeout(fn, ms); cleanup.push(() => clearTimeout(t)); },
      on(target, ev, fn) { target.addEventListener(ev, fn); cleanup.push(() => target.removeEventListener(ev, fn)); },
      onStop(fn) { cleanup.push(fn); },
      countdown(sec, tick, end) {
        const until = Date.now() + sec * 1000;
        let shown = -1;
        const loop = () => {
          const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
          tick(left);
          if (left !== shown) { shown = left; if (left > 0 && left <= 5) sfx("tick"); }
          if (left === 0) { clearInterval(t); end(); }
        };
        const t = setInterval(loop, 250);
        cleanup.push(() => clearInterval(t));
        ctx.after(0, loop);
      },
      finish(score, message) {
        stop();
        const prev = store.get(id);
        let record = false;
        if (score != null && (prev == null || (g.best === "low" ? score < prev : score > prev))) { store.set(id, score); record = prev != null; }
        const best = store.get(id);
        sfx(record || (score != null && prev == null) ? "win" : "over");
        $status.textContent = "Game over";
        const again = h("button", { class: "btn", type: "button", text: "Play again", onclick: () => start(id) });
        $body.replaceChildren(h("div", { class: "g-end" },
          h("p", { class: "g-big", text: score == null ? "So close!" : record ? "🏆 New best!" : "Well played!" }),
          h("p", { class: "g-q", text: message }),
          best != null ? h("p", { class: "g-fb", text: `Your best: ${fmtBest(g, best)}` }) : null,
          h("div", { class: "g-row" }, again, h("button", { class: "btn ghost-light", type: "button", text: "Pick another game", onclick: () => close() }))));
        showBests();
        again.focus();
      },
    };
    $body.append(ctx.body);
    g.run(ctx);
    stage.scrollIntoView({ block: "start" });
    if (!stage.contains(document.activeElement)) stage.focus({ preventScroll: true });
  }

  function close(push = true) {
    stop();
    stage.hidden = true; hub.hidden = false;
    $body.replaceChildren();
    if (push && location.hash) history.pushState(null, "", location.pathname + location.search);
    showBests();
  }

  hub.addEventListener("click", e => {
    const a = e.target.closest("[data-game]");
    if (!a) return;
    e.preventDefault();
    history.pushState(null, "", "#" + a.dataset.game);
    start(a.dataset.game);
  });
  document.getElementById("g-back").addEventListener("click", () => close());
  window.addEventListener("popstate", () => { const id = location.hash.slice(1); id && GAMES[id] ? start(id) : close(false); });

  showBests();
  const first = location.hash.slice(1);
  if (first && GAMES[first]) start(first);
})();
