(function () {
  var doc = document, root = doc.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* mobile menu */
  var menuBtn = doc.querySelector('.menu-btn');
  function setMenu(open) {
    root.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
  }
  menuBtn.addEventListener('click', function () { setMenu(!root.classList.contains('menu-open')); });
  doc.querySelectorAll('#nav a').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
  doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });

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

  /* glass highlight follows the pointer */
  if (fine) {
    doc.addEventListener('pointermove', function (e) {
      var g = e.target.closest && e.target.closest('.glass');
      if (!g) return;
      var r = g.getBoundingClientRect();
      g.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      g.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });
  }

  /* hero stage: gentle 3D tilt */
  var stage = doc.getElementById('stage');
  var desk = doc.getElementById('deskDev'), phoneDev = doc.getElementById('phoneDev');
  if (stage && desk && phoneDev && fine && !reduce && window.innerWidth > 980) {
    stage.addEventListener('pointermove', function (e) {
      var r = stage.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      var ry = (-7 + x * 10).toFixed(2), rx = (3 - y * 8).toFixed(2);
      desk.style.transform = 'rotateY(' + ry + 'deg) rotateX(' + rx + 'deg)';
      phoneDev.style.transform = 'translateZ(60px) rotateY(' + ry + 'deg) rotateX(' + rx + 'deg)';
    });
    stage.addEventListener('pointerleave', function () {
      desk.style.transform = ''; phoneDev.style.transform = '';
    });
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
            auto = setInterval(function () { n = (n + 1) % tabs.length; pick(tabs[n], false); }, 3200);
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
