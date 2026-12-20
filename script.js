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
    if (heroFly) heroFrame(y, vh);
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

  /* ---- scroll-driven Earth: real 3D globe spins, dives into Houston, melts into the page ---- */
  var hero = doc.getElementById('hero');
  var heroFly = false, fl = {};
  var clamp01 = function (t) { return Math.max(0, Math.min(1, t)); };
  var smooth = function (t) { t = clamp01(t); return t * t * (3 - 2 * t); };
  var ramp = function (p, a, b) { return smooth((p - a) / (b - a)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var VS = 'attribute vec3 aPos;uniform mat3 uRot;uniform float uD,uTan,uAsp;uniform vec2 uOff;varying vec3 vP,vN;' +
    'void main(){vec3 w=uRot*aPos;vec3 v=vec3(w.xy,w.z-uD);float z=-v.z;float n=0.004,f=12.0;' +
    'float zc=(z*(f+n)-2.0*f*n)/(f-n);vec4 p=vec4(v.x*uTan/uAsp,v.y*uTan,zc,z);p.xy+=uOff*z;gl_Position=p;vP=aPos;vN=w;}';
  var FS = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n' +
    'uniform sampler2D uTex;uniform float uGlow;varying vec3 vP,vN;' +
    'void main(){vec3 p=normalize(vP);float u=atan(p.x,p.z)/6.2831853+0.5;float v=asin(clamp(p.y,-1.0,1.0))/3.1415926+0.5;' +
    'vec3 c=texture2D(uTex,vec2(u,v)).rgb;vec3 n=normalize(vN);float d=dot(n,normalize(vec3(-0.45,0.35,0.82)));' +
    'float light=0.5+0.5*smoothstep(-0.35,0.7,d);float ndv=clamp(n.z,0.0,1.0);float rim=pow(1.0-ndv,3.0);' +
    'c=pow(c,vec3(0.8))*1.12;c=c*light+vec3(0.2,0.5,1.0)*rim*uGlow;gl_FragColor=vec4(c,1.0);}';
  var FOV = 35 * Math.PI / 180, UT = 1 / Math.tan(FOV / 2);

  function initFly() {
    if (!hero || reduce) return;
    var stick = hero.querySelector('.hero-stick');
    fl.canvas = hero.querySelector('.globe'); fl.closeup = hero.querySelector('.closeup'); fl.veil = hero.querySelector('.veil');
    fl.halo = hero.querySelector('.halo'); fl.hud = hero.querySelector('.fly-hud'); fl.hint = hero.querySelector('.scroll-hint');
    fl.text = hero.querySelector('.hero-in'); fl.cap = hero.querySelector('.hero-cap'); fl.stars = hero.querySelector('.stars');
    fl.static = hero.querySelector('.earth-img');
    heroFly = true;
    hero.classList.add('fly');
    hero.style.height = (window.innerWidth <= 700 ? 400 : 480) + 'vh';
    measureStatic();
    window.addEventListener('resize', function () { measureStatic(); sizeCanvas(); frame(); });
    // WebGL only after first paint and idle (or the first scroll/touch), so the static Earth stays the LCP and TBT stays low
    var started = false;
    var start = function () {
      if (started) return; started = true;
      var t = fl.closeup.querySelector('template'); if (t) fl.closeup.appendChild(t.content.cloneNode(true));
      initGL();
    };
    var arm = function () {
      ['scroll', 'pointerdown', 'touchstart', 'keydown'].forEach(function (ev) { window.addEventListener(ev, start, { once: true, passive: true }); });
      setTimeout(start, 4500);
    };
    if (doc.readyState === 'complete') arm(); else window.addEventListener('load', arm);
  }
  function measureStatic() {
    var r = fl.static.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight;
    var y0 = window.scrollY || 0; // static layer is pinned at the top, so its rect is stable while scroll is small
    var rad = 0.43 * r.width, cy = r.top + r.height * (0.487);
    fl.r0 = rad / (vh / 2);
    fl.D0 = 1 / Math.sin(Math.atan(fl.r0 / UT));
    fl.off0 = [((r.left + r.width * 0.499) / vw) * 2 - 1, 1 - (cy / vh) * 2];
    if (y0 > 10) { /* measured while scrolled: fall back to hero defaults */ }
  }
  function sizeCanvas() {
    if (!fl.gl) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.round(fl.canvas.clientWidth * dpr), h = Math.round(fl.canvas.clientHeight * dpr);
    if (fl.canvas.width !== w || fl.canvas.height !== h) { fl.canvas.width = w; fl.canvas.height = h; }
  }
  function initGL() {
    var gl = null;
    try { gl = fl.canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true }); } catch (e) {}
    if (!gl) return;
    var sh = function (t, src) { var o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null; };
    var vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return;
    var pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
    gl.useProgram(pr);
    var LAT = 96, LON = 192, pos = [], idx = [];
    for (var i = 0; i <= LAT; i++) {
      var ph = Math.PI * (i / LAT - 0.5);
      for (var j = 0; j <= LON; j++) {
        var la = 2 * Math.PI * (j / LON - 0.5);
        pos.push(Math.cos(ph) * Math.sin(la), Math.sin(ph), Math.cos(ph) * Math.cos(la));
      }
    }
    for (var a = 0; a < LAT; a++) for (var b = 0; b < LON; b++) {
      var q = a * (LON + 1) + b; idx.push(q, q + LON + 1, q + 1, q + 1, q + LON + 1, q + LON + 2);
    }
    var vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW);
    var ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, 'aPos'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
    fl.u = {}; ['uRot', 'uD', 'uTan', 'uAsp', 'uOff', 'uTex', 'uGlow'].forEach(function (n) { fl.u[n] = gl.getUniformLocation(pr, n); });
    fl.nIdx = idx.length;
    var small = window.innerWidth <= 700 || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096;
    var im = new Image();
    im.onload = function () {
      var tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(fl.u.uTex, 0);
      fl.gl = gl; sizeCanvas();
      gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
      fl.static.style.opacity = ''; fl.static.style.transform = '';   // let the stylesheet fade the flat image out
      hero.classList.add('gl');
      frame();
    };
    im.src = 'assets/img/earth-' + (small ? 2048 : 4096) + '.webp';
  }
  function rotMat(lonDeg, latDeg) {
    var th = -lonDeg * Math.PI / 180, ph = latDeg * Math.PI / 180;
    var ct = Math.cos(th), st = Math.sin(th), cp = Math.cos(ph), sp = Math.sin(ph);
    // R = Rx(ph) * Ry(th), returned column-major
    var m = [ct, 0, st, 0, 1, 0, -st, 0, ct];            // Ry rows
    var r0 = m[0], r1 = m[1], r2 = m[2], r3 = m[3], r4 = m[4], r5 = m[5], r6 = m[6], r7 = m[7], r8 = m[8];
    var R = [r0, r1, r2,
             cp * r3 - sp * r6, cp * r4 - sp * r7, cp * r5 - sp * r8,
             sp * r3 + cp * r6, sp * r4 + cp * r7, sp * r5 + cp * r8]; // rows of the product
    return new Float32Array([R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]]);
  }
  function heroFrame(y, vh) {
    var top = hero.offsetTop, len = hero.offsetHeight - vh;
    var p = clamp01((y - top) / len);
    var vw = window.innerWidth;
    var spin = smooth(p / 0.5);
    var lon = lerp(-97, -95.37 - 360, spin), lat = lerp(20, 29.76, spin);
    var z = smooth((p - 0.26) / 0.56);
    var D = Math.exp(lerp(Math.log(fl.D0), Math.log(1.08), z));
    var offk = 1 - smooth((p - 0.12) / 0.5);
    var ox = fl.off0[0] * offk, oy = fl.off0[1] * offk;
    // Houston close-up photo (330 km tall at scale 1)
    var Hgl = 2 * (D - 1) * Math.tan(FOV / 2) * 6371;
    var raw = 330 / Hgl;                                    // how much of the screen the 330 km photo would cover
    var sc = p < 0.84 ? Math.max(0.3, Math.min(1, raw)) : 1 + (p - 0.84) / 0.16 * 0.35;
    var co = ramp(p, 0.62, 0.78);
    var fe = p < 0.84 ? lerp(16, 0, smooth((sc - 0.45) / 0.55)) : 0;
    fl.closeup.style.opacity = co;
    fl.closeup.style.setProperty('--fe', fe.toFixed(1) + '%');
    fl.closeup.style.transform = 'translate3d(0,' + (0.05 * vh).toFixed(1) + 'px,0) scale(' + sc.toFixed(4) + ')';
    fl.veil.style.opacity = ramp(p, 0.9, 1);
    var tOut = smooth((p - 0.01) / 0.11);
    fl.text.style.opacity = 1 - tOut; fl.text.style.transform = 'translate3d(0,' + (-tOut * 70).toFixed(1) + 'px,0)';
    fl.text.style.visibility = tOut >= 1 ? 'hidden' : 'visible';
    fl.cap.style.opacity = (1 - tOut) * (1 - ramp(p, 0.1, 0.2));
    hero.style.setProperty('--ov', (1 - smooth((p - 0.03) / 0.3)).toFixed(3));
    fl.stars.style.opacity = 1 - smooth((p - 0.4) / 0.3);
    fl.hud.style.opacity = (ramp(p, 0.52, 0.64) * (1 - ramp(p, 0.86, 0.93))).toFixed(3);
    fl.hint.style.animation = 'none'; fl.hint.style.opacity = (1 - smooth(p / 0.04)).toFixed(3);
    var rn = Math.tan(Math.asin(Math.min(1, 1 / D))) * UT;                  // globe radius in clip-space height units
    var rPx = rn * vh / 2, cx = (ox + 1) / 2 * vw, cy = (1 - oy) / 2 * vh;
    fl.halo.style.width = fl.halo.style.height = (rPx * 2.36).toFixed(0) + 'px';
    fl.halo.style.left = (cx - rPx * 1.18).toFixed(0) + 'px'; fl.halo.style.top = (cy - rPx * 1.18).toFixed(0) + 'px';
    fl.halo.style.opacity = hero.classList.contains('gl') ? smooth((D - 1.3) / 0.6) * (1 - ramp(p, 0.84, 0.9)) : 0;
    if (fl.gl) {
      var gl = fl.gl; sizeCanvas();
      fl.canvas.style.opacity = hero.classList.contains('gl') ? (1 - ramp(p, 0.8, 0.88)) : 0;
      gl.viewport(0, 0, fl.canvas.width, fl.canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix3fv(fl.u.uRot, false, rotMat(lon, lat));
      gl.uniform1f(fl.u.uD, D); gl.uniform1f(fl.u.uTan, UT); gl.uniform1f(fl.u.uAsp, fl.canvas.width / fl.canvas.height);
      gl.uniform2f(fl.u.uOff, ox, oy); gl.uniform1f(fl.u.uGlow, 0.9 - 0.7 * z);
      gl.drawElements(gl.TRIANGLES, fl.nIdx, gl.UNSIGNED_SHORT, 0);
    } else {
      // no WebGL: still dive in with the static image
      var ez = smooth((p - 0.1) / 0.7);
      fl.static.style.transform = 'translate3d(' + (-ox * vw * 0.5 * (1 - offk)).toFixed(0) + 'px,0,0) scale(' + (1 + ez * 2.4).toFixed(3) + ')';
      fl.static.style.opacity = 1 - ramp(p, 0.6, 0.8);
    }
  }

  initFly();
  frame();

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
