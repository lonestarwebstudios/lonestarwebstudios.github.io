(function () {
  var doc = document, root = doc.documentElement;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* menu on phones */
  var btn = doc.querySelector('.menu-btn');
  function menu(open) { root.classList.toggle('menu-open', open); btn.setAttribute('aria-expanded', String(open)); btn.textContent = open ? 'Close' : 'Menu'; }
  if (btn) {
    btn.addEventListener('click', function () { menu(!root.classList.contains('menu-open')); });
    doc.querySelectorAll('#nav a').forEach(function (a) { a.addEventListener('click', function () { menu(false); }); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') menu(false); });
  }

  /* The flight: one scroll plays it from space to downtown Houston in about three seconds.
     The page is two ordinary screens (Earth, then Houston) the whole time, so nothing moves when it ends and scrolling back up is plain scrolling.
     Scrolling again while it plays speeds it up; scrolling up goes back to Earth. Links and the scroll bar always work. */
  var sec = doc.getElementById('flight');
  if (sec) {
    var SECONDS = 2.6;                                        // plus about 0.4 s for the camera to settle
    var canvas = sec.querySelector('canvas'), open = sec.querySelector('.open'), land = sec.querySelector('.land'), melt = sec.querySelector('.melt');
    var ss = function (a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    var fly = null, ready = false, state = 'idle', u = 0, fast = 1, last = 0, raf = 0, at = 0, asked = 0, wheelAt = 0, settle = 0, ty = null, fresh = false;

    var landTop = function () { return Math.round(sec.offsetTop + land.offsetTop); };
    var tone = function () {
      if (state === 'play' || state === 'back') return;
      var y = scrollY, l = landTop();
      root.classList.toggle('day', y > l - 44);
      root.classList.toggle('past', y > l + 24); root.classList.toggle('mid', y > 30 && y <= l - 44);
    };
    var clear = function () { [open, land, melt].forEach(function (e) { e.removeAttribute('style'); }); root.classList.remove('playing'); };
    var overlay = function (p) {
      at = p; if (state !== 'play' && state !== 'back') return;
      var o = 1 - ss(0.02, 0.13, p), l = ss(0.9, 0.985, p);
      open.style.opacity = o; open.style.visibility = o < 0.01 ? 'hidden' : 'visible'; open.style.transform = 'translateY(' + (-60 * (1 - o)).toFixed(1) + 'px)';
      land.style.opacity = l; land.style.visibility = l < 0.01 ? 'hidden' : 'visible'; land.style.transform = 'translateY(' + (18 * (1 - l)).toFixed(1) + 'px)';
      melt.style.opacity = ss(0.88, 1, p);
      root.classList.toggle('day', p > 0.84);
      if (state === 'back' && p < 0.008) { state = 'idle'; clear(); tone(); }
      if (state === 'play' && u >= 1 && p > 0.994) finish();
    };
    /* more time for the turn of the globe than for the drop */
    var path = function (x) { return x < 0.5 ? 0.44 * x / 0.5 : 0.44 + 0.56 * (x - 0.5) / 0.5; };
    var step = function (now) {
      raf = 0; if (state !== 'play') return;
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now;
      var i = fly.info(), have = (i.maps + (i.city ? 1 : 0)) / 12;       // on a slow connection, wait for the close-up maps instead of flying into a blur
      u = Math.min(1, u + dt / SECONDS * fast * (have < 1 && path(u) > 0.2 + 0.7 * have ? 0.25 : 1));
      fly.set(path(u)); if (u < 1) raf = requestAnimationFrame(step);
    };
    var play = function () {
      asked = 0; if (state !== 'idle' && state !== 'back') return;
      state = 'play'; fast = 1; last = 0; root.classList.add('playing'); if (!raf) raf = requestAnimationFrame(step);
    };
    var stop = function () { if (state !== 'play') return; state = 'back'; u = 0; fly.set(0); };
    var finish = function () {
      state = 'done'; settle = performance.now() + 700; clear(); root.classList.add('done');
      scrollTo({ top: landTop(), behavior: 'instant' }); tone();
    };
    /* arrived further down by a link, the scroll bar or a reload: no flight, just the two pictures */
    var skip = function () { state = 'done'; u = 0; clear(); root.classList.add('done', 'no-flight'); if (fly) { fly.visible(false); fly = null; } };
    var plain = function () { state = 'done'; fly = null; clear(); root.classList.remove('fly', 'gl', 'done', 'no-flight'); tone(); };
    var onScroll = function () { if (state !== 'done' && root.classList.contains('fly') && scrollY > landTop() * 0.12) skip(); tone(); };
    addEventListener('scroll', onScroll, { passive: true });

    /* true when a downward move belongs to the flight */
    var take = function () {
      if (state === 'done' || !root.classList.contains('fly') || root.classList.contains('menu-open')) return false;
      if (ready) { play(); return true; }
      var now = performance.now(); if (!asked) asked = now; return now - asked < 1500;      // still loading: hold briefly, then let the page scroll
    };
    var controls = function () {
      addEventListener('wheel', function (e) {
        if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
        var now = performance.now(), gap = now - wheelAt; wheelAt = now;
        if (e.deltaY < 0) { stop(); settle = 0; return; }
        if (state === 'play') { e.preventDefault(); if (gap > 250) fast = 1.8; return; }
        if (e.deltaY > 0 && take()) { e.preventDefault(); return; }
        if (now < settle && gap < 120) e.preventDefault();    // leftover trackpad glide should not carry past Houston
      }, { passive: false });
      addEventListener('touchstart', function (e) { ty = e.touches.length === 1 ? e.touches[0].clientY : null; fresh = true; }, { passive: true });
      addEventListener('touchmove', function (e) {
        if (ty === null || e.touches.length > 1 || !e.cancelable) return;
        var d = ty - e.touches[0].clientY;
        if (state === 'play') { e.preventDefault(); if (d < -12) stop(); else if (d > 12 && fresh) fast = 1.8; fresh = false; return; }
        if (d > 0 && state !== 'done') { if (d <= 5) { if (root.classList.contains('fly') && !root.classList.contains('menu-open')) e.preventDefault(); } else if (take()) { e.preventDefault(); fresh = false; } }
      }, { passive: false });
      doc.addEventListener('keydown', function (e) {
        var k = e.key, el = e.target;
        if (e.metaKey || e.ctrlKey || e.altKey || (el && el.closest && el.closest('input,select,textarea') ) || (k === ' ' && el && el.closest && el.closest('a,button'))) return;
        if (k === 'ArrowUp' || k === 'PageUp' || k === 'Home' || k === 'Escape' || (k === ' ' && e.shiftKey)) { stop(); return; }
        if (k === 'ArrowDown' || k === 'PageDown' || k === ' ') { if (state === 'play') { e.preventDefault(); if (!e.repeat) fast = 1.8; } else if (take()) e.preventDefault(); }
      });
      doc.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a[href],button')) stop(); }, true);
    };

    var can = !reduce && 'DecompressionStream' in window && 'createImageBitmap' in window;
    if (can) { try { can = !!doc.createElement('canvas').getContext('webgl2'); } catch (e) { can = false; } }
    if (can) {
      root.classList.add('fly');
      canvas.addEventListener('flight-lost', plain);
      controls();
      var small = Math.min(screen.width, screen.height) < 700 || (navigator.connection && navigator.connection.saveData);
      var start = function () {
        onScroll(); if (state === 'done') return;
        import('./assets/flight/flight.js').then(function (m) {
          if (state === 'done') return;
          fly = m.createFlight(canvas, { small: small, onReady: function () { if (state === 'done') return; ready = true; root.classList.add('gl'); if (asked && performance.now() - asked < 1500) play(); } });
          fly.onFrame(overlay);
          new IntersectionObserver(function (es) { fly && fly.visible(es[0].isIntersecting); }).observe(sec);
          var w = innerWidth, h = innerHeight;
          addEventListener('resize', function () { if (innerWidth !== w || Math.abs(innerHeight - h) > 120) { w = innerWidth; h = innerHeight; fly && fly.resize(); } });
        }).catch(plain);
      };
      if (doc.readyState === 'complete') start(); else addEventListener('load', start);
    }
    tone();
  }

  /* fit the live sample sites into their previews */
  var frames = doc.querySelectorAll('.vframe[data-w]');
  function fit(f) {
    var i = f.querySelector('iframe'), w = +f.getAttribute('data-w'), s = f.clientWidth / w;
    if (!i || !s) return;
    i.style.width = w + 'px'; i.style.height = f.clientHeight / s + 'px'; i.style.transform = 'scale(' + s + ')';
  }
  if (frames.length) { var ro = new ResizeObserver(function (es) { es.forEach(function (e) { fit(e.target); }); }); frames.forEach(function (f) { ro.observe(f); fit(f); }); }

  /* contact form writes an email; nothing is sent from this page */
  var form = doc.getElementById('contactForm');
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    var f = new FormData(form), g = function (k) { return (f.get(k) || '').toString().trim(); }, name = g('name'), biz = g('biz'), err = form.querySelector('.err');
    err.hidden = !!(name && biz);
    if (!name || !biz) { (name ? form.elements.biz : form.elements.name).focus(); return; }
    var body = 'Hi,\n\nMy name is ' + name + ' and I run ' + biz + ' (' + g('type').toLowerCase() + ').\n' +
      (g('link') ? '\n' + g('link') + '\n' : '') + (g('msg') ? '\n' + g('msg') + '\n' : '') + '\nI would like to see a free draft.\n\nThanks,\n' + name;
    location.href = 'mailto:lonestarwebstudios@gmail.com?subject=' + encodeURIComponent('Free draft for ' + biz) + '&body=' + encodeURIComponent(body);
  });
})();
