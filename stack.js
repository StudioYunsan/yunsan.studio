/*
 * stack.js — page movement (rebuilt 2026-11-17 on core.js).
 *
 *   Scrolling is entirely the browser's own, everywhere: no wheel, touch or key is ever caught, nothing glides the
 *   page and nothing snaps it. (The old version held the wheel at the intro/Work seam and glided the page itself;
 *   that behaved differently with every mouse, trackpad and browser, and was one of the "buggy for some" reports.)
 *
 *   What it still does:
 *   - knows where each section starts (measured, re-measured when anything changes size)
 *   - marks sections wholly above the screen .buried and wholly below it .below (perf.css pauses their motion)
 *   - announces section changes as  ys:tile { index, id, dir, changed, free }  for the sound, the dock and the header
 *   - plays the facet cut as the visitor crosses between the first screen and Work: a look, never a lock
 *   - links to #sections scroll smoothly; the dock's "next" goes to the next section's top
 *   - the hero's rotating feelings, the letter flicker, number counters, and landing on a #section after Work loads
 */
(function () {
  'use strict';
  var YS = window.YS = window.YS || {};
  var root = document.documentElement;
  var reduced = !!YS.reduced;
  var main = document.querySelector('main');
  if (!main) return;
  var secs = Array.prototype.filter.call(main.children, function (el) { return el.tagName === 'SECTION'; });
  var tops = [], heights = [];
  var view = YS.view || { w: innerWidth, h: innerHeight, y: scrollY };
  var tiled = main.hasAttribute('data-tiles');
  if (tiled) root.classList.add('tiled');
  YS.gliding = false;      // nothing glides the page any more (other scripts still ask)

  /* ---------- where things are ---------- */
  function layout() {
    var y = scrollY;
    secs.forEach(function (s, i) {
      heights[i] = s.offsetHeight; tops[i] = s.getBoundingClientRect().top + y;
      s.style.zIndex = String(i + 1);
    });
    buildStops();
    update();
  }
  var layoutRaf = 0;
  function queueLayout() { cancelAnimationFrame(layoutRaf); layoutRaf = requestAnimationFrame(layout); }
  YS.relayout = layout;
  if (typeof ResizeObserver === 'function') { var ro = new ResizeObserver(queueLayout); secs.forEach(function (s) { ro.observe(s); }); }
  window.addEventListener('resize', queueLayout);

  function currentIndex() {
    var idx = 0, y = view.y + view.h * 0.4;
    for (var i = 0; i < secs.length; i++) if (tops[i] <= y) idx = i;
    return idx;
  }
  YS.currentIndex = currentIndex;
  YS.sections = secs;
  YS.sectionRect = function (el) {
    var i = secs.indexOf(el);
    if (i < 0) return el.getBoundingClientRect();
    return { top: tops[i] - view.y, height: heights[i], bottom: tops[i] - view.y + heights[i] };
  };
  // the first screen is showing (not scrolled past it)
  YS.heroShown = function () { return !document.hidden && view.y < view.h * 1.05; };

  /* ---------- going places: always the browser's own smooth scroll ---------- */
  var stops = [], stopSec = [];      // the dock's "next" targets: every section's top, and the very bottom
  function maxY() { return Math.max(0, document.documentElement.scrollHeight - innerHeight); }
  function buildStops() {
    var mY = maxY();
    stops = secs.map(function (s, i) { return Math.min(tops[i], mY); });
    stopSec = secs.map(function (s, i) { return i; });
    if (mY > stops[stops.length - 1] + view.h * 0.3) { stops.push(mY); stopSec.push(secs.length - 1); }
  }
  function stopAt(y) { var at = 0; for (var i = 0; i < stops.length; i++) if (stops[i] <= y + 4) at = i; return at; }
  function yOf(target) {
    if (!target || target.id === 'top') return 0;
    var i = secs.indexOf(target);
    if (i > -1) return tops[i];
    var host = target.closest('main > section');
    i = secs.indexOf(host);
    if (i < 0) return target.getBoundingClientRect().top + scrollY - 90;
    return tops[i] + (target.getBoundingClientRect().top - host.getBoundingClientRect().top) - 90;
  }
  function moveTo(y) {
    y = Math.max(0, Math.min(maxY(), Math.round(y)));
    window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
  }
  YS.goto = function (target) { moveTo(yOf(target)); };
  YS.tileTo = function (i) { moveTo(stops[Math.max(0, Math.min(stops.length - 1, i))]); };
  YS.tileStep = function (d) { YS.tileTo(stopAt(scrollY) + d); };
  YS.tileInfo = function () { return { at: stopAt(view.y), stops: stops.slice(), stopSec: stopSec.slice() }; };
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || a.id === 'next-tile') return;
    var id = a.getAttribute('href').slice(1);
    var target = id ? document.getElementById(id) : null;
    if (!target) return;
    e.preventDefault();
    var dlg = a.closest('dialog');      // a link inside a popup: close it first, then go
    if (dlg && dlg.open) {
      dlg.addEventListener('close', function () { requestAnimationFrame(function () { YS.goto(target); }); }, { once: true });
      dlg.close();
      return;
    }
    YS.goto(target);
  }, true);

  /* ---------- the facet cut (a sheet of low-poly facets flips across the screen) ---------- */
  var FACET = 680, SPREAD = 0.65;
  var cut = null, cutCv = null, cutG = null, cutRaf = 0, tris = [];
  /* the section change: a sheet of low-poly facets, like the Blender cat's, flips across the screen
     and the next title shows through it. Built once: a jittered grid split into triangles, each one
     shaded by which way it "faces" and timed by where it sits, so the wave sweeps down (or up).
     Kept light for weak phones and PCs (it used to be one fill + one stroke per facet, a style read
     every few frames and a full-size canvas that stayed on screen, empty, between changes):
     - facets that share a colour and a fade step are drawn as one shape, so a frame is ~20 draws, not ~340
     - the canvas has a pixel budget (flat colours scale up cleanly) and is hidden between changes
     - colours are read once per change and again only when the theme actually switches
     Colour: five colours from styles.css (the old orange through to a warm white) run across the sheet,
     each facet flat-shaded dark, mid or light, so it reads as one colourful low-poly sheet (15 flat colours). */
  function facets() {
    var C = innerWidth < 720 ? 7 : 12, R = innerWidth < 720 ? 10 : 7, pts = [];
    tris = [];
    for (var r = 0; r <= R; r++) for (var c = 0; c <= C; c++) {
      var edge = r === 0 || c === 0 || r === R || c === C;
      pts.push([c / C * 100 + (edge ? 0 : (Math.random() - 0.5) * 60 / C), r / R * 100 + (edge ? 0 : (Math.random() - 0.5) * 60 / R)]);
    }
    function P(c, r) { return pts[r * (C + 1) + c]; }
    function tri(a, b, d, lit) {
      var cx = (a[0] + b[0] + d[0]) / 3, cy = (a[1] + b[1] + d[1]) / 3;
      var shade = Math.max(0, Math.min(4, Math.round(lit * 2 + (1 - cy / 100) * 1.4 + Math.random() * 1.6)));
      // spin about the middle of its bounding box (what transform-box: fill-box did)
      var bx = (Math.min(a[0], b[0], d[0]) + Math.max(a[0], b[0], d[0])) / 2, by = (Math.min(a[1], b[1], d[1]) + Math.max(a[1], b[1], d[1])) / 2;
      // which of the five colours: by where it sits on the sheet (top-left warm, bottom-right violet), a little jittered
      var hue = Math.max(0, Math.min(4, Math.floor(((cx * 0.45 + cy * 0.55) / 100 + (Math.random() - 0.5) * 0.3) * 5)));
      tris.push({ p: [a, b, d], s: hue * 3 + (shade < 2 ? 0 : shade === 2 ? 1 : 2), bx: bx, by: by, d: (cy * 4 + cx * 1.2) | 0, u: ((100 - cy) * 4 + cx * 1.2) | 0 });
    }
    for (var r2 = 0; r2 < R; r2++) for (var c2 = 0; c2 < C; c2++) {
      var a = P(c2, r2), b = P(c2 + 1, r2), d = P(c2 + 1, r2 + 1), e = P(c2, r2 + 1);
      if ((r2 + c2) % 2) { tri(a, b, d, 1); tri(a, d, e, 0); } else { tri(a, b, e, 1); tri(b, d, e, 0); }
    }
    // five hidden shapes only to read the theme's five facet colours from styles.css
    return '<svg class="tc-facets tc-swatch" viewBox="0 0 1 1" width="0" height="0" style="position:absolute;width:0;height:0">' +
      [0, 1, 2, 3, 4].map(function (k) { return '<polygon class="f s' + k + '" points="0,0 1,0 0,1"/>'; }).join('') + '</svg>' +
      '<canvas class="tc-canvas" style="position:absolute;inset:0;width:100%;height:100%;display:none"></canvas>';
  }
  // cubic-bezier(.6, 0, .3, 1), applied to each keyframe stretch like CSS does; tabled once (64 steps, linear between)
  var BEZ = (function () {
    var tab = [];
    for (var s = 0; s <= 64; s++) {
      var x = s / 64, t = x;
      for (var i = 0; i < 8; i++) {
        var cx = 3 * (1 - t) * (1 - t) * t * 0.6 + 3 * (1 - t) * t * t * 0.3 + t * t * t - x;
        var dx = 3 * (1 - t) * (1 - t) * 0.6 + 6 * (1 - t) * t * (0.3 - 0.6) + 3 * t * t * (1 - 0.3);
        if (Math.abs(dx) < 1e-6) break;
        t = Math.max(0, Math.min(1, t - cx / dx));
      }
      tab.push(3 * (1 - t) * t * t + t * t * t);
    }
    return tab;
  })();
  function bez(x) { var f = x * 64, i = f | 0; return i >= 64 ? 1 : BEZ[i] + (BEZ[i + 1] - BEZ[i]) * (f - i); }
  // the facet keyframes: 0% hidden, scale 0, -40° · 28% shown, 1.04 · 52% shown, 1.04 · 100% hidden, scale 0, 30°
  // (fills st, [opacity, scale, degrees], and says whether the facet shows at all)
  var st = [0, 0, 0];
  function facetAt(k) {
    if (k <= 0 || k >= 1) return false;
    var f;
    if (k < 0.28) { f = bez(k / 0.28); st[0] = f; st[1] = 1.04 * f; st[2] = -40 * (1 - f); return true; }
    if (k < 0.52) { st[0] = 1; st[1] = 1.04; st[2] = 0; return true; }
    f = bez((k - 0.52) / 0.48); st[0] = 1 - f; st[1] = 1.04 * (1 - f); st[2] = 30 * f; return true;
  }
  var FADES = 4, NCOL = 15, fills = [], stroke = '', swatch = null, coloursStale = true, toneWatch = null;
  // each of the five colours in three flat shades: toward a burnt brown, as is, toward a warm white
  var SHADE = [[90, 32, 6, 0.32], null, [255, 244, 228, 0.14]];      // dark toward a burnt orange-brown, not grey
  function rgbOf(c) {
    var n = (c.match(/[\d.]+/g) || []).map(Number);
    if (/^color\(/.test(c)) n = n.map(function (v) { return v * 255; });
    return n.length >= 3 ? n.slice(0, 3) : [240, 165, 58];
  }
  function readColours() {
    fills = [];
    for (var i = 0; i < swatch.length; i++) {
      var cs = getComputedStyle(swatch[i]), c = rgbOf(cs.fill);
      if (!i) stroke = cs.stroke;
      for (var k = 0; k < 3; k++) {
        var m = SHADE[k], o = m ? [c[0] + (m[0] - c[0]) * m[3], c[1] + (m[1] - c[1]) * m[3], c[2] + (m[2] - c[2]) * m[3]] : c;
        fills.push('rgb(' + (o[0] | 0) + ',' + (o[1] | 0) + ',' + (o[2] | 0) + ')');
      }
    }
    coloursStale = false;
  }
  function runFacets(up) {
    cancelAnimationFrame(cutRaf);
    var W = innerWidth, H = innerHeight;
    // backing pixels: at most 1.25x, and within a budget (about 1.2 MP; 0.45 MP on weak devices). The facets are
    // flat colour, so a 1080p screen drawn at ~0.75x and scaled up looks the same while it moves
    var budget = 1.2e6;
    var dpr = Math.min(1.25, window.devicePixelRatio || 1, Math.sqrt(budget / (W * H)));
    var cw = Math.round(W * dpr), ch = Math.round(H * dpr);
    cutCv.style.display = 'block';
    if (cutCv.width !== cw || cutCv.height !== ch) { cutCv.width = cw; cutCv.height = ch; } else cutG.clearRect(0, 0, cw, ch);
    if (!swatch) swatch = cutCv.parentNode.querySelectorAll('.tc-swatch polygon');
    // the colours follow the section's colour as it switches mid-move: re-read only when it actually changes
    if (!toneWatch && window.MutationObserver) {
      toneWatch = new MutationObserver(function () { coloursStale = true; });
      toneWatch.observe(root, { attributes: true, attributeFilter: ['data-tone', 'data-theme'] });
    }
    readColours();
    // each facet in screen pixels, from its spin centre, worked out once per change
    var n = tris.length, ox = new Float32Array(n * 3), oy = new Float32Array(n * 3), px = new Float32Array(n), py = new Float32Array(n), dl = new Float32Array(n), end = 0;
    for (var j = 0; j < n; j++) {
      var q = tris[j];
      px[j] = q.bx / 100 * W * dpr; py[j] = q.by / 100 * H * dpr; dl[j] = (up ? q.u : q.d) * SPREAD;
      if (dl[j] > end) end = dl[j];
      for (var v = 0; v < 3; v++) { ox[j * 3 + v] = q.p[v][0] / 100 * W * dpr - px[j]; oy[j * 3 + v] = q.p[v][1] / 100 * H * dpr - py[j]; }
    }
    end += FACET;
    // facets sorted into one shape per colour and fade step
    var groups = [];
    for (var g = 0; g < NCOL * FADES; g++) groups.push(new Int16Array(n));
    var counts = new Int16Array(NCOL * FADES), alpha = new Float32Array(n), cosA = new Float32Array(n), sinA = new Float32Array(n);
    var t0 = performance.now(), lw = Math.max(0.5, 0.6 * dpr);
    cutG.lineJoin = 'bevel';
    (function frame(now) {
      if (coloursStale) readColours();
      var el = now - t0;
      cutG.setTransform(1, 0, 0, 1, 0, 0);
      cutG.clearRect(0, 0, cw, ch);
      if (el >= end) { cutRaf = 0; cutCv.style.display = 'none'; cut.classList.remove('run', 'up'); return; }
      counts.fill(0);
      for (var j = 0; j < n; j++) {
        if (!facetAt((el - dl[j]) / FACET) || st[0] <= 0.003 || st[1] <= 0.003) continue;
        var rad = st[2] * 0.017453292519943295;
        cosA[j] = Math.cos(rad) * st[1]; sinA[j] = Math.sin(rad) * st[1];
        var fade = Math.min(FADES - 1, (st[0] * FADES) | 0), key = tris[j].s * FADES + fade;
        groups[key][counts[key]++] = j;
      }
      cutG.lineWidth = lw; cutG.strokeStyle = stroke;
      for (var k = 0; k < NCOL * FADES; k++) {
        var cnt = counts[k];
        if (!cnt) continue;
        var list = groups[k];
        cutG.globalAlpha = ((k % FADES) + 1) / FADES;
        cutG.beginPath();
        for (var i = 0; i < cnt; i++) {
          var f = list[i], co = cosA[f], si = sinA[f], cx = px[f], cy = py[f], b3 = f * 3;
          cutG.moveTo(cx + ox[b3] * co - oy[b3] * si, cy + ox[b3] * si + oy[b3] * co);
          cutG.lineTo(cx + ox[b3 + 1] * co - oy[b3 + 1] * si, cy + ox[b3 + 1] * si + oy[b3 + 1] * co);
          cutG.lineTo(cx + ox[b3 + 2] * co - oy[b3 + 2] * si, cy + ox[b3 + 2] * si + oy[b3 + 2] * co);
          cutG.closePath();
        }
        cutG.fillStyle = fills[(k / FADES) | 0] || stroke; cutG.fill(); cutG.stroke();
      }
      cutG.globalAlpha = 1;
      cutRaf = requestAnimationFrame(frame);
    })(t0);
  }
  var calmT = 0;
  function showCut(secIdx, dir) {
    if (!cut) {
      cut = document.createElement('div'); cut.className = 'tile-cut'; cut.setAttribute('aria-hidden', 'true');
      cut.innerHTML = facets() + '<span class="tc-label mono"><b></b><span class="tc-clip"><em></em></span></span>';
      document.body.appendChild(cut);
      cutCv = cut.querySelector('.tc-canvas'); cutG = cutCv.getContext('2d');
    }
    var s = secs[secIdx];
    cut.querySelector('b').textContent = String(secIdx + 1).padStart(2, '0') + ' / ' + String(secs.length).padStart(2, '0');
    cut.querySelector('em').textContent = s.getAttribute('data-title') || s.id;
    // reduced motion: no sweep and no flying facets, just the section's name fading in and out where it lands
    if (reduced) { cut.classList.add('calm', 'show'); clearTimeout(calmT); calmT = setTimeout(function () { cut.classList.remove('show'); }, 900); return; }
    // restart the title's animation without forcing a layout of the whole page: a change that lands while the
    // last one still runs swaps to an identical twin keyframe, which the browser starts fresh
    if (cut.classList.contains('run')) cut.classList.toggle('alt');
    cut.classList.toggle('up', dir < 0);
    cut.classList.add('run');
    runFacets(dir < 0);
  }

  /* ---------- on every scroll: buried/below, section changes, tone, the cut at the seam ---------- */
  var lastSec = -1, lastCut = 0, upRaf = 0;
  var workSec = document.getElementById('work');
  function update() {
    var y = view.y, vh = view.h;
    for (var i = 0; i < secs.length; i++) {
      var buried = tops[i] + heights[i] <= y + 1;
      if (buried !== !!secs[i]._buried) { secs[i]._buried = buried; secs[i].classList.toggle('buried', buried); }
      var below = tops[i] - y >= vh;
      if (below !== !!secs[i]._below) { secs[i]._below = below; secs[i].classList.toggle('below', below); }
    }
    var idx = currentIndex(), sec = secs[idx];
    if (lastSec > -1 && idx !== lastSec) {
      var dir = idx > lastSec ? 1 : -1, from = lastSec;
      lastSec = idx;
      // crossing between the first screen and Work: the cut plays over the page while it keeps scrolling
      var w = secs.indexOf(workSec);
      if (tiled && !reduced && w > 0 && ((from === 0 && idx >= w) || (idx === 0 && from >= w)) && performance.now() - lastCut > 1400) {
        lastCut = performance.now();
        showCut(idx, dir);
      }
      document.dispatchEvent(new CustomEvent('ys:tile', { detail: { index: stopAt(y), id: sec.id, dir: dir, changed: true, free: true } }));
    }
    var tone = sec && sec.getAttribute('data-tone');
    if (tone && root.getAttribute('data-tone') !== tone) root.setAttribute('data-tone', tone);
  }
  window.addEventListener('scroll', function () { if (!upRaf) upRaf = requestAnimationFrame(function () { upRaf = 0; update(); }); }, { passive: true });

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
      if (YS.heroShown && !YS.heroShown()) { setTimeout(cycle, 1000); return; }   // covered: wait, no point animating unseen
      var cur = words[at], next = words[(at + 1) % words.length];
      cur.classList.remove('on'); cur.classList.add('out');
      next.classList.remove('out'); next.classList.add('on');
      feel.classList.remove('cut'); void feel.offsetWidth; feel.classList.add('cut');
      if (next.classList.contains('fx-scramble') || next.classList.contains('fx-slam')) {
        if (next.classList.contains('fx-scramble')) scramble(next);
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
      if (list.length && !document.hidden && (!YS.heroShown || YS.heroShown())) {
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

  function pinToHash(t) {
    if (!t) return;
    var done = false, until = performance.now() + 6000;
    var stopEvents = ['wheel', 'touchstart', 'keydown', 'mousedown'];
    function stop() { done = true; stopEvents.forEach(function (ev) { window.removeEventListener(ev, stop, true); }); if (pinRo) pinRo.disconnect(); }
    function pin() {
      if (done) return;
      if (performance.now() > until) { stop(); return; }
      layout();
      var y = Math.round(yOf(t));
      if (Math.abs(scrollY - y) > 2) window.scrollTo(0, y);
      view.y = scrollY;
      lastSec = currentIndex();
    }
    stopEvents.forEach(function (ev) { window.addEventListener(ev, stop, { capture: true, passive: true }); });
    var pinRo = typeof ResizeObserver === 'function' ? new ResizeObserver(function () { requestAnimationFrame(pin); }) : null;
    if (pinRo) secs.forEach(function (s) { pinRo.observe(s); });
    setTimeout(pin, 60);
    [400, 1200, 2500, 4500].forEach(function (ms) { setTimeout(pin, ms); });   // in case something moves without a resize
    setTimeout(stop, 6100);
  }


  /* ---------- start ---------- */
  layout();
  window.addEventListener('load', function () {
    layout();
    if (location.hash.length > 1) pinToHash(document.getElementById(location.hash.slice(1)));
    lastSec = currentIndex();
    document.dispatchEvent(new CustomEvent('ys:tile', { detail: { index: stopAt(view.y), id: secs[lastSec].id, dir: 1, changed: false } }));
  });
})();
