/*
 * stack.js — Apple-style guided scrolling and the scroll-driven touches.
 *
 *   • Every <main> section pins (sticky) and the next one slides over it; the covered
 *     section shrinks and dims a little (--cover 0→1). Tall sections pin at their bottom
 *     edge (--stick), so all of their content is still reachable.
 *   • When you stop scrolling near a section's start (or a tall section's end), the page
 *     glides onto it. Touch scrolling is left alone.
 *   • Links to #sections scroll to the right place even though sections are pinned.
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
    var y = main.getBoundingClientRect().top + cy;
    secs.forEach(function (s, i) {
      var h = s.offsetHeight;
      heights[i] = h; tops[i] = y; y += h;
      s.style.zIndex = String(i + 1);
      s.style.setProperty('--stick', Math.min(0, vh - h) + 'px');
    });
    if (tiled) buildStops();
    update();
  }
  var layoutRaf = 0;
  function queueLayout() { cancelAnimationFrame(layoutRaf); layoutRaf = requestAnimationFrame(layout); }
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
    if (tiled) { tileTo(nearestStop(y), dur); return; }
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


  /* ---------- tiles: one scroll = one fitted screen ----------
     The page moves in fixed steps ("stops"): the top of every section, and for a section taller
     than the screen, a few screens inside it. Wheel, trackpad, swipe and keys each move exactly one
     stop with our own glide; the scrollbar or find-in-page settle onto the nearest stop.
     Every move announces itself as  ys:tile  { index, id, dir, changed }  for the sound and the cut. */
  var stops = [], stopSec = [], tileAt = 0, gliding = false, glideRaf = 0, lastTileSec = -1;
  function maxY() { return Math.max(0, document.documentElement.scrollHeight - innerHeight); }
  function buildStops() {
    stops = []; stopSec = [];
    secs.forEach(function (s, i) {
      stops.push(tops[i]); stopSec.push(i);
      var end = tops[i] + heights[i] - vh;
      if (end > tops[i] + 24) {
        // inside a tall section, stop at its natural blocks (a Work row, a Process step, the form)
        var pts = [];
        Array.prototype.forEach.call(s.querySelectorAll('[data-stop], .cat'), function (el) {
          var off = 0;    // layout offset (not affected by the cover scale)
          for (var n_ = el; n_ && n_ !== s; n_ = n_.offsetParent) off += n_.offsetTop;
          var y = tops[i] + off - 84;
          if (y > tops[i] + vh * 0.25 && y < end - vh * 0.15) pts.push(Math.round(y));
        });
        pts.sort(function (a, b) { return a - b; });
        pts = pts.filter(function (y) { return end - y > vh * 0.3; });
        pts.push(end);                                    // the section's last screen is always a stop
        var prev = tops[i];
        pts.forEach(function (y, k) {
          if (y - prev < vh * 0.55 && k < pts.length - 1) return;
          var n = Math.ceil((y - prev) / (vh * 1.05));     // never jump more than about a screen (one whole screen is one step)
          for (var k = 1; k <= n; k++) { stops.push(Math.round(prev + (y - prev) * k / n)); stopSec.push(i); }
          prev = y;
        });
      }
    });
    var mY = maxY();
    var lastY = stops[stops.length - 1];
    if (mY > lastY + vh * 0.3) { stops.push(mY); stopSec.push(secs.length - 1); }
    else if (mY > lastY) stops[stops.length - 1] = mY;     // the footer: fold it into the last screen
    stops = stops.map(function (y) { return Math.min(y, mY); });
    if (!gliding) tileAt = nearestStop(scrollY);
  }
  function nearestStop(y) {
    var best = 0;
    for (var i = 1; i < stops.length; i++) if (Math.abs(stops[i] - y) < Math.abs(stops[best] - y)) best = i;
    return best;
  }
  /* Timing of a move between screens. The original (a 1-1.7 s glide under a 1.5 s facet wave, then 1.1 s
     reveals) held visitors about 3 s per screen; a 0.6 s version (PR #145) felt far too fast. This is the
     middle ground Yunsan asked for: a move settles in about 1 s.
     GLIDE: the page move, in ms, for a new section / a step inside one (scaled a little by distance).
     FACET: how long each facet lives; SPREAD squeezes the sweep's stagger (1 = the old 0.5 s sweep). */
  var GLIDE = 820, GLIDE_STEP = 580, FACET = 680, SPREAD = 0.65;
  var cut = null, cutCv = null, cutG = null, cutRaf = 0, tris = [];
  /* the section change: a sheet of low-poly facets, like the Blender cat's, flips across the screen
     and the next title shows through it. Built once: a jittered grid split into triangles, each one
     shaded by which way it "faces" and timed by where it sits, so the wave sweeps down (or up).
     Kept light for weak phones and PCs (it used to be one fill + one stroke per facet, a style read
     every few frames and a full-size canvas that stayed on screen, empty, between changes):
     - facets that share a colour and a fade step are drawn as one shape, so a frame is ~20 draws, not ~340
     - the canvas has a pixel budget (flat colours scale up cleanly) and is hidden between changes
     - colours are read once per change and again only when the section colour actually switches */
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
      tris.push({ p: [a, b, d], s: shade, bx: bx, by: by, d: (cy * 4 + cx * 1.2) | 0, u: ((100 - cy) * 4 + cx * 1.2) | 0 });
    }
    for (var r2 = 0; r2 < R; r2++) for (var c2 = 0; c2 < C; c2++) {
      var a = P(c2, r2), b = P(c2 + 1, r2), d = P(c2 + 1, r2 + 1), e = P(c2, r2 + 1);
      if ((r2 + c2) % 2) { tri(a, b, d, 1); tri(a, d, e, 0); } else { tri(a, b, e, 1); tri(b, d, e, 0); }
    }
    // five hidden shapes only to read the theme's facet colours from styles.css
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
  var FADES = 4, fills = [], stroke = '', swatch = null, coloursStale = true, toneWatch = null;
  function readColours() {
    fills = [];
    for (var i = 0; i < swatch.length; i++) { var cs = getComputedStyle(swatch[i]); fills.push(cs.fill); if (!i) stroke = cs.stroke; }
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
    for (var g = 0; g < 5 * FADES; g++) groups.push(new Int16Array(n));
    var counts = new Int16Array(5 * FADES), alpha = new Float32Array(n), cosA = new Float32Array(n), sinA = new Float32Array(n);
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
      for (var k = 0; k < 5 * FADES; k++) {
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
  function tileTo(i, dur) {
    i = Math.max(0, Math.min(stops.length - 1, i));
    var from = scrollY, to = stops[i], dir = i >= tileAt ? 1 : -1;
    var changed = stopSec[i] !== lastTileSec;
    tileAt = i;
    if (changed && lastTileSec > -1) showCut(stopSec[i], dir);
    lastTileSec = stopSec[i];
    document.dispatchEvent(new CustomEvent('ys:tile', { detail: { index: i, id: secs[stopSec[i]].id, dir: dir, changed: changed } }));
    cancelAnimationFrame(glideRaf);
    if (reduced || Math.abs(to - from) < 2) { window.scrollTo(0, to); gliding = false; YS.gliding = false; return; }
    var ms = (dur ? dur * 1000 : (changed ? GLIDE : GLIDE_STEP)) * Math.min(1.35, Math.max(0.85, Math.abs(to - from) / vh));
    var t0 = performance.now();
    gliding = true; YS.gliding = true;     // the mascots and floating logos hold still while the page moves
    (function step(now) {
      var k = Math.min(1, (now - t0) / ms);
      var e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;     // fastest mid-move, while the facets cover it
      window.scrollTo(0, from + (to - from) * e);
      if (k < 1) glideRaf = requestAnimationFrame(step);
      else { gliding = false; YS.gliding = false; settleAt = performance.now(); }
    })(t0);
  }
  // The first screen always hands over to Work: a scroll, swipe or key from the intro lands on Work's
  // first screen, however hard the flick, and Work holds for a beat (1.1 s) so trackpad momentum can't carry past it
  var workSec = document.getElementById('work'), holdUntil = 0;
  function workFirst() { var w = secs.indexOf(workSec); return w > 0 ? stopSec.indexOf(w) : -1; }
  function gestureStep(d) {
    var i = nextStop(d), w = workFirst(), now = performance.now();
    if (d > 0 && w > 0) {
      if (stopSec[tileAt] === 0 && scrollY < stops[w] - 3) i = w;     // even past the intro's own last few pixels
      else if (tileAt === w && now < holdUntil) return;
    }
    if (d > 0 && w > 0 && i === w && stopSec[tileAt] === 0) holdUntil = now + 1100;
    tileTo(i);
  }
  YS.tileTo = function (i) { tileTo(i); };
  YS.tileStep = function (d) { tileTo(tileAt + d); };
  YS.tileInfo = function () { return { at: tileAt, stops: stops.slice(), stopSec: stopSec.slice() }; };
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
  // free-scroll zones ([data-free], e.g. the brief form): inside one the page scrolls normally until
  // its edge, so a long form can be read and filled top to bottom instead of in fixed steps
  var frees = Array.prototype.slice.call(document.querySelectorAll('[data-free]'));
  function freeZone(t, dy) {
    var z = t && t.closest ? t.closest('[data-free]') : null;
    if (!z) return false;
    var r = z.getBoundingClientRect();
    return dy > 0 ? r.bottom > innerHeight - 12 : r.top < 84;
  }
  function inFreeView() {
    for (var i = 0; i < frees.length; i++) { var r = frees[i].getBoundingClientRect(); if (r.top < vh * 0.6 && r.bottom > vh * 0.4) return true; }
    return false;
  }
  function nextStop(d) {      // one step on from where the page really is (it may sit between stops after free scrolling)
    if (Math.abs(stops[tileAt] - scrollY) <= 3) return tileAt + d;
    if (d > 0) { for (var i = 0; i < stops.length; i++) if (stops[i] > scrollY + 3) return i; return stops.length - 1; }
    for (var j = stops.length - 1; j >= 0; j--) if (stops[j] < scrollY - 3) return j;
    return 0;
  }
  var settleAt = 0;
  if (tiled) {
    // One gesture = one move. A trackpad keeps firing smaller and smaller "momentum" events for a
    // second or more after the fingers lift, so after a move the page stays locked until the wheel
    // goes quiet, or until a clearly new push (events getting stronger again) after the glide.
    var lastWheel = 0, hist = [], wheelAcc = 0, locked = false;
    window.addEventListener('wheel', function (e) {
      if (e.ctrlKey || blocked(e.target)) return;
      var dy = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * vh : e.deltaY;
      if (Math.abs(e.deltaX) > Math.abs(dy)) return;          // sideways: carousels
      if (scrollableInside(e.target, dy)) return;
      if (!gliding && freeZone(e.target, dy)) { locked = false; wheelAcc = 0; return; }
      e.preventDefault();
      var now = performance.now(), mag = Math.abs(dy);
      var quiet = now - lastWheel > 220;
      lastWheel = now;
      var prevAvg = hist.length ? hist.reduce(function (a, b) { return a + b; }, 0) / hist.length : 0;
      hist.push(mag); if (hist.length > 5) hist.shift();
      if (quiet) { locked = false; wheelAcc = 0; }
      else if (locked && !gliding && now - settleAt > 350 && hist.length >= 3 && mag > prevAvg * 1.6 + 8) { locked = false; wheelAcc = 0; }
      if (gliding || locked) return;
      wheelAcc += dy;
      if (Math.abs(wheelAcc) < 14) return;
      locked = true;
      gestureStep(wheelAcc > 0 ? 1 : -1);
      wheelAcc = 0;
    }, { passive: false });

    var tY = null, tX = 0, tT = 0, tScroll = false;
    window.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1 || blocked(e.target)) { tY = null; return; }
      tY = e.touches[0].clientY; tX = e.touches[0].clientX; tT = performance.now(); tScroll = false;
    }, { passive: true });
    window.addEventListener('touchmove', function (e) {
      if (tY === null) return;
      var dy = tY - e.touches[0].clientY, dx = tX - e.touches[0].clientX;
      if (Math.abs(dx) > Math.abs(dy)) return;                // sideways swipes stay native
      if (tScroll || scrollableInside(e.target, dy) || (!gliding && freeZone(e.target, dy))) { tScroll = true; return; }
      if (e.cancelable) e.preventDefault();
    }, { passive: false });
    window.addEventListener('touchend', function (e) {
      if (tY === null || tScroll) return;
      var dy = tY - e.changedTouches[0].clientY, dx = tX - e.changedTouches[0].clientX, dt = performance.now() - tT;
      tY = null;
      if (Math.abs(dy) < Math.abs(dx) || (Math.abs(dy) < 40 && !(Math.abs(dy) > 16 && dt < 180))) return;
      if (gliding) return;
      gestureStep(dy > 0 ? 1 : -1);
    }, { passive: true });

    window.addEventListener('keydown', function (e) {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || blocked(e.target)) return;
      var t = e.target;
      if (t && t.closest && t.closest('input, textarea, select, [contenteditable], button, [role="slider"]') && e.key !== 'PageDown' && e.key !== 'PageUp') return;
      var d = 0;
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) d = 1;
      else if (e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) d = -1;
      else if (e.key === 'Home') { e.preventDefault(); tileTo(0); return; }
      else if (e.key === 'End') { e.preventDefault(); tileTo(stops.length - 1); return; }
      if (!d) return;
      e.preventDefault();
      if (!gliding) gestureStep(d);
    });

    // anything else that moved the page (scrollbar, find in page, tabbing to a field): settle on the nearest stop
    var idleT = 0;
    window.addEventListener('scroll', function () {
      if (gliding) return;
      clearTimeout(idleT);
      idleT = setTimeout(function () {
        if (gliding || blocked(document.activeElement)) return;
        var a = document.activeElement;
        if (a && a.closest && a.closest('input, textarea, select')) { tileAt = nearestStop(scrollY); return; }   // typing: never yank the page
        if (inFreeView()) { tileAt = nearestStop(scrollY); lastTileSec = stopSec[tileAt]; return; }   // free-scroll zone: stay put
        var n = nearestStop(scrollY);
        if (a && a !== document.body && main.contains(a)) {      // tabbing: settle where the focused thing is in view
          var r = a.getBoundingClientRect(), ay = r.top + scrollY, best = -1;
          for (var q = 0; q < stops.length; q++) {
            if (stops[q] <= ay - 70 && ay + Math.min(r.height, vh * 0.5) <= stops[q] + vh - 20 && (best < 0 || Math.abs(stops[q] - scrollY) < Math.abs(stops[best] - scrollY))) best = q;
          }
          if (best > -1) n = best;
        }
        if (Math.abs(stops[n] - scrollY) > 3) tileTo(n, 0.6); else { tileAt = n; lastTileSec = stopSec[n]; }
      }, 160);
    }, { passive: true });
  }

  /* ---------- per-frame: cover, tone, scroll-driven bits ---------- */
  var lastCover = [];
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
      // fully under the next section (which fills the screen): stop painting it, its videos and its canvases
      var buried = p >= 1 && heights[i + 1] >= vh - 1;
      if (buried !== !!secs[i]._buried) { secs[i]._buried = buried; secs[i].classList.toggle('buried', buried); }
      // not reached yet (wholly below the screen): its looping CSS animations wait too
      var below = tops[i] - y >= vh;
      if (below !== !!secs[i]._below) { secs[i]._below = below; secs[i].classList.toggle('below', below); }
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

  /* ---------- start ---------- */
  layout();
  window.addEventListener('load', function () {
    layout();
    if (location.hash.length > 1) {
      var t = document.getElementById(location.hash.slice(1));
      if (t) setTimeout(function () { layout(); window.scrollTo(0, yOf(t)); if (tiled) { tileAt = nearestStop(scrollY); lastTileSec = stopSec[tileAt]; } }, 60);
    }
    if (tiled) { lastTileSec = stopSec[tileAt]; document.dispatchEvent(new CustomEvent('ys:tile', { detail: { index: tileAt, id: secs[stopSec[tileAt]].id, dir: 1, changed: false } })); }
  });
})();
