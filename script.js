(function () {
  var doc = document, root = doc.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var head = doc.querySelector('.site-head');

  /* mobile menu */
  var menuBtn = doc.querySelector('.menu-btn');
  function setMenu(open) {
    root.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    doc.body.style.overflow = open ? 'hidden' : '';
  }
  menuBtn.addEventListener('click', function () { setMenu(!root.classList.contains('menu-open')); });
  doc.querySelectorAll('#nav a').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
  doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });

  /* header + parallax (transform only, one rAF per frame) */
  var par = Array.prototype.slice.call(doc.querySelectorAll('[data-par]'));
  var ticking = false;
  function frame() {
    var y = window.scrollY || 0, vh = window.innerHeight;
    head.classList.toggle('stuck', y > 40);
    if (!reduce) {
      par.forEach(function (el) {
        var host = el.parentElement.getBoundingClientRect();
        if (host.bottom < -200 || host.top > vh + 200) return;
        var f = parseFloat(el.getAttribute('data-par')) || 0;
        var center = host.top + host.height / 2 - vh / 2;
        el.style.transform = 'translate3d(0,' + (-center * f).toFixed(1) + 'px,0)';
      });
    }
    if (journey) flightFrame(y, vh);
    hudFrame(y, vh);
    ticking = false;
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }, { passive: true });
  window.addEventListener('resize', frame);


  /* launch sequence: vertical scroll drives a horizontal journey, one color wash per scene */
  var flight = doc.getElementById('flight');
  var hex = function (h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; };
  var scenes = flight ? Array.prototype.slice.call(flight.querySelectorAll('.scene')) : [];
  var pin = flight && flight.querySelector('.pin'), track = flight && flight.querySelector('.track');
  var dots = flight ? Array.prototype.slice.call(flight.querySelectorAll('.fdots li')) : [];
  var cols = scenes.map(function (sc) { return hex(getComputedStyle(sc).getPropertyValue('--c').trim()); });
  var wide = window.matchMedia('(min-width: 981px)');
  var journey = false;
  function setJourney() {
    journey = !!flight && wide.matches && !reduce;
    flight && flight.classList.toggle('on', journey);
    if (!journey && track) { track.style.transform = ''; scenes.forEach(function (sc) { sc.querySelector('.scene-art').style.transform = ''; sc.querySelector('.bignum').style.transform = ''; }); }
    frame();
  }
  function flightFrame(y, vh) {
    var top = flight.offsetTop, len = flight.offsetHeight - vh;
    var p = Math.max(0, Math.min(1, ((y - top) / len - 0.05) / 0.9));
    var idx = p * (scenes.length - 1);
    track.style.transform = 'translate3d(' + (-idx * 100).toFixed(3) + 'vw,0,0)';
    var i = Math.min(scenes.length - 2, Math.floor(idx)), t = idx - i;
    var c = cols[i].map(function (v, k) { return Math.round(v + (cols[i + 1][k] - v) * t); });
    pin.style.setProperty('--bg0', 'rgb(' + c.join(',') + ')');
    scenes.forEach(function (sc, k) {
      var d = idx - k;
      sc.querySelector('.scene-art').style.transform = 'translate3d(' + (d * -9).toFixed(2) + 'vw,0,0)';
      sc.querySelector('.bignum').style.transform = 'translate3d(' + (d * -16).toFixed(2) + 'vw,0,0)';
    });
    dots.forEach(function (dt, k) { dt.classList.toggle('on', k === Math.round(idx)); });
  }

  /* mission bar: section name, progress, spinning emblem */
  var hud = doc.querySelector('.hud');
  var names = { studio: 'The studio', work: 'Our work', fix: 'What we fix', services: 'What you get', process: 'How it works', pricing: 'Packages', principles: 'House rules', about: 'About us', faq: 'Questions', contact: "Let's talk", main: '' };
  var secEls = Array.prototype.slice.call(doc.querySelectorAll('main section[id]'));
  var hudSec = hud.querySelector('.hud-sec'), hudPct = hud.querySelector('.hud-pct'), hudImg = hud.querySelector('img');
  function hudFrame(y, vh) {
    var max = Math.max(1, doc.documentElement.scrollHeight - vh);
    var pr = Math.max(0, Math.min(1, y / max));
    hud.style.setProperty('--p', (pr * 100).toFixed(1) + '%');
    hudPct.textContent = Math.round(pr * 100) + '%';
    hud.classList.toggle('on', y > vh * 0.6);
    if (!reduce) hudImg.style.transform = 'rotate(' + (-45 + y / 6).toFixed(1) + 'deg)';
    var cur = '';
    for (var k = 0; k < secEls.length; k++) { var r = secEls[k].getBoundingClientRect(); if (r.top < vh * 0.5) cur = secEls[k].id; }
    var label = names[cur] || (doc.title.indexOf('About') === 0 ? 'About us' : '');
    if (cur && names[cur] !== undefined) { var idx = secEls.map(function (e) { return e.id; }).indexOf(cur) + 1; hudSec.textContent = (idx < 10 ? '0' : '') + idx + '  /  ' + names[cur]; }
    else hudSec.textContent = label;
  }

  wide.addEventListener ? wide.addEventListener('change', setJourney) : wide.addListener(setJourney);
  setJourney();

  /* reveal on scroll */
  var rv = doc.querySelectorAll('.rv');
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
    rv.forEach(function (el) { io.observe(el); });
  } else {
    rv.forEach(function (el) { el.classList.add('in'); });
  }

  /* scale live-site iframes to fit their frames */
  var frames = doc.querySelectorAll('.vframe[data-w]');
  function fit(f) {
    var ifr = f.querySelector('iframe');
    if (!ifr) return;
    var w = parseFloat(f.getAttribute('data-w')) || 1280;
    var s = f.clientWidth / w;
    if (!s) return;
    ifr.style.width = w + 'px';
    ifr.style.height = (f.clientHeight / s) + 'px';
    ifr.style.transform = 'scale(' + s + ')';
  }
  if ('ResizeObserver' in window) {
    var ro = new ResizeObserver(function (es) { es.forEach(function (e) { fit(e.target); }); });
    frames.forEach(function (f) { ro.observe(f); fit(f); });
  } else {
    frames.forEach(fit);
    window.addEventListener('resize', function () { frames.forEach(fit); });
  }

  /* anatomy */
  var tabs = Array.prototype.slice.call(doc.querySelectorAll('#anatomyList button'));
  var aPhone = doc.getElementById('anatPhone');
  if (tabs.length && aPhone) {
    var userPicked = false, auto = null;
    var pick = function (btn, byUser) {
      tabs.forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
      aPhone.setAttribute('data-on', btn.getAttribute('data-key'));
      if (byUser) { userPicked = true; if (auto) { clearInterval(auto); auto = null; } }
    };
    tabs.forEach(function (b) {
      b.addEventListener('click', function () { pick(b, true); });
      b.addEventListener('focus', function () { pick(b, true); });
      b.addEventListener('mouseenter', function () { if (fine) pick(b, true); });
    });
    var anat = doc.getElementById('services');
    if ('IntersectionObserver' in window && !reduce && anat) {
      new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting && !userPicked && !auto) {
            var n = 0;
            auto = setInterval(function () { n = (n + 1) % tabs.length; pick(tabs[n], false); }, 3400);
          } else if (!e.isIntersecting && auto) { clearInterval(auto); auto = null; }
        });
      }, { threshold: 0.35 }).observe(anat);
    }
  }

  /* contact form -> mailto */
  var form = doc.getElementById('contactForm');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = new FormData(form);
      var name = (f.get('name') || '').toString().trim(), biz = (f.get('biz') || '').toString().trim();
      if (!name || !biz) { (name ? form.elements.biz : form.elements.name).focus(); return; }
      var body = 'Hi Lonestar Web Studios,\n\nMy name is ' + name + ' and I run ' + biz + ' (' + f.get('type') + ').\n' +
        (f.get('link') ? '\nOur listing or site: ' + f.get('link') + '\n' : '') +
        (f.get('msg') ? '\n' + f.get('msg') + '\n' : '') + '\nI would like to see a free draft.\n\nThanks,\n' + name;
      window.location.href = 'mailto:lonestarwebstudios@gmail.com?subject=' + encodeURIComponent('Free draft for ' + biz) + '&body=' + encodeURIComponent(body);
    });
  }
})();
