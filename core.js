/* Yunsan Studio — core.js: the one engine everything that moves runs on (2026-11 rebuild)

   Why it exists: every feature used to run its own requestAnimationFrame loop, its own scroll listener and its own
   idea of "is this on screen", and the page switched itself into a lighter mode on some computers. Visitors on the
   same site got different pages, and many small loops kept the graphics side busy redrawing the whole screen.

   Now:
   - YS.loop(fn, { el, fps })   one shared frame loop. A task runs only while the tab is showing, only while its
                                element (if given) is on screen, and at most at its fps (default 60, never above the
                                screen's own rate). A task that throws is stopped and logged, never takes the page down.
   - YS.onScreen(el, cb)        one IntersectionObserver for the whole page: cb(true/false) when el enters/leaves.
   - YS.ambient(video, { el })  decorative loops (backgrounds, previews): play only while on screen, the tab is
                                showing and nothing covers the page (YS.hold); paused otherwise. Never portfolio players.
   - YS.view                    { w, h, y } cached from resize/scroll events, so per-frame code never asks the
                                browser for layout.
   - YS.calm                    reduced motion (the visitor's own setting) or data saver. The ONLY reason the page
                                draws less. No graphics-chip sniffing, no frame-rate test, no switching mid-visit.
   - YS.frames()                the frame log for the bug report (debug.js).
*/
(function () {
  'use strict';
  var YS = window.YS = window.YS || {};
  var root = document.documentElement;
  var reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var conn = navigator.connection;
  YS.reduced = reduced;
  YS.saver = !!(conn && conn.saveData);
  YS.calm = reduced || YS.saver;
  if (YS.calm) root.classList.add('calm');

  /* ---------- Chrome drawing without the graphics card ----------
     When hardware acceleration is off (or the driver is blocked), Chrome draws every frame on the processor
     ("Microsoft Basic Render Driver", SwiftShader, llvmpipe). Full-screen footage, canvases and endless animations
     then drop the page to ~10 fps. Decided once per visit from what the browser itself reports, never from speed:
     YS.soft → html.soft.lite, the opener is skipped, decorative footage keeps its poster, the waves rest.
     ?soft / ?full force it either way (testing). */
  function softRenderer() {
    try {
      var c = document.createElement('canvas');
      var gl = c.getContext('webgl') || c.getContext('experimental-webgl');
      if (!gl) return false;
      var ext = gl.getExtension('WEBGL_debug_renderer_info');
      var r = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
      var lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
      YS.renderer = r;
      return /swiftshader|basic render|llvmpipe|softpipe|software rast/i.test(r);
    } catch (e) { return false; }
  }
  var soft = false, q = location.search;
  if (/[?&]soft\b/.test(q)) soft = true;
  else if (!/[?&]full\b/.test(q)) {
    var cached = null;
    try { cached = sessionStorage.getItem('ys-soft'); } catch (e) {}
    if (cached === '1' || cached === '0') soft = cached === '1';
    else { soft = softRenderer(); try { sessionStorage.setItem('ys-soft', soft ? '1' : '0'); if (YS.renderer) sessionStorage.setItem('ys-renderer', YS.renderer); } catch (e) {} }
  }
  YS.soft = soft;
  if (soft) { root.classList.add('soft'); root.classList.add('lite'); }

  /* ---------- viewport, cached ---------- */
  var view = YS.view = { w: innerWidth, h: innerHeight, y: scrollY };
  window.addEventListener('scroll', function () { view.y = scrollY; }, { passive: true });
  window.addEventListener('resize', function () { view.w = innerWidth; view.h = innerHeight; view.y = scrollY; });

  /* ---------- on screen ---------- */
  var watchers = new Map(), shown = new WeakMap();
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      var on = e.isIntersecting;
      if (shown.get(e.target) === on) return;
      shown.set(e.target, on);
      (watchers.get(e.target) || []).forEach(function (cb) { try { cb(on); } catch (x) { report(x); } });
    });
  }, { rootMargin: '80px 0px' }) : null;
  YS.onScreen = function (el, cb) {
    if (!el) return;
    if (!io) { shown.set(el, true); if (cb) cb(true); return; }
    if (!watchers.has(el)) { watchers.set(el, []); io.observe(el); }
    if (cb) { watchers.get(el).push(cb); if (shown.has(el)) cb(shown.get(el)); }
  };
  YS.isOnScreen = function (el) { return !el || !io || shown.get(el) === true; };

  function report(err) {
    if (window.YS_ERR && YS_ERR.length < 20) YS_ERR.push({ t: Math.round(performance.now()), m: 'task: ' + (err && err.message || err), at: '' });
    if (window.console) console.error(err);
  }

  /* ---------- the frame loop ---------- */
  var tasks = [], raf = 0;
  YS.loop = function (fn, opts) {
    opts = opts || {};
    var t = { fn: fn, el: opts.el || null, gap: 1000 / Math.min(60, opts.fps || 60) - 2, last: 0, dead: false };
    if (t.el) YS.onScreen(t.el, function () { wake(); });
    tasks.push(t);
    wake();
    return { stop: function () { t.dead = true; } };
  };
  function active(t) { return !t.dead && (!t.el || YS.isOnScreen(t.el)); }
  function wake() { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); }
  function frame(now) {
    raf = 0;
    logFrame(now);
    var any = false;
    for (var i = 0; i < tasks.length; i++) {
      var t = tasks[i];
      if (!active(t)) continue;
      any = true;
      if (now - t.last < t.gap) continue;
      var dt = t.last ? Math.min(100, now - t.last) : 16;
      t.last = now;
      try { if (t.fn(now, dt) === false) t.dead = true; } catch (err) { t.dead = true; report(err); }
    }
    tasks = tasks.filter(function (t) { return !t.dead; });
    // keep going while something wants frames; the frame log rides along and never keeps the loop alive on its own
    if (any) raf = requestAnimationFrame(frame);
    else lastF = 0;
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; lastF = 0; }
    else { tasks.forEach(function (t) { t.last = 0; }); wake(); }
    holdChanged();
  });

  /* ---------- frame log (for the bug report) ---------- */
  var t0 = performance.now(), secs = [], cur = 0, curSec = 0, lastF = 0, stalls = [], longs = [];
  function logFrame(now) {
    var s = Math.floor((now - t0) / 1000);
    if (s !== curSec) { secs.push([curSec, cur]); if (secs.length > 120) secs.shift(); curSec = s; cur = 0; }
    cur++;
    if (lastF && now - lastF > 250 && stalls.length < 40) stalls.push([Math.round(lastF - t0), Math.round(now - lastF), YS.state ? YS.state() : '']);
    lastF = now;
  }
  try { new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { if (longs.length < 40) longs.push([Math.round(e.startTime - t0), Math.round(e.duration)]); }); }).observe({ type: 'longtask', buffered: true }); } catch (e) {}
  YS.frames = function () { return { secs: secs.slice(), stalls: stalls.slice(), longs: longs.slice(), t0: t0 }; };
  YS.state = function () {
    return root.classList.contains('loading') ? 'loading' : YS.holdReason ? YS.holdReason : 'page';
  };

  /* ---------- holding the page still (the opener, a full-screen player) ---------- */
  // While something covers the whole page, background loops pause: YS.hold('opener', true) ... YS.hold('opener', false)
  var holds = {};
  YS.hold = function (why, on) { if (on) holds[why] = 1; else delete holds[why]; holdChanged(); };
  YS.held = function () { return document.hidden || root.classList.contains('loading') || Object.keys(holds).length > 0; };
  var wasHeld = null;
  function holdChanged() {
    YS.holdReason = Object.keys(holds)[0] || '';
    var h = YS.held();
    if (h === wasHeld) return;
    wasHeld = h;
    ambients.forEach(syncAmbient);
    document.dispatchEvent(new Event('ys:hold'));
  }
  new MutationObserver(function () { holdChanged(); }).observe(root, { attributes: true, attributeFilter: ['class'] });

  /* ---------- decorative video loops ---------- */
  var ambients = [];
  function syncAmbient(a) {
    var v = a.v, want = !a.off && YS.isOnScreen(a.el) && !YS.held() && !reduced && !YS.soft;
    if (want && v.paused) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    else if (!want && !v.paused) v.pause();
  }
  YS.ambient = function (v, opts) {
    if (!v) return null;
    opts = opts || {};
    var a = { v: v, el: opts.el || v, off: false };
    v.removeAttribute('autoplay');
    v.muted = true;
    ambients.push(a);
    // a new source (the Corporate look swaps the file) starts paused: pick it up again if it should be playing
    v.addEventListener('loadstart', function () { setTimeout(function () { syncAmbient(a); }, 0); });
    YS.onScreen(a.el, function () { syncAmbient(a); });
    syncAmbient(a);
    return { set: function (on) { a.off = !on; syncAmbient(a); } };
  };
})();
