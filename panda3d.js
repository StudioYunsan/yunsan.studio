/*
 * panda3d.js — the studio's second mascot: a low-poly panda head in the same faceted style as the cat,
 * built in code (no model file) and drawn on a <canvas> with no dependencies.
 *
 *   YunsanPanda.mount(canvas) -> { start, stop }   a panda that watches the cursor, blinks, and
 *                                                  bounces when clicked
 *
 * The head, ears, muzzle and nose are low-poly spheres; the eye patches are the head facets that sit
 * inside two tilted ovals, so they stay part of the faceted surface. Eyes and mouth are drawn on top.
 */
(function () {
  'use strict';
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }

  // warm palette, close to the site's: cream fur, charcoal patches, a rose blush
  var COL = { fur: [239, 230, 216], dark: [46, 36, 38], muzzle: [248, 241, 230], nose: [34, 26, 28], blush: [222, 168, 150] };
  var LIGHT = norm([-0.45, 0.65, 0.62]);

  /* ---------- geometry ---------- */
  var V = [], F = [];   // F: [a, b, c, colour, part]
  function ellipsoid(c, r, lat, lon, colourOf, part) {
    var base = V.length;
    for (var i = 0; i <= lat; i++) {
      var th = Math.PI * i / lat;
      for (var j = 0; j < lon; j++) {
        var ph = 2 * Math.PI * j / lon + (i % 2 ? Math.PI / lon : 0);   // staggered rings: triangles, not quads
        V.push([c[0] + r[0] * Math.sin(th) * Math.sin(ph), c[1] + r[1] * Math.cos(th), c[2] + r[2] * Math.sin(th) * Math.cos(ph)]);
      }
    }
    for (i = 0; i < lat; i++) {
      for (j = 0; j < lon; j++) {
        var a = base + i * lon + j, b = base + i * lon + (j + 1) % lon;
        var c2 = base + (i + 1) * lon + j, d = base + (i + 1) * lon + (j + 1) % lon;
        if (i % 2) { tri(a, c2, d); tri(a, d, b); } else { tri(a, c2, b); tri(b, c2, d); }
      }
    }
    function tri(p, q, s) {
      if (dist(V[p], V[q]) < 1e-6 || dist(V[q], V[s]) < 1e-6 || dist(V[p], V[s]) < 1e-6) return;   // collapsed at the poles
      var m = [(V[p][0] + V[q][0] + V[s][0]) / 3, (V[p][1] + V[q][1] + V[s][1]) / 3, (V[p][2] + V[q][2] + V[s][2]) / 3];
      var n = cross(sub(V[q], V[p]), sub(V[s], V[p]));
      if (dot(n, sub(m, c)) < 0) { var t = q; q = s; s = t; }   // keep every normal pointing outward
      F.push([p, q, s, colourOf(m), part]);
    }
  }
  function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
  var EYE = [[-0.37, 0.06, 0.86], [0.37, 0.06, 0.86]];   // eye centres on the face
  function inPatch(m) {
    if (m[2] < 0.3) return false;
    for (var k = 0; k < 2; k++) {
      var s = k ? 1 : -1, dx = m[0] - EYE[k][0], dy = m[1] - EYE[k][1] + 0.04;
      var a = 0.5 * s, x = dx * Math.cos(a) + dy * Math.sin(a), y = -dx * Math.sin(a) + dy * Math.cos(a);   // tilted, droopy ovals
      if ((x * x) / (0.2 * 0.2) + (y * y) / (0.28 * 0.28) < 1) return true;
    }
    return false;
  }
  ellipsoid([0, 0, 0], [1, 0.9, 0.92], 13, 22, function (m) {
    if (inPatch(m)) return COL.dark;
    if (m[2] > 0.5 && m[1] < -0.2 && m[1] > -0.42 && Math.abs(m[0]) > 0.52 && Math.abs(m[0]) < 0.72) return COL.blush;
    return COL.fur;
  }, 'head');
  ellipsoid([-0.7, 0.66, -0.12], [0.3, 0.3, 0.2], 4, 8, function () { return COL.dark; }, 'ear');
  ellipsoid([0.7, 0.66, -0.12], [0.3, 0.3, 0.2], 4, 8, function () { return COL.dark; }, 'ear');
  ellipsoid([0, -0.32, 0.6], [0.4, 0.29, 0.34], 4, 10, function () { return COL.muzzle; }, 'muzzle');
  ellipsoid([0, -0.2, 0.93], [0.12, 0.08, 0.07], 3, 6, function () { return COL.nose; }, 'nose');

  var min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  V.forEach(function (p) { for (var i = 0; i < 3; i++) { min[i] = Math.min(min[i], p[i]); max[i] = Math.max(max[i], p[i]); } });
  var HEIGHT = max[1] - min[1], PIVOT = [0, (min[1] + max[1]) / 2, 0];
  var JIT = F.map(function (f, i) { var h = Math.sin(i * 91.7 + 3.1) * 43758.5453; return 0.94 + ((h - Math.floor(h)) * 0.1); });   // facet-to-facet variation

  /* ---------- one frame ---------- */
  function render(ctx, view) {
    var cy = Math.cos(view.yaw), sy = Math.sin(view.yaw), cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
    var cr = Math.cos(view.roll), sr = Math.sin(view.roll), CAM = 5.5, unit = view.size / HEIGHT, sq = view.squash || 0;
    function rot(p) {
      var x = p[0] - PIVOT[0], y = (p[1] - PIVOT[1]) * (1 - sq), z = p[2] - PIVOT[2];
      x *= 1 + sq * 0.6;
      var y1 = y * cp - z * sp, z1 = y * sp + z * cp;
      var x2 = x * cy + z1 * sy, z2 = -x * sy + z1 * cy;
      return [x2 * cr - y1 * sr, x2 * sr + y1 * cr, z2];
    }
    function project(p) { var k = CAM / (CAM - p[2]); return [view.cx + p[0] * unit * k, view.cy - p[1] * unit * k]; }
    var R = V.map(rot), P = R.map(project), cam = [0, 0, CAM], list = [];
    for (var f = 0; f < F.length; f++) {
      var a = R[F[f][0]], b = R[F[f][1]], c = R[F[f][2]];
      var n = norm(cross(sub(b, a), sub(c, a)));
      var cen = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
      if (dot(n, sub(cam, cen)) <= 0) continue;
      var k = (0.74 + 0.36 * Math.max(0, dot(n, LIGHT))) * JIT[f], col = F[f][3];
      var z = cen[2] + (F[f][4] === 'muzzle' ? 0.2 : F[f][4] === 'nose' ? 0.4 : F[f][4] === 'ear' ? -0.1 : 0);
      list.push({ f: F[f], z: z, col: 'rgb(' + Math.min(255, col[0] * k | 0) + ',' + Math.min(255, col[1] * k | 0) + ',' + Math.min(255, col[2] * k | 0) + ')' });
    }
    list.sort(function (A, B) { return A.z - B.z; });
    ctx.lineJoin = 'round';
    list.forEach(function (e) {
      var p0 = P[e.f[0]], p1 = P[e.f[1]], p2 = P[e.f[2]];
      ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.closePath();
      ctx.fillStyle = e.col; ctx.fill(); ctx.strokeStyle = e.col; ctx.lineWidth = 0.6; ctx.stroke();
    });
    // eyes: a bright bead with a glint, looking where the head looks; they squash shut when blinking
    EYE.forEach(function (e) {
      var en = norm([e[0], e[1] / 0.81, e[2] / 0.85]), p = rot([e[0], e[1] + 0.02, e[2] + 0.06]), facing = norm(rot([en[0], en[1] + PIVOT[1], en[2]]))[2];   // the head's own normal at the eye
      if (facing < 0.35) return;
      var s = project(p), r = unit * 0.075 * (CAM / (CAM - p[2]));
      var h = Math.max(0.08, 1 - (view.blink || 0));
      ctx.save(); ctx.translate(s[0], s[1]); ctx.scale(Math.max(0.35, facing), h);
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.fillStyle = '#f6efe4'; ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.12, r * 0.08, r * 0.62, 0, 6.283); ctx.fillStyle = '#1a1416'; ctx.fill();
      ctx.beginPath(); ctx.arc(-r * 0.12, -r * 0.22, r * 0.22, 0, 6.283); ctx.fillStyle = '#fff'; ctx.fill();
      ctx.restore();
    });
    // a small happy mouth under the nose
    var m0 = rot([-0.12, -0.36, 0.9]), m1 = rot([0, -0.32, 0.94]), m2 = rot([0.12, -0.36, 0.9]), mc = rot([0, -0.42, 0.92]);
    if (norm(rot([0, -0.3 + PIVOT[1], 1]))[2] > 0.35) {
      var a0 = project(m0), a1 = project(m1), a2 = project(m2), ac = project(mc);
      ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.quadraticCurveTo((a0[0] + a1[0]) / 2, ac[1], a1[0], a1[1]); ctx.quadraticCurveTo((a1[0] + a2[0]) / 2, ac[1], a2[0], a2[1]);
      ctx.strokeStyle = '#2e2426'; ctx.lineWidth = Math.max(1.2, unit * 0.018); ctx.lineCap = 'round'; ctx.stroke();
    }
  }

  /* ---------- a live panda on a canvas ---------- */
  function mount(canvas) {
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var S = { yaw: 0, pitch: 0, roll: 0, ty: 0, tp: 0, blink: 0, bt: null, next: 2, sq: 0, sv: 0, ptr: null, moved: -1e9, w: 0, h: 0, dpr: 1 };
    var raf = 0, running = false, last = 0, t0 = performance.now();
    function resize() {
      var r = canvas.getBoundingClientRect();
      S.dpr = Math.min(window.devicePixelRatio || 1, 2); S.w = r.width; S.h = r.height;
      canvas.width = Math.max(1, Math.round(r.width * S.dpr)); canvas.height = Math.max(1, Math.round(r.height * S.dpr));
    }
    function draw() {
      ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); ctx.clearRect(0, 0, S.w, S.h);
      if (!S.w) return;
      render(ctx, { cx: S.w / 2, cy: S.h * 0.52, size: Math.min(S.w, S.h) * 0.62, yaw: S.yaw, pitch: S.pitch, roll: S.roll, blink: S.blink, squash: S.sq });
    }
    function tick(now) {
      raf = 0; if (!running) return;
      var dt = Math.min(0.05, (now - last) / 1000), t = (now - t0) / 1000; last = now;
      if (S.ptr && now - S.moved < 3500) {
        var r = canvas.getBoundingClientRect();
        S.ty = 0.6 * Math.tanh(((S.ptr[0] - (r.left + r.width / 2)) / (innerWidth * 0.5)) * 1.7);
        S.tp = 0.3 * Math.tanh(((S.ptr[1] - (r.top + r.height * 0.45)) / (innerHeight * 0.5)) * 1.7);
      } else {
        S.ty = reduced ? 0 : Math.sin(t * 0.4) * 0.35; S.tp = reduced ? 0 : Math.sin(t * 0.55 + 1) * 0.08;
      }
      var k = 1 - Math.exp(-dt * 6);
      S.yaw += (S.ty - S.yaw) * k; S.pitch += (S.tp - S.pitch) * k; S.roll += (-S.yaw * 0.16 + Math.sin(t * 0.9) * 0.03 - S.roll) * k;
      S.sv += (-S.sq * 160 - S.sv * 10) * dt; S.sq += S.sv * dt;   // springy bounce after a click
      S.next -= dt;
      if (S.next <= 0) { S.bt = 0; S.next = 2.5 + Math.random() * 3.5; }
      if (S.bt !== null) { S.bt += dt; var b = S.bt / 0.16; S.blink = b < 1 ? Math.sin(b * Math.PI) : 0; if (b >= 1) S.bt = null; }
      draw();
      raf = requestAnimationFrame(tick);
    }
    function start() { if (running) return; running = true; last = performance.now(); resize(); if (!raf) raf = requestAnimationFrame(tick); }
    function stop() { running = false; if (raf) { cancelAnimationFrame(raf); raf = 0; } }
    window.addEventListener('pointermove', function (e) { S.ptr = [e.clientX, e.clientY]; S.moved = performance.now(); }, { passive: true });
    canvas.addEventListener('pointerdown', function () { S.sv = reduced ? 0 : 3.2; S.bt = 0; });
    window.addEventListener('resize', function () { resize(); draw(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); });
    resize(); draw();
    return { start: start, stop: stop };
  }

  window.YunsanPanda = { mount: mount, render: render };
})();
