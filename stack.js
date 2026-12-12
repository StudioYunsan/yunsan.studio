/*
 * stack.js — page movement and the scroll-driven touches.
 *
 *   • The intro is one screen; leaving it (or coming back to it) plays the facet cut and glides.
 *     From the top of Work down, sections sit one after another and the page scrolls natively.
 *   • Links to #sections cross the intro/Work seam with the cut, and otherwise scroll smoothly.
 *   • Also: accent tone per section, hero feelings rotation, process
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
  var vh = innerHeight, vw = innerWidth;
  // scroll position as of the last scroll event: the per-frame code (and the other scripts asking
  // currentIndex() every frame) reads this instead of scrollY, which makes the browser redo layout first
  var cy = scrollY;
  window.addEventListener('scroll', function () { cy = scrollY; }, { passive: true });
  var tiled = main.hasAttribute('data-tiles');
  if (tiled) root.classList.add('tiled');

  /* ---------- layout: static positions of pinned sections ---------- */
  function layout() {
    vh = innerHeight; vw = innerWidth; cy = scrollY;
    // each section's real top: something can sit between two of them (the bridge from Work into the form adds
    // a screen of its own), so they are measured, not added up
    secs.forEach(function (s, i) {
      heights[i] = s.offsetHeight; tops[i] = s.getBoundingClientRect().top + cy;
      s.style.zIndex = String(i + 1);
    });
    if (tiled) { buildStops(); if (YS.watchSeam) YS.watchSeam(); }
    update();
  }
  var layoutRaf = 0;
  function queueLayout() { cancelAnimationFrame(layoutRaf); layoutRaf = requestAnimationFrame(layout); }
  YS.relayout = layout;      // for bridge.js, when it folds away after playing
  if (typeof ResizeObserver === 'function') { var ro = new ResizeObserver(queueLayout); secs.forEach(function (s) { ro.observe(s); }); }
  window.addEventListener('resize', queueLayout);

  function currentIndex() {
    var idx = 0, y = cy + vh * 0.4;
    for (var i = 0; i < secs.length; i++) if (tops[i] <= y) idx = i;
    return idx;
  }
  YS.currentIndex = currentIndex;
  YS.sections = secs;
  YS.sectionRect = function (el) {
    var i = secs.indexOf(el);
    if (i < 0) return el.getBoundingClientRect();
    return { top: tops[i] - cy, height: heights[i], bottom: tops[i] - cy + heights[i] };
  };

  /* ---------- go to a section / element ---------- */
  var navUntil = 0;   // while a jump is in flight, the idle-snap stays out of the way
  function scrollToY(y, dur) {
    y = Math.max(0, Math.round(y));
    if (tiled) { moveTo(y); return; }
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


  /* ---------- movement: one cut from the intro to Work, then ordinary scrolling ----------
     Visitors on weaker PCs found the old "one gesture = one screen" model heavy: every wheel, swipe and
     key was caught, the page was locked while a 1-3 s transition played, and every section stayed pinned
     and rescaled on every frame. Now only the first screen is a "page": a scroll, swipe or key on the intro
     plays the facet cut and glides to the top of Work, and scrolling back up past Work's top plays it in
     reverse. Everything from Work down (Work, Studio, Contact, the footer) is plain native scrolling,
     which the browser runs off the main thread. Our input listeners only block the page near that one
     seam, and the non-passive ones are attached only while the page is near it.
     Section changes still announce themselves as  ys:tile  { index, id, dir, changed, free }  (free: true
     when the visitor simply scrolled there) for the sound, the dock and the mascots. */
  var stops = [], stopSec = [], gliding = false, glideRaf = 0, lastTileSec = -1, settleAt = 0;
  function maxY() { return Math.max(0, document.documentElement.scrollHeight - innerHeight); }
  var workSec = document.getElementById('work');
  function workIdx() { var w = secs.indexOf(workSec); return w > 0 ? w : (secs.length > 1 ? 1 : 0); }
  function workTop() { return tops[workIdx()] || 0; }
  function buildStops() {     // the dock's "next" targets: the top of every section, and the very bottom
    stops = []; stopSec = [];
    var mY = maxY();
    secs.forEach(function (s, i) { stops.push(Math.min(tops[i], mY)); stopSec.push(i); });
    if (mY > stops[stops.length - 1] + vh * 0.3) { stops.push(mY); stopSec.push(secs.length - 1); }
  }
  function stopAt(y) {        // the last stop at or above y
    var at = 0;
    for (var i = 0; i < stops.length; i++) if (stops[i] <= y + 4) at = i;
    return at;
  }
  /* Timing of the intro <-> Work cut (about 1 s; Yunsan found 3 s too slow and 0.6 s too fast).
     GLIDE: the page move in ms (scaled a little by distance). FACET: how long each facet lives;
     SPREAD squeezes the sweep's stagger (1 = the old 0.5 s sweep). */
  var GLIDE = 820, FACET = 680, SPREAD = 0.65;
  /* The sheet now closes completely before the page changes (Yunsan, 2026-12-12: "the second page is visible before the
     transition"): every facet flips in on the sweep (IN ms each, staggered by SPREAD), the whole sheet holds for HOLD ms
     once the last one lands, the page jumps to its new place under it, then the facets flip away on the same sweep
     (OUT ms each, staggered by SPREAD_OUT). Nothing of the next screen shows until the sheet starts to open. */
  var IN = 200, HOLD = 70, OUT = 330, SPREAD_OUT = 0.45, coverAt = 0;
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
  function facetAt2(el, a, b) {     // in from a (IN ms), down until b, then away (OUT ms)
    var f;
    if (el <= a || el >= b + OUT) return false;
    if (el < a + IN) { f = bez((el - a) / IN); st[0] = f; st[1] = 1.04 * f; st[2] = -40 * (1 - f); return true; }
    if (el < b) { st[0] = 1; st[1] = 1.04; st[2] = 0; return true; }
    f = bez((el - b) / OUT); st[0] = 1 - f; st[1] = 1.04 * (1 - f); st[2] = 30 * f; return true;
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
    var W = innerWidth, H = innerHeight, lite = root.classList.contains('lite');
    // backing pixels: at most 1.25x, and within a budget (about 1.2 MP; 0.45 MP on weak devices). The facets are
    // flat colour, so a 1080p screen drawn at ~0.75x and scaled up looks the same while it moves
    var budget = lite ? 0.45e6 : 1.2e6;
    var dpr = Math.min(lite ? 0.75 : 1.25, window.devicePixelRatio || 1, Math.sqrt(budget / (W * H)));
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
    var n = tris.length, ox = new Float32Array(n * 3), oy = new Float32Array(n * 3), px = new Float32Array(n), py = new Float32Array(n), dl = new Float32Array(n), dlo = new Float32Array(n), end = 0, endO = 0;
    for (var j = 0; j < n; j++) {
      var q = tris[j];
      px[j] = q.bx / 100 * W * dpr; py[j] = q.by / 100 * H * dpr; dl[j] = (up ? q.u : q.d) * SPREAD; dlo[j] = (up ? q.u : q.d) * SPREAD_OUT;
      if (dl[j] > end) end = dl[j];
      if (dlo[j] > endO) endO = dlo[j];
      for (var v = 0; v < 3; v++) { ox[j * 3 + v] = q.p[v][0] / 100 * W * dpr - px[j]; oy[j * 3 + v] = q.p[v][1] / 100 * H * dpr - py[j]; }
    }
    var hold = end + IN + HOLD;      // every facet is down from end + IN until hold
    coverAt = end + IN + HOLD * 0.5;
    end = hold + endO + OUT;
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
        if (!facetAt2(el, dl[j], hold + dlo[j]) || st[0] <= 0.003 || st[1] <= 0.003) continue;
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
  function buildCut() {
    if (cut) return;
    cut = document.createElement('div'); cut.className = 'tile-cut'; cut.setAttribute('aria-hidden', 'true');
    cut.innerHTML = facets() + '<span class="tc-label mono"><b></b><span class="tc-clip"><em></em></span></span>';
    document.body.appendChild(cut);
    cutCv = cut.querySelector('.tc-canvas'); cutG = cutCv.getContext('2d');
  }
  // built ahead, while the page is idle, so the first change doesn't stall on making it (the page used to start
  // moving before the first sheet was even drawn)
  (window.requestIdleCallback || function (f) { return setTimeout(f, 1200); })(function () { if (!reduced && !YS.soft) buildCut(); }, { timeout: 2500 });
  function showCut(secIdx, dir) {
    buildCut();
    var s = secs[secIdx];
    cut.querySelector('b').textContent = String(secIdx + 1).padStart(2, '0') + ' / ' + String(secs.length).padStart(2, '0');
    cut.querySelector('em').textContent = s.getAttribute('data-title') || s.id;
    // reduced motion: no sweep and no flying facets, just the section's name fading in and out where it lands
    if (reduced || YS.soft) { cut.classList.add('calm', 'show'); clearTimeout(calmT); calmT = setTimeout(function () { cut.classList.remove('show'); }, 900); return false; }
    // restart the title's animation without forcing a layout of the whole page: a change that lands while the
    // last one still runs swaps to an identical twin keyframe, which the browser starts fresh
    if (cut.classList.contains('run')) cut.classList.toggle('alt');
    cut.classList.toggle('up', dir < 0);
    cut.classList.add('run');
    runFacets(dir < 0);
    return true;
  }
  // our own glide, only for the intro <-> Work seam (and links that cross it); with the cut over it
  function glideTo(to, secIdx, dir, cutIt) {
    var from = scrollY, sheet = false;
    if (cutIt && secIdx !== lastTileSec) sheet = showCut(secIdx, dir);
    var changed = secIdx !== lastTileSec;
    lastTileSec = secIdx;
    document.dispatchEvent(new CustomEvent('ys:tile', { detail: { index: stopAt(to), id: secs[secIdx].id, dir: dir, changed: changed, free: false } }));
    cancelAnimationFrame(glideRaf);
    if (reduced || Math.abs(to - from) < 2) { window.scrollTo(0, to); gliding = false; YS.gliding = false; settleAt = performance.now(); return; }
    var t0 = performance.now();
    gliding = true; YS.gliding = true;     // the mascots and floating logos hold still while the page moves
    if (sheet) {
      // under the sheet: hold the page where it is until the facets have closed over the whole screen, then jump
      // straight to the new place; the sheet opens on it. (The old glide started at once, so the next screen
      // peeked in at the bottom before the sweep got there.)
      (function wait(now) {
        if (now - t0 < coverAt) { glideRaf = requestAnimationFrame(wait); return; }
        window.scrollTo(0, to);
        gliding = false; YS.gliding = false; settleAt = now;
      })(t0);
      return;
    }
    var ms = GLIDE * Math.min(1.35, Math.max(0.85, Math.abs(to - from) / vh));
    (function step(now) {
      var k = Math.min(1, (now - t0) / ms);
      var e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;     // fastest mid-move, while the facets cover it
      window.scrollTo(0, from + (to - from) * e);
      if (k < 1) glideRaf = requestAnimationFrame(step);
      else { gliding = false; YS.gliding = false; settleAt = performance.now(); }
    })(t0);
  }
  function goWork() { glideTo(workTop(), workIdx(), 1, true); }
  function goIntro() { glideTo(0, 0, -1, true); }
  function onIntro(y) { return y < workTop() - 2; }
  // move to a page position: across the seam with the cut, otherwise a native smooth scroll
  function moveTo(y) {
    y = Math.max(0, Math.min(maxY(), Math.round(y)));
    var cur = scrollY, wt = workTop();
    if (onIntro(cur) && y >= wt - 2) { var i = secs.length - 1; while (i > 0 && tops[i] > y + 4) i--; glideTo(y, i, 1, true); return; }
    if (!onIntro(cur) && y < wt - 2) { goIntro(); return; }
    window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
  }
  function tileTo(i) { i = Math.max(0, Math.min(stops.length - 1, i)); moveTo(stops[i]); }
  YS.tileTo = function (i) { tileTo(i); };
  YS.tileStep = function (d) { tileTo(stopAt(scrollY) + d); };
  YS.tileInfo = function () { return { at: stopAt(cy), stops: stops.slice(), stopSec: stopSec.slice() }; };
  function blocked(t) {
    return root.classList.contains('modal-open') || root.classList.contains('menu-open') || root.classList.contains('loading') ||
      !!(t && t.closest && t.closest('dialog, .qpanel, .mobile-menu'));
  }
  function scrollableInside(t, dy) {     // let real scroll areas (text boxes, side panels) scroll themselves
    for (var el = t; el && el !== document.body && el.nodeType === 1; el = el.parentElement) {
      if (el.scrollHeight > el.clientHeight + 2) {
        var oy = getComputedStyle(el).overflowY;
        if (((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 24) || el.tagName === 'TEXTAREA') {
          if (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
        }
      }
    }
    return false;
  }
  if (tiled) {
    /* Wheel and trackpad. A trackpad keeps firing smaller "momentum" events for a second or more after the
       fingers lift, so after the cut the page stays held until the wheel goes quiet (or a clearly new push),
       so one flick can't carry past Work's top. Below the seam the listener isn't even attached. */
    var lastWheel = 0, hist = [], wheelAcc = 0, held = false;
    function onWheel(e) {
      if (e.ctrlKey || blocked(e.target)) return;
      var dy = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * vh : e.deltaY;
      if (Math.abs(e.deltaX) > Math.abs(dy)) return;          // sideways: carousels
      if (scrollableInside(e.target, dy)) return;
      var now = performance.now(), mag = Math.abs(dy), y = scrollY, wt = workTop();
      var quiet = now - lastWheel > 220;
      lastWheel = now;
      var prevAvg = hist.length ? hist.reduce(function (a, b) { return a + b; }, 0) / hist.length : 0;
      hist.push(mag); if (hist.length > 5) hist.shift();
      if (quiet) { held = false; wheelAcc = 0; }
      else if (held && !gliding && now - settleAt > 350 && hist.length >= 3 && mag > prevAvg * 1.6 + 8) { held = false; wheelAcc = 0; }
      if (gliding || held) { e.preventDefault(); return; }
      if (onIntro(y)) {                                        // the intro is one screen: any push down cuts to Work
        e.preventDefault();
        wheelAcc += dy;
        if (Math.abs(wheelAcc) < 14) return;
        held = true;
        if (wheelAcc > 0) goWork(); else if (y > 2) goIntro();
        wheelAcc = 0;
        return;
      }
      if (dy < 0 && y + dy <= wt + 2) {                        // scrolling up into Work's top: stop there first,
        e.preventDefault();                                    // then a fresh push up cuts back to the intro
        if (y > wt + 2) { window.scrollTo(0, wt); held = true; wheelAcc = 0; return; }
        wheelAcc += dy;
        if (wheelAcc > -14) return;
        held = true; wheelAcc = 0;
        goIntro();
        return;
      }
      wheelAcc = 0;                                            // anywhere else: the browser scrolls
    }
    /* Touch. On the intro a swipe up cuts to Work; at Work's top a swipe down cuts back. A fling that
       lands between the two (or the scrollbar) settles onto the nearer one. */
    var tY = null, tX = 0, tT = 0, tFromTop = false, tOwn = false;
    window.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1 || blocked(e.target)) { tY = null; return; }
      tY = e.touches[0].clientY; tX = e.touches[0].clientX; tT = performance.now(); tOwn = false;
      var y = scrollY; tFromTop = !onIntro(y) && y <= workTop() + 2;
    }, { passive: true });
    function onTouchMove(e) {
      if (tY === null) return;
      var dy = tY - e.touches[0].clientY, dx = tX - e.touches[0].clientX;
      if (Math.abs(dx) > Math.abs(dy)) return;                // sideways swipes stay native
      if (scrollableInside(e.target, dy)) return;
      if (gliding || onIntro(scrollY) || (tFromTop && dy < 0)) { tOwn = true; if (e.cancelable) e.preventDefault(); }
    }
    window.addEventListener('touchend', function (e) {
      if (tY === null || (!tOwn && !onIntro(scrollY))) { tY = null; return; }
      var dy = tY - e.changedTouches[0].clientY, dx = tX - e.changedTouches[0].clientX, dt = performance.now() - tT;
      tY = null;
      if (gliding || Math.abs(dy) < Math.abs(dx) || (Math.abs(dy) < 40 && !(Math.abs(dy) > 16 && dt < 180))) return;
      if (onIntro(scrollY)) { if (dy > 0) goWork(); else if (scrollY > 2) goIntro(); }
      else if (tFromTop && dy < 0) goIntro();
    }, { passive: true });

    // the non-passive listeners (which make the browser wait for us before it scrolls) only near the seam
    var near = false;
    function watchSeam() {
      var n = cy < workTop() + vh * 1.5;
      if (n === near) return;
      near = n;
      if (n) { window.addEventListener('wheel', onWheel, { passive: false }); window.addEventListener('touchmove', onTouchMove, { passive: false }); }
      else { window.removeEventListener('wheel', onWheel, { passive: false }); window.removeEventListener('touchmove', onTouchMove, { passive: false }); }
    }
    YS.watchSeam = watchSeam;

    window.addEventListener('keydown', function (e) {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || blocked(e.target)) return;
      var t = e.target;
      if (t && t.closest && t.closest('input, textarea, select, [contenteditable], button, [role="slider"]') && e.key !== 'PageDown' && e.key !== 'PageUp') return;
      var down = e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey);
      var up = e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey);
      var y = scrollY;
      if (gliding && (down || up || e.key === 'Home' || e.key === 'End')) { e.preventDefault(); return; }
      if (onIntro(y)) {
        if (down || e.key === 'End') { e.preventDefault(); if (down) goWork(); else moveTo(maxY()); }
        else if (up && y > 2) { e.preventDefault(); goIntro(); }
        return;
      }
      if (e.key === 'Home' || (up && y <= workTop() + 2)) { e.preventDefault(); goIntro(); }
      // everything else (arrows, page keys, space, End) is the browser's own smooth key scrolling
    });

    // a fling, the scrollbar or find-in-page left the page between the intro and Work: settle on the nearer one
    var idleT = 0;
    window.addEventListener('scroll', function () {
      watchSeam();
      if (gliding) return;
      clearTimeout(idleT);
      if (!onIntro(cy) || cy <= 2) return;
      idleT = setTimeout(function () {
        if (gliding || blocked(document.activeElement)) return;
        var y = scrollY, wt = workTop();
        if (!onIntro(y) || y <= 2) return;
        if (y > wt * 0.5) glideTo(wt, workIdx(), 1, lastTileSec !== workIdx()); else glideTo(0, 0, -1, lastTileSec !== 0);
      }, 160);
    }, { passive: true });
  }

  /* ---------- per-frame: cover, tone, scroll-driven bits ---------- */
  var steps = document.getElementById('steps');
  var oneProc = steps ? steps.closest('.process.one') : null;   // the one-screen Process plays itself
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
    return Math.max(0, Math.min(1, (cy + vh - tops[i]) / (vh * 0.85)));
  }

  function update() {
    var y = cy;
    for (var i = 0; i < secs.length; i++) {
      // wholly above the screen (scrolled past): stop painting it, its videos and its canvases
      var buried = tops[i] + heights[i] <= y + 1;
      if (buried !== !!secs[i]._buried) { secs[i]._buried = buried; secs[i].classList.toggle('buried', buried); }
      // not reached yet (wholly below the screen): its looping CSS animations wait too
      var below = tops[i] - y >= vh;
      if (below !== !!secs[i]._below) { secs[i]._below = below; secs[i].classList.toggle('below', below); }
    }
    var idx = currentIndex();
    var sec = secs[idx];
    // scrolled into another section on their own: tell the dock, the sound and the mascots (no cut)
    if (tiled && !gliding && lastTileSec > -1 && idx !== lastTileSec) {
      var dirF = idx > lastTileSec ? 1 : -1;
      lastTileSec = idx;
      document.dispatchEvent(new CustomEvent('ys:tile', { detail: { index: stopAt(y), id: sec.id, dir: dirF, changed: true, free: true } }));
    }
    var tone = sec.getAttribute('data-tone');
    var cats = sec.querySelectorAll('.cat[data-tone]');
    for (var c = 0; c < cats.length; c++) {
      var r = cats[c].getBoundingClientRect();
      if (r.top <= vh * 0.5 && r.bottom >= vh * 0.5) { tone = cats[c].getAttribute('data-tone'); break; }
    }
    if (tone && root.getAttribute('data-tone') !== tone) root.setAttribute('data-tone', tone);
    if (steps && !oneProc) {      // the rail fills to the line at 65% of the screen; each step lights as it reaches it
      var sHost = steps.closest('main > section'), si = secs.indexOf(sHost);
      var sTop = (si > -1 ? tops[si] : 0) + steps.offsetTop, sH = steps.offsetHeight || 1;
      var line = cy + vh * 0.65 - sTop;
      var sp = reduced ? 1 : Math.max(0, Math.min(1, line / sH));
      steps.style.setProperty('--p', sp.toFixed(3));
      // the screen plays the step whose middle has passed 60% of the screen
      var act = 0, mid = cy + vh * (vw < 900 ? 0.95 : 0.6) - sTop;   // on phones the screen sits on top, so read lower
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


  /* the one-screen Process: the screen plays each step in turn while Process is on screen;
     clicking a step jumps to it */
  if (oneProc && stepItems.length) {
    var pAt = 0, pTimer = 0, HOLD = [3300, 2900, 2600, 2200, 3000, 2800];
    var burst = function () {      // a little shower of sparks and cats when the screen changes scene
      if (reduced || !stage || root.classList.contains('lite')) return;
      var b = document.createElement('div');
      b.className = 'spark-burst';
      for (var q = 0; q < 14; q++) {
        var sp = document.createElement('i'), a = Math.random() * 6.283, d = 60 + Math.random() * 140;
        sp.style.cssText = '--x:' + (Math.cos(a) * d).toFixed(0) + 'px;--y:' + (Math.sin(a) * d).toFixed(0) + 'px;--r:' + (Math.random() * 360).toFixed(0) + 'deg;--d:' + (Math.random() * 0.15).toFixed(2) + 's';
        if (q % 4 === 0) { sp.className = 'cat'; sp.innerHTML = '<svg viewBox="0 0 64 64"><use href="#ys-cat"/></svg>'; }
        b.appendChild(sp);
      }
      stage.appendChild(b);
      setTimeout(function () { b.remove(); }, 1100);
    };
    var showStep = function (i) {
      if (i !== pAt) burst();
      pAt = i;
      steps.style.setProperty('--hold', ((reduced ? 6000 : HOLD[i] || 3000) / 1000) + 's');
      for (var k = 0; k < stepItems.length; k++) { stepItems[k].classList.toggle('lit', k <= i); stepItems[k].classList.toggle('on', k === i); }
      steps.style.setProperty('--p', ((i + 1) / stepItems.length).toFixed(3));
      setScene(i, (i + 1) / stepItems.length);
    };
    var here = function () { return secs[currentIndex()] === oneProc && !document.hidden; };
    var loop = function () {
      clearTimeout(pTimer);
      pTimer = setTimeout(function () { if (here()) showStep((pAt + 1) % stepItems.length); loop(); }, reduced ? 6000 : HOLD[pAt] || 3000);
    };
    Array.prototype.forEach.call(stepItems, function (it, k) {
      it.tabIndex = 0;
      it.setAttribute('role', 'button');
      it.addEventListener('click', function () { showStep(k); loop(); });
      it.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showStep(k); loop(); } });
    });
    document.addEventListener('ys:tile', function (e) { if (e.detail && e.detail.changed && e.detail.id === oneProc.id) { showStep(0); loop(); } });
    showStep(0); loop();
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

  /* ---------- arriving with a #section (e.g. "Work with us" on a blog post → /#contact) ----------
     Work fills in after the page has loaded (the player, the Up next list, its scroll room), which pushed
     the form a couple of screens further down after we had already jumped: visitors landed in the middle
     of Work. So keep the target pinned to the top while the sections above it are still growing, for a few
     seconds or until the visitor scrolls, taps or presses a key themselves. */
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
      cy = scrollY;
      if (tiled) lastTileSec = currentIndex();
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
    if (tiled) { cy = scrollY; lastTileSec = currentIndex(); document.dispatchEvent(new CustomEvent('ys:tile', { detail: { index: stopAt(cy), id: secs[lastTileSec].id, dir: 1, changed: false } })); }
  });
})();
