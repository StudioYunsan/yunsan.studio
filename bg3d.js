/*
 * bg3d.js — the Yunsan cat on stage. Not a faint overlay any more: the cat appears, in full
 * colour, only where it has a part to play.
 *
 *   <canvas class="cat-hero">   inside a hero section: stands behind the headline, pops in when
 *                               the loader hands over, watches the cursor, nods as you scroll away,
 *                               blinks/ripples when clicked, bristles over links.
 *   YS.catStage(canvas, { mode: 'peek', host, watch })
 *                               a cat that peeks over the top edge of an element (the featured reel):
 *                               rises when its section comes on screen, watches the cursor, leans in
 *                               and looks down at the video while you hover it, ducks now and then.
 *                               Peeks are shared by the whole crew: each time one ducks, a different
 *                               mascot (cat, panda, rabbit, fox) pops back up, and picking one in the
 *                               Studio switch sends every peek down and back up as that one.
 *
 * Uses YunsanCat.render (cat3d.js) with the Blender model's own colours. Each stage runs its own
 * loop only while it is on screen; everything stops when the tab is hidden.
 */
(function () {
  'use strict';
  if (!window.YunsanCat) return;
  var root = document.documentElement;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var coarse = window.matchMedia('(pointer: coarse)').matches;
  // per mascot: its renderer plus per-vertex jitter and directions for the ripples and bristling
  var GEO = {};
  function geo(name) {
    if (GEO[name]) return GEO[name];
    var M = window.YunsanCat.model(name);
    return (GEO[name] = { render: M.render,
      jitter: M.v.map(function (p, i) { var h = Math.sin(i * 127.1 + p[0] * 311.7) * 43758.5453; return (h - Math.floor(h)) - 0.5; }),
      dirs: M.v.map(function (p) { var l = Math.hypot(p[0], p[1] - 0.3, p[2]) || 1; return [p[0] / l, (p[1] - 0.3) / l, p[2] / l]; }) });
  }
  var CREW = window.YunsanCat.mascots, peeks = 0;
  var pointer = null, lastMove = -1e9, overLink = false;
  window.addEventListener('pointermove', function (e) { pointer = [e.clientX, e.clientY]; lastMove = performance.now(); }, { passive: true });
  document.addEventListener('pointerover', function (e) { overLink = !!(e.target.closest && e.target.closest('a, button, .card, label, [data-magnify], .compare')); });
  // scroll position and window size as of the last scroll/resize event (reading scrollY or innerWidth every frame,
  // after drawing, forces a layout)
  var sy = scrollY, vw = innerWidth, vh = innerHeight;
  window.addEventListener('scroll', function () { sy = scrollY; }, { passive: true });
  window.addEventListener('resize', function () { vw = innerWidth; vh = innerHeight; });
  function ease(t) { return t < 0 ? 0 : t > 1 ? 1 : 1 - Math.pow(1 - t, 3); }
  function spring(t) { if (t <= 0) return 0; if (t >= 1) return 1; return 1 - Math.exp(-6 * t) * Math.cos(9 * t); }
  function sectionIsCurrent(host) {
    if (!host) return true;
    if (window.YS && YS.sections && YS.currentIndex) return YS.sections[YS.currentIndex()] === host;
    var r = host.getBoundingClientRect(); return r.top < vh * 0.5 && r.bottom > vh * 0.5;
  }

  function stage(canvas, opts) {
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;
    var mode = opts.mode || 'hero';
    var S = { w: 0, h: 0, dpr: 1, t: 0, yaw: mode === 'hero' ? 1.1 : 0, pitch: 0, roll: 0, excite: 0, blink: 0, blinkT: null, nextBlink: 2.5,
              ripples: [], vel: 0, lastY: scrollY, enter: mode === 'hero' ? -1 : 1, peek: 0, pv: 0, peekT: 0, duckUntil: 0, nextDuck: 9, squash: 0 };
    var raf = 0, running = false, last = 0, fade = '';
    // the hero is always the cat; each peek starts with a different member of the crew
    var who = mode === 'hero' ? 'cat' : CREW[peeks++ % CREW.length], G = geo(who), swapTo = null;
    function nextUp() { return CREW[(CREW.indexOf(who) + 1) % CREW.length]; }
    var host = opts.host || canvas.closest('section');
    var watch = opts.watch || null, watching = false;
    if (watch) { watch.addEventListener('pointerenter', function () { watching = true; S.blinkT = 0; }); watch.addEventListener('pointerleave', function () { watching = false; }); }

    // the hero cat used to repaint a canvas as big as the whole hero; now the canvas is just a box around the
    // cat (B × B, moved with a GPU transform) and everything is worked out in hero coordinates as before
    var B = 0, bx = null, by = null;
    function box() { return mode === 'hero' ? (host || canvas.parentNode) : canvas; }
    function resize() {
      var r = box().getBoundingClientRect();
      S.w = r.width; S.h = r.height;
      var bw = r.width, bh = r.height;
      if (mode === 'hero') {
        var g = Math.max(20, vw * 0.04, (vw - 1360) / 2), cw = Math.max(1, S.w - 2 * g);
        B = Math.ceil(Math.min(cw, S.h) * (vw < 720 ? 0.42 : 0.5) * 1.12 * 1.8);   // biggest cat (with the pop-in overshoot) ±0.9 of its size
        bw = bh = B;
        var cs = canvas.style; cs.right = cs.bottom = 'auto'; cs.left = cs.top = '0'; cs.width = cs.height = B + 'px'; cs.willChange = 'transform';
        bx = by = null;
      }
      var area = Math.max(1, bw * bh);
      S.dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2.2e6 / area));       // never render more than ~2.2M pixels
      if (root.classList.contains('lite')) S.dpr = Math.min(S.dpr, 1);
      else if (coarse) S.dpr = Math.min(S.dpr, 1.5);      // phones: sharp enough, and far fewer pixels to fill
      canvas.width = Math.max(1, Math.round(bw * S.dpr)); canvas.height = Math.max(1, Math.round(bh * S.dpr));
    }
    function layout() {
      var mobile = vw < 720;
      if (mode === 'hero') {
        // keep the cat inside the content column on wide screens (same maths as --gutter in styles.css)
        var g = Math.max(20, vw * 0.04, (vw - 1360) / 2), cw = Math.max(1, S.w - 2 * g);
        var p = Math.max(0, Math.min(1, sy / Math.max(1, vh)));
        var e = S.enter < 0 ? 0 : spring(S.enter);
        var size = Math.min(cw, S.h) * (mobile ? 0.42 : 0.5) * (0.35 + 0.65 * e) * (1 - p * 0.15);
        return { cx: g + cw * (mobile ? 0.72 : 0.8), cy: S.h * (mobile ? 0.74 : 0.53) + (1 - ease(S.enter)) * S.h * 0.25 + p * S.h * 0.2, size: size, alpha: (mobile ? 0.42 : 1) * Math.min(1, Math.max(0, S.enter) * 3) };
      }
      // peeking: at full peek the whole face, eyes and muzzle, clears the edge; only the chin stays behind it
      var sizeP = Math.min(S.w * 0.6, S.h);
      return { cx: S.w * 0.5, cy: S.h + sizeP * (0.55 - 0.95 * S.peek), size: sizeP * (1 - S.squash * 0.06), alpha: 1 };
    }
    function step(dt) {
      if (!reduced) S.t += dt;
      var now = performance.now();
      // entrance / peeking
      if (mode === 'hero') {
        if (S.enter >= 0 && S.enter < 1) S.enter = Math.min(1, S.enter + dt / 1.2);
      } else {
        var current = sectionIsCurrent(host);
        var target = 0;
        if (current) {
          S.peekT += dt;
          if (S.peekT > 0.5) target = watching ? 1.18 : 1;
          S.nextDuck -= dt;
          if (S.nextDuck <= 0 && !watching && !reduced) { S.duckUntil = now + 700; S.nextDuck = 9 + Math.random() * 8; swapTo = nextUp(); }
          if (now < S.duckUntil) target = swapTo ? 0 : 0.25;
        } else { S.peekT = 0; }
        // springy pop: overshoots a little when it comes up, settles fast when it ducks
        var stiff = target > S.peek ? 70 : 110, damp = target > S.peek ? 9 : 14;
        S.pv += ((target - S.peek) * stiff - S.pv * damp) * dt;
        S.peek = Math.max(0, S.peek + S.pv * dt);
        if (reduced) { S.peek = target; S.pv = 0; }
        // out of sight below the edge: swap in the next mascot
        if (swapTo && (S.peek < 0.15 || !current)) { who = swapTo; G = geo(who); swapTo = null; S.blinkT = 0; }
      }
      // scroll velocity → nod
      var v = dt > 0 ? (sy - S.lastY) / dt : 0; S.lastY = sy;
      S.vel += (v - S.vel) * (1 - Math.exp(-dt * 5)); S.vel *= Math.exp(-dt * 1.5);
      var nod = Math.max(-1, Math.min(1, S.vel / 2500));
      // where to look
      // (the box is measured only when following a pointer: measuring it every frame re-laid out the page)
      var L = layout(), follow = (mode === 'peek' && watching && watch) || (pointer && now - lastMove < 4000 && !reduced);
      var r = follow ? box().getBoundingClientRect() : null, cxv = r ? r.left + L.cx : 0, cyv = r ? r.top + L.cy : 0;
      var tyaw = mode === 'hero' ? -0.35 : 0, tpitch = 0.05;
      if (mode === 'peek' && watching && watch) {
        var wr = watch.getBoundingClientRect();
        tyaw = Math.tanh(((wr.left + wr.width / 2) - cxv) / vw * 2.5) * 0.5; tpitch = 0.14;
      } else if (pointer && now - lastMove < 4000 && !reduced) {
        tyaw += Math.tanh((pointer[0] - cxv) / vw * 3) * 0.6;
        tpitch += Math.tanh((pointer[1] - cyv) / vh * 3) * 0.35;
      } else if (!reduced) {
        tyaw += Math.sin(S.t * 0.31) * 0.28 + Math.sin(S.t * 0.77) * 0.06;
        tpitch += Math.sin(S.t * 0.43 + 1) * 0.07;
      }
      if (mode === 'hero' && S.enter >= 0 && S.enter < 1) tyaw += (1 - spring(S.enter)) * 1.6;   // spins in
      tpitch += nod * 0.22;
      if (mode === 'peek') tpitch = Math.max(-0.18, Math.min(0.12, tpitch));   // keep the face (and eyes) turned up out of the edge
      var kk = 1 - Math.exp(-dt * 4);
      S.yaw += (tyaw - S.yaw) * kk; S.pitch += (tpitch - S.pitch) * kk;
      S.roll += ((-S.yaw * 0.12 + nod * 0.05) - S.roll) * kk;
      S.excite += ((overLink ? 1 : 0) - S.excite) * (1 - Math.exp(-dt * 5));
      S.squash *= Math.exp(-dt * 6);
      S.nextBlink -= dt;
      if (S.nextBlink <= 0 && !reduced) { S.blinkT = 0; S.nextBlink = 3 + Math.random() * 4; }
      if (S.blinkT !== null) { S.blinkT += dt; var bt = S.blinkT / 0.18; S.blink = bt < 1 ? Math.sin(bt * Math.PI) : 0; if (bt >= 1) S.blinkT = null; }
      S.ripples = S.ripples.filter(function (q) { return S.t - q.t0 < 2.4; });
    }
    function disp(i) {
      var off = Math.sin(S.t * 1.6) * 0.012 + Math.max(0, G.jitter[i]) * S.excite * 0.05, dirs = G.dirs;
      for (var j = 0; j < S.ripples.length; j++) {
        var rp = S.ripples[j], age = S.t - rp.t0;
        var dd = dirs[i][0] * rp.dir[0] + dirs[i][1] * rp.dir[1] + dirs[i][2] * rp.dir[2];
        var ang = Math.acos(Math.max(-1, Math.min(1, dd)));
        off += rp.amp * Math.exp(-Math.pow((ang - age * 2.2) / 0.35, 2)) * Math.exp(-age * 1.5);
      }
      return off;
    }
    function draw() {
      var L = layout(), ox = 0, oy = 0;
      if (mode === 'hero') {      // slide the box under the cat (whole pixels; the rest goes into the drawing)
        ox = Math.round(L.cx - B / 2); oy = Math.round(L.cy - B / 2);
        if (ox !== bx || oy !== by) { bx = ox; by = oy; canvas.style.transform = 'translate3d(' + ox + 'px,' + oy + 'px,0)'; }
      }
      ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
      ctx.clearRect(0, 0, mode === 'hero' ? B : S.w, mode === 'hero' ? B : S.h);
      if (L.alpha <= 0.01 || L.size < 2) return;
      var view = { w: S.w, h: S.h, cx: L.cx - ox, cy: L.cy - oy, size: L.size, yaw: S.yaw, pitch: S.pitch, roll: S.roll, blink: S.blink, dilate: S.excite, disp: disp };
      // A see-through cat is drawn whole and faded as one picture. Fading each triangle on its own
      // let the seams between them stack up into a bright wireframe (and the eyes/whiskers ignored the fade),
      // which is what made the phone version look so bright. The canvas's own opacity does the fade on the
      // GPU, so there is no second full-screen copy to draw every frame.
      var op = L.alpha >= 0.99 ? '' : L.alpha.toFixed(3);
      if (op !== fade) { fade = op; canvas.style.opacity = op; }
      G.render(ctx, view);
    }
    // on screen or not comes from an IntersectionObserver: measuring the box every frame, right after
    // drawing, made the browser lay the page out again each frame
    var inView = !('IntersectionObserver' in window);
    if (!inView) new IntersectionObserver(function (en) { inView = en[en.length - 1].isIntersecting; if (inView) start(); }).observe(box());
    function onScreen() {
      if (!inView || document.hidden) return false;
      if (mode === 'hero') return (!window.YS || !YS.heroShown || YS.heroShown()) && !(host && host.classList.contains('buried'));
      return sectionIsCurrent(host) || S.peek > 0.01;
    }
    function frame(now) {
      raf = 0;
      if (!running) return;
      var gap = root.classList.contains('lite') ? 48 : coarse ? 30 : 0;      // ~20fps in light mode, ~30fps on phones
      if (gap && now - last < gap) { raf = requestAnimationFrame(frame); return; }
      if (window.YS && YS.gliding) { last = now; raf = requestAnimationFrame(frame); return; }   // the page is moving: hold still
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      step(dt); draw();
      if (!onScreen()) { running = false; return; }
      raf = requestAnimationFrame(frame);
    }
    function start() { if (running || !onScreen()) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
    window.addEventListener('scroll', start, { passive: true });
    document.addEventListener('visibilitychange', start);
    window.addEventListener('pointermove', start, { passive: true });
    if (typeof ResizeObserver === 'function') new ResizeObserver(function () { resize(); draw(); }).observe(box());
    window.addEventListener('resize', function () { resize(); draw(); });

    // clicks on the cat: a ripple travels across the head and it blinks
    window.addEventListener('pointerdown', function (e) {
      var L = layout(), r = box().getBoundingClientRect();
      var dx = (e.clientX - r.left - L.cx) / (L.size * 0.5), dy = (e.clientY - r.top - L.cy) / (L.size * 0.5);
      if (Math.hypot(dx, dy) > 1.1 || !onScreen()) return;
      var cy = Math.cos(-S.yaw), sy = Math.sin(-S.yaw), cp = Math.cos(-S.pitch), sp = Math.sin(-S.pitch);
      var x = dx, y = -dy, z = 1, x1 = x * cy + z * sy, z1 = -x * sy + z * cy, y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp, l = Math.hypot(x1, y2, z2) || 1;
      S.ripples.push({ dir: [x1 / l, y2 / l, z2 / l], t0: S.t, amp: 0.16 }); if (S.ripples.length > 6) S.ripples.shift();
      S.blinkT = 0; S.squash = 1; start();
    }, { passive: true });
    document.addEventListener('ys:theme', function () { S.blinkT = 0; S.excite = 1; start(); });
    document.addEventListener('ys:lite', function () { resize(); draw(); });

    resize();
    if (mode === 'hero') {
      var go = function () { S.enter = reduced ? 1 : 0; start(); };
      if (root.classList.contains('ready') || !root.classList.contains('loading')) setTimeout(go, root.classList.contains('intro') ? 450 : 0);
      else document.addEventListener('ys:ready', function () { setTimeout(go, 450); }, { once: true });
    }
    if (reduced) { S.enter = 1; S.peek = sectionIsCurrent(host) ? 1 : 0; }
    // picked in the Studio switch: duck now and come back up as that one
    if (mode === 'peek') document.addEventListener('ys:mascot', function (e) {
      if (e.detail.name === who) return;
      swapTo = e.detail.name;
      if (reduced) { who = swapTo; G = geo(who); swapTo = null; draw(); return; }
      S.duckUntil = performance.now() + 600; S.nextDuck = 9 + Math.random() * 8; start();
    });
    step(0); draw(); start();
    canvas.classList.add('is-live');
    return { state: S, start: start };
  }

  window.YS = window.YS || {};
  YS.catStage = stage;
  Array.prototype.forEach.call(document.querySelectorAll('canvas.cat-hero'), function (c) { stage(c, { mode: 'hero' }); });
  // cameos: <canvas class="cat-peek" data-auto data-watch="#selector"> peeks over (or, flipped in CSS, under) its spot
  Array.prototype.forEach.call(document.querySelectorAll('canvas.cat-peek[data-auto]'), function (c) {
    stage(c, { mode: 'peek', host: c.closest('main > section'), watch: c.dataset.watch ? document.querySelector(c.dataset.watch) : null });
  });
})();
