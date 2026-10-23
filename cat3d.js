/*
 * cat3d.js — Yunsan's low-poly cat, rendered in 3D with zero dependencies.
 * Same idea as MetaMask's fox: a faceted mesh, flat colours, painter's-algorithm
 * drawing on a <canvas>, and a head that turns to look at the cursor.
 *
 * Usage:  YunsanCat.mount(canvasElement, { onFrame: ({ yaw, pitch }) => {} })
 */
(function () {
  'use strict';

  // ---- palette (sampled from the reference illustrations) -------------------
  var PAL = {
    amber:  ['#f2b544', '#eda33a', '#e8962a', '#f4c35c'],
    orange: ['#e8832a', '#df7424', '#ec8e33'],
    burnt:  ['#c9671f', '#b85d22'],
    dark:   ['#3d3230', '#2f2427', '#463a35'],
    cream:  ['#f5e2b0', '#f2d49a'],
    white:  ['#f6f3ee', '#e6e2dc', '#d8d3cc'],
    earIn:  ['#2f2427', '#3d3230'],
    earLit: ['#f2a856'],
    iris:   '#f0a030',
    irisDeep: '#d9781c',
    outline:'#241b1d',
    nose:   '#e07b3b',
    whisker:'rgba(246, 210, 150, 0.85)'
  };

  // ---- small vector kit ------------------------------------------------------
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function mul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function centroid(pts) {
    var c = [0, 0, 0];
    for (var i = 0; i < pts.length; i++) c = add(c, pts[i]);
    return mul(c, 1 / pts.length);
  }
  function faceNormal(p) { return norm(cross(sub(p[1], p[0]), sub(p[2], p[0]))); }

  // Deterministic, mirror-symmetric "random" so both sides of the face match.
  function hash3(x, y, z) {
    var h = Math.sin(Math.abs(x) * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
    return h - Math.floor(h);
  }
  function pick(list, r) { return list[Math.min(list.length - 1, Math.floor(r * list.length))]; }

  function hexToRgb(hex) {
    var n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  // ---- the head: an icosphere sculpted into a cat skull -----------------------
  function icosphere(detail) {
    var t = (1 + Math.sqrt(5)) / 2;
    var v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
             [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm);
    var f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
             [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    for (var d = 0; d < detail; d++) {
      var cache = {}, nf = [];
      var mid = function (a, b) {
        var k = a < b ? a + '_' + b : b + '_' + a;
        if (cache[k] !== undefined) return cache[k];
        v.push(norm(mul(add(v[a], v[b]), 0.5)));
        return (cache[k] = v.length - 1);
      };
      for (var i = 0; i < f.length; i++) {
        var a = f[i][0], b = f[i][1], c = f[i][2];
        var ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
        nf.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
      }
      f = nf;
    }
    return { v: v, f: f };
  }

  // Unit-sphere point -> cat head surface.
  function sculpt(p) {
    var x = p[0], y = p[1], z = p[2];
    x *= 1.0; y *= 0.86; z *= 0.82;
    x *= 1 + 0.18 * Math.exp(-Math.pow((y + 0.12) / 0.32, 2));          // wide cheeks
    if (y < -0.45) x *= 1 - 0.5 * (-0.45 - y);                           // narrow chin
    var m = Math.exp(-(x * x) / 0.1 - Math.pow(y + 0.22, 2) / 0.06) * Math.max(z, 0);
    z += 0.34 * m; y -= 0.04 * m;                                        // muzzle
    if (y > 0.35 && z > 0) z *= 1 - 0.14 * (y - 0.35);                    // flatter brow
    for (var s = -1; s <= 1; s += 2) {                                   // eye sockets
      var dd = Math.pow(x - s * 0.4, 2) + Math.pow(y - 0.16, 2);
      if (z > 0) z -= 0.07 * Math.exp(-dd / 0.018);
    }
    if (z < 0) z *= 0.9;                                                 // rounder back
    return [x, y, z];
  }
  function surface(dir) { return sculpt(norm(dir)); }

  function headColor(c) {
    var x = c[0], y = c[1], z = c[2], ax = Math.abs(x);
    var r = hash3(Math.round(ax * 40) / 40, Math.round(y * 40) / 40, Math.round(z * 40) / 40);
    if (z > 0.38 && y < -0.16 && y > -0.74 && ax < 0.42) return pick(PAL.white, r);   // muzzle + chin
    if (y < -0.56) return pick(PAL.dark, r);                                          // under the jaw
    if (z > 0.42 && y > 0.0 && y < 0.34 && ax > 0.14 && ax < 0.64) return pick(PAL.cream, r); // eye patches
    if (y > 0.5 && z > 0.05 && ax < 0.36) {                                           // forehead stripes
      if ((ax < 0.08 && y > 0.56) || (ax > 0.22 && y > 0.62 && r < 0.7)) return pick(PAL.dark, r);
    }
    if (ax > 0.6 && Math.sin(y * 9 + z * 4) > 0.55) return pick(PAL.dark, r);         // cheek stripes
    if (z < -0.25) return r < 0.5 ? pick(PAL.burnt, r * 2) : pick(PAL.orange, r);      // back of the head
    if (ax < 0.17 && z > 0.5) return pick(PAL.orange, r);                             // nose bridge
    return r < 0.62 ? pick(PAL.amber, r / 0.62) : pick(PAL.orange, (r - 0.62) / 0.38);
  }

  function buildModel() {
    var items = [];
    var ico = icosphere(2);

    // Sculpt + gentle symmetric jitter for a hand-cut look.
    var verts = ico.v.map(function (p) {
      var q = sculpt(p);
      var j = hash3(Math.round(p[0] * 50) / 50, Math.round(p[1] * 50) / 50, Math.round(p[2] * 50) / 50) - 0.5;
      var n = norm(q);
      return add(q, mul(n, j * 0.05));
    });

    ico.f.forEach(function (f) {
      var pts = [verts[f[0]], verts[f[1]], verts[f[2]]];
      var c = centroid(pts);
      if (dot(faceNormal(pts), c) < 0) pts = [pts[0], pts[2], pts[1]];
      items.push({ kind: 'face', pts: pts, color: headColor(c), cull: true, bias: 0 });
    });

    [-1, 1].forEach(function (side) {
      buildEar(items, side);
      buildEye(items, side);
      buildWhiskers(items, side);
    });
    buildNose(items);
    return items;
  }

  function buildEar(items, side) {
    var bIn = mul(surface([side * 0.16, 0.95, 0.3]), 0.96);
    var bOut = mul(surface([side * 0.92, 0.42, 0.08]), 0.96);
    var bBack = mul(surface([side * 0.5, 0.7, -0.5]), 0.96);
    var tip = [side * 0.8, 1.48, 0.06];
    var center = centroid([bIn, bOut, bBack, tip]);
    var front = faceNormal([bIn, bOut, tip]);
    if (dot(front, sub(centroid([bIn, bOut, tip]), center)) < 0) front = mul(front, -1);

    // Inner ear: inset toward the face centre and pushed back slightly (concave).
    var fc = centroid([bIn, bOut, tip]);
    var inset = function (p, k) { return add(add(fc, mul(sub(p, fc), k)), mul(front, -0.06)); };
    var iIn = inset(bIn, 0.62), iOut = inset(bOut, 0.62), iTip = inset(tip, 0.7);
    var iMid = centroid([iIn, iOut, iTip]);

    var tri = function (a, b, c, color, ref) {
      var pts = [a, b, c];
      var n = faceNormal(pts);
      var want = ref || sub(centroid(pts), center);
      if (dot(n, want) < 0) pts = [a, c, b];
      items.push({ kind: 'face', pts: pts, color: color, cull: true, bias: 0.02 });
    };
    // rim
    tri(bIn, bOut, iOut, PAL.amber[0], front);
    tri(bIn, iOut, iIn, PAL.orange[0], front);
    tri(bOut, tip, iTip, PAL.amber[1], front);
    tri(bOut, iTip, iOut, PAL.orange[1], front);
    tri(tip, bIn, iIn, PAL.amber[3], front);
    tri(tip, iIn, iTip, PAL.orange[2], front);
    // inner
    tri(iIn, iOut, iMid, PAL.earIn[1], front);
    tri(iOut, iTip, iMid, side > 0 ? PAL.earLit[0] : PAL.earIn[0], front);
    tri(iTip, iIn, iMid, side > 0 ? PAL.earIn[0] : PAL.earLit[0], front);
    // back
    tri(bOut, bBack, tip, PAL.burnt[0]);
    tri(bBack, bIn, tip, PAL.dark[0]);
  }

  function eyeFrame(side) {
    var c = add(surface([side * 0.42, 0.2, 0.88]), [0, 0, 0.01]);
    var n = norm([side * 0.42, 0.1, 1]);
    var u = norm(cross([0, 1, 0], n));
    var v = norm(cross(n, u));
    return { c: c, n: n, u: u, v: v };
  }

  function buildEye(items, side) {
    var almond = [[-1, -0.05], [-0.55, 0.62], [0.15, 0.95], [0.75, 0.62], [1, 0.08], [0.62, -0.58], [0, -0.82], [-0.6, -0.55]];
    var slit = [[0, 0.88], [1, 0], [0, -0.88], [-1, 0]];
    var glint = [[-0.42, 0.55], [-0.12, 0.62], [-0.3, 0.3]];
    var tear = [[-1.05, -0.05], [-0.7, -0.35], [-1.25, -1.05]];
    var eye = { side: side };
    // layers: [shape, scaleX, scaleY, colour, offset, role]
    eye.layers = [
      { shape: tear, sx: 0.2, sy: 0.14, color: PAL.outline, off: 0.012, role: 'tear' },
      { shape: almond, sx: 0.235, sy: 0.15, color: PAL.outline, off: 0.014, role: 'lid' },
      { shape: almond, sx: 0.195, sy: 0.115, color: PAL.iris, off: 0.02, role: 'iris' },
      { shape: almond.map(function (p) { return [p[0], p[1] - 0.25]; }), sx: 0.15, sy: 0.06, color: PAL.irisDeep, off: 0.022, role: 'iris' },
      { shape: slit, sx: 0.026, sy: 0.105, color: PAL.outline, off: 0.026, role: 'pupil' },
      { shape: glint, sx: 0.19, sy: 0.12, color: '#fffaf0', off: 0.03, role: 'glint' }
    ];
    eye.frame = eyeFrame(side);
    eye.tilt = 0.22 * side;
    items.push({ kind: 'eye', eye: eye, bias: 0.12 });
  }

  function buildNose(items) {
    var a = add(surface([-0.08, -0.02, 1]), [0, 0, 0.02]);
    var b = add(surface([0.08, -0.02, 1]), [0, 0, 0.02]);
    var c = add(surface([0, -0.13, 1]), [0, 0, 0.025]);
    items.push({ kind: 'face', pts: [a, c, b], color: PAL.nose, cull: true, bias: 0.15, stroke: PAL.outline });
    var m0 = add(surface([0, -0.27, 1]), [0, 0, 0.02]);
    var mL = add(surface([-0.13, -0.33, 1]), [0, 0, 0.02]);
    var mR = add(surface([0.13, -0.33, 1]), [0, 0, 0.02]);
    items.push({ kind: 'line', pts: [c, m0], color: PAL.outline, width: 2, bias: 0.15 });
    items.push({ kind: 'line', pts: [mL, m0, mR], color: PAL.outline, width: 2, bias: 0.15 });
  }

  function buildWhiskers(items, side) {
    var root = add(surface([side * 0.2, -0.2, 1]), [0, 0, 0.02]);
    [0.14, 0.0, -0.13].forEach(function (dy, i) {
      var end = add(root, [side * (0.95 - i * 0.08), dy - 0.04 * i, 0.12]);
      items.push({ kind: 'line', pts: [root, end], color: PAL.whisker, width: 1.4, bias: 0.04, facing: norm([side * 0.85, -0.1, 0.55]), anchor: root });
    });
  }

  // ---- renderer ---------------------------------------------------------------
  function mount(canvas, opts) {
    opts = opts || {};
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;
    var model = buildModel();
    var rgbCache = {};
    var LIGHT = norm([-0.45, 0.65, 0.62]);
    var CAM = 5.2;
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var state = {
      yaw: 0, pitch: 0, roll: 0, tYaw: 0, tPitch: 0,
      pointer: null, lastMove: -1e9, blink: 0, nextBlink: 1.5, dilate: 0, tDilate: 0,
      earTwitch: 0, running: false, visible: true, w: 0, h: 0, dpr: 1
    };

    function resize() {
      var r = canvas.getBoundingClientRect();
      state.dpr = Math.min(window.devicePixelRatio || 1, 2);
      state.w = r.width; state.h = r.height;
      canvas.width = Math.round(r.width * state.dpr);
      canvas.height = Math.round(r.height * state.dpr);
    }

    function shade(hex, k) {
      var rgb = rgbCache[hex] || (rgbCache[hex] = hexToRgb(hex));
      return 'rgb(' + Math.min(255, Math.round(rgb[0] * k)) + ',' + Math.min(255, Math.round(rgb[1] * k)) + ',' + Math.min(255, Math.round(rgb[2] * k)) + ')';
    }

    function rotator() {
      var cy = Math.cos(state.yaw), sy = Math.sin(state.yaw);
      var cp = Math.cos(state.pitch), sp = Math.sin(state.pitch);
      var cr = Math.cos(state.roll), sr = Math.sin(state.roll);
      var pivot = [0, 0.15, 0];
      return function (p) {
        var x = p[0] - pivot[0], y = p[1] - pivot[1], z = p[2] - pivot[2];
        var y1 = y * cp - z * sp, z1 = y * sp + z * cp;                // pitch (x axis)
        var x2 = x * cy + z1 * sy, z2 = -x * sy + z1 * cy;               // yaw (y axis)
        var x3 = x2 * cr - y1 * sr, y3 = x2 * sr + y1 * cr;              // roll (z axis)
        return [x3 + pivot[0], y3 + pivot[1], z2 + pivot[2]];
      };
    }

    function project(p) {
      var s = Math.min(state.w, state.h) * 0.32;
      var k = CAM / (CAM - p[2]);
      return [state.w / 2 + p[0] * s * k, state.h * 0.56 - (p[1] - 0.35) * s * k];
    }

    function eyePolys(eye, rot) {
      var f = eye.frame, out = [];
      var open = 1 - state.blink;
      var cosT = Math.cos(eye.tilt), sinT = Math.sin(eye.tilt);
      eye.layers.forEach(function (L) {
        var sx = L.sx, sy = L.sy;
        if (L.role === 'pupil') sx *= 1 + state.dilate * 2.6, sy *= 1 + state.dilate * 0.1;
        var lidScale = (L.role === 'tear') ? 1 : Math.max(0.06, open);
        if (L.role === 'glint' && open < 0.5) return;
        var pts = L.shape.map(function (q) {
          var lx = q[0] * sx * eye.side, ly = q[1] * sy * lidScale;    // mirror for the left eye
          var rx = lx * cosT - ly * sinT, ry = lx * sinT + ly * cosT;
          return rot(add(add(add(f.c, mul(f.n, L.off)), mul(f.u, rx)), mul(f.v, ry)));
        });
        out.push({ pts: pts, color: L.color });
      });
      return out;
    }

    function draw() {
      var rot = rotator();
      var camPos = [0, 0, CAM];
      var list = [];
      for (var i = 0; i < model.length; i++) {
        var it = model[i];
        if (it.kind === 'eye') {
          var nRot = sub(rot(add(it.eye.frame.c, it.eye.frame.n)), rot(it.eye.frame.c));
          if (dot(nRot, sub(camPos, rot(it.eye.frame.c))) <= 0) continue;
          var polys = eyePolys(it.eye, rot);
          var depth = rot(it.eye.frame.c)[2] + it.bias;
          polys.forEach(function (p, j) { list.push({ pts: p.pts, color: p.color, depth: depth + j * 0.001, flat: true }); });
          continue;
        }
        var pts = it.pts;
        if (it.facing) {
          var fn = sub(rot(add(it.anchor, it.facing)), rot(it.anchor));
          if (dot(fn, norm(sub(camPos, rot(it.anchor)))) < 0.05) continue;
        }
        var rp = pts.map(rot);
        var c = centroid(rp);
        if (it.kind === 'face') {
          var n = faceNormal(rp);
          if (it.cull && dot(n, sub(camPos, c)) <= 0) continue;
          var k = 0.66 + 0.46 * Math.max(0, dot(n, LIGHT));
          list.push({ pts: rp, color: shade(it.color, k), depth: c[2] + it.bias, stroke: it.stroke });
        } else {
          list.push({ pts: rp, color: it.color, depth: c[2] + it.bias, line: true, width: it.width });
        }
      }
      list.sort(function (a, b) { return a.depth - b.depth; });

      ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
      ctx.clearRect(0, 0, state.w, state.h);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      for (var m = 0; m < list.length; m++) {
        var e = list[m];
        ctx.beginPath();
        for (var q = 0; q < e.pts.length; q++) {
          var s2 = project(e.pts[q]);
          if (q === 0) ctx.moveTo(s2[0], s2[1]); else ctx.lineTo(s2[0], s2[1]);
        }
        if (e.line) {
          ctx.strokeStyle = e.color; ctx.lineWidth = e.width; ctx.stroke();
        } else {
          ctx.closePath();
          ctx.fillStyle = e.color; ctx.fill();
          ctx.strokeStyle = e.stroke || e.color; ctx.lineWidth = e.stroke ? 1.5 : 0.7; ctx.stroke();
        }
      }
    }

    var last = performance.now(), t0 = last;
    function tick(now) {
      if (!state.running) return;
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      var t = (now - t0) / 1000;

      var idle = !state.pointer || (now - state.lastMove > 3500);
      if (idle) {
        state.tYaw = reduced ? 0 : Math.sin(t * 0.35) * 0.32 + Math.sin(t * 0.83) * 0.08;
        state.tPitch = reduced ? 0 : Math.sin(t * 0.5 + 1) * 0.1;
      } else {
        var r = canvas.getBoundingClientRect();
        var dx = (state.pointer[0] - (r.left + r.width / 2)) / (window.innerWidth * 0.5);
        var dy = (state.pointer[1] - (r.top + r.height * 0.45)) / (window.innerHeight * 0.5);
        state.tYaw = 0.58 * Math.tanh(dx * 1.7);
        state.tPitch = 0.34 * Math.tanh(dy * 1.7);
      }
      var ease = 1 - Math.exp(-dt * 7);
      state.yaw += (state.tYaw - state.yaw) * ease;
      state.pitch += (state.tPitch - state.pitch) * ease;
      state.roll += (-state.yaw * 0.16 - state.roll) * ease;
      state.dilate += (state.tDilate - state.dilate) * (1 - Math.exp(-dt * 9));

      // blinks
      state.nextBlink -= dt;
      if (state.nextBlink <= 0) { state.blinkT = 0; state.nextBlink = 2.5 + Math.random() * 4; }
      if (state.blinkT !== undefined) {
        state.blinkT += dt;
        var bt = state.blinkT / 0.16;
        state.blink = bt < 1 ? Math.sin(bt * Math.PI) : 0;
        if (bt >= 1) state.blinkT = undefined;
      }

      draw();
      if (opts.onFrame) opts.onFrame({ yaw: state.yaw, pitch: state.pitch });
      requestAnimationFrame(tick);
    }

    function start() { if (!state.running && state.visible) { state.running = true; last = performance.now(); requestAnimationFrame(tick); } }
    function stop() { state.running = false; }

    window.addEventListener('pointermove', function (e) {
      state.pointer = [e.clientX, e.clientY];
      state.lastMove = performance.now();
    }, { passive: true });
    canvas.addEventListener('pointerenter', function () { state.tDilate = 1; });
    canvas.addEventListener('pointerleave', function () { state.tDilate = 0; });
    canvas.addEventListener('pointerdown', function () {
      state.blinkT = 0; state.dilate = 1.3;
      state.pointer = null; state.lastMove = -1e9;
    });

    if (typeof window.ResizeObserver === 'function') new ResizeObserver(function () { resize(); draw(); }).observe(canvas);
    window.addEventListener('resize', function () { resize(); draw(); });
    resize();

    if (typeof window.IntersectionObserver === 'function') {
      new IntersectionObserver(function (entries) {
        state.visible = entries[0].isIntersecting;
        if (state.visible) start(); else stop();
      }).observe(canvas);
    }
    draw();
    start();
    canvas.classList.add('is-live');
    return { start: start, stop: stop, state: state, render: draw };
  }

  window.YunsanCat = { mount: mount };
})();
