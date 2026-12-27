// AashGaming — site interactions
{
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // Current year in footer
  const yr = $('#yr');
  if (yr) yr.textContent = new Date().getFullYear();

  // Mobile menu
  const head = $('.site-head');
  const burger = $('.burger');
  if (burger && head) {
    burger.addEventListener('click', () => {
      const open = head.classList.toggle('open');
      burger.setAttribute('aria-expanded', open);
      burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    $$('.menu a').forEach(a => a.addEventListener('click', () => {
      head.classList.remove('open');
      burger.setAttribute('aria-expanded', 'false');
    }));
  }

  // News filter + search
  const cards = $$('#cards .card');
  const empty = $('#empty');
  const chips = $$('.chip[data-f]');
  const q = $('#q');
  const cat = $('#cat');
  const more = $('#more');
  let platform = 'all';
  let showAll = false;
  let onlyTracked = false;

  const apply = () => {
    const term = (q?.value || '').trim().toLowerCase();
    const topic = cat ? cat.value : 'all';
    const filtering = term || platform !== 'all' || topic !== 'all';
    let shown = 0;
    cards.forEach(c => {
      const ok = (platform === 'all' || (c.dataset.p || '').split(' ').includes(platform)) &&
        (topic === 'all' || c.dataset.c === topic) &&
        (!term || c.textContent.toLowerCase().includes(term)) &&
        (!onlyTracked || c.classList.contains('on')) &&
        (showAll || filtering || !c.dataset.extra);
      c.hidden = !ok;
      if (ok) shown++;
    });
    if (empty) empty.hidden = shown > 0;
    $$('#cards .month').forEach(h => {
      let n = h.nextElementSibling, any = false;
      while (n && !n.classList.contains('month')) {
        if (n.classList.contains('card') && !n.hidden) any = true;
        n = n.nextElementSibling;
      }
      h.hidden = !any;
    });
    if (more) more.hidden = showAll || filtering || !cards.some(c => c.dataset.extra);
    const fn = $('#fnote');
    if (fn) { fn.hidden = !term; $('#fterm').textContent = '“' + q.value.trim() + '”'; }
  };
  $('#fclear')?.addEventListener('click', () => { q.value = ''; apply(); });
  if (cards.length) apply();

  chips.forEach(ch => ch.addEventListener('click', () => {
    platform = ch.dataset.f;
    chips.forEach(c => c.setAttribute('aria-pressed', c === ch));
    apply();
  }));

  cat?.addEventListener('change', apply);
  more?.addEventListener('click', () => {
    showAll = true;
    apply();
    cards.find(c => c.dataset.extra && !c.hidden)?.focus();
  });

  if (q) {
    q.addEventListener('input', apply);
    q.addEventListener('keydown', e => {
      if (e.key === 'Enter') ($('#news') || $('#videos'))?.scrollIntoView();
    });
  }

  // Sorting (gameplay and reviews pages)
  const sort = $('#sort');
  const grid = $('#cards');
  if (sort && grid) {
    sort.addEventListener('change', () => {
      const by = sort.value;
      const key = c => by === 'new' ? +c.dataset.i : +(c.dataset.len || c.dataset.s);
      cards.sort((a, b) => by === 'long' ? key(b) - key(a) : key(a) - key(b))
        .forEach(c => grid.insertBefore(c, empty));
    });
  }

  // Series cards and topic tags: filter the list by that word
  $$('.ser, .tags button').forEach(s => s.addEventListener('click', () => {
    if (!q) return;
    q.value = s.dataset.q;
    platform = 'all';
    chips.forEach(c => c.setAttribute('aria-pressed', c.dataset.f === 'all'));
    if (cat) cat.value = 'all';
    apply();
    if (s.tagName === 'BUTTON') $('#news')?.scrollIntoView();
  }));

  // Game tiles (guides page): filter the grid by game
  const tiles = $$('.gtile');
  tiles.forEach(t => t.addEventListener('click', () => {
    if (!cat) return;
    const on = t.getAttribute('aria-pressed') !== 'true';
    cat.value = on ? t.dataset.g : 'all';
    tiles.forEach(x => x.setAttribute('aria-pressed', on && x === t));
    apply();
    if (on) $('#news')?.scrollIntoView();
  }));
  cat?.addEventListener('change', () => tiles.forEach(x => x.setAttribute('aria-pressed', x.dataset.g === cat.value)));

  // Series scroller arrows
  const list = $('#series-list');
  $$('.arrow:not([data-for])').forEach(b => b.addEventListener('click', () => {
    if (list) list.scrollBy({ left: +b.dataset.dir * list.clientWidth * 0.8, behavior: 'smooth' });
  }));

  // Featured player: plays the video's YouTube ID (the "youtube:" line in its file)
  const player = $('#player');
  const play = $('#play');
  const embed = (id, title) => {
    const f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1';
    f.title = title;
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    $('iframe, #play', player).replaceWith(f);
  };
  const okId = id => id && /^[\w-]{6,20}$/.test(id);
  if (player && play) {
    play.addEventListener('click', () => {
      const id = player.dataset.yt;
      if (okId(id)) embed(id, play.getAttribute('aria-label'));
      else $('#player-msg').hidden = false;
    });
    // Clicking a video card plays it in the big player
    $$('#cards .card[data-yt]').forEach(c => c.addEventListener('click', e => {
      if (!okId(c.dataset.yt) || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      player.dataset.yt = c.dataset.yt;
      const t = $('#now-title');
      if (t) t.textContent = c.dataset.title;
      const txt = $('#now-text');
      if (txt) txt.hidden = true;
      embed(c.dataset.yt, c.dataset.title);
      player.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }));
  }

  // Release calendar: days left, countdown, tracking
  const rows = $$('.rrow');
  if (rows.length) {
    const MON = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    const parse = d => { const [y, m, dd] = d.split('-').map(Number); return new Date(y, m - 1, dd); };
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const monthList = $('#month-list');
    let monthItems = '';

    rows.forEach(r => {
      const d = r.dataset.date;
      if (!d) return;
      const when = parse(d);
      const days = Math.round((when - today) / 864e5);
      const left = $('[data-left]', r);
      left.textContent = days < 0 ? 'Out now' : days === 0 ? 'Out today' : days === 1 ? 'Tomorrow' : 'In ' + days + ' days';
      if (days < 0) r.classList.add('past');
      if (days >= 0 && when.getMonth() === today.getMonth() && when.getFullYear() === today.getFullYear()) {
        const name = $('strong', r).textContent;
        monthItems += '<li><span class="date"><small>' + $('.date small', r).textContent + '</small><b>' + when.getDate() + '</b></span><span class="t"><strong></strong><small class="p">' + left.textContent + '</small></span></li>';
        r.dataset.monthName = name;
      }
    });
    if (monthList) {
      monthList.innerHTML = monthItems || '<li><span class="t"><small class="p">Nothing else out this month.</small></span></li>';
      // names set as text, never as markup
      const names = rows.filter(r => r.dataset.monthName).map(r => r.dataset.monthName);
      $$('strong', monthList).forEach((el, i) => { el.textContent = names[i]; });
    }

    // Countdown to the next big release (falls back to the next release of any size)
    const upcoming = rows.filter(r => r.dataset.date && parse(r.dataset.date) >= today);
    const next = upcoming.find(r => r.classList.contains('big')) || upcoming[0];
    if (next && $('#countdown')) {
      const when = parse(next.dataset.date);
      $('#cd-title').textContent = $('strong', next).textContent;
      // Show the counted-down game's own art in the big box
      const artBox = $('.lead-main .art');
      if (artBox && next.dataset.art) {
        const img = document.createElement('img');
        img.src = next.dataset.art;
        img.alt = $('strong', next).textContent + ' artwork';
        artBox.replaceChildren(img);
      }
      $('#cd-sub').textContent = $('.rinfo small', next).textContent.split(' · ').slice(0, -1).join(' · ') + ' · ' + when.getDate() + ' ' + MON[when.getMonth()] + ' ' + when.getFullYear();
      const set = (id, v) => { $(id).textContent = String(v).padStart(2, '0'); };
      const tick = () => {
        let ms = when - new Date();
        if (ms <= 0) { $('#countdown').innerHTML = '<b class="out">Out now!</b>'; clearInterval(timer); return; }
        const d = Math.floor(ms / 864e5); ms -= d * 864e5;
        const h = Math.floor(ms / 36e5); ms -= h * 36e5;
        const m = Math.floor(ms / 6e4); ms -= m * 6e4;
        $('#cd-d').textContent = d; set('#cd-h', h); set('#cd-m', m); set('#cd-s', Math.floor(ms / 1e3));
      };
      const timer = setInterval(tick, 1000);
      tick();
    }

    // Tracking, saved in this browser
    let tracked = [];
    try { tracked = JSON.parse(localStorage.getItem('ag-tracked') || '[]'); } catch (e) { tracked = []; }
    const save = () => { try { localStorage.setItem('ag-tracked', JSON.stringify(tracked)); } catch (e) {} };
    const tcount = $('#tcount');
    const paint = () => {
      rows.forEach(r => {
        const on = tracked.includes(r.dataset.id);
        r.classList.toggle('on', on);
        const b = $('.track', r);
        b.setAttribute('aria-pressed', on);
        b.textContent = on ? 'Tracking' : 'Track';
      });
      if (tcount) tcount.textContent = tracked.length;
    };
    rows.forEach(r => $('.track', r).addEventListener('click', () => {
      const id = r.dataset.id;
      tracked = tracked.includes(id) ? tracked.filter(x => x !== id) : [...tracked, id];
      save(); paint(); apply();
    }));
    const tb = $('#tracked');
    tb?.addEventListener('click', () => {
      onlyTracked = !onlyTracked;
      tb.setAttribute('aria-pressed', onlyTracked);
      apply();
    });
    paint(); apply();
  }

  // Contact form (front-end only: connect it to a form service such as Formspree)
  const cform = $('#cform');
  if (cform) {
    const cmsg = $('#cmsg');
    cform.addEventListener('submit', e => {
      e.preventDefault();
      const bad = [['#cn', v => v.length > 0, 'your name'], ['#ce', v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'a valid email'], ['#cm', v => v.length > 4, 'a message']]
        .find(([id, ok]) => !ok($(id).value.trim()));
      if (bad) {
        cmsg.textContent = 'Please add ' + bad[2] + '.';
        cmsg.className = 'msg bad';
        $(bad[0]).focus();
        return;
      }
      // TODO: send the form to your form service here, then show success.
      cmsg.textContent = 'Looks good! (Demo form: nothing is sent until it is connected to a form service.)';
      cmsg.className = 'msg';
      cform.reset();
    });
  }

  // Newsletter form (front-end only: connect it to your email service)
  const form = $('#signup');
  if (form) {
    const msg = $('#msg');
    const em = $('#em');
    form.addEventListener('submit', e => {
      e.preventDefault();
      const v = em.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
        msg.textContent = 'Please enter a valid email address.';
        msg.className = 'msg bad';
        em.focus();
        return;
      }
      // TODO: send `v` to your newsletter provider here, then show success.
      msg.textContent = 'Looks good! (Demo form: nothing is sent until it is connected to an email service.)';
      msg.className = 'msg';
      form.reset();
    });
  }
}

// Game trailers on the homepage and Games page: the video is only downloaded when clicked
document.querySelectorAll('.game-trailer .player').forEach(box => {
  const btn = box.querySelector('.screen'), msg = box.querySelector('.player-msg');
  btn.addEventListener('click', () => {
    const v = document.createElement('video');
    v.controls = true;
    v.playsInline = true;
    v.poster = btn.querySelector('img').src;
    v.setAttribute('aria-label', box.dataset.title);
    v.addEventListener('error', () => { v.replaceWith(btn); msg.hidden = false; });
    v.src = box.dataset.video;
    msg.hidden = true;
    btn.replaceWith(v);
    v.focus();
    v.play().catch(() => {});
    const stage = document.getElementById('g-stage'); // stop when a game is opened on the Games page
    if (stage) new MutationObserver(() => v.pause()).observe(stage, { attributeFilter: ['hidden'] });
  });
});

// Trailer players in articles: load the YouTube video only when clicked
document.querySelectorAll('.trailer .player').forEach(box => {
  const btn = box.querySelector('.trailer-play');
  btn?.addEventListener('click', () => {
    const id = box.dataset.yt;
    if (!/^[\w-]{6,20}$/.test(id)) return;
    const f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1';
    f.title = btn.getAttribute('aria-label');
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    btn.replaceWith(f);
  });
});

// Video guides: chapter buttons jump the video to that moment
document.querySelectorAll('.video-guide').forEach(box => {
  const player = box.querySelector('.player');
  box.querySelectorAll('.vchapters button').forEach(b => b.addEventListener('click', () => {
    const id = player.dataset.yt, start = +b.dataset.start || 0;
    if (!/^[\w-]{6,20}$/.test(id)) return;
    const src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&start=' + start;
    let f = player.querySelector('iframe');
    if (!f) {
      f = document.createElement('iframe');
      f.title = 'Video guide';
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.allowFullscreen = true;
      (player.querySelector('.trailer-play') || player.firstElementChild).replaceWith(f);
    }
    f.src = src;
    player.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }));
});
