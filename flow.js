/* Yunsan Studio — flow: ribbons and little Yunsan cats floating across the whole site.
   One fixed canvas over the page (it never catches clicks). Ribbons ripple like a waveform and
   swell with the beat of the music. The cats drift up, sway and spin slowly, get swept along when
   the page moves to a new tile, and bob a little with the music.
   They never draw over videos, the Raw to final slider or the Process screen.
   Colours follow the section on screen. Skipped for reduced motion and on slow computers.

   Your own logo versions: put the files (SVG or PNG, transparent background) in assets/logos/
   and list them in LOGO_FILES. With the list empty, the built-in cat is drawn in a few styles. */
(function () {
  'use strict';
  var YS = window.YS = window.YS || {};
  var root = document.documentElement;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!document.querySelector('main[data-tiles]')) return;

  var LOGO_FILES = [
    // './assets/logos/cat-01.svg',
    // './assets/logos/cat-02.svg',
  ];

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

  /* the cat from the logo (64×64 box): ears and the face with its play cut-out */
  var EARS = new Path2D('M10.5 30 L8.5 5.5 L26 20.5 Z M53.5 30 L55.5 5.5 L38 20.5 Z');
  var FACE = new Path2D('M8.5 38 C8.5 25.5 17 19.5 32 19.5 C47 19.5 55.5 25.5 55.5 38 C55.5 51 45.5 58.5 32 58.5 C18.5 58.5 8.5 51 8.5 38 Z M27.5 31 C27.5 29.6 29 28.8 30.2 29.5 L42.2 36.7 C43.4 37.4 43.4 39.1 42.2 39.8 L30.2 47 C29 47.7 27.5 46.9 27.5 45.5 Z');
  var STYLES = ['solid', 'outline', 'solid', 'ears'];
  var images = [];
  LOGO_FILES.forEach(function (src) {
    var im = new Image();
    im.onload = function () { images.push(im); };
    im.src = src;
  });

  /* colours: the section's accent plus its two extra hues */
  var col = ['#f0a53a', '#e8553d', '#f2c35c'];
  function readColours() {
    var sec = (YS.sections && YS.currentIndex) ? YS.sections[YS.currentIndex()] : document.body;
    var cs = getComputedStyle(sec || root), rs = getComputedStyle(root);
    col = [rs.getPropertyValue('--accent').trim() || col[0], cs.getPropertyValue('--hue-1').trim() || col[1], cs.getPropertyValue('--hue-2').trim() || col[2]];
  }
  var kick = 0, swell = 0;
  document.addEventListener('ys:tile', function (e) {
    readColours();
    if (e.detail && e.detail.changed) { kick = e.detail.dir || 1; swell = 1; }
  });
  document.addEventListener('ys:theme', readColours);
  setTimeout(readColours, 300);

  var cats = [];
  var count = innerWidth < 720 ? 6 : 11;
  for (var i = 0; i < count; i++) {
    cats.push({
      x: Math.random(), y: Math.random(), s: 8 + Math.random() * 13,
      r: (Math.random() - 0.5) * 0.8, vr: (Math.random() - 0.5) * 0.35,
      vy: 0.01 + Math.random() * 0.018, sway: Math.random() * 6.28,
      c: i % 3, style: STYLES[i % STYLES.length], img: i, a: 0.22 + Math.random() * 0.2
    });
  }
  function drawCat(p, bob) {
    g.save();
    g.translate(p.x * W, p.y * H + bob);
    g.rotate(p.r);
    g.globalAlpha = p.a;
    if (images.length) {
      var im = images[p.img % images.length];
      var k = p.s * 1.6 / Math.max(im.width, im.height);
      g.drawImage(im, -im.width * k / 2, -im.height * k / 2, im.width * k, im.height * k);
    } else {
      var k2 = p.s / 64 * 1.4;
      g.scale(k2, k2);
      g.translate(-32, -34);
      g.fillStyle = col[p.c]; g.strokeStyle = col[p.c]; g.lineWidth = 2.6; g.lineJoin = 'round';
      if (p.style === 'solid') { g.fill(EARS); g.fill(FACE, 'evenodd'); }
      else if (p.style === 'outline') { g.stroke(EARS); g.stroke(FACE); }
      else { g.fill(EARS); g.stroke(FACE); }
    }
    g.restore();
  }

  /* places the cats must stay off */
  var KEEP_OFF = '.reel-media, .compare, .stage, .lb-stage, .ch-screen, .ch-wall';
  var holes = [], holesAt = 0;
  function readHoles(now) {
    if (now - holesAt < 250) return;
    holesAt = now;
    holes = Array.prototype.map.call(document.querySelectorAll(KEEP_OFF), function (el) { return el.getBoundingClientRect(); })
      .filter(function (r) { return r.width > 0 && r.bottom > 0 && r.top < H; });
  }

  var last = performance.now(), t = 0, frameGap = 1000 / 40, acc = 0;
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

    /* ribbons: bundles of thin waves, like a waveform drawn in light; they swell on the beat */
    var amp = H * (0.035 + lvl * 0.07 + swell * 0.05);
    for (var b = 0; b < 3; b++) {
      var baseY = H * (0.22 + b * 0.3) + Math.sin(t * 0.13 + b * 2) * H * 0.06 - kick * H * 0.08;
      g.strokeStyle = col[b];
      for (var l = 0; l < 6; l++) {
        g.globalAlpha = 0.06 + (l === 2 ? 0.06 : 0) + lvl * 0.1;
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
    g.globalAlpha = 1;
    for (var i = 0; i < cats.length; i++) {
      var p = cats[i];
      p.y -= (p.vy + kick * 0.45) * step;
      p.x += Math.sin(t * 0.35 + p.sway) * 0.0035 * step * 10;
      p.r += (p.vr + kick * 1.6) * step;
      if (p.y < -0.1) { p.y = 1.1; p.x = Math.random(); }
      if (p.y > 1.1) { p.y = -0.1; p.x = Math.random(); }
      drawCat(p, Math.sin(t * 3 + i) * lvl * 8);
    }
    readHoles(now);
    for (var h = 0; h < holes.length; h++) { var r = holes[h]; g.clearRect(r.left - 6, r.top - 6, r.width + 12, r.height + 12); }
  }
  requestAnimationFrame(frame);
})();
