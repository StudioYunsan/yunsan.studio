/* Yunsan Studio — flow: soft shapes and ribbons drifting across the whole site.
   One fixed canvas over the page (it never catches clicks). Ribbons ripple like a waveform and
   swell with the music; outlined shapes float up and get swept along when the page moves to a new
   tile. Colours follow the section on screen. Skipped for reduced motion and on slow computers. */
(function () {
  'use strict';
  var YS = window.YS = window.YS || {};
  var root = document.documentElement;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!document.querySelector('main[data-tiles]')) return;

  var cv = document.createElement('canvas');
  cv.className = 'flow';
  cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  var g = cv.getContext('2d');
  var W = 0, H = 0, dpr = 1;
  function size() {
    dpr = Math.min(1.5, window.devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  size();
  addEventListener('resize', size);

  /* colours: the section's accent plus its two extra hues */
  var col = ['#f5a623', '#ff4d8d', '#7c5cff'];
  function readColours() {
    var sec = (YS.sections && YS.currentIndex) ? YS.sections[YS.currentIndex()] : document.body;
    var cs = getComputedStyle(sec || root), rs = getComputedStyle(root);
    col = [rs.getPropertyValue('--accent').trim() || col[0], cs.getPropertyValue('--hue-1').trim() || col[1], cs.getPropertyValue('--hue-2').trim() || col[2]];
  }
  document.addEventListener('ys:tile', function (e) {
    readColours();
    if (e.detail && e.detail.changed) { kick = (e.detail.dir || 1) * 1; swell = 1; }
  });
  document.addEventListener('ys:theme', readColours);
  setTimeout(readColours, 300);

  /* shapes */
  var KINDS = ['ring', 'tri', 'plus', 'squig', 'square', 'dot', 'ring', 'squig'];
  var shapes = [];
  var count = innerWidth < 720 ? 7 : 12;
  for (var i = 0; i < count; i++) {
    shapes.push({
      k: KINDS[i % KINDS.length], x: Math.random(), y: Math.random(),
      s: 10 + Math.random() * 26, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.6,
      vy: 0.012 + Math.random() * 0.02, sway: Math.random() * 6.28, c: i % 3
    });
  }
  function drawShape(p) {
    var x = p.x * W, y = p.y * H, s = p.s;
    g.save(); g.translate(x, y); g.rotate(p.r);
    g.strokeStyle = col[p.c]; g.fillStyle = col[p.c]; g.lineWidth = 1.6;
    g.beginPath();
    if (p.k === 'ring') g.arc(0, 0, s * 0.5, 0, 6.283);
    else if (p.k === 'tri') { g.moveTo(0, -s * 0.55); g.lineTo(s * 0.5, s * 0.4); g.lineTo(-s * 0.5, s * 0.4); g.closePath(); }
    else if (p.k === 'plus') { g.moveTo(-s * 0.4, 0); g.lineTo(s * 0.4, 0); g.moveTo(0, -s * 0.4); g.lineTo(0, s * 0.4); }
    else if (p.k === 'square') { var h = s * 0.38; g.moveTo(-h, -h); g.lineTo(h, -h); g.lineTo(h, h); g.lineTo(-h, h); g.closePath(); }
    else if (p.k === 'squig') { g.moveTo(-s * 0.6, 0); for (var k = -0.6; k <= 0.6; k += 0.1) g.lineTo(k * s, Math.sin(k * 10) * s * 0.18); }
    else { g.arc(0, 0, s * 0.14, 0, 6.283); g.fill(); g.restore(); return; }
    g.stroke(); g.restore();
  }

  var kick = 0, swell = 0, last = performance.now(), t = 0, frameGap = 1000 / 40, acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    acc += dt * 1000;
    if (acc < frameGap) return;
    var step = acc / 1000; acc = 0;
    if (document.hidden || root.classList.contains('modal-open') || root.classList.contains('lite')) { g.clearRect(0, 0, W, H); return; }
    t += step;
    kick *= Math.pow(0.12, step); swell *= Math.pow(0.25, step);
    var lvl = YS.audioLevel ? YS.audioLevel() : 0;
    g.clearRect(0, 0, W, H);

    /* ribbons: bundles of thin waves, like a waveform drawn in light */
    var amp = H * (0.035 + lvl * 0.06 + swell * 0.05);
    for (var b = 0; b < 3; b++) {
      var baseY = H * (0.22 + b * 0.3) + Math.sin(t * 0.13 + b * 2) * H * 0.06 - kick * H * 0.08;
      g.strokeStyle = col[b];
      for (var l = 0; l < 6; l++) {
        g.globalAlpha = 0.07 + (l === 2 ? 0.07 : 0) + lvl * 0.08;
        g.lineWidth = l === 2 ? 1.6 : 1;
        g.beginPath();
        for (var x = -20; x <= W + 20; x += 18) {
          var u = x / W;
          var y = baseY + Math.sin(u * 5.2 + t * (0.5 + b * 0.12) + l * 0.32) * amp * (0.6 + l * 0.12) +
            Math.sin(u * 13 - t * 0.8 + b) * amp * 0.18;
          if (x === -20) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
      }
    }

    /* shapes float up, sway, and get swept along by a tile change */
    g.globalAlpha = 0.32;
    for (var i = 0; i < shapes.length; i++) {
      var p = shapes[i];
      p.y -= (p.vy + kick * 0.5) * step;
      p.x += Math.sin(t * 0.4 + p.sway) * 0.004 * step * 10;
      p.r += (p.vr + kick * 2) * step;
      if (p.y < -0.08) { p.y = 1.08; p.x = Math.random(); }
      if (p.y > 1.08) { p.y = -0.08; p.x = Math.random(); }
      drawShape(p);
    }
    g.globalAlpha = 1;
  }
  requestAnimationFrame(frame);
})();
