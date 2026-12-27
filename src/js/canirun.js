// AashGaming: "Can I run it?" checker. Game and parts data load from canirun.json.
{
  const $ = s => document.querySelector(s);
  const SRC = document.currentScript.dataset.src;
  window.AG_SHOP = { domain: document.currentScript.dataset.amazon || 'amazon.com', tag: document.currentScript.dataset.tag || '' };
  fetch(SRC).then(r => r.json()).then(start).catch(() => {
    $('#cir-result').textContent = "Sorry, the game list didn't load. Please refresh the page.";
  });
}

function start(data) {
  const $ = s => document.querySelector(s);
  const form = $('#cir-form');
  const out = $('#cir-result');
  const KEY = 'ag-mypc';

  // Names are matched loosely: case, brand words and punctuation are ignored
  // (same rules as the script that matched Steam's requirements, so names always line up)
  const norm = s => String(s || '').toLowerCase().replace(/[™®]/g, ' ')
    .replace(/core(?=i\d)/g, 'core ')
    .replace(/([a-z])(\d)/g, '$1 $2').replace(/(\d)([a-z])/g, '$1 $2')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b(nvidia|amd|ati|intel|geforce|radeon|core|graphics|with|max q|laptop gpu|r|tm|cpu|processor)\b/g, ' ')
    .replace(/\s+/g, ' ').trim();
  const table = list => list.map(([name, score]) => ({ name, score, key: norm(name), any: /\(any\)/.test(name) }));
  const CPUS = table(data.cpus);
  const GPUS = table(data.gpus);

  // Fill the search lists
  const fill = (id, names) => { const dl = $(id); names.forEach(n => { const o = document.createElement('option'); o.value = n; dl.append(o); }); };
  fill('#cir-games', data.games.map(g => g.name).sort((a, b) => a.localeCompare(b)));
  const real = p => !/\(any\)/.test(p[0]);   // general "(any)" entries are only for matching requirements
  fill('#cir-gpus', data.gpus.filter(real).map(p => p[0]));
  fill('#cir-cpus', data.cpus.filter(real).map(p => p[0]));
  $('#cir-game-hint').textContent = data.games.length + ' games to choose from.';

  const gameKey = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const currentGame = () => {
    const k = gameKey($('#cir-game').value);
    return k ? (data.games.find(g => gameKey(g.name) === k) || null) : null;
  };

  const find = (list, text) => {
    const k = norm(text);
    if (!k) return null;
    return list.find(p => p.key === k) ||
      // longest name contained in what was typed (e.g. "RTX 3060 12GB" -> RTX 3060)
      list.filter(p => !p.any && (' ' + k + ' ').includes(' ' + p.key + ' ')).sort((a, b) => b.key.length - a.key.length)[0] || null;
  };
  // A requirement is met by ANY of the parts it lists, so the bar is the lowest of them
  // of your part's brand, or of all of them if your brand isn't listed (see canirun-core.js)
  const need = (names, list, mine) => AGSpec.bar((names || []).map(n => find(list, n)).filter(Boolean), mine ? AGSpec.brand(mine.name) : '');

  const levels = (have, min, rec) => {
    if (min == null && rec == null) return { cls: 'na', label: 'Not listed' };   // the game doesn't say
    if (have == null) return { cls: 'unk', label: 'Not checked' };
    if (rec != null && have >= rec) return { cls: 'rec', label: 'Recommended' };
    if (min == null || have >= min) return { cls: 'min', label: 'Minimum' };
    return { cls: 'low', label: 'Below minimum' };
  };

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  function check() {
    const game = currentGame();
    if (!game) {
      $('#cir-game-hint').textContent = 'Pick a game from the list first: start typing its name.';
      $('#cir-game').focus();
      return;
    }
    $('#cir-game-hint').textContent = '';
    const gpu = find(GPUS, $('#cir-gpu').value);
    const cpu = find(CPUS, $('#cir-cpu').value);
    const ram = +$('#cir-ram').value;
    const diskRaw = $('#cir-disk').value.trim();
    const disk = diskRaw === '' ? null : +diskRaw;
    const min = game.min || {}, rec = game.rec || null;

    $('#cir-gpu-hint').textContent = $('#cir-gpu').value && !gpu ? "We don't know that card yet, so it can't be checked. Try picking it from the list." : '';
    $('#cir-cpu-hint').textContent = $('#cir-cpu').value && !cpu ? "We don't know that processor yet, so it can't be checked. Try picking it from the list." : '';

    const gb = n => n ? n + ' GB' : 'Not listed';
    const rows = [
      { part: 'Graphics', yours: gpu ? gpu.name : ($('#cir-gpu').value.trim() || 'Not entered'),
        lv: gpu && game.rt && !AGSpec.hasRt(gpu.name) ? { cls: 'low', label: 'No ray tracing' }
          : levels(gpu?.score, min.gpu_score ?? need(min.gpu, GPUS, gpu), rec ? (rec.gpu_score ?? need(rec.gpu, GPUS, gpu)) : null),
        min: min.text_gpu, rec: rec?.text_gpu },
      { part: 'Processor', yours: cpu ? cpu.name : ($('#cir-cpu').value.trim() || 'Not entered'),
        lv: levels(cpu?.score, need(min.cpu, CPUS, cpu), rec ? need(rec.cpu, CPUS, cpu) : null),
        min: min.text_cpu, rec: rec?.text_cpu },
      { part: 'Memory', yours: ram + ' GB', lv: levels(ram, min.ram, rec?.ram), min: gb(min.ram), rec: rec ? gb(rec.ram) : null },
      { part: 'Storage', yours: disk == null ? 'Not entered' : disk + ' GB free', lv: levels(disk, min.storage, rec?.storage), min: gb(min.storage), rec: rec ? gb(rec.storage) : null },
    ];

    const lvs = rows.map(r => r.lv.cls).filter(c => c !== 'na');
    const verdict = lvs.includes('low') ? ['low', "Your PC is below the minimum", 'At least one part falls short, so the game may not start or may run badly.']
      : lvs.includes('unk') ? ['unk', 'Almost there', 'Fill in every part to get a full answer.']
      : !rec ? ['min', 'Yes, you can run it', 'Your PC meets the minimum requirements. This game only lists minimum specs.']
      : lvs.every(c => c === 'rec') ? ['rec', 'Yes, it should run well', 'Your PC meets the recommended requirements.']
      : ['min', 'Yes, you can run it', 'Your PC meets the minimum requirements. Lower settings may be needed in places.'];

    out.replaceChildren();
    out.append(el('small', 'cir-game', game.name));
    const v = el('div', 'cir-verdict ' + verdict[0]);
    v.append(el('strong', null, verdict[1]), el('span', null, verdict[2]));
    out.append(v);

    const t = el('table', 'cir-table');
    const head = t.createTHead().insertRow();
    ['', 'Yours', 'Minimum', rec ? 'Recommended' : null].filter(x => x !== null).forEach(h => head.append(el('th', null, h)));
    const body = t.createTBody();
    rows.forEach(r => {
      const tr = body.insertRow();
      tr.append(el('th', null, r.part));
      const you = el('td');
      you.append(el('span', null, r.yours), el('span', 'cir-badge ' + r.lv.cls, r.lv.label));
      const mn = el('td', null, r.min || '–'); mn.dataset.label = 'Minimum';
      you.dataset.label = 'Yours';
      tr.append(you, mn);
      if (rec) { const rc = el('td', null, r.rec || '–'); rc.dataset.label = 'Recommended'; tr.append(rc); }
    });
    out.append(t);
    // Upgrade ideas for parts that fall short of the recommended (or minimum) specs
    const shop = window.AG_SHOP || { domain: 'amazon.com', tag: '' };
    const shopUrl = q => 'https://www.' + shop.domain + '/s?k=' + encodeURIComponent(q) + (shop.tag ? '&tag=' + encodeURIComponent(shop.tag) : '');
    const firstMeeting = (names, list, target) => names.map(n => find(list, n)).filter(p => p && p.score >= target(p)).sort((a, b) => a.score - b.score)[0];
    const goal = rec || min;
    const gpuGoal = p => game.rt && !AGSpec.hasRt(p.name) ? Infinity : (goal.gpu_score ?? need(goal.gpu, GPUS, p));
    const cpuGoal = p => need(goal.cpu, CPUS, p);
    const ideas = [];
    if (gpu && gpu.score < gpuGoal(gpu)) {
      const pick = firstMeeting(data.upgrades.gpus, GPUS, gpuGoal);
      if (pick) ideas.push(['Graphics card', pick.name + ' or faster', pick.name]);
    }
    if (cpu && cpu.score < cpuGoal(cpu)) {
      const pick = firstMeeting(data.upgrades.cpus, CPUS, cpuGoal);
      if (pick) ideas.push(['Processor', pick.name + ' or faster', pick.name + ' processor']);
    }
    const ramNeed = rec ? rec.ram : min.ram;
    if (ramNeed && ram < ramNeed) { const gb = ramNeed <= 16 ? 16 : 32; ideas.push(['Memory', gb + ' GB RAM kit', gb + 'GB RAM kit desktop']); }
    const diskNeed = rec ? rec.storage : min.storage;
    if (disk != null && diskNeed && disk < diskNeed) ideas.push(['Storage', '1 TB NVMe SSD', '1TB NVMe SSD']);
    if (ideas.length) {
      const box = el('div', 'cir-up');
      box.append(el('h4', null, 'Upgrade ideas'));
      const ul = el('ul');
      ideas.forEach(([part, label, q]) => {
        const li = el('li'); li.append(el('strong', null, part + ': '));
        const a = el('a', null, label); a.href = shopUrl(q); a.rel = 'sponsored noopener'; a.target = '_blank';
        li.append(a, el('span', null, ' (search on Amazon)')); ul.append(li);
      });
      box.append(ul, el('p', null, 'A current part that meets the ' + (rec ? 'recommended' : 'minimum') + ' specs. Check that it fits your PC (motherboard, power supply, RAM type) before buying.' + (shop.tag ? ' These are affiliate links: we may earn a small commission at no extra cost to you.' : '')));
      out.append(box);
    }

    const src = el('a', 'cir-src', 'Official requirements on Steam');
    src.href = game.source; src.rel = 'noopener';
    out.append(src);
    if (game.page) {
      const more = el('a', 'cir-src', 'More about running this game');
      more.href = 'can-i-run-it/' + game.page + '.html'; more.style.marginLeft = '18px';
      out.append(more);
    }

    try { localStorage.setItem(KEY, JSON.stringify({ gpu: $('#cir-gpu').value, cpu: $('#cir-cpu').value, ram, disk: diskRaw })); } catch (e) {}
  }

  // Remember the visitor's parts in this browser
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s) { $('#cir-gpu').value = s.gpu || ''; $('#cir-cpu').value = s.cpu || ''; $('#cir-ram').value = String(s.ram || 16); $('#cir-disk').value = s.disk || ''; }
  } catch (e) {}

  // Pre-select a game from the address, e.g. can-i-run-it.html#elden-ring
  const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const fromHash = () => {
    const want = decodeURIComponent(location.hash.slice(1));
    const g = data.games.find(x => slug(x.name) === want);
    if (g) { $('#cir-game').value = g.name; if (out.querySelector('table')) check(); }
  };
  fromHash();
  window.addEventListener('hashchange', fromHash);

  form.addEventListener('submit', e => { e.preventDefault(); check(); out.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); });
  $('#cir-game').addEventListener('change', () => { if (currentGame() && out.querySelector('table')) check(); });

  // Detect: the browser can tell us the graphics card name (not the processor or exact memory)
  $('#cir-detect').addEventListener('click', () => {
    const hint = $('#cir-gpu-hint');
    let name = '';
    try {
      const gl = document.createElement('canvas').getContext('webgl');
      const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
      name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
    } catch (e) {}
    // e.g. "ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002504) Direct3D11 ...)"
    const inner = (name.match(/ANGLE \([^,]*,\s*([^(,]+)/) || [])[1] || name;
    const hit = find(GPUS, inner);
    if (hit) {
      $('#cir-gpu').value = hit.name;
      hint.textContent = 'Found: ' + hit.name + '. Check it matches your card.';
    } else {
      hint.textContent = inner ? 'Your browser reports "' + inner.trim() + '", which isn\'t in our list. Pick the closest card.' : "Your browser didn't share your graphics card. Please pick it from the list.";
    }
    const mem = navigator.deviceMemory;
    const threads = navigator.hardwareConcurrency;
    if (threads) $('#cir-cpu-hint').textContent = 'Your processor has ' + threads + ' threads. Browsers can\'t show its name, so please enter it.' + (mem ? ' Your browser reports at least ' + mem + ' GB of memory.' : '');
  });
}
