/* Yunsan Studio — flow: ribbons and the little Yunsan crew (cats, pandas, rabbits, foxes) floating across the whole site.
   One fixed canvas over the page (it never catches clicks). Ribbons ripple like a waveform and
   swell with the beat of the music. The cats drift up, sway and spin slowly, get swept along when
   the page moves to a new tile, and bob a little with the music.
   They never draw over videos, the Raw to final slider or the Process screen.
   Colours follow the section on screen.
   Every visitor sees the waves, in one of three weights:
   - full: all ribbons, the crew and the beat;
   - light mode (slow computers, software graphics): two lines per ribbon, fewer cats, 20 fps, no blending;
   - reduced motion (the system setting): the waves hold still, as a picture, with no crew.

   Your own logo versions: put the files (SVG or PNG, transparent background) in assets/logos/
   and list them in LOGO_FILES. With the list empty, the built-in cat is drawn in a few styles. */
(function () {
  'use strict';
  var YS = window.YS = window.YS || {};
  var root = document.documentElement;
  if (!document.querySelector('main[data-tiles]')) return;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function lite() { return root.classList.contains('lite'); }

  var LOGO_FILES = [
    // './assets/logos/cat-01.svg',
    // './assets/logos/cat-02.svg',
  ];

  var coarse = window.matchMedia('(pointer: coarse)').matches;
  var cv = document.createElement('canvas');
  cv.className = 'flow';
  cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  var g = null;
  try { g = cv.getContext('2d'); } catch (e) {}
  if (!g) { cv.remove(); return; }     // no 2D canvas at all (a locked-down browser): the page simply has no waves
  if (still) cv.classList.add('still');
  var W = 0, H = 0, dpr = 1;
  function size() {
    dpr = 1;      // faint thin lines look the same at 1x, and on hi-dpi screens it is a half or a quarter of the pixels
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  size();
  addEventListener('resize', size);

  /* the cat from the logo (64×64 box): ears, the face (play-button eyes, heart nose, w mouth) and whiskers */
  var EARS = new Path2D('M10.5 30 L8.5 5.5 L26 20.5 Z M53.5 30 L55.5 5.5 L38 20.5 Z');
  var FACE = new Path2D('M55.49 37.45 L55.36 35.3 L55.25 34.44 L54.93 32.81 L54.5 31.28 L54.23 30.54 L53.61 29.15 L52.88 27.86 L52.46 27.24 L51.55 26.09 L50.52 25.03 L49.96 24.53 L48.76 23.61 L47.45 22.79 L46.75 22.41 L45.28 21.73 L43.69 21.13 L41.12 20.42 L39.27 20.05 L36.3 19.68 L33.11 19.51 L29.8 19.55 L27.7 19.68 L25.7 19.91 L22.88 20.42 L21.14 20.87 L19.5 21.42 L17.97 22.06 L17.25 22.41 L15.88 23.19 L14.62 24.06 L13.48 25.03 L12.95 25.55 L11.98 26.65 L11.54 27.24 L10.74 28.49 L10.39 29.15 L9.77 30.54 L9.5 31.28 L9.07 32.81 L8.75 34.44 L8.64 35.3 L8.51 37.45 L11.16 38 L13.58 38.58 L16 39.22 L19.01 40.11 L19.31 40.29 L19.49 40.59 L19.51 40.94 L19.44 41.14 L19.31 41.31 L19.01 41.49 L18.66 41.51 L15.61 40.62 L13.22 39.99 L10.25 39.29 L8.52 38.93 L8.52 38.96 L8.67 40.83 L8.89 42.27 L14.03 42.39 L18.85 42.68 L19.19 42.79 L19.35 42.93 L19.46 43.11 L19.52 43.45 L19.41 43.79 L19.16 44.03 L18.82 44.12 L13.97 43.84 L9.22 43.72 L9.65 45.12 L10.29 46.72 L14.48 45.97 L18.69 45.28 L18.9 45.28 L19.1 45.34 L19.28 45.46 L19.42 45.62 L19.52 45.96 L19.46 46.3 L19.24 46.58 L18.98 46.7 L10.97 48.07 L11.9 49.54 L12.88 50.83 L13.98 52.03 L14.57 52.59 L15.83 53.64 L17.18 54.59 L17.9 55.03 L19.39 55.83 L20.97 56.53 L21.79 56.84 L23.49 57.38 L25.27 57.82 L26.18 58 L28.06 58.28 L30.99 58.49 L33.01 58.49 L34.98 58.37 L37.82 58 L38.73 57.82 L40.51 57.38 L42.21 56.84 L43.03 56.53 L44.61 55.83 L45.37 55.44 L46.82 54.59 L48.17 53.64 L48.81 53.12 L50.02 52.03 L51.12 50.83 L51.62 50.2 L52.55 48.86 L53.03 48.07 L45.02 46.7 L44.71 46.53 L44.52 46.24 L44.48 45.96 L44.58 45.62 L44.72 45.46 L44.9 45.34 L45.1 45.28 L45.31 45.28 L49.52 45.97 L53.71 46.72 L54.35 45.12 L54.78 43.72 L50.03 43.84 L45.18 44.12 L44.84 44.03 L44.59 43.79 L44.48 43.45 L44.54 43.11 L44.65 42.93 L44.81 42.79 L45.15 42.68 L49.97 42.39 L55.11 42.27 L55.33 40.83 L55.48 38.93 L53.16 39.42 L50.78 39.99 L48.39 40.62 L45.27 41.52 L44.93 41.47 L44.64 41.26 L44.49 40.94 L44.48 40.73 L44.53 40.53 L44.69 40.29 L44.92 40.13 L48 39.22 L51.63 38.28 Z M18.59 37.15 L18.5 36.5 L18.5 30.7 L18.59 30.05 L18.69 29.84 L18.85 29.7 L19.04 29.64 L19.28 29.65 L19.89 29.9 L24.91 32.8 L25.43 33.2 L25.56 33.4 L25.61 33.6 L25.56 33.8 L25.43 34 L25.22 34.2 L19.89 37.3 L19.28 37.55 L19.04 37.56 L18.85 37.5 L18.69 37.36 Z M45.31 29.84 L45.41 30.05 L45.5 30.7 L45.5 36.5 L45.41 37.15 L45.31 37.36 L45.15 37.5 L44.96 37.56 L44.72 37.55 L44.11 37.3 L39.09 34.4 L38.57 34 L38.44 33.8 L38.39 33.6 L38.44 33.4 L38.57 33.2 L38.78 33 L44.11 29.9 L44.72 29.65 L44.96 29.64 L45.15 29.7 Z M31.88 40.97 L32 41.2 L32.3 40.71 L32.74 40.37 L33.27 40.19 L33.82 40.21 L34.34 40.41 L34.71 40.71 L34.98 41.11 L35.11 41.56 L35.11 42.04 L34.99 42.52 L34.71 42.89 L34.46 43.12 L32.75 45.02 L32.75 46.43 L33.33 46.72 L34.01 46.94 L34.49 47.03 L35.07 47.02 L35.49 46.94 L35.9 46.8 L36.44 46.48 L37.11 45.93 L37.31 45.84 L37.6 45.82 L37.81 45.87 L38 45.99 L38.14 46.16 L38.23 46.36 L38.26 46.58 L38.22 46.79 L38.03 47.1 L37.32 47.7 L36.74 48.06 L36.12 48.32 L35.48 48.48 L34.77 48.54 L33.87 48.45 L32.96 48.18 L32 47.73 L31.26 48.09 L30.58 48.34 L29.9 48.49 L29.23 48.54 L28.35 48.45 L27.5 48.17 L26.7 47.72 L25.97 47.1 L25.84 46.93 L25.76 46.72 L25.77 46.36 L25.86 46.16 L26 45.99 L26.19 45.87 L26.4 45.82 L26.62 45.82 L26.89 45.93 L27.56 46.48 L28.1 46.8 L28.51 46.94 L28.93 47.02 L29.51 47.03 L29.99 46.94 L30.67 46.72 L31.25 46.43 L31.25 45.02 L29.54 43.12 L29.29 42.89 L29.01 42.52 L28.89 42.04 L28.88 41.64 L29.02 41.11 L29.29 40.71 L29.66 40.41 L30.18 40.21 L30.65 40.18 L31.11 40.3 L31.52 40.54 Z M32.06 42.52 L32 42.4 L31.94 42.52 Z');
  var WHISK = new Path2D('M55.48 38.93 L59.11 38.28 L63.35 37.71 L63.61 37.6 L63.81 37.39 L63.91 37.13 L63.91 36.85 L63.8 36.59 L63.59 36.39 L63.33 36.29 L63.12 36.28 L59.49 36.76 L55.49 37.45 Z M53.03 48.07 L58.25 49.09 L63.11 50.12 L63.4 50.1 L63.65 49.97 L63.83 49.76 L63.92 49.49 L63.9 49.2 L63.77 48.95 L63.56 48.77 L63.36 48.69 L58.54 47.67 L53.71 46.72 Z M54.8 43.72 L58.98 43.76 L63.23 43.92 L63.51 43.86 L63.74 43.69 L63.88 43.45 L63.92 43.17 L63.86 42.89 L63.69 42.66 L63.45 42.52 L63.24 42.48 L59.02 42.31 L55.11 42.27 Z M8.51 37.45 L4.51 36.75 L0.81 36.28 L0.53 36.33 L0.3 36.48 L0.13 36.71 L0.08 36.99 L0.13 37.27 L0.23 37.45 L0.39 37.6 L0.65 37.71 L4.89 38.28 L8.52 38.93 Z M8.89 42.27 L4.38 42.32 L0.69 42.48 L0.42 42.58 L0.22 42.77 L0.1 43.03 L0.08 43.31 L0.18 43.58 L0.32 43.74 L0.49 43.86 L0.77 43.92 L5.02 43.76 L9.22 43.72 Z M10.27 46.72 L5.45 47.67 L0.57 48.71 L0.33 48.85 L0.15 49.07 L0.08 49.34 L0.11 49.63 L0.25 49.87 L0.41 50.01 L0.6 50.1 L0.89 50.12 L5.75 49.09 L10.97 48.07 Z');
  var STYLES = ['solid', 'panda', 'outline', 'rabbit', 'ears', 'fox'];   // the whole crew floats by: cat, panda, rabbit, fox
  var images = [];
  LOGO_FILES.forEach(function (src) {
    var im = new Image();
    im.onload = function () { images.push(im); };
    im.src = src;
  });

  /* colours: the section's accent plus its two extra hues */
  var col = ['#f0a53a', '#e8553d', '#f2c35c'];
  // each mascot keeps its own colour (--crew-cat/-fox/-rabbit/-panda in styles.css), whatever the UI palette does
  var crew = { solid: '#f0a53a', outline: '#f0a53a', ears: '#f0a53a', fox: '#e8773a', rabbit: '#ef8fa0', panda: '#8fb0d6' };
  function readColours() {
    var r0 = getComputedStyle(root);
    ['cat', 'fox', 'rabbit', 'panda'].forEach(function (k) {
      var v = r0.getPropertyValue('--crew-' + k).trim();
      if (!v) return;
      if (k === 'cat') crew.solid = crew.outline = crew.ears = v; else crew[k] = v;
    });
    var sec = (YS.sections && YS.currentIndex) ? YS.sections[YS.currentIndex()] : document.body;
    var cs = getComputedStyle(sec || root), rs = getComputedStyle(root);
    col = [rs.getPropertyValue('--accent').trim() || col[0], cs.getPropertyValue('--hue-1').trim() || col[1], cs.getPropertyValue('--hue-2').trim() || col[2]];
  }
  var kick = 0, swell = 0, mBass = 0, mMid = 0, mHigh = 0;
  // beat tracking, measured against the music's own recent loudness so it reads the same at any volume
  var bPeak = 0.02, mPeak = 0.02, hPeak = 0.02, bSlow = 0, onset = 0, lastOn = 0;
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
  function drawPanda() {   // flat panda in the same 64-unit box as the cat: ears and eye patches filled, head outlined
    g.beginPath(); g.arc(14, 16, 8, 0, 6.283); g.arc(50, 16, 8, 0, 6.283); g.fill();
    g.beginPath(); g.ellipse(32, 37, 24, 21, 0, 0, 6.283); g.stroke();
    g.beginPath(); g.ellipse(22, 36, 5, 7.5, 0.5, 0, 6.283); g.fill();
    g.beginPath(); g.ellipse(42, 36, 5, 7.5, -0.5, 0, 6.283); g.fill();
    g.beginPath(); g.ellipse(32, 46, 3.6, 2.6, 0, 0, 6.283); g.fill();
  }
  function drawRabbit() {   // long ears filled, head outlined, eyes and nose filled
    g.beginPath(); g.ellipse(24, 15, 5, 14, -0.16, 0, 6.283); g.ellipse(40, 15, 5, 14, 0.16, 0, 6.283); g.fill();
    g.beginPath(); g.arc(32, 41, 18, 0, 6.283); g.stroke();
    g.beginPath(); g.arc(25, 40, 3, 0, 6.283); g.arc(39, 40, 3, 0, 6.283); g.fill();
    g.beginPath(); g.moveTo(29, 47); g.lineTo(35, 47); g.lineTo(32, 50.5); g.closePath(); g.fill();
  }
  function drawFox() {   // pointed ears and a v of a face, outlined; ear tips, sly eyes and nose filled
    g.beginPath(); g.moveTo(6, 6); g.lineTo(22, 20); g.lineTo(42, 20); g.lineTo(58, 6); g.lineTo(55, 32); g.quadraticCurveTo(50, 46, 32, 60); g.quadraticCurveTo(14, 46, 9, 32); g.closePath(); g.stroke();
    g.beginPath(); g.moveTo(6, 6); g.lineTo(15, 13.5); g.lineTo(7.5, 17); g.closePath(); g.moveTo(58, 6); g.lineTo(49, 13.5); g.lineTo(56.5, 17); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(18, 33); g.lineTo(27, 36); g.lineTo(20, 39); g.closePath(); g.moveTo(46, 33); g.lineTo(37, 36); g.lineTo(44, 39); g.closePath(); g.fill();
    g.beginPath(); g.ellipse(32, 52, 3.6, 2.6, 0, 0, 6.283); g.fill();
  }
  function drawCat(p, bob) {
    g.save();
    g.translate(p.x * W, p.y * H + bob);
    g.rotate(p.r);
    g.globalAlpha = p.a;
    if (p.style === 'panda' || p.style === 'rabbit' || p.style === 'fox') {
      var kp = p.s / 64 * 1.4;
      g.scale(kp, kp); g.translate(-32, -34);
      g.fillStyle = crew[p.style]; g.strokeStyle = crew[p.style]; g.lineWidth = 2.6; g.lineJoin = 'round';
      if (p.style === 'panda') drawPanda(); else if (p.style === 'rabbit') drawRabbit(); else drawFox();
    } else if (images.length) {
      var im = images[p.img % images.length];
      var k = p.s * 1.6 / Math.max(im.width, im.height);
      g.drawImage(im, -im.width * k / 2, -im.height * k / 2, im.width * k, im.height * k);
    } else {
      var k2 = p.s / 64 * 1.4;
      g.scale(k2, k2);
      g.translate(-32, -34);
      g.fillStyle = crew[p.style] || crew.solid; g.strokeStyle = g.fillStyle; g.lineWidth = 2.6; g.lineJoin = 'round';
      if (p.style === 'solid') { g.fill(EARS); g.fill(FACE, 'evenodd'); }
      else if (p.style === 'outline') { g.stroke(EARS); g.stroke(FACE); }
      else { g.fill(EARS); g.stroke(FACE); }
      g.fill(WHISK);
    }
    g.restore();
  }

  /* places the cats must stay off */
  var KEEP_OFF = '.reel-media, .compare, .stage, .lb-stage, .ch-screen, .ch-wall';
  var holes = [], holesAt = 0;
  function readHoles(now, every) {
    if (now - holesAt < every) return;
    holesAt = now;
    holes = Array.prototype.map.call(document.querySelectorAll(KEEP_OFF), function (el) { return el.getBoundingClientRect(); })
      .filter(function (r) { return r.width > 0 && r.bottom > 0 && r.top < H; });
  }

  var last = performance.now(), t = still ? 7 : 0, acc = 0, blank = false;
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    acc += dt * 1000;
    var light = lite();
    // still waves only redraw to follow the colours and keep off the videos, a few times a second
    if (acc < (still ? 250 : 1000 / (light ? 20 : coarse ? 24 : 30))) return;
    var step = still ? 0 : acc / 1000; acc = 0;
    if (document.hidden || root.classList.contains('modal-open')) { if (!blank) { g.clearRect(0, 0, W, H); blank = true; } return; }
    blank = false;
    t += step;
    kick *= Math.pow(0.12, step); swell *= Math.pow(0.25, step);
    var lvl = YS.audioLevel ? YS.audioLevel() : 0;
    // in time with the music: bass lifts the waves, mids push them along, highs add ripple, and each beat pulses
    if (still) { lvl = 0; kick = 0; swell = 0; }
    var bands = !still && YS.audioBands ? YS.audioBands() : null, k = 1 - Math.pow(0.02, step);
    var nb = 0, nm = 0, nh = 0;
    if (bands) {
      var fall = Math.pow(0.55, step);
      bPeak = Math.max(bands.bass, bPeak * fall, 0.02); mPeak = Math.max(bands.mid, mPeak * fall, 0.02); hPeak = Math.max(bands.high, hPeak * fall, 0.02);
      nb = bands.bass / bPeak; nm = bands.mid / mPeak; nh = bands.high / hPeak;
      if (nb - bSlow > 0.16 && now - lastOn > 240) { onset = 1; lastOn = now; }     // a kick: bass jumps above its recent level
      bSlow += (nb - bSlow) * (1 - Math.pow(0.03, step));
    }
    onset *= Math.pow(0.002, step);
    mBass += (nb - mBass) * k; mMid += (nm - mMid) * k; mHigh += (nh - mHigh) * k;
    var grid = bands && bands.beat != null ? Math.exp(-(bands.beat % 1) * 6) : 0;   // the track's known tempo, as a backup
    var pulse = bands ? Math.min(1, Math.max(onset, grid * 0.7)) : 0;
    t += step * (mMid * 0.9 + pulse * 2.2);
    g.clearRect(0, 0, W, H);

    /* ribbons: bundles of thin waves, like a waveform drawn in light; they swell on the beat */
    var amp = H * (0.03 + mBass * 0.035 + pulse * 0.1 + swell * 0.05);
    for (var b = 0; b < 3; b++) {
      var baseY = H * (0.22 + b * 0.3) + Math.sin(t * 0.13 + b * 2) * H * 0.06 - kick * H * 0.08 - pulse * H * 0.02 * (b - 1);
      g.strokeStyle = col[b];
      for (var l = light ? 1 : 0; l < (light ? 3 : 6); l++) {
        g.globalAlpha = Math.min(0.6, 0.06 + (l === 2 ? 0.06 : 0) + lvl * 0.06 + pulse * (l === 2 ? 0.3 : 0.14));
        g.lineWidth = l === 2 ? 1.6 + pulse * 2.6 : 1 + pulse * 0.6;
        g.beginPath();
        for (var x = -20; x <= W + 20 + (light ? 18 : 0); x += light ? 36 : 18) {
          var u = x / W;
          var y = baseY + Math.sin(u * 5.2 + t * (0.5 + b * 0.12) + l * 0.32) * amp * (0.6 + l * 0.12) +
            Math.sin(u * 13 - t * 0.8 + b) * amp * (0.14 + mHigh * 0.22);
          if (x === -20) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
      }
    }
    g.globalAlpha = 1;
    for (var i = 0; i < (still ? 0 : light ? 4 : cats.length); i++) {
      var p = cats[i];
      p.y -= (p.vy + kick * 0.45) * step;
      p.x += Math.sin(t * 0.35 + p.sway) * 0.0035 * step * 10;
      p.r += (p.vr + kick * 1.6) * step;
      if (p.y < -0.1) { p.y = 1.1; p.x = Math.random(); }
      if (p.y > 1.1) { p.y = -0.1; p.x = Math.random(); }
      drawCat(p, Math.sin(t * 3 + i) * lvl * 8);
    }
    readHoles(now, light ? 500 : 250);
    for (var h = 0; h < holes.length; h++) { var r = holes[h]; g.clearRect(r.left - 6, r.top - 6, r.width + 12, r.height + 12); }
  }
  requestAnimationFrame(frame);
})();
