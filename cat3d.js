/*
 * cat3d.js — renders the Yunsan cat (mesh from cat-mesh.js) on a <canvas>, no dependencies.
 *
 *   YunsanCat.render(ctx, view)   draw one frame (used by the About viewport and the background)
 *   YunsanCat.mount(canvas, opts) a self-running cat that watches the cursor (About viewport);
 *                                 opts.mascot picks another of the crew, .setMascot(name) swaps it
 *   YunsanCat.model(name)         { render, height, v } for 'cat', 'panda', 'rabbit' or 'fox'
 *   YunsanCat.lead() / setLead(n) the mascot picked in the Studio switch; peeks and avatars follow it
 *                                 (setLead fires ys:mascot on document)
 *
 * The mesh comes from the Blender model (assets/src/yunsan_cat_head.blend, exported by
 * tools/blend_to_web.py), which has its own eyes, nose and whiskers. Older generated meshes
 * without those get vector eyes, nose and whiskers drawn on top (DATA.eyes / nose / whiskers).
 */
(function () {
  'use strict';
  if (!window.YUNSAN_CAT) return;

  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function hex(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }

  /* every mascot (the cat, and the panda, rabbit and fox from mascot-meshes.js) is the same kind of
     Blender mesh, so one builder turns any of them into a renderer */
  function build(DATA) {
    /* ---------- model prep ---------- */
    var V = DATA.v, F = DATA.f, C = DATA.c.map(hex);
    var EAR_FROM = DATA.earFrom || F.length;   // faces from here on are ears: draw them over the forehead
    // the model's own eyes are thin layered sheets on a curved face; sorted face by face, the cheek faces
    // around them cut through and the layers swapped places as the head moved. Each eye is drawn as one group.
    var EYE_OF = {}, EYE_VS = [];
    (DATA.eyeFaces || []).forEach(function (r, ei) {
      var vs = {};
      for (var f = r[0]; f <= r[1]; f++) { EYE_OF[f] = { eye: ei, order: f - r[0] }; F[f].forEach(function (i) { vs[i] = 1; }); }
      EYE_VS.push(Object.keys(vs).map(Number));
    });
    var THIN = {}; (DATA.thin || []).forEach(function (i) { THIN[i] = 1; });   // whisker strands: visible from both sides
    // lids: each eye's vertices and its centre, so a blink can squash the eye shut;
    // bias: [first face, last face, depth] runs that draw in front of the faces they sit on (eyes, noses)
    var LID = {}; (DATA.lids || []).forEach(function (e) { e.v.forEach(function (i) { LID[i] = e.c; }); });
    var BIAS = {}; (DATA.bias || []).forEach(function (r) { for (var f = r[0]; f <= r[1]; f++) BIAS[f] = r[2]; });
    var min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
    V.forEach(function (p) { for (var i = 0; i < 3; i++) { min[i] = Math.min(min[i], p[i]); max[i] = Math.max(max[i], p[i]); } });
    var PIVOT = [0, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
    var HEIGHT = max[1] - min[1];
    // per-vertex outward direction (for ripples / breathing)
    var VDIR = V.map(function (p) { return norm(sub(p, [0, PIVOT[1] - 0.1, PIVOT[2]])); });

    var PAL = { outline: [36, 27, 29], iris: [240, 160, 48], irisDeep: [217, 120, 28], glint: [255, 250, 240], nose: [224, 123, 59], whisker: [246, 210, 150] };
    var ALMOND = [[-1, -0.08], [-0.6, 0.6], [0.1, 0.95], [0.72, 0.66], [1, 0.12], [0.66, -0.55], [0.05, -0.85], [-0.6, -0.6]];
    var SLIT = [[0, 0.88], [1, 0], [0, -0.88], [-1, 0]];
    var GLINT = [[-0.42, 0.52], [-0.1, 0.62], [-0.3, 0.26]];
    var TEAR = [[-1.02, -0.1], [-0.72, -0.4], [-1.18, -1.0]];

    var EYES = (DATA.eyes || []).map(function (e) {
      var side = e.c[0] < 0 ? -1 : 1;
      var n = norm([e.c[0] * 0.55, 0.06, 1]);
      var u = norm(cross([0, 1, 0], n));
      var v = norm(cross(n, u));
      return { c: e.c, w: e.w, h: e.h, side: side, n: n, u: u, v: v, tilt: 0.2 * side };
    });

    var LIGHT = norm([-0.45, 0.65, 0.62]);

    /* ---------- render one frame ----------
       view: { w, h, cx, cy, size, yaw, pitch, roll, blink, dilate,
               tint: { bg:[r,g,b], accent:[r,g,b], amt, accentAmt } | null,
               disp: function(i, dir) -> extra radial offset | null,
               details: true, edge: 'rgba(...)' | null }                                   */
    function render(ctx, view) {
      var cyw = Math.cos(view.yaw || 0), syw = Math.sin(view.yaw || 0);
      var cp = Math.cos(view.pitch || 0), sp = Math.sin(view.pitch || 0);
      var cr = Math.cos(view.roll || 0), sr = Math.sin(view.roll || 0);
      var CAM = 5.5;
      var unit = view.size / HEIGHT;
      function rot(p) {
        var x = p[0] - PIVOT[0], y = p[1] - PIVOT[1], z = p[2] - PIVOT[2];
        var y1 = y * cp - z * sp, z1 = y * sp + z * cp;
        var x2 = x * cyw + z1 * syw, z2 = -x * syw + z1 * cyw;
        return [x2 * cr - y1 * sr, x2 * sr + y1 * cr, z2];
      }
      function project(p) {
        var k = CAM / (CAM - p[2]);
        return [view.cx + p[0] * unit * k, view.cy - p[1] * unit * k];
      }
      var tint = view.tint;
      function colorOf(rgb, k) {
        var r = rgb[0] * k, g = rgb[1] * k, b = rgb[2] * k;
        if (tint) {
          if (tint.accentAmt) { r += (tint.accent[0] - r) * tint.accentAmt; g += (tint.accent[1] - g) * tint.accentAmt; b += (tint.accent[2] - b) * tint.accentAmt; }
          r = tint.bg[0] + (r - tint.bg[0]) * tint.amt; g = tint.bg[1] + (g - tint.bg[1]) * tint.amt; b = tint.bg[2] + (b - tint.bg[2]) * tint.amt;
        }
        return 'rgb(' + Math.max(0, Math.min(255, r | 0)) + ',' + Math.max(0, Math.min(255, g | 0)) + ',' + Math.max(0, Math.min(255, b | 0)) + ')';
      }

      // transform vertices
      var RV = new Array(V.length), PV = new Array(V.length);
      for (var i = 0; i < V.length; i++) {
        var p = V[i];
        if (LID[i] && view.blink) { var lc = LID[i]; p = [p[0], lc[1] + (p[1] - lc[1]) * (1 - view.blink * 0.92), p[2]]; }
        if (view.disp) {
          var d = view.disp(i, VDIR[i]);
          if (d) p = [p[0] + VDIR[i][0] * d, p[1] + VDIR[i][1] * d, p[2] + VDIR[i][2] * d];
        }
        RV[i] = rot(p); PV[i] = project(RV[i]);
      }

      var list = [];
      var camPos = [0, 0, CAM];
      var eyeZ = EYE_VS.map(function (vs, ei) {
        var c = [0, 0, 0];
        vs.forEach(function (i) { c[0] += RV[i][0]; c[1] += RV[i][1]; c[2] += RV[i][2]; });
        c = [c[0] / vs.length, c[1] / vs.length, c[2] / vs.length];
        var r = DATA.eyeFaces[ei], fa = RV[F[r[0]][0]], fb = RV[F[r[0]][1]], fc = RV[F[r[0]][2]];
        var en = norm(cross(sub(fb, fa), sub(fc, fa)));
        var facing = dot(en, norm(sub(camPos, c)));
        // lift the eye above its socket while it faces us; near edge-on it sinks back so the nose can cover it
        return c[2] + 0.3 * Math.max(0, Math.min(1, (facing - 0.1) / 0.4));
      });
      for (var f = 0; f < F.length; f++) {
        var a = RV[F[f][0]], b = RV[F[f][1]], c = RV[F[f][2]];
        var n = norm(cross(sub(b, a), sub(c, a)));
        var cen = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
        if (dot(n, sub(camPos, cen)) <= 0) { if (!THIN[f]) continue; n = [-n[0], -n[1], -n[2]]; }
        var k = 0.8 + 0.32 * Math.max(0, dot(n, LIGHT));
        var eo = EYE_OF[f];
        var z = eo ? eyeZ[eo.eye] + eo.order * 1e-4 : cen[2] + (f >= EAR_FROM ? 0.35 : 0) + (BIAS[f] || 0);
        list.push({ t: 0, f: F[f], z: z, col: colorOf(C[f], k) });
      }

      if (view.details !== false) {
        var open = Math.max(0.06, 1 - (view.blink || 0));
        EYES.forEach(function (e, ei) {
          var nr = sub(rot([e.c[0] + e.n[0], e.c[1] + e.n[1], e.c[2] + e.n[2]]), rot(e.c));
          var ce = rot(e.c);
          // fade the eye out as it turns away instead of popping, and draw it above the face around it
          // (the eye is a flat sticker on a curved face, so sorting it in with the cheek faces made them cut through it)
          var facing = dot(norm(nr), norm(sub(camPos, ce)));
          var fade = Math.max(0, Math.min(1, (facing - 0.12) / 0.3));
          if (fade <= 0) return;
          var layers = [
            [TEAR, e.w * 0.9, e.h * 1.1, PAL.outline, 0.004, true],
            [ALMOND, e.w * 1.12, e.h * 1.22, PAL.outline, 0.006],
            [ALMOND, e.w * 0.95, e.h * 0.98, PAL.iris, 0.01],
            [ALMOND.map(function (q) { return [q[0], q[1] - 0.3]; }), e.w * 0.72, e.h * 0.45, PAL.irisDeep, 0.012],
            [SLIT, e.w * 0.13 * (1 + (view.dilate || 0) * 2.4), e.h * 0.86, PAL.outline, 0.016],
            [GLINT, e.w * 0.95, e.h * 0.98, PAL.glint, 0.02]
          ];
          layers.forEach(function (L, li) {
            if (li === 5 && open < 0.5) return;
            var sy = L[5] ? 1 : open;
            var ct = Math.cos(e.tilt), st = Math.sin(e.tilt);
            var pts = L[0].map(function (q) {
              var lx = q[0] * L[1] * e.side, ly = q[1] * L[2] * sy;
              var rx = lx * ct - ly * st, ry = lx * st + ly * ct;
              return rot([e.c[0] + e.n[0] * L[4] + e.u[0] * rx + e.v[0] * ry,
                          e.c[1] + e.n[1] * L[4] + e.u[1] * rx + e.v[1] * ry,
                          e.c[2] + e.n[2] * L[4] + e.u[2] * rx + e.v[2] * ry]);
            });
            list.push({ t: 1, pts: pts, z: ce[2] + 0.2 + li * 0.001, col: colorOf(L[3], 1), alpha: fade });
          });
        });
        var nose = DATA.nose ? DATA.nose.map(rot) : null;
        if (nose) {
        var nz = (nose[0][2] + nose[1][2] + nose[2][2]) / 3;
        var noseN = norm(cross(sub(nose[1], nose[0]), sub(nose[2], nose[0])));
        if (Math.abs(noseN[2]) > 0.05 && dot([0, 0, 1], sub(camPos, nose[2])) > 0) {
          list.push({ t: 1, pts: nose, z: nz + 0.2, col: colorOf(PAL.nose, 1), stroke: colorOf(PAL.outline, 1) });
          var m = DATA.mouth.map(rot);
          list.push({ t: 2, pts: [nose[2], m[1]], z: nz + 0.21, col: colorOf(PAL.outline, 1), lw: 2 });
          list.push({ t: 2, pts: [m[2], m[1], m[3]], z: nz + 0.21, col: colorOf(PAL.outline, 1), lw: 2 });
        }
        }
        (DATA.whiskers || []).forEach(function (w) {
          var side = w[0] < 0 ? -1 : 1;
          var facing = sub(rot([w[0] + side * 0.8, w[1], w[2] + 0.5]), rot(w));
          if (dot(norm(facing), [0, 0, 1]) < -0.2) return;
          var root = rot(w);
          [0.12, 0, -0.12].forEach(function (dy, j) {
            var end = rot([w[0] + side * (1.05 - j * 0.1), w[1] + dy - 0.05 * j, w[2] + 0.1]);
            list.push({ t: 2, pts: [root, end], z: root[2] + 0.05, col: colorOf(PAL.whisker, 1), lw: 1.3, alpha: 0.85 });
          });
        });
      }

      list.sort(function (A, B) { return A.z - B.z; });
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      for (var q = 0; q < list.length; q++) {
        var e = list[q];
        ctx.beginPath();
        if (e.t === 0) {
          var P0 = PV[e.f[0]], P1 = PV[e.f[1]], P2 = PV[e.f[2]];
          ctx.moveTo(P0[0], P0[1]); ctx.lineTo(P1[0], P1[1]); ctx.lineTo(P2[0], P2[1]); ctx.closePath();
          ctx.fillStyle = e.col; ctx.fill();
          ctx.strokeStyle = view.edge || e.col; ctx.lineWidth = view.edge ? 0.7 : 0.6; ctx.stroke();
        } else {
          for (var r = 0; r < e.pts.length; r++) {
            var s = project(e.pts[r]);
            if (r === 0) ctx.moveTo(s[0], s[1]); else ctx.lineTo(s[0], s[1]);
          }
          if (e.t === 2) {
            ctx.globalAlpha = e.alpha || 1; ctx.strokeStyle = e.col; ctx.lineWidth = e.lw; ctx.stroke(); ctx.globalAlpha = 1;
          } else {
            ctx.closePath(); ctx.fillStyle = e.col; ctx.globalAlpha = e.alpha == null ? 1 : e.alpha; ctx.fill(); ctx.globalAlpha = 1;
            if (e.stroke) { ctx.strokeStyle = e.stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
          }
        }
      }
    }
    return { render: render, height: HEIGHT, v: V };
  }
  var MODELS = { cat: build(window.YUNSAN_CAT) }, CAT = MODELS.cat, render = CAT.render, HEIGHT = CAT.height;
  var MASCOTS = ['cat'].concat(Object.keys(window.YUNSAN_MASCOTS || {}));
  function model(name) {
    if (!(name in MODELS)) { var d = (window.YUNSAN_MASCOTS || {})[name]; MODELS[name] = d ? build(d) : null; }
    return MODELS[name] || CAT;
  }

  /* ---------- the About viewport cat ---------- */
  function mount(canvas, opts) {
    opts = opts || {};
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    var S = { yaw: 0, pitch: 0, roll: 0, tYaw: 0, tPitch: 0, pointer: null, lastMove: -1e9, blink: 0, blinkT: null, nextBlink: 1.5, dilate: 0, tDilate: 0, visible: true, w: 0, h: 0, dpr: 1, sq: 0, sv: 0 };
    var M = model(opts.mascot || 'cat');
    var raf = 0, running = false;

    function resize() {
      var r = canvas.getBoundingClientRect();
      S.dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
      S.w = r.width; S.h = r.height;
      canvas.width = Math.round(r.width * S.dpr); canvas.height = Math.round(r.height * S.dpr);
    }
    function draw() {
      ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
      ctx.clearRect(0, 0, S.w, S.h);
      M.render(ctx, { w: S.w, h: S.h, cx: S.w / 2, cy: S.h * 0.5, size: Math.min(S.w, S.h) * 0.72 * (1 + S.sq * 0.12), yaw: S.yaw, pitch: S.pitch, roll: S.roll, blink: S.blink, dilate: S.dilate });
    }
    var last = performance.now(), t0 = last;
    function tick(now) {
      raf = 0;
      if (!running) return;
      if (canvas.closest('.buried') || (window.YS && YS.gliding)) { last = now; raf = requestAnimationFrame(tick); return; }   // covered, or the page is moving
      var gap = document.documentElement.classList.contains('lite') ? 48 : coarse ? 30 : 0;     // ~20fps in light mode, ~30fps on phones
      if (gap && now - last < gap) { raf = requestAnimationFrame(tick); return; }
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      var t = (now - t0) / 1000;
      if (!S.pointer || now - S.lastMove > 3500) {
        S.tYaw = reduced ? 0 : Math.sin(t * 0.35) * 0.3 + Math.sin(t * 0.83) * 0.07;
        S.tPitch = reduced ? 0 : Math.sin(t * 0.5 + 1) * 0.08;
      } else {
        var r = canvas.getBoundingClientRect();
        S.tYaw = 0.55 * Math.tanh(((S.pointer[0] - (r.left + r.width / 2)) / (innerWidth * 0.5)) * 1.7);
        S.tPitch = 0.32 * Math.tanh(((S.pointer[1] - (r.top + r.height * 0.45)) / (innerHeight * 0.5)) * 1.7);
      }
      var k = 1 - Math.exp(-dt * 7);
      S.yaw += (S.tYaw - S.yaw) * k;
      S.pitch += (S.tPitch - S.pitch) * k;
      S.roll += (-S.yaw * 0.14 - S.roll) * k;
      S.dilate += (S.tDilate - S.dilate) * (1 - Math.exp(-dt * 9));
      S.sv += (-S.sq * 160 - S.sv * 10) * dt; S.sq += S.sv * dt;   // springy pop when the mascot is swapped
      S.nextBlink -= dt;
      if (S.nextBlink <= 0) { S.blinkT = 0; S.nextBlink = 2.5 + Math.random() * 4; }
      if (S.blinkT !== null) {
        S.blinkT += dt;
        var bt = S.blinkT / 0.16;
        S.blink = bt < 1 ? Math.sin(bt * Math.PI) : 0;
        if (bt >= 1) S.blinkT = null;
      }
      draw();
      if (opts.onFrame) opts.onFrame({ yaw: S.yaw, pitch: S.pitch });
      raf = requestAnimationFrame(tick);
    }
    function start() { if (running || !S.visible) return; running = true; last = performance.now(); if (!raf) raf = requestAnimationFrame(tick); }
    function stop() { running = false; if (raf) { cancelAnimationFrame(raf); raf = 0; } }

    window.addEventListener('pointermove', function (e) { S.pointer = [e.clientX, e.clientY]; S.lastMove = performance.now(); }, { passive: true });
    canvas.addEventListener('pointerenter', function () { S.tDilate = 1; });
    canvas.addEventListener('pointerleave', function () { S.tDilate = 0; });
    canvas.addEventListener('pointerdown', function () { S.blinkT = 0; S.dilate = 1.3; if (!reduced) S.sv = 3; });
    if (typeof window.ResizeObserver === 'function') new ResizeObserver(function () { resize(); draw(); }).observe(canvas);
    window.addEventListener('resize', function () { resize(); draw(); });
    resize();
    if (typeof window.IntersectionObserver === 'function') {
      new IntersectionObserver(function (en) { S.visible = en[0].isIntersecting; if (S.visible) start(); else stop(); }).observe(canvas);
    }
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
    draw();
    start();
    canvas.classList.add('is-live');
    function setMascot(name) { M = model(name); S.blinkT = 0; if (!reduced) S.sv = 4; draw(); }
    return { start: start, stop: stop, state: S, render: draw, setMascot: setMascot, poke: function () { S.blinkT = 0; if (!reduced) S.sv = 3.2; } };
  }

  /* ---------- small live avatars: Yunsan Studio's face in toasts, the tour panel and the form ----------
     Any <canvas class="cat-av"> gets the 3D cat, gently looking around and toward the cursor. */
  var avs = [], avRaf = 0, avPtr = null;
  window.addEventListener('pointermove', function (e) { avPtr = [e.clientX, e.clientY]; }, { passive: true });
  var avLast = 0, avRectAt = 0;
  function avFrame(now) {
    avRaf = 0;
    avs = avs.filter(function (a) { return a.c.isConnected; });
    if (!avs.length || document.hidden) return;
    // ~30fps (20 in light mode) and still while the page moves: they are small, and always on screen
    if (now - avLast < (document.documentElement.classList.contains('lite') ? 48 : 30) || (window.YS && YS.gliding)) { avRaf = requestAnimationFrame(avFrame); return; }
    avLast = now;
    var fresh = now - avRectAt > 500; if (fresh) avRectAt = now;     // where they are: re-read twice a second, not every frame
    avs.forEach(function (a) {
      if (fresh || !a.r) a.r = a.c.getBoundingClientRect();
      var r = a.r;
      if (!r.width || r.bottom < 0 || r.top > innerHeight) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (a.c.width !== Math.round(r.width * dpr)) { a.c.width = Math.round(r.width * dpr); a.c.height = Math.round(r.height * dpr); }
      var t = now / 1000 + a.seed, ty = Math.sin(t * 0.7) * 0.35, tp = Math.sin(t * 0.5) * 0.08;
      if (avPtr) { ty = Math.max(-0.7, Math.min(0.7, (avPtr[0] - (r.left + r.width / 2)) / 500)); tp = Math.max(-0.3, Math.min(0.3, (avPtr[1] - (r.top + r.height / 2)) / 900)); }
      a.yaw += (ty - a.yaw) * 0.08; a.pitch += (tp - a.pitch) * 0.08;
      var blink = (t % 4.2) < 0.12 ? 1 : 0;
      var g = a.g; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, r.width, r.height);
      model(a.c.getAttribute('data-mascot') || lead).render(g, { w: r.width, h: r.height, cx: r.width / 2, cy: r.height * 0.56, size: r.height * 0.86, yaw: a.yaw, pitch: a.pitch, roll: 0, blink: blink, dilate: 0 });
    });
    avRaf = requestAnimationFrame(avFrame);
  }
  function avatars(scope) {
    Array.prototype.forEach.call((scope || document).querySelectorAll('canvas.cat-av:not([data-live])'), function (c) {
      var g = c.getContext('2d'); if (!g) return;
      c.setAttribute('data-live', '');
      avs.push({ c: c, g: g, yaw: 0, pitch: 0, seed: Math.random() * 10 });
    });
    if (avs.length && !avRaf) avRaf = requestAnimationFrame(avFrame);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && avs.length && !avRaf) avRaf = requestAnimationFrame(avFrame); });
  if ('MutationObserver' in window) new MutationObserver(function () { if (document.querySelector('canvas.cat-av:not([data-live])')) avatars(); }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', function () { avatars(); });

  // the lead mascot: whoever was picked in the Studio switch (the cat until then)
  var lead = 'cat';
  function setLead(name) {
    if (MASCOTS.indexOf(name) < 0) return;
    lead = name;
    document.dispatchEvent(new CustomEvent('ys:mascot', { detail: { name: name } }));
  }

  window.YunsanCat = { mount: mount, render: render, height: HEIGHT, avatars: avatars, model: model, mascots: MASCOTS,
                       lead: function () { return lead; }, setLead: setLead };
})();
