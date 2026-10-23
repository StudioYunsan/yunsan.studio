/*
 * bg3d.js — the shape-shifting object that lives behind the whole site.
 *
 * One faceted mesh (an icosphere) whose surface is pulled into a different shape for
 * each section: <section data-figure="shape x y scale">. Shapes: sphere, reel, cube,
 * diamond, star. x / y are the object's centre as a fraction of the viewport, scale is
 * relative to the smaller viewport side.
 *
 *   resting      → breathes, drifts and turns slowly
 *   scrolling    → morphs between section shapes, spins with scroll speed
 *   pointer      → leans toward the cursor, bristles over links, buttons and cards
 *   clicks       → ripple travels across the surface from where you clicked
 *   typing       → small pulses;  theme switch → a burst
 *
 * Colours come from the page's --bg and --accent, so it follows both themes and the
 * scroll-driven accent tones. Zero dependencies (canvas 2D, painter's algorithm).
 */
(function () {
  'use strict';
  var canvas = document.getElementById('bg3d');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var root = document.documentElement;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- vectors ---------- */
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }

  /* ---------- mesh: icosphere, detail 2 (162 vertices, 320 faces) ---------- */
  var T = (1 + Math.sqrt(5)) / 2;
  var ICO = [[-1, T, 0], [1, T, 0], [-1, -T, 0], [1, -T, 0], [0, -1, T], [0, 1, T], [0, -1, -T], [0, 1, -T],
             [T, 0, -1], [T, 0, 1], [-T, 0, -1], [-T, 0, 1]].map(norm);
  var dirs = ICO.slice();
  var faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
               [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (var d = 0; d < 2; d++) {
    var cache = {}, nf = [];
    var mid = function (a, b) {
      var k = a < b ? a + '_' + b : b + '_' + a;
      if (cache[k] !== undefined) return cache[k];
      dirs.push(norm([(dirs[a][0] + dirs[b][0]) / 2, (dirs[a][1] + dirs[b][1]) / 2, (dirs[a][2] + dirs[b][2]) / 2]));
      return (cache[k] = dirs.length - 1);
    };
    faces.forEach(function (f) {
      var ab = mid(f[0], f[1]), bc = mid(f[1], f[2]), ca = mid(f[2], f[0]);
      nf.push([f[0], ab, ca], [f[1], bc, ab], [f[2], ca, bc], [ab, bc, ca]);
    });
    faces = nf;
  }
  // a fixed per-vertex jitter so the facets look hand-cut, not machine-perfect
  var jitter = dirs.map(function (p) { var h = Math.sin(p[0] * 127.1 + p[1] * 311.7 + p[2] * 74.7) * 43758.5453; return (h - Math.floor(h)) - 0.5; });

  /* ---------- shapes: radius as a function of direction ---------- */
  var REEL_HOLES = [0, 1, 2, 3, 4].map(function (i) { var a = i * Math.PI * 2 / 5 + Math.PI / 2; return [Math.cos(a) * 0.58, Math.sin(a) * 0.58]; });
  var SHAPES = {
    sphere: function () { return 1; },
    reel: function (p) { var rr = Math.hypot(p[0], p[1]) || 1e-6; return Math.min(1.15 / rr, 0.3 / Math.max(Math.abs(p[2]), 1e-6)); },
    cube: function (p) { return 0.8 / Math.max(Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2])); },
    diamond: function (p) { return 1.22 / (Math.abs(p[0]) + Math.abs(p[1]) * 0.8 + Math.abs(p[2])); },
    star: function (p) { var m = 0; for (var i = 0; i < 12; i++) m = Math.max(m, dot(p, ICO[i])); return 0.7 + 0.8 * Math.pow(m, 10); }
  };
  var SHAPE_NAMES = Object.keys(SHAPES);

  /* ---------- anchors: sections that ask for a shape ---------- */
  var anchors = [];
  function readAnchors() {
    anchors = Array.prototype.map.call(document.querySelectorAll('[data-figure]'), function (el) {
      var v = el.getAttribute('data-figure').trim().split(/\s+/);
      return { el: el, shape: SHAPES[v[0]] ? v[0] : 'sphere', x: parseFloat(v[1]) || 0.5, y: parseFloat(v[2]) || 0.5, s: parseFloat(v[3]) || 1 };
    });
  }
  readAnchors();

  /* ---------- colours from the page ---------- */
  function parseColor(str) {
    str = (str || '').trim();
    var m = str.match(/^#([0-9a-f]{6})$/i);
    if (m) { var n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
    m = str.match(/^#([0-9a-f]{3})$/i);
    if (m) return m[1].split('').map(function (c) { return parseInt(c + c, 16); });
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
    w: 0, h: 0, dpr: 1, t: 0, spin: 0.6, yaw: 0, pitch: 0, roll: 0,
    px: 0.5, py: 0.5, pointer: null, excite: 0, tExcite: 0, burst: 0,
    lastScroll: window.scrollY, vel: 0, ripples: [],
    weights: SHAPE_NAMES.map(function (n) { return n === 'sphere' ? 1 : 0; }),
    cx: 0.7, cy: 0.5, scale: 1, running: false, dirty: true
  };

  function resize() {
    S.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    S.w = window.innerWidth; S.h = window.innerHeight;
    canvas.width = Math.round(S.w * S.dpr); canvas.height = Math.round(S.h * S.dpr);
    S.dirty = true;
  }

  /* where should the object be, and what shape, for the current scroll position? */
  function target() {
    var vh = S.h, best = [];
    var sumW = 0, x = 0, y = 0, s = 0;
    var shapeW = SHAPE_NAMES.map(function () { return 0; });
    anchors.forEach(function (a) {
      var r = a.el.getBoundingClientRect();
      if (!r.height) return;
      var dist = ((r.top + r.height / 2) - vh / 2) / Math.max(r.height * 0.75, vh * 0.6);
      var w = Math.exp(-dist * dist * 3);
      if (w < 1e-4) return;
      sumW += w; x += a.x * w; y += a.y * w; s += a.s * w;
      shapeW[SHAPE_NAMES.indexOf(a.shape)] += w;
    });
    if (!sumW) return { x: 0.7, y: 0.5, s: 1, shapes: shapeW.map(function (v, i) { return i === 0 ? 1 : 0; }) };
    return { x: x / sumW, y: y / sumW, s: s / sumW, shapes: shapeW.map(function (v) { return v / sumW; }) };
  }

  function radiusAt(p) {
    var r = 0;
    for (var i = 0; i < SHAPE_NAMES.length; i++) if (S.weights[i] > 0.002) r += S.weights[i] * SHAPES[SHAPE_NAMES[i]](p);
    return r;
  }

  /* ---------- per-frame ---------- */
  var verts = dirs.map(function () { return [0, 0, 0]; });
  var proj = dirs.map(function () { return [0, 0, 0]; });
  var LIGHT = norm([-0.5, 0.7, 0.6]);

  function step(dt) {
    var tg = target();
    var k = 1 - Math.exp(-dt * 2.4);
    var mobile = S.w < 720;
    var tx = mobile ? 0.5 + (tg.x - 0.5) * 0.35 : tg.x;
    var ty = mobile ? 0.7 + (tg.y - 0.5) * 0.3 : tg.y;
    S.cx += (tx - S.cx) * k; S.cy += (ty - S.cy) * k; S.scale += (tg.s * (mobile ? 0.85 : 1) - S.scale) * k;
    for (var i = 0; i < S.weights.length; i++) S.weights[i] += (tg.shapes[i] - S.weights[i]) * (1 - Math.exp(-dt * 3));

    // scroll velocity (px/s), smoothed
    var sy = window.scrollY;
    var v = dt > 0 ? (sy - S.lastScroll) / dt : 0;
    S.lastScroll = sy;
    S.vel += (v - S.vel) * (1 - Math.exp(-dt * 6));
    var speed = Math.min(1, Math.abs(S.vel) / 2500);

    if (!reduced) {
      S.t += dt;
      S.spin += dt * (0.14 + speed * 2.2 + S.burst * 3) * (S.vel < -50 ? -1 : 1);
    }
    S.excite += (S.tExcite - S.excite) * (1 - Math.exp(-dt * 5));
    S.burst *= Math.exp(-dt * 2.5);

    // lean toward the pointer
    var tyaw = 0, tpitch = 0;
    if (S.pointer && !reduced) {
      tyaw = (S.pointer[0] / S.w - S.cx) * 0.9;
      tpitch = (S.pointer[1] / S.h - S.cy) * 0.6;
    }
    var kk = 1 - Math.exp(-dt * 3);
    S.yaw += (tyaw - S.yaw) * kk;
    S.pitch += (tpitch - S.pitch) * kk;
    S.roll = Math.sin(S.t * 0.3) * 0.12;

    // colours glide toward the page's current palette
    var ck = 1 - Math.exp(-dt * 3);
    for (var c = 0; c < 3; c++) {
      col.bg[c] += (col.tBg[c] - col.bg[c]) * ck;
      col.accent[c] += (col.tAccent[c] - col.accent[c]) * ck;
    }
    S.ripples = S.ripples.filter(function (r) { return S.t - r.t0 < 2.6; });
  }

  function rotation() {
    var reelW = S.weights[SHAPE_NAMES.indexOf('reel')];
    var ay = S.spin * (1 - reelW) + S.yaw, ax = S.pitch + 0.35 * (1 - reelW * 0.6), az = S.roll;
    var cy = Math.cos(ay), sy = Math.sin(ay), cx = Math.cos(ax), sx = Math.sin(ax), cz = Math.cos(az), sz = Math.sin(az);
    // R = Rz * Rx * Ry  (rows)
    var r00 = cy, r01 = 0, r02 = sy;
    var r10 = sx * sy, r11 = cx, r12 = -sx * cy;
    var r20 = -cx * sy, r21 = sx, r22 = cx * cy;
    return [
      [cz * r00 - sz * r10, cz * r01 - sz * r11, cz * r02 - sz * r12],
      [sz * r00 + cz * r10, sz * r01 + cz * r11, sz * r02 + cz * r12],
      [r20, r21, r22]
    ];
  }

  function draw() {
    var R = rotation();
    var unit = Math.min(S.w, S.h) * 0.26 * S.scale;
    var ox = S.cx * S.w, oy = S.cy * S.h, cam = 6;
    var amp = 0.022 + 0.05 * S.excite + Math.min(0.06, Math.abs(S.vel) / 40000) + 0.1 * S.burst;
    var t = S.t;
    var reelW = S.weights[SHAPE_NAMES.indexOf('reel')];
    var reelC = Math.cos(S.spin * 1.6 * reelW), reelS = Math.sin(S.spin * 1.6 * reelW);

    for (var i = 0; i < dirs.length; i++) {
      var p = dirs[i];
      var r = radiusAt(p);
      // breathing noise + bristle
      var n = Math.sin(p[0] * 3.1 + t * 0.9) * Math.sin(p[1] * 2.7 + t * 0.7) * Math.sin(p[2] * 3.4 + t * 1.1);
      var disp = 1 + n * amp + jitter[i] * 0.022 + Math.max(0, jitter[i]) * S.excite * 0.2;
      // click ripples: a ring travelling away from the click point
      for (var j = 0; j < S.ripples.length; j++) {
        var rp = S.ripples[j], age = t - rp.t0;
        var ang = Math.acos(Math.max(-1, Math.min(1, dot(p, rp.dir))));
        var front = age * 2.2;
        disp += rp.amp * Math.exp(-Math.pow((ang - front) / 0.35, 2)) * Math.exp(-age * 1.4);
      }
      var x0 = p[0] * r * disp, y0 = p[1] * r * disp, z = p[2] * r * disp;
      var x = x0 * reelC - y0 * reelS, y = x0 * reelS + y0 * reelC;   // a reel spins in its own plane
      var rx = R[0][0] * x + R[0][1] * y + R[0][2] * z;
      var ry = R[1][0] * x + R[1][1] * y + R[1][2] * z;
      var rz = R[2][0] * x + R[2][1] * y + R[2][2] * z;
      verts[i][0] = rx; verts[i][1] = ry; verts[i][2] = rz;
      var f = cam / (cam - rz);
      proj[i][0] = ox + rx * unit * f; proj[i][1] = oy - ry * unit * f; proj[i][2] = rz;
    }

    var list = [];
    for (var q = 0; q < faces.length; q++) {
      var fc = faces[q], a = verts[fc[0]], b = verts[fc[1]], c = verts[fc[2]];
      var nrm = norm(cross(sub(b, a), sub(c, a)));
      var mx = (a[0] + b[0] + c[0]) / 3, my = (a[1] + b[1] + c[1]) / 3, mz = (a[2] + b[2] + c[2]) / 3;
      if (dot(nrm, [mx, my, mz]) < 0) nrm = [-nrm[0], -nrm[1], -nrm[2]];   // outward
      if (dot(nrm, [-mx, -my, cam - mz]) <= 0) continue;                     // back face
      var lam = Math.max(0, dot(nrm, LIGHT));
      var rim = Math.pow(1 - Math.max(0, nrm[2]), 2);
      var mixAmt = (col.light ? 0.1 : 0.1) + lam * (col.light ? 0.26 : 0.3) + rim * 0.12 + S.excite * 0.06;
      // film-reel holes: darken facets near the five spokes on the flat faces
      if (reelW > 0.05) {
        var d0 = dirs[fc[0]], d1 = dirs[fc[1]], d2 = dirs[fc[2]];
        var dx = (d0[0] + d1[0] + d2[0]) / 3, dy = (d0[1] + d1[1] + d2[1]) / 3, dz = (d0[2] + d1[2] + d2[2]) / 3;
        if (Math.abs(dz) > 0.35) {
          var rr = Math.hypot(dx, dy) || 1;
          var ux = dx / rr * Math.min(1, 0.3 / Math.abs(dz) * rr), uy = dy / rr * Math.min(1, 0.3 / Math.abs(dz) * rr);
          for (var h = 0; h < 5; h++) {
            var hd = Math.hypot(ux - REEL_HOLES[h][0] * 0.42, uy - REEL_HOLES[h][1] * 0.42);
            if (hd < 0.12) { mixAmt *= 1 - reelW * 0.85; break; }
          }
          if (Math.hypot(ux, uy) < 0.05) mixAmt *= 1 - reelW * 0.85;
        }
      }
      mixAmt = Math.min(0.5, mixAmt);
      list.push({ f: fc, z: mz, m: mixAmt });
    }
    list.sort(function (A, B) { return A.z - B.z; });

    ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    ctx.clearRect(0, 0, S.w, S.h);
    ctx.lineJoin = 'round';
    var edge = 'rgba(' + (col.accent[0] | 0) + ',' + (col.accent[1] | 0) + ',' + (col.accent[2] | 0) + ',' + (0.16 + S.excite * 0.14) + ')';
    for (var m = 0; m < list.length; m++) {
      var e = list[m], P0 = proj[e.f[0]], P1 = proj[e.f[1]], P2 = proj[e.f[2]];
      var mm = e.m;
      var cr = col.bg[0] + (col.accent[0] - col.bg[0]) * mm;
      var cg = col.bg[1] + (col.accent[1] - col.bg[1]) * mm;
      var cb = col.bg[2] + (col.accent[2] - col.bg[2]) * mm;
      ctx.beginPath();
      ctx.moveTo(P0[0], P0[1]); ctx.lineTo(P1[0], P1[1]); ctx.lineTo(P2[0], P2[1]); ctx.closePath();
      ctx.fillStyle = 'rgb(' + (cr | 0) + ',' + (cg | 0) + ',' + (cb | 0) + ')';
      ctx.fill();
      ctx.strokeStyle = edge;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    S.dirty = false;
  }

  /* ---------- loop ---------- */
  var last = performance.now();
  function frame(now) {
    if (!S.running) return;
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    step(dt);
    draw();
    requestAnimationFrame(frame);
  }
  function start() { if (S.running || document.hidden) return; S.running = true; last = performance.now(); requestAnimationFrame(frame); }
  function stop() { S.running = false; }

  /* ---------- inputs ---------- */
  function addRipple(dirView, amp) {
    if (reduced) return;
    var R = rotation();                                   // view → model: multiply by Rᵀ
    var v = norm(dirView);
    var m = [R[0][0] * v[0] + R[1][0] * v[1] + R[2][0] * v[2], R[0][1] * v[0] + R[1][1] * v[1] + R[2][1] * v[2], R[0][2] * v[0] + R[1][2] * v[1] + R[2][2] * v[2]];
    S.ripples.push({ dir: norm(m), t0: S.t, amp: amp });
    if (S.ripples.length > 6) S.ripples.shift();
  }
  window.addEventListener('pointermove', function (e) { S.pointer = [e.clientX, e.clientY]; }, { passive: true });
  document.addEventListener('pointerover', function (e) {
    S.tExcite = e.target.closest && e.target.closest('a, button, .card, label, [data-wave], [data-magnify], .compare, canvas#cat') ? 1 : 0;
  });
  window.addEventListener('pointerdown', function (e) {
    var unit = Math.min(S.w, S.h) * 0.26 * S.scale;
    var dx = (e.clientX - S.cx * S.w) / unit, dy = (e.clientY - S.cy * S.h) / unit;
    var inside = Math.hypot(dx, dy) < 1.2;
    addRipple([dx, -dy, inside ? 1 : 0.6], inside ? 0.45 : 0.22);
  }, { passive: true });
  var lastKey = 0;
  document.addEventListener('input', function () {
    var now = performance.now();
    if (now - lastKey < 120) return;
    lastKey = now;
    addRipple([Math.random() - 0.5, Math.random() - 0.5, 1], 0.12);
  });
  document.addEventListener('ys:theme', function () {
    S.burst = 1;
    addRipple([0, 0, 1], 0.5);
    setTimeout(readColors, 30);
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
  window.addEventListener('resize', function () { resize(); if (reduced) { step(0); draw(); } });

  // accent tone + theme changes come from attributes on <html>
  new MutationObserver(function () { setTimeout(readColors, 40); if (reduced) { step(0.5); draw(); } })
    .observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-tone'] });
  // --accent is animated (≈0.9s) when the tone changes: keep sampling for a moment
  setInterval(readColors, 300);

  resize();
  if (reduced) {
    // no continuous motion: re-render when the page scrolls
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
  window.YS.figure = { state: S, refresh: readAnchors };
})();
