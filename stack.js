/*
 * stack.js — Apple-style guided scrolling and the scroll-driven touches.
 *
 *   • Every <main> section pins (sticky) and the next one slides over it; the covered
 *     section shrinks and dims a little (--cover 0→1). Tall sections pin at their bottom
 *     edge (--stick), so all of their content is still reachable.
 *   • When you stop scrolling near a section's start (or a tall section's end), the page
 *     glides onto it. Touch scrolling is left alone.
 *   • Links to #sections scroll to the right place even though sections are pinned.
 *   • Also: accent tone per section, hero feelings rotation, services ticker, process
 *     playhead, stat counters and the paragraph that lights up word by word.
 */
(function () {
  'use strict';
  var YS = window.YS = window.YS || {};
  var root = document.documentElement;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var main = document.querySelector('main');
  if (!main) return;
  var secs = Array.prototype.filter.call(main.children, function (el) { return el.tagName === 'SECTION'; });
  var tops = [], heights = [];
  var vh = innerHeight;

  /* ---------- layout: static positions of pinned sections ---------- */
  function layout() {
    vh = innerHeight;
    var y = main.getBoundingClientRect().top + scrollY;
    secs.forEach(function (s, i) {
      var h = s.offsetHeight;
      heights[i] = h; tops[i] = y; y += h;
      s.style.zIndex = String(i + 1);
      s.style.setProperty('--stick', Math.min(0, vh - h) + 'px');
    });
    update();
  }
  var layoutRaf = 0;
  function queueLayout() { cancelAnimationFrame(layoutRaf); layoutRaf = requestAnimationFrame(layout); }
  if (typeof ResizeObserver === 'function') { var ro = new ResizeObserver(queueLayout); secs.forEach(function (s) { ro.observe(s); }); }
  window.addEventListener('resize', queueLayout);

  function currentIndex() {
    var idx = 0, y = scrollY + vh * 0.4;
    for (var i = 0; i < secs.length; i++) if (tops[i] <= y) idx = i;
    return idx;
  }
  YS.currentIndex = currentIndex;
  YS.sections = secs;
  YS.sectionRect = function (el) {
    var i = secs.indexOf(el);
    if (i < 0) return el.getBoundingClientRect();
    return { top: tops[i] - scrollY, height: heights[i], bottom: tops[i] - scrollY + heights[i] };
  };

  /* ---------- go to a section / element ---------- */
  var navUntil = 0;   // while a jump is in flight, the idle-snap stays out of the way
  function scrollToY(y, dur) {
    y = Math.max(0, Math.round(y));
    navUntil = performance.now() + ((dur || 1.3) * 1000) + (YS.lenis ? 300 : 1400);
    if (YS.lenis) YS.lenis.scrollTo(y, { duration: dur || 1.3, easing: function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; } });
    else window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
  }
  function yOf(target) {
    if (!target || target.id === 'top') return 0;
    var i = secs.indexOf(target);
    if (i > -1) return tops[i];
    var host = target.closest('main > section');
    i = secs.indexOf(host);
    if (i < 0) return target.getBoundingClientRect().top + scrollY - 90;
    return tops[i] + (target.getBoundingClientRect().top - host.getBoundingClientRect().top) - 90;
  }
  YS.goto = function (target, dur) { scrollToY(yOf(target), dur); };
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || a.id === 'next-tile') return;
    var id = a.getAttribute('href').slice(1);
    var target = id ? document.getElementById(id) : null;
    if (!target) return;
    e.preventDefault();
    // a link inside a popup: the page can't scroll while it's open, so close it first and go once it has
    var dlg = a.closest('dialog');
    if (dlg && dlg.open) {
      dlg.addEventListener('close', function () { requestAnimationFrame(function () { YS.goto(target); }); }, { once: true });
      dlg.close();
      return;
    }
    YS.goto(target);
  }, true);

  /* ---------- per-frame: cover, tone, scroll-driven bits ---------- */
  var lastCover = [];
  var steps = document.getElementById('steps');
  var stepItems = steps ? steps.querySelectorAll('.step') : [];
  var scrub = document.querySelector('[data-scrub]');
  var scrubWords = [];
  if (scrub) {
    var txt = scrub.textContent.trim().split(/\s+/);
    scrub.textContent = '';
    txt.forEach(function (w, i) {
      var s = document.createElement('span'); s.className = 'w'; s.textContent = w;
      scrub.appendChild(s);
      if (i < txt.length - 1) scrub.appendChild(document.createTextNode(' '));
      scrubWords.push(s);
    });
  }
  function progressIn(el) {   // 0 when the section's top is at the bottom of the screen, 1 when it reaches the top
    var host = el.closest('main > section'); var i = secs.indexOf(host);
    if (i < 0) return 1;
    return Math.max(0, Math.min(1, (scrollY + vh - tops[i]) / (vh * 0.85)));
  }

  function update() {
    var y = scrollY;
    for (var i = 0; i < secs.length; i++) {
      var p = i < secs.length - 1 ? Math.max(0, Math.min(1, (y + vh - tops[i + 1]) / vh)) : 0;
      p = Math.round(p * 1000) / 1000;
      if (p !== lastCover[i]) {
        // set the transform and the dim directly (no inherited custom property → no style recalc of the whole section)
        lastCover[i] = p;
        var sec_ = secs[i];
        sec_.style.transform = p > 0 ? 'scale(' + (1 - p * 0.06).toFixed(4) + ')' : '';
        sec_.classList.toggle('covering', p > 0 && p < 1);
        sec_.classList.toggle('covered', p > 0);
        if (!sec_._dim) { sec_._dim = document.createElement('div'); sec_._dim.className = 'sec-dim'; sec_._dim.setAttribute('aria-hidden', 'true'); sec_.appendChild(sec_._dim); }
        sec_._dim.style.opacity = (p * (root.getAttribute('data-theme') === 'corporate' ? 0.18 : 0.55)).toFixed(3);
      }
    }
    var idx = currentIndex();
    var sec = secs[idx];
    var tone = sec.getAttribute('data-tone');
    var cats = sec.querySelectorAll('.cat[data-tone]');
    for (var c = 0; c < cats.length; c++) {
      var r = cats[c].getBoundingClientRect();
      if (r.top <= vh * 0.5 && r.bottom >= vh * 0.5) { tone = cats[c].getAttribute('data-tone'); break; }
    }
    if (tone && root.getAttribute('data-tone') !== tone) root.setAttribute('data-tone', tone);
    if (steps) {      // the rail fills to the line at 65% of the screen; each step lights as it reaches it
      var sHost = steps.closest('main > section'), si = secs.indexOf(sHost);
      var sTop = (si > -1 ? tops[si] : 0) + steps.offsetTop, sH = steps.offsetHeight || 1;
      var line = scrollY + vh * 0.65 - sTop;
      var sp = reduced ? 1 : Math.max(0, Math.min(1, line / sH));
      steps.style.setProperty('--p', sp.toFixed(3));
      // the screen plays the step whose middle has passed 60% of the screen
      var act = 0, mid = scrollY + vh * (innerWidth < 900 ? 0.95 : 0.6) - sTop;   // on phones the screen sits on top, so read lower
      for (var k = 0; k < stepItems.length; k++) {
        var it = stepItems[k];
        stepItems[k].classList.toggle('lit', reduced || line >= it.offsetTop + 30);
        if (mid >= it.offsetTop + it.offsetHeight * 0.5 - vh * 0.1) act = k;
      }
      setScene(act, sp);
    }
    if (scrubWords.length) {
      var wp = reduced ? 1 : Math.min(1, progressIn(scrub) * 1.15);
      var n = Math.round(wp * scrubWords.length);
      for (var w = 0; w < scrubWords.length; w++) scrubWords[w].classList.toggle('lit', w < n);
    }
  }
  /* the process stage: one screen beside the steps that plays the scene of the step you're on */
  var stage = document.getElementById('stage');
  var scenes = stage ? stage.querySelectorAll('.scene') : [];
  var sbStep = document.getElementById('sb-step'), sbDay = document.getElementById('sb-day');
  var curScene = -1;
  function setScene(i, p) {
    if (!stage) return;
    stage.style.setProperty('--sp', p.toFixed(3));
    if (i === curScene) return;
    curScene = i;
    for (var j = 0; j < scenes.length; j++) scenes[j].classList.toggle('on', j === i);
    var st = stepItems[i];
    if (st) { sbStep.textContent = st.querySelector('h3').textContent; sbDay.textContent = st.getAttribute('data-day') || ''; }
  }

  YS.watchTone = function () {};
  var upRaf = 0;
  window.addEventListener('scroll', function () { cancelAnimationFrame(upRaf); upRaf = requestAnimationFrame(update); }, { passive: true });

  /* No idle snapping: scrolling is entirely the visitor's. The stack still moves when they ask
     (Next button, nav links, keyboard), but it never pulls the page up or down on its own. */

  /* ---------- hero: feelings rotate like cuts ---------- */
  var feel = document.getElementById('feel');
  if (feel && !reduced) {
    var words = feel.children, at = 0;
    // split each feeling into letters so every word can have its own entrance
    Array.prototype.forEach.call(words, function (w) {
      var txt = w.textContent, n = txt.length;
      w.textContent = '';
      Array.from(txt).forEach(function (c, i) {
        var s = document.createElement('span');
        s.className = 'fc'; s.textContent = c; s.dataset.ch = c;
        s.style.setProperty('--i', i); s.style.setProperty('--r', n - 1 - i);
        w.appendChild(s);
      });
      w.style.setProperty('--n', n);
      w.dataset.text = txt;
      if (w.classList.contains('fx-type')) { var caret = document.createElement('span'); caret.className = 'caret'; w.appendChild(caret); }
      if (w.classList.contains('fx-rise')) { var scan = document.createElement('i'); scan.className = 'fx-scan'; w.appendChild(scan); }
    });
    var cutbar = feel.querySelector('.cutbar');
    words = Array.prototype.filter.call(feel.children, function (el) { return el.tagName === 'SPAN'; });
    // fit wide faces on narrow screens
    function fitFeel() {
      var avail = feel.clientWidth;
      Array.prototype.forEach.call(words, function (w) {
        w.style.fontSize = '';
        var cs = getComputedStyle(w), base = parseFloat(cs.fontSize);
        var wd = w.scrollWidth;
        if (wd > avail && avail > 0) w.style.fontSize = (base * avail / wd * 0.98) + 'px';
      });
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitFeel); else fitFeel();
    window.addEventListener('resize', fitFeel);
    var NOISE = '!<>-_/[]{}=+*^?#%&01';
    function scramble(w) {
      var letters = w.querySelectorAll('.fc'), t0 = performance.now();
      (function step(now) {
        var done = true;
        letters.forEach(function (s, i) {
          var settle = 260 + i * 70;
          if (now - t0 < settle && s.dataset.ch.trim()) {
            done = false;
            s.textContent = NOISE[(Math.random() * NOISE.length) | 0]; s.classList.add('noise');
          } else { s.textContent = s.dataset.ch; s.classList.remove('noise'); }
        });
        if (!done) requestAnimationFrame(step);
      })(t0);
    }
    var startFeel = function () { setTimeout(cycle, 2900); };
    function cycle() {
      var cur = words[at], next = words[(at + 1) % words.length];
      cur.classList.remove('on'); cur.classList.add('out');
      next.classList.remove('out'); next.classList.add('on');
      feel.classList.remove('cut'); void feel.offsetWidth; feel.classList.add('cut');
      if (next.classList.contains('fx-scramble')) {
        scramble(next);
        var title = feel.closest('.hero-title');
        if (title && !reduced) { title.classList.remove('shake'); void title.offsetWidth; title.classList.add('shake'); setTimeout(function () { title.classList.remove('shake'); }, 500); }
      }
      if (next.classList.contains('fx-type')) {        // typewriter: the caret follows the letters
        var tl = next.querySelectorAll('.fc');
        tl.forEach(function (c) { c.classList.remove('typed'); });
        tl.forEach(function (c, i) { setTimeout(function () { if (next.classList.contains('on')) c.classList.add('typed'); }, 120 + i * 85); });
        setTimeout(function () { if (cutbar) feel.style.setProperty('--cw', next.offsetWidth + 'px'); }, 140 + tl.length * 85);
      }
      if (cutbar) feel.style.setProperty('--cw', next.offsetWidth + 'px');
      setTimeout(function () { cur.classList.remove('out'); }, 800);
      at = (at + 1) % words.length;
      setTimeout(cycle, at === 0 ? 3600 : 2300);
    }
    if (root.classList.contains('ready')) startFeel(); else document.addEventListener('ys:ready', startFeel, { once: true });
    // "Keep them": every few seconds one or two letters flicker into another typeface
    var keepChars = function () { return feel.parentNode.querySelectorAll('.line:not(.rot) .ch'); };
    function flicker() {
      var list = keepChars();
      if (list.length && !document.hidden) {
        var k = 1 + (Math.random() < 0.4 ? 1 : 0);
        for (var j = 0; j < k; j++) {
          (function (ch) {
            var cls = 'ff' + (1 + ((Math.random() * 4) | 0));
            ch.classList.add(cls);
            setTimeout(function () { ch.classList.remove(cls); }, 280 + Math.random() * 260);
          })(list[(Math.random() * list.length) | 0]);
        }
      }
      setTimeout(flicker, 1600 + Math.random() * 2200);
    }
    document.addEventListener('ys:ready', function () { setTimeout(flicker, 3200); }, { once: true });
    if (root.classList.contains('ready')) setTimeout(flicker, 3200);
  }

  /* ---------- services ticker (speeds up with scrolling) ---------- */
  var ticker = document.getElementById('ticker');
  if (ticker) {
    var items = ['Gaming edits', 'Documentaries', '2D animation', '3D in Blender', 'Shorts & Reels', 'Colour grading', 'Sound design', 'Thumbnails', 'Motion graphics'];
    var html = items.map(function (t) { return '<span>' + t + '</span><span class="dot">✦</span>'; }).join('');
    // one "lap" is a single run of the services; enough laps are laid out to cover the screen
    // twice over, so the strip never runs out and shows a blank gap on wide screens or narrow fonts
    var lap = 0;
    function fill() {
      ticker.innerHTML = '<div class="ticker-lap">' + html + '</div>';
      lap = ticker.firstChild.getBoundingClientRect().width || 1;
      var n = Math.max(2, Math.ceil(innerWidth / lap) + 1);
      ticker.innerHTML = new Array(n + 1).join('<div class="ticker-lap">' + html + '</div>');
    }
    fill();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fill);
    var fillT; addEventListener('resize', function () { clearTimeout(fillT); fillT = setTimeout(fill, 150); });
    var tx = 0, last = performance.now(), lastY = scrollY, vel = 0;
    (function loop(now) {
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      var dy = scrollY - lastY; lastY = scrollY;
      vel += ((dt > 0 ? dy / dt : 0) - vel) * 0.1;
      if (!reduced) {
        tx -= (38 + Math.min(900, Math.abs(vel)) * 0.35) * dt * (vel < -30 ? -1 : 1);
        tx = ((tx % lap) - lap) % lap;
        ticker.style.transform = 'translate3d(' + tx.toFixed(1) + 'px,0,0)';
      }
      requestAnimationFrame(loop);
    })(last);
  }

  /* ---------- counters ---------- */
  var counters = document.querySelectorAll('[data-count]');
  if (counters.length && 'IntersectionObserver' in window) {
    var cio = new IntersectionObserver(function (en) {
      en.forEach(function (e) {
        if (!e.isIntersecting) return;
        cio.unobserve(e.target);
        var el = e.target, to = Number(el.getAttribute('data-count')), suf = el.getAttribute('data-suffix') || '';
        if (reduced) { el.textContent = to + suf; return; }
        var t0 = performance.now();
        (function tick(now) {
          var k = Math.min(1, (now - t0) / 1200), v = Math.round(to * (1 - Math.pow(1 - k, 3)));
          el.textContent = v + (k === 1 ? suf : '');
          if (k < 1) requestAnimationFrame(tick);
        })(t0);
      });
    }, { threshold: 0.6 });
    counters.forEach(function (c) { cio.observe(c); });
  } else counters.forEach(function (c) { c.textContent = c.getAttribute('data-count') + (c.getAttribute('data-suffix') || ''); });

  /* ---------- start ---------- */
  layout();
  window.addEventListener('load', function () {
    layout();
    if (location.hash.length > 1) {
      var t = document.getElementById(location.hash.slice(1));
      if (t) setTimeout(function () { layout(); window.scrollTo(0, yOf(t)); }, 60);
    }
  });
})();
