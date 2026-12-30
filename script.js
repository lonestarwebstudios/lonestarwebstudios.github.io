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

  /* the flight: scroll position drives one camera from space to downtown Houston */
  var sec = doc.getElementById('flight');
  if (sec) {
    var stick = sec.querySelector('.stick'), canvas = sec.querySelector('canvas');
    var open = sec.querySelector('.open'), land = sec.querySelector('.land'), melt = sec.querySelector('.melt');
    var ss = function (a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    var fly = null, live = false;

    var tone = function () {
      var y = scrollY, end = sec.offsetTop + sec.offsetHeight;
      root.classList.toggle('past', y > end - (root.classList.contains('fly') ? innerHeight * 0.86 : 76));
      if (live) { if (y > end - innerHeight) root.classList.add('day'); } else root.classList.toggle('day', y > (root.classList.contains('fly') ? end - innerHeight : innerHeight - 50));
    };
    var progress = function () { return Math.max(0, Math.min(1, (scrollY - sec.offsetTop) / Math.max(1, sec.offsetHeight - stick.offsetHeight) / 0.95)); };
    var onScroll = function () { tone(); if (fly) fly.set(progress()); };
    addEventListener('scroll', onScroll, { passive: true });

    var overlay = function (p) {
      var o = 1 - ss(0.02, 0.13, p), l = ss(0.9, 0.985, p);
      open.style.opacity = o; open.style.visibility = o < 0.01 ? 'hidden' : 'visible'; open.style.transform = 'translateY(' + (-60 * (1 - o)).toFixed(1) + 'px)';
      land.style.opacity = l; land.style.visibility = l < 0.01 ? 'hidden' : 'visible'; land.style.transform = 'translateY(' + (18 * (1 - l)).toFixed(1) + 'px)';
      melt.style.opacity = ss(0.88, 1, p);
      root.classList.toggle('day', p > 0.84 || scrollY > sec.offsetTop + sec.offsetHeight - innerHeight);
    };
    var plain = function () { live = false; fly = null; root.classList.remove('fly', 'gl'); [open, land, melt].forEach(function (e) { e.removeAttribute('style'); }); tone(); };

    var can = !reduce && 'DecompressionStream' in window && 'createImageBitmap' in window;
    if (can) { try { can = !!doc.createElement('canvas').getContext('webgl2'); } catch (e) { can = false; } }
    if (can) {
      root.classList.add('fly');
      canvas.addEventListener('flight-lost', plain);
      var small = Math.min(screen.width, screen.height) < 700 || (navigator.connection && navigator.connection.saveData);
      var start = function () {
        import('./assets/flight/flight.js').then(function (m) {
          fly = m.createFlight(canvas, { small: small, onReady: function () { root.classList.add('gl'); } });
          live = true; fly.onFrame(overlay); fly.set(progress());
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
