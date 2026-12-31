/* The opening shared by the three samples: one scroll and the scene plays by itself.
   The page is two ordinary screens (first picture, last picture) the whole time, so nothing moves when it ends and scrolling back up is plain scrolling.
   Scrolling again while it plays speeds it up; scrolling up goes back to the first picture. Links, the scroll bar and reloads part-way skip it.
   Layers: scrub.css. Hooks for the page: window.SCENE and window.Opening. */
(function () {
  var doc = document, root = doc.documentElement, stage = doc.querySelector('.stage'); if (!stage) return;
  var $ = function (s) { return stage.querySelector(s); }, first = $('.first'), last = $('.last'), two = $('.two'), img1 = $('.one img'), img2 = $('.two img'), cv = $('canvas'), cx = cv.getContext('2d', { alpha: false });
  var END = 119, FADE = 111, SECONDS = +stage.dataset.seconds || 3.6, net = navigator.connection, upright = matchMedia('(max-aspect-ratio: 4/5)'), tall = upright.matches;
  var still = window.self !== window.top || matchMedia('(prefers-reduced-motion: reduce)').matches || !!(net && net.saveData) || !('createImageBitmap' in window) || !cx;
  var state = 'idle', W = 0, H = 0, u = 0, f = 0, fast = 1, prev = 0, began = 0, raf = 0, y0 = 0, off = 0, asked = 0, timer = 0, begun = false, sharp = false, atTwo = false, active = null, waiting = [], played = false;
  var ss = function (a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  /* data-pace="0:0 1.2:30 3.6:119" (seconds:frame) bends the timing; without it the frames run evenly */
  var pace = (stage.dataset.pace || '').trim().split(/[\s,]+/).filter(Boolean).map(function (s) { return s.split(':').map(Number); });
  function frameAt(t) {
    if (pace.length < 2) return t * END;
    var s = t * SECONDS, i = 1; while (i < pace.length - 1 && s > pace[i][0]) i++;
    var a = pace[i - 1], b = pace[i]; return Math.max(0, Math.min(END, t >= 1 ? END : a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (s - a[0]) / (b[0] - a[0])))));
  }

  /* where the picture sits on the screen, in CSS pixels (object-fit: cover, centered) */
  function box() { var iw = tall ? 720 : 1600, ih = tall ? 1280 : 1067, s = Math.max(W / iw, H / ih); return { x: (W - iw * s) / 2, y: (H - ih * s) / 2, w: iw * s, h: ih * s }; }
  function tell(p) { if (window.SCENE) window.SCENE(p, box, tall, still); }
  function show(on, ms) { cv.style.transition = ms ? 'opacity ' + ms + 'ms linear' : 'none'; cv.style.opacity = on ? 1 : 0; }
  function paint(b, a) { var s = Math.max(cv.width / b.width, cv.height / b.height), w = b.width * s, h = b.height * s; cx.globalAlpha = a; cx.drawImage(b, (cv.width - w) / 2, (cv.height - h) / 2, w, h); cx.globalAlpha = 1; }

  /* A numbered picture sequence. Files load coarse to fine; only about ten pictures around the current one are kept decoded. Frame numbers are file numbers. */
  function reel(name, count, phoneStep, failed) {
    var me = { ready: false }, step, n, dir, gen = 0, files = [], dead = [], maps = new Map(), busy = new Set(), queue = [], tries = {}, live = 0, have = 0, lost = 0, at = 0, way = 1, drawn = '', moving = false;
    function url(i) { return dir + String(i * step).padStart(3, '0') + '.webp'; }
    me.drop = function () { gen++; maps.forEach(function (b) { b.close(); }); maps.clear(); busy.clear(); files = []; dead = []; queue = []; tries = {}; live = have = lost = 0; drawn = ''; me.ready = moving = false; };
    function aim() { step = tall ? phoneStep : 1; n = Math.ceil(count / step); dir = 'frames/' + name + (tall ? '-p/' : '/'); }
    me.load = function () {
      me.drop(); aim(); fill();
    };
    /* ready to play again from the start, keeping what has arrived */
    me.rewind = function () { me.ready = false; fill(); me.seek(0, 1, false); };
    function fill() {
      var seen = {}; queue = [];
      [n, 16, 8, 4, 2, 1].forEach(function (s) { for (var i = 0; i < n; i += s) if (!seen[i]) { seen[i] = 1; queue.push(i); } if (s === 16 && !seen[n - 1]) { seen[n - 1] = 1; queue.push(n - 1); } });
      queue = queue.filter(function (i) { return !files[i] && !dead[i]; }); for (var k = Math.min(6 - live, queue.length); k > 0; k--) { live++; next(gen); }
    };
    function next(g) {
      while (moving && queue.length && way > 0 && queue[0] < at / step - 1) queue.shift();              // already played past it
      if (g !== gen) return; if (!queue.length) { live--; return; } var i = queue.shift();
      fetch(url(i)).then(function (r) { if (r.ok) return r.blob(); dead[i] = 1; throw 0; }).then(function (b) { if (g === gen) { files[i] = b; have++; want(); } }, function () {
        if (g !== gen) return; tries[i] = (tries[i] || 0) + 1; if (!dead[i] && tries[i] < 3) return void queue.push(i);
        dead[i] = 1; if ((++lost > n / 10 || i === 0) && failed) failed(); if (g === gen) want();
      }).then(function () { next(g); });
    }
    /* decode the pictures that come next, let go of the rest */
    function want() {
      var c = Math.min(n - 1, Math.max(0, Math.floor(at / step))), list = [], i, k, g = gen;
      for (i = way > 0 ? c : c + 1, k = 0; i >= 0 && i < n && k < 9; i += way) if (files[i]) { list.push(i); k++; }
      for (i = way > 0 ? c - 1 : c + 2, k = 0; i >= 0 && i < n && k < 2; i -= way) if (files[i]) { list.push(i); k++; }
      maps.forEach(function (b, m) { if (list.indexOf(m) < 0) { b.close(); maps.delete(m); } });
      list.forEach(function (m) {
        if (maps.has(m) || busy.has(m) || busy.size > 3) return; busy.add(m);
        createImageBitmap(files[m]).then(function (b) {
          if (g !== gen) return b.close(); busy.delete(m); maps.set(m, b);
          want(); if (me.onpicture) me.onpicture();
        }, function () { if (g === gen) { busy.delete(m); files[m] = null; dead[m] = 1; want(); } });
      });
      check();
    }
    /* ready once the picture at the current position is decoded (or known to be missing) and a coarse set has arrived */
    function check() {
      var c = Math.min(n - 1, Math.max(0, Math.floor(at / step)));
      if (!me.ready && (maps.has(c) || (dead[c] && maps.size)) && have >= Math.min(8, n / 4)) { me.ready = true; if (me.onready) me.onready(); }
    }
    me.seek = function (to, dir, run) { at = to; way = dir; moving = run; want(); };
    /* true while the stretch just ahead still has holes wider than three files */
    me.thin = function () { var c = Math.floor(at / step), run = 0; for (var i = c; i < Math.min(n, c + 14); i++) { run = files[i] || dead[i] ? 0 : run + 1; if (run > 3) return true; } return false; };
    /* blend the two neighbours, so 60 and 120 Hz screens both move evenly */
    me.draw = function (again) {
      var x = Math.min(n - 1, at / step), lo = -1, hi = 1e9; maps.forEach(function (_, i) { if (i <= x && i > lo) lo = i; if (i >= x && i < hi) hi = i; });
      if (lo < 0 && hi > n) return false;
      var mix = lo < 0 ? 1 : hi > n ? 0 : hi === lo ? 0 : (x - lo) / (hi - lo); if (hi - lo > 4) mix = Math.round(mix); if (mix < .04) mix = 0; if (mix > .96) mix = 1;
      var key = (mix < 1 ? lo : hi) + '|' + (mix % 1 ? hi + '|' + mix.toFixed(2) : 0); if (key === drawn && !again) return true;
      paint(maps.get(mix < 1 ? lo : hi), 1); if (mix % 1) paint(maps.get(hi), mix); drawn = key; return true;
    };
    me.one = function (to) { me.drop(); aim(); var g = gen; return fetch(url(Math.min(n - 1, Math.round(to / step)))).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(createImageBitmap).then(function (b) { if (g !== gen) return b.close(); maps.set(0, b); at = 0; me.draw(true); }); };
    return me;
  }

  function size() {
    var w = first.clientWidth, h = first.clientHeight; if (w === W && h === H) return; W = w; H = h;      // screens are measured in svh, so phone toolbars never land here
    var b = box(), d = Math.min(devicePixelRatio || 1, Math.max(1, 1.25 * (tall ? 720 : 1600) / b.w)); cv.width = Math.round(W * d); cv.height = Math.round(H * d);
    if (active) active.draw(true);
  }
  function lastTop() { return Math.round(last.getBoundingClientRect().top + scrollY); }
  function jump(smooth) { scrollTo({ top: Math.round(stage.getBoundingClientRect().top + scrollY + H), behavior: smooth ? 'smooth' : 'instant' }); }
  function clear() { [first, last, two].forEach(function (e) { e.removeAttribute('style'); }); stage.style.removeProperty('--y'); root.classList.remove('playing'); }
  function settled() { waiting.splice(0).forEach(function (fn) { fn(played); }); stage.dispatchEvent(new CustomEvent('opening', { bubbles: true, detail: { played: played } })); }
  function release() { if (active === film) { active = null; show(false); } film.drop(); }

  /* a second sequence on screen two: var day = Opening.loop('grounds-day', { count: 48, phoneStep: 2, draw: function (p) {} }); day.goTo(.5, 900) */
  function loop(name, o) {
    var top = o.count - 1, r = reel(name, o.count, o.phoneStep || 2), at = 0, from = 0, to = 0, t = 1, ms = 1, was = 0, id = 0, loaded = false, seen = false;
    function whole(p) { var g = tall ? o.phoneStep || 2 : 1; return Math.min(top, Math.round(Math.max(0, Math.min(1, p)) * top / g) * g) / top; }      // rest on a whole picture, never on a blend
    function use() { if (active !== r) { active = r; seen = false; } }
    function reveal() { if (!seen) { seen = true; show(true, 180); } }
    function tick(now) {
      id = 0; if (active !== r) return; var dt = was ? Math.min(50, now - was) : 16; was = now;
      if (r.ready) t = Math.min(1, t + dt / ms * (r.thin() ? .35 : 1));
      at = from + (to - from) * ss(0, 1, t); r.seek(at * top, to < from ? -1 : 1, false); if (r.ready && r.draw()) { reveal(); if (o.draw) o.draw(at); }
      if (t < 1) id = requestAnimationFrame(tick); else was = 0;
    }
    function go() { if (!id) id = requestAnimationFrame(tick); }
    r.onready = r.onpicture = function () { if (active === r && !still) go(); };
    r.again = function () { to = whole(to); if (t >= 1) at = from = to; if (still) r.one(at * top).catch(function () {}); else if (loaded) { r.load(); r.seek(at * top, 1, false); } };
    return {
      load: function () { if (!loaded && !still) { loaded = true; r.load(); } },
      goTo: function (p, time) {
        p = whole(p); use();
        if (still) { at = p; r.one(p * top).then(function () { if (at !== p) return; reveal(); if (o.draw) o.draw(p); }, function () {}); return; }
        this.load(); from = at; to = p; t = time > 0 ? 0 : 1; ms = time || 1; was = 0; go();
      }
    };
  }
  window.Opening = { loop: loop, onDone: function (fn) { if (state === 'done') fn(played); else waiting.push(fn); } };

  var film = reel(stage.dataset.seq, END + 1, 1, function () { if (state === 'play') finish(); else if (state === 'idle') { var go = asked; leave(); if (go) jump(true); } });
  film.onready = function () { if (state === 'idle' && asked) play(); };
  film.onpicture = function () { if (state === 'done' && active === film) film.draw(); };

  /* the big last picture: once decoded it takes over from the last frame */
  function sharpen() { sharp = false; if (img2.decode) img2.decode().then(function () { sharp = true; if (state === 'done') release(); }, function () {}); }
  img2.addEventListener('load', sharpen); if (img2.complete) sharpen();

  /* data-words="own" on .stage: .last lies over the scene from the first moment, and the page shows and hides the words in both screens itself, from SCENE */
  var own = stage.dataset.words === 'own';
  function overlay() {
    var o = 1 - ss(0, .1, u), l = ss(.88, 1, u);
    if (!own) { first.style.opacity = o; first.style.visibility = o < .01 ? 'hidden' : 'visible'; last.style.opacity = l; last.style.visibility = l < .01 ? 'hidden' : 'visible'; }
    two.style.opacity = sharp ? ss(FADE, END - 1, f) : 0; stage.style.setProperty('--y', (off * (1 - ss(0, .12, u))).toFixed(1) + 'px');
  }
  function step(now) {
    raf = 0; if (state !== 'play') return; if (u >= 1) return finish();
    var dt = prev ? Math.min(.05, (now - prev) / 1000) : 0; prev = now; if (!began) began = now;
    u = Math.min(1, u + dt / SECONDS * fast * (film.thin() && now - began < 8000 ? .35 : 1));      // pictures still arriving: go slower instead of showing holes
    f = frameAt(u); film.seek(f, 1, true); film.draw(); overlay(); tell(f / END); raf = requestAnimationFrame(step);
  }
  function play() {
    if (state !== 'idle') return; state = 'play'; asked = 0; clearTimeout(timer); fast = 1; u = f = prev = began = 0; y0 = scrollY; off = stage.getBoundingClientRect().top; active = film;
    film.seek(0, 1, true); film.draw(true); overlay(); root.classList.add('playing'); show(true, 120); if (!raf) raf = requestAnimationFrame(step);
  }
  function stop() {                                                                                 // never backwards: the first picture fades back in
    asked = 0; clearTimeout(timer); if (state !== 'play') return; state = 'idle'; u = f = 0; clear(); first.style.transition = 'opacity .22s'; show(false, 220); film.rewind(); tell(0);
  }
  function finish() { state = 'done'; played = true; settle = performance.now() + 700; clear(); root.classList.add('done'); if (sharp) release(); else film.draw(true); jump(); tell(1); settled(); }
  /* arrived further down by a link, the scroll bar or a reload: no playing, just the two pictures */
  function leave() { state = 'done'; asked = 0; clearTimeout(timer); clear(); root.classList.add('done'); active = film; release(); tell(1); settled(); }

  function onScroll() {
    var y = scrollY; if (state === 'idle' && -stage.getBoundingClientRect().top > H * .12) leave(); else if (state === 'play' && Math.abs(y - y0) > 60) leave();
    atTwo = state === 'done' && Math.abs(y - lastTop()) < 4;
  }
  function onResize() { var there = atTwo; size(); tell(state === 'done' || still ? 1 : f / END); if (there) jump(); }
  upright.addEventListener('change', function () {
    tall = upright.matches; sharp = false; if (state === 'play') { finish(); atTwo = true; }
    W = 0; onResize();                                                                              // new canvas size first, while the old picture can still be drawn on it
    if (active && active.again) active.again(); else if (state === 'idle' && begun) film.load();
  });
  addEventListener('resize', onResize);
  size(); doc.addEventListener('DOMContentLoaded', function () { tell(state === 'done' ? 1 : 0); });
  if (still) { root.classList.add('still'); state = 'done'; settled(); return; }
  addEventListener('scroll', onScroll, { passive: true });

  /* true when a downward move belongs to the opening */
  var wheelAt = 0, wheelBy = 0, settle = 0, tx = 0, ty = null, fresh = false, ours = false, held = '';
  function busy() { return root.classList.contains('menu-open') || doc.querySelector('dialog[open]'); }
  function take() {
    if (state !== 'idle' || busy()) return false; if (film.ready) { play(); return true; }
    if (!asked) { asked = performance.now(); begin(); timer = setTimeout(function () { if (state === 'idle' && asked) { leave(); jump(true); } }, 1400); }      // still loading: hold briefly, then scroll on
    return state === 'idle' || state === 'play';
  }
  addEventListener('wheel', function (e) {
    if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    var now = performance.now(), gap = now - wheelAt, by = e.deltaY, less = by < wheelBy || (by === wheelBy && by < 40); wheelAt = now; wheelBy = by;
    if (by < 0) { stop(); settle = 0; return; }
    if (state === 'play') { if (e.cancelable) e.preventDefault(); if (gap > 250) fast = 1.8; return; }
    if (by > 0 && take()) { if (e.cancelable) e.preventDefault(); return; }
    if (gap < 120 && (now < settle || (less && now < settle + 1500)) && e.cancelable) e.preventDefault();      // leftover trackpad glide should not carry past the end
  }, { passive: false });
  addEventListener('touchstart', function (e) { var t = e.touches[0]; ty = e.touches.length === 1 ? t.clientY : null; tx = t.clientX; fresh = true; ours = state === 'play'; }, { passive: true });
  addEventListener('touchmove', function (e) {
    if (ty === null || e.touches.length > 1 || !e.cancelable) return;
    var d = ty - e.touches[0].clientY, side = Math.abs(tx - e.touches[0].clientX) > Math.abs(d);
    if (state === 'play') { e.preventDefault(); if (d < -12) { stop(); ty = null; } else if (d > 12 && fresh && ours) { fast = 1.8; fresh = false; } return; }
    if (ours) { e.preventDefault(); return; }                                                         // the finger that played it is still down
    if (d > 0 && state === 'idle' && !side && !busy()) { if (d <= 5) e.preventDefault(); else if (take()) { e.preventDefault(); ours = true; fresh = false; } }
  }, { passive: false });
  doc.addEventListener('keydown', function (e) {
    if (!e.repeat) held = ''; else if (state === 'done' && e.key === held) return e.preventDefault();      // the key that played it is still down
    var k = e.key, on = function (s) { return e.target && e.target.closest && e.target.closest(s); };
    if (e.metaKey || e.ctrlKey || e.altKey || on('input,select,textarea,[contenteditable]') || (k === ' ' && on('a,button,summary'))) return;
    if (k === 'ArrowUp' || k === 'PageUp' || k === 'Home' || k === 'Escape' || (k === ' ' && e.shiftKey)) { stop(); return; }
    if (k === 'ArrowDown' || k === 'PageDown' || k === ' ') { if (state === 'play') { e.preventDefault(); held = k; if (!e.repeat) fast = 1.8; } else if (take()) { e.preventDefault(); held = k; } }
  });
  doc.addEventListener('keyup', function () { held = ''; });
  doc.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href],button'); if (!a) return; if (state === 'play' && last.contains(a)) finish(); else stop(); }, true);

  function begin() { if (begun || state !== 'idle') return; onScroll(); if (state !== 'idle') return; begun = true; film.load(); }
  var goal = location.hash.length > 1 && doc.getElementById(location.hash.slice(1));
  if (goal && goal.getBoundingClientRect().top - stage.getBoundingClientRect().top > H * .12) leave();
  if (img1.complete) begin(); else ['load', 'error'].forEach(function (k) { img1.addEventListener(k, begin); });              // the first picture comes before any frame
})();
