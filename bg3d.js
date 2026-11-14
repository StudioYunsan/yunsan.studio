/*
 * bg3d.js — the Yunsan cat on stage. Not a faint overlay any more: the cat appears, in full
 * colour, only where it has a part to play.
 *
 *   <canvas class="cat-hero">   the framed mascot on the first screen (the cat, or data-mascot): fills its
 *                               frame, spins in when the loader hands over, watches the cursor, nods as you
 *                               scroll away, blinks/ripples when clicked, bristles over links, and swaps
 *                               when another mascot is picked in the frame's switch.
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
  // the heads aren't the same size: the round panda fills a frame the narrow fox leaves room in
  var FIT = { fox: 0.9, cat: 0.86, rabbit: 0.9, panda: 0.74 };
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
              ripples: [], vel: 0, lastY: scrollY, enter: mode === 'hero' ? -1 : 1, peek: 0, pv: 0, peekT: 0, duckUntil: 0, nextDuck: 9, squash: 0,
              fw: 0, fh: 0, dx: 0, dy: 0, vx: 0, vy: 0, hop: 0, hv: 0, glance: [0, 0, 0, 0], nextGlance: 2 };
    var raf = 0, running = false, last = 0, fade = '';
    // the hero shows its own mascot (the cat); each peek starts with a different member of the crew
    var who = mode === 'hero' ? (opts.mascot || 'cat') : CREW[peeks++ % CREW.length], G = geo(who), swapTo = null;
    function nextUp() { return CREW[(CREW.indexOf(who) + 1) % CREW.length]; }
    var host = opts.host || canvas.closest('section');
    var watch = opts.watch || null, watching = false;
    // the framed mascot naps between visits (2026-11-13): drawing the head in 3D on a 2D canvas, every frame, was one
    // of the two heaviest things on the Studio screen for slower computers. It spins in, then holds still until you
    // point at its frame or tap it, and settles again a moment after you leave
    var frameEl = mode === 'hero' ? canvas.parentNode : null, hovering = false, wakeUntil = 0;
    function nudge(ms) { wakeUntil = Math.max(wakeUntil, performance.now() + ms); }
    function awake() { return mode !== 'hero' || S.enter < 1 || hovering || performance.now() < wakeUntil; }
    if (frameEl) {
      frameEl.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') { hovering = true; start(); } });
      frameEl.addEventListener('pointerleave', function () { if (hovering) { hovering = false; nudge(1200); } });
      frameEl.addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch') { nudge(4000); start(); } }, { passive: true });
    }
    if (watch) { watch.addEventListener('pointerenter', function () { watching = true; S.blinkT = 0; }); watch.addEventListener('pointerleave', function () { watching = false; }); }

    // the canvas is its peek spot, or (hero) its frame plus a margin all round, so the head can lean and
    // drift out past the frame's edge. Where it sits on screen is measured on resize
    // and at most twice a second while following the pointer, never every frame
    var rect = null, rectAt = 0;
    function box() { return canvas; }
    function where(now) {
      if (!rect || now - rectAt > 500) { rect = canvas.getBoundingClientRect(); rectAt = now; }
      return rect;
    }
    function resize() {
      var r = canvas.getBoundingClientRect();
      rect = r; rectAt = performance.now();
      S.w = r.width; S.h = r.height;
      if (mode === 'hero') { var f = canvas.parentNode.getBoundingClientRect(); S.fw = f.width || S.w; S.fh = f.height || S.h; }
      var bw = r.width, bh = r.height;
      var area = Math.max(1, bw * bh);
      S.dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2.2e6 / area));       // never render more than ~2.2M pixels
      if (mode === 'hero') S.dpr = Math.min(S.dpr, 1.5, Math.sqrt(1.4e6 / area));        // the framed mascot: sharp enough at 1.5, and ~1.4M pixels at most
      if (root.classList.contains('lite')) S.dpr = Math.min(S.dpr, 1);
      else if (coarse) S.dpr = Math.min(S.dpr, 1.5);      // phones: sharp enough, and far fewer pixels to fill
      canvas.width = Math.max(1, Math.round(bw * S.dpr)); canvas.height = Math.max(1, Math.round(bh * S.dpr));
    }
    function layout() {
      var mobile = vw < 720;
      if (mode === 'hero') {      // in its frame, rising into place as it spins in, then free to drift and hop about
        var e = S.enter < 0 ? 0 : spring(S.enter), fw = S.fw || S.w, fh = S.fh || S.h;
        var size = Math.min(fw, fh) * (mobile ? 0.62 : 0.64) * (FIT[who] || 1) * (0.35 + 0.65 * e) * (1 - S.squash * 0.06);
        return { cx: S.w * 0.5 + S.dx * fw,
                 cy: (S.h - fh) / 2 + fh * (mobile && fh > 130 ? 0.6 : 0.44) + S.dy * fh - S.hop * size * 0.22 + (1 - ease(S.enter)) * fh * 0.2,
                 size: size, alpha: Math.min(1, Math.max(0, S.enter) * 3) };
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
        if (S.enter >= 0 && S.enter < 1) { S.enter = Math.min(1, S.enter + dt / 1.2); if (S.enter >= 1) nudge(1800); }   // (and a moment to settle)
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
      var r = follow ? where(now) : null, cxv = r ? r.left + L.cx : 0, cyv = r ? r.top + L.cy : 0;
      var tyaw = mode === 'hero' ? -0.35 : 0, tpitch = 0.05;
      if (mode === 'hero') {
        // a wide range: it turns right round toward the cursor and leans its whole head after it (out of the
        // frame if the cursor is far off); left alone, it glances about on its own instead of swaying
        var tdx = 0, tdy = 0;
        if (pointer && now - lastMove < 4000 && !reduced) {
          var nx = Math.tanh((pointer[0] - (r.left + S.w * 0.5)) / vw * 2.6), ny = Math.tanh((pointer[1] - (r.top + S.h * 0.5)) / vh * 2.6);
          tyaw = -0.1 + nx * 1.05; tpitch = 0.05 + ny * 0.5; tdx = nx * 0.16; tdy = ny * 0.1;
        } else if (!reduced) {
          S.nextGlance -= dt;
          if (S.nextGlance <= 0) {
            S.glance = [(Math.random() * 2 - 1) * 0.85, (Math.random() - 0.4) * 0.45, (Math.random() * 2 - 1) * 0.07, (Math.random() * 2 - 1) * 0.04];
            S.nextGlance = 1.6 + Math.random() * 3; if (Math.random() < 0.25) S.hv = 3.2;   // now and then, a little hop
          }
          tyaw = -0.1 + S.glance[0] + Math.sin(S.t * 0.9) * 0.05; tpitch = 0.05 + S.glance[1];
          tdx = S.glance[2]; tdy = S.glance[3] + Math.sin(S.t * 1.3) * 0.012;
        }
        // springs, so the head swings over and settles rather than sliding
        S.vx += ((tdx - S.dx) * 28 - S.vx * 7) * dt; S.dx += S.vx * dt;
        S.vy += ((tdy - S.dy) * 28 - S.vy * 7) * dt; S.dy += S.vy * dt;
        S.hv += (-S.hop * 90 - S.hv * 8) * dt; S.hop += S.hv * dt;
        if (reduced) { S.dx = S.dy = S.hop = 0; }
      } else if (mode === 'peek' && watching && watch) {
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
      var kk = 1 - Math.exp(-dt * (mode === 'hero' ? 5 : 4));
      S.yaw += (tyaw - S.yaw) * kk; S.pitch += (tpitch - S.pitch) * kk;
      S.roll += ((-S.yaw * 0.12 + nod * 0.05 - S.vx * 0.9) - S.roll) * kk;     // (and leans into a swing)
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
      ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
      ctx.clearRect(0, 0, S.w, S.h);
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
      if (mode === 'hero') return awake() && (opts.inSection ? sectionIsCurrent(host) : (!window.YS || !YS.heroShown || YS.heroShown()) && !(host && host.classList.contains('buried')));
      return sectionIsCurrent(host) || S.peek > 0.01;
    }
    function frame(now) {
      raf = 0;
      if (!running) return;
      // ~20fps in light mode, ~30fps on phones and for the framed hero mascot (a 2D canvas: half the drawing, still smooth)
      var gap = root.classList.contains('lite') ? 48 : (coarse || mode === 'hero') ? 30 : 0;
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
      if (Math.hypot(dx, dy) > 1.1) return;
      if (mode === 'hero') nudge(4000);      // (a tap wakes a napping hero before it is checked for being on screen)
      if (!onScreen()) return;
      var cy = Math.cos(-S.yaw), sy = Math.sin(-S.yaw), cp = Math.cos(-S.pitch), sp = Math.sin(-S.pitch);
      var x = dx, y = -dy, z = 1, x1 = x * cy + z * sy, z1 = -x * sy + z * cy, y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp, l = Math.hypot(x1, y2, z2) || 1;
      S.ripples.push({ dir: [x1 / l, y2 / l, z2 / l], t0: S.t, amp: 0.16 }); if (S.ripples.length > 6) S.ripples.shift();
      S.blinkT = 0; S.squash = 1; if (mode === 'hero' && !reduced) S.hv = 4.5; nudge(4000); start();
    }, { passive: true });
    document.addEventListener('ys:theme', function () { S.blinkT = 0; S.excite = 1; nudge(1500); start(); });
    document.addEventListener('ys:lite', function () { resize(); draw(); });

    resize();
    if (mode === 'hero') {
      var go = function () { S.enter = reduced ? 1 : 0; start(); };
      if (root.classList.contains('ready') || !root.classList.contains('loading')) setTimeout(go, root.classList.contains('intro') ? 450 : 0);
      else document.addEventListener('ys:ready', function () { setTimeout(go, root.classList.contains('opener') && !reduced ? 2600 : 450); }, { once: true });   // (after the opener, if one plays)
    }
    if (reduced) { S.enter = 1; S.peek = sectionIsCurrent(host) ? 1 : 0; }
    // picked in the frame's switch: the hero swaps with a springy pop, peeks duck and come back up as that one
    if (mode === 'hero') document.addEventListener('ys:mascot', function (e) {
      if (e.detail.name === who) return;
      who = e.detail.name; G = geo(who); S.blinkT = 0; S.ripples = [];
      if (!reduced) S.squash = 1;
      nudge(2500); start(); draw();
    });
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
  Array.prototype.forEach.call(document.querySelectorAll('canvas.cat-hero'), function (c) { YS.heroMascot = stage(c, { mode: 'hero', mascot: c.getAttribute('data-mascot'), inSection: !c.closest('#top') }); });
  // cameos: <canvas class="cat-peek" data-auto data-watch="#selector"> peeks over (or, flipped in CSS, under) its spot
  Array.prototype.forEach.call(document.querySelectorAll('canvas.cat-peek[data-auto]'), function (c) {
    stage(c, { mode: 'peek', host: c.closest('main > section'), watch: c.dataset.watch ? document.querySelector(c.dataset.watch) : null });
  });
})();
