// The screen of a phone. The game is wide, so on a phone held upright the whole page turns a quarter to the right by itself, and you hold the phone sideways.
// VIEW.w and VIEW.h: the size of the game's own picture. VIEW.at(e): where a finger or the mouse is on it. VIEW.box(el): where a part of the page is
(function () {
  var D = document.documentElement, ua = navigator.userAgent, is = function (q) { return matchMedia(q).matches; }, last = '', rules = null;
  var phone = is('(pointer:coarse)') && (!is('(any-pointer:fine)') || /Android|iPhone|iPad|iPod/.test(ua)); // a phone with a pen is still a phone
  // the style sheet asks how wide and how high the screen is: turned, the two change places
  function sheet(turn) {
    if (!rules) { rules = []; for (var i = 0; i < document.styleSheets.length; i++) { var s = document.styleSheets[i]; if (!/game\.css/.test(s.href || '')) continue; try { for (var k = 0; k < s.cssRules.length; k++) { var r = s.cssRules[k]; if (r.media && /width|height/.test(r.media.mediaText)) rules.push([r.media, r.media.mediaText, r.media.mediaText.replace(/width|height/g, function (m) { return m === 'width' ? 'height' : 'width'; })]); } } catch (e) {} } }
    for (var n = 0; n < rules.length; n++) rules[n][0].mediaText = rules[n][turn ? 2 : 1];
  }
  function fit() {
    var t = phone && innerHeight > innerWidth, st = D.style; last = innerWidth + 'x' + innerHeight; if (t !== VIEW.turn) { VIEW.turn = t; D.classList.toggle('turn', t); sheet(t); }
    if (t) { st.setProperty('--w', innerHeight + 'px'); st.setProperty('--h', innerWidth + 'px'); st.setProperty('--vw', innerHeight / 100 + 'px'); st.setProperty('--vh', innerWidth / 100 + 'px'); } else for (var k of ['--w', '--h', '--vw', '--vh']) st.removeProperty(k);
  }
  window.VIEW = {
    phone: phone, turn: false, get w() { return this.turn ? innerHeight : innerWidth; }, get h() { return this.turn ? innerWidth : innerHeight; },
    at: function (e) { return this.turn ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY]; },
    box: function (el) { var b = el.getBoundingClientRect(); return this.turn ? { left: b.top, right: b.bottom, top: innerWidth - b.right, bottom: innerWidth - b.left, width: b.height, height: b.width } : b; },
    // Android can turn the screen for real once the game fills it. That needs a tap, so the start button asks for it. Where it is not allowed the page stays turned
    full: function () { if (!phone || !/Android/.test(ua) || document.fullscreenElement || !D.requestFullscreen) return; try { var p = D.requestFullscreen({ navigationUI: 'hide' }); if (p) p.then(function () { var o = screen.orientation; return o && o.lock ? o.lock('landscape') : 0; }).catch(function () {}); } catch (e) {} }
  };
  fit(); if (!phone) return; addEventListener('resize', fit); // before the game's own, so it always sees the new size
  addEventListener('orientationchange', function () { [150, 500].forEach(function (ms) { setTimeout(function () { if (last !== innerWidth + 'x' + innerHeight) dispatchEvent(new Event('resize')); }, ms); }); }); // some phones tell the new size late
})();
