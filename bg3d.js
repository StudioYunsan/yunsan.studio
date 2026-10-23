/*
 * bg3d.js — the Yunsan cat, large and faint, living behind the whole site.
 *
 * Each section can place it: <section data-figure="cat x y scale yaw">
 *   x, y   centre as a fraction of the viewport, scale relative to the viewport,
 *   yaw    which way it faces while that section is centred (radians, optional).
 *
 *   resting      → breathes, glances around, blinks
 *   scrolling    → glides between section poses, nods with the scroll direction
 *   pointer      → watches the cursor; pupils widen and fur bristles over links/cards
 *   clicks       → blinks, and a ripple travels across the head
 *   typing       → small pulses;  theme switch → a ripple burst
 *
 * Colours: the cat's own palette faded toward the page background (and nudged toward the
 * current accent), so it sits quietly in both Dark and Corporate. Uses YunsanCat.render
 * from cat3d.js. One animation loop only (guarded), paused when the tab is hidden.
 */
(function () {
  'use strict';
  var canvas = document.getElementById('bg3d');
  if (!canvas || !window.YunsanCat) return;
  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var root = document.documentElement;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DATA = window.YUNSAN_CAT;
  var NV = DATA.v.length;
  var jitter = DATA.v.map(function (p, i) { var h = Math.sin(i * 127.1 + p[0] * 311.7) * 43758.5453; return (h - Math.floor(h)) - 0.5; });
  var dirs = DATA.v.map(function (p) { var l = Math.hypot(p[0], p[1] - 0.3, p[2]) || 1; return [p[0] / l, (p[1] - 0.3) / l, p[2] / l]; });

  /* ---------- anchors ---------- */
  var anchors = [];
  function readAnchors() {
    anchors = Array.prototype.map.call(document.querySelectorAll('[data-figure]'), function (el) {
      var v = el.getAttribute('data-figure').trim().split(/\s+/);
      return { el: el, x: parseFloat(v[1]) || 0.5, y: parseFloat(v[2]) || 0.5, s: parseFloat(v[3]) || 1, yaw: parseFloat(v[4]) || 0 };
    });
  }
  readAnchors();

  /* ---------- colours from the page ---------- */
  function parseColor(str) {
    str = (str || '').trim();
    var m = str.match(/^#([0-9a-f]{6})$/i);
    if (m) { var n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
    m = str.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
    if (m) return [+m[1], +m[2], +m[3]];
    return null;
  }
  var col = { bg: [12, 10, 9], accent: [240, 165, 58], tBg: [12, 10, 9], tAccent: [240, 165, 58], light: false };
  function readColors() {
    var cs = getComputedStyle(root);
    var bg = parseColor(cs.getPropertyValue('--bg')), ac = parseColor(cs.getPropertyValue('--accent'));
    if (bg) col.tBg = bg;
    if (ac) col.tAccent = ac;
    col.light = root.getAttribute('data-theme') === 'corporate';
  }
  readColors();
  col.bg = col.tBg.slice(); col.accent = col.tAccent.slice();

  /* ---------- state ---------- */
  var S = {
    w: 0, h: 0, dpr: 1, t: 0, cx: 0.75, cy: 0.5, scale: 1, poseYaw: 0,
    yaw: 0, pitch: 0, roll: 0, pointer: null, lastMove: -1e9,
    excite: 0, tExcite: 0, burst: 0, blink: 0, blinkT: null, nextBlink: 2,
    lastScroll: window.scrollY, vel: 0, ripples: []
  };
  var raf = 0, running = false;

  function resize() {
    S.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    S.w = window.innerWidth; S.h = window.innerHeight;
    canvas.width = Math.round(S.w * S.dpr); canvas.height = Math.round(S.h * S.dpr);
  }

  function target() {
    var sumW = 0, x = 0, y = 0, s = 0, yaw = 0;
    anchors.forEach(function (a) {
      var r = a.el.getBoundingClientRect();
      if (!r.height) return;
      var d = ((r.top + r.height / 2) - S.h / 2) / Math.max(r.height * 0.75, S.h * 0.6);
      var w = Math.exp(-d * d * 3);
      if (w < 1e-4) return;
      sumW += w; x += a.x * w; y += a.y * w; s += a.s * w; yaw += a.yaw * w;
    });
    if (!sumW) return { x: 0.75, y: 0.5, s: 1, yaw: 0 };
    return { x: x / sumW, y: y / sumW, s: s / sumW, yaw: yaw / sumW };
  }

  function step(dt) {
    var tg = target();
    var mobile = S.w < 720;
    var tx = mobile ? 0.5 + (tg.x - 0.5) * 0.3 : tg.x;
    var ty = mobile ? 0.72 + (tg.y - 0.5) * 0.25 : tg.y;
    var k = 1 - Math.exp(-dt * 2.4);
    S.cx += (tx - S.cx) * k; S.cy += (ty - S.cy) * k;
    S.scale += (tg.s * (mobile ? 0.8 : 1) - S.scale) * k;
    S.poseYaw += (tg.yaw - S.poseYaw) * k;

    var sy = window.scrollY;
    var v = dt > 0 ? (sy - S.lastScroll) / dt : 0;
    S.lastScroll = sy;
    S.vel += (v - S.vel) * (1 - Math.exp(-dt * 5));
    S.vel *= Math.exp(-dt * 1.5);                       // settles back to zero when you stop
    var nod = Math.max(-1, Math.min(1, S.vel / 2500));

    if (!reduced) S.t += dt;
    var t = S.t;

    // where to look: the cursor if it moved recently, otherwise an idle glance
    var tyaw = S.poseYaw, tpitch = 0.05;
    if (S.pointer && performance.now() - S.lastMove < 4000 && !reduced) {
      tyaw += Math.tanh((S.pointer[0] / S.w - S.cx) * 2.2) * 0.55;
      tpitch += Math.tanh((S.pointer[1] / S.h - S.cy) * 2.2) * 0.32;
    } else if (!reduced) {
      tyaw += Math.sin(t * 0.31) * 0.28 + Math.sin(t * 0.77) * 0.06;
      tpitch += Math.sin(t * 0.43 + 1) * 0.07;
    }
    tpitch += nod * 0.22;                                // looks down while you scroll down
    var kk = 1 - Math.exp(-dt * 4);
    S.yaw += (tyaw - S.yaw) * kk;
    S.pitch += (tpitch - S.pitch) * kk;
    S.roll += ((-S.yaw * 0.12 + nod * 0.05) - S.roll) * kk;

    S.excite += (S.tExcite - S.excite) * (1 - Math.exp(-dt * 5));
    S.burst *= Math.exp(-dt * 2.5);

    S.nextBlink -= dt;
    if (S.nextBlink <= 0 && !reduced) { S.blinkT = 0; S.nextBlink = 3 + Math.random() * 4; }
    if (S.blinkT !== null) {
      S.blinkT += dt;
      var bt = S.blinkT / 0.18;
      S.blink = bt < 1 ? Math.sin(bt * Math.PI) : 0;
      if (bt >= 1) S.blinkT = null;
    }

    var ck = 1 - Math.exp(-dt * 3);
    for (var c = 0; c < 3; c++) {
      col.bg[c] += (col.tBg[c] - col.bg[c]) * ck;
      col.accent[c] += (col.tAccent[c] - col.accent[c]) * ck;
    }
    S.ripples = S.ripples.filter(function (r) { return S.t - r.t0 < 2.4; });
  }

  function disp(i, d) {
    var t = S.t;
    var off = Math.sin(t * 1.6) * 0.012                                  // breathing
      + Math.max(0, jitter[i]) * (S.excite * 0.06 + S.burst * 0.14);     // bristle
    for (var j = 0; j < S.ripples.length; j++) {
      var rp = S.ripples[j], age = t - rp.t0;
      var dd = dirs[i][0] * rp.dir[0] + dirs[i][1] * rp.dir[1] + dirs[i][2] * rp.dir[2];
      var ang = Math.acos(Math.max(-1, Math.min(1, dd)));
      off += rp.amp * Math.exp(-Math.pow((ang - age * 2.2) / 0.35, 2)) * Math.exp(-age * 1.5);
    }
    return off;
  }

  function draw() {
    ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    ctx.clearRect(0, 0, S.w, S.h);
    var a = col.accent;
    window.YunsanCat.render(ctx, {
      w: S.w, h: S.h, cx: S.cx * S.w, cy: S.cy * S.h, size: Math.min(S.w, S.h) * 0.62 * S.scale,
      yaw: S.yaw, pitch: S.pitch, roll: S.roll, blink: S.blink, dilate: S.excite,
      tint: { bg: col.bg, accent: a, amt: col.light ? 0.34 : 0.4, accentAmt: 0.18 },
      edge: 'rgba(' + (a[0] | 0) + ',' + (a[1] | 0) + ',' + (a[2] | 0) + ',' + (0.1 + S.excite * 0.12) + ')',
      disp: disp
    });
  }

  /* ---------- one loop, never two ---------- */
  var last = performance.now();
  function frame(now) {
    raf = 0;
    if (!running) return;
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    step(dt); draw();
    raf = requestAnimationFrame(frame);
  }
  function start() {
    if (running || document.hidden) return;
    running = true; last = performance.now();
    if (!raf) raf = requestAnimationFrame(frame);
  }
  function stop() { running = false; if (raf) { cancelAnimationFrame(raf); raf = 0; } }

  /* ---------- inputs ---------- */
  function addRipple(view, amp) {
    if (reduced) return;
    // view direction → model space: undo yaw then pitch
    var cy = Math.cos(-S.yaw), sy = Math.sin(-S.yaw), cp = Math.cos(-S.pitch), sp = Math.sin(-S.pitch);
    var x = view[0], y = view[1], z = view[2];
    var x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
    var y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
    var l = Math.hypot(x1, y2, z2) || 1;
    S.ripples.push({ dir: [x1 / l, y2 / l, z2 / l], t0: S.t, amp: amp });
    if (S.ripples.length > 6) S.ripples.shift();
  }
  window.addEventListener('pointermove', function (e) { S.pointer = [e.clientX, e.clientY]; S.lastMove = performance.now(); }, { passive: true });
  document.addEventListener('pointerover', function (e) {
    S.tExcite = e.target.closest && e.target.closest('a, button, .card, label, [data-wave], [data-magnify], .compare') ? 1 : 0;
  });
  window.addEventListener('pointerdown', function (e) {
    var unit = Math.min(S.w, S.h) * 0.31 * S.scale;
    var dx = (e.clientX - S.cx * S.w) / unit, dy = (e.clientY - S.cy * S.h) / unit;
    var inside = Math.hypot(dx, dy) < 1.1;
    addRipple([dx, -dy, inside ? 1 : 0.6], inside ? 0.16 : 0.08);
    if (inside || Math.random() < 0.4) S.blinkT = 0;
  }, { passive: true });
  var lastKey = 0;
  document.addEventListener('input', function () {
    var now = performance.now();
    if (now - lastKey < 140) return;
    lastKey = now;
    addRipple([Math.random() - 0.5, Math.random() - 0.5, 1], 0.05);
  });
  document.addEventListener('ys:theme', function () { S.burst = 1; S.blinkT = 0; addRipple([0, 0, 1], 0.18); setTimeout(readColors, 30); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
  window.addEventListener('resize', function () { resize(); if (!running) { step(0); draw(); } });
  new MutationObserver(function () { setTimeout(readColors, 40); if (reduced) { step(0.5); draw(); } })
    .observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-tone'] });
  setInterval(readColors, 300);

  resize();
  if (reduced) {
    var pending = false;
    window.addEventListener('scroll', function () {
      if (pending) return; pending = true;
      requestAnimationFrame(function () { pending = false; step(0.3); draw(); });
    }, { passive: true });
    step(1); draw();
  } else {
    start();
  }
  canvas.classList.add('is-live');
  window.YS = window.YS || {};
  window.YS.figure = { state: S, refresh: readAnchors, start: start, stop: stop };
})();
