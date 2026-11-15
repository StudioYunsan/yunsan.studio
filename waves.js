/* Yunsan Studio — music waves: three ribbons of thin lines, like a waveform drawn in light, that ripple
   across the page and swell with the beat of the music. (Brought back on their own, light this time:
   the floating crew that used to share their canvas stays gone.)
   Kept cheap on purpose:
   - one fixed canvas, drawn at half resolution and scaled up by the browser (soft lines, a quarter of the pixels);
   - no blend modes: plain faint strokes over the page, never over a video, a thumbnail, the Raw to final slider or the last screen's words;
   - 30 fps with the music on, a slow 10 fps drift with it off, nothing while the tab is hidden or a popup is open;
   - light mode (slow computers, software graphics): one line per ribbon, 15 fps, 6 fps with the music off;
   - reduced motion (the system setting): drawn once as a still picture, and again only when the colours change. */
(function () {
  'use strict';
  var YS = window.YS = window.YS || {};
  var root = document.documentElement;
  if (!document.querySelector('main[data-tiles]')) return;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function lite() { return root.classList.contains('lite'); }

  var cv = document.createElement('canvas');
  cv.className = 'waves';
  cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  var g = null;
  try { g = cv.getContext('2d', { alpha: true }); } catch (e) {}
  if (!g) { cv.remove(); return; }
  var RES = 0.5;       // half resolution: thin faint lines look the same, at a quarter of the pixels
  var W = 0, H = 0;
  function size() {
    W = innerWidth; H = innerHeight;
    cv.width = Math.max(1, Math.round(W * RES)); cv.height = Math.max(1, Math.round(H * RES));
    g.setTransform(RES, 0, 0, RES, 0, 0);
    g.lineJoin = 'round';
    dirty = true;
  }
  var dirty = true;
  size();
  addEventListener('resize', size);

  /* colours: the section's accent plus its two extra hues */
  var col = ['#f0a53a', '#e8773a', '#f2c35c'];
  function readColours() {
    var sec = (YS.sections && YS.currentIndex) ? YS.sections[YS.currentIndex()] : null;
    var cs = getComputedStyle(sec || root), rs = getComputedStyle(root);
    col = [rs.getPropertyValue('--accent').trim() || col[0], cs.getPropertyValue('--hue-1').trim() || col[1], cs.getPropertyValue('--hue-2').trim() || col[2]];
    dirty = true;
  }
  var kick = 0, swell = 0, mBass = 0, mMid = 0, mHigh = 0;
  // beat tracking, measured against the music's own recent loudness so it reads the same at any volume
  var bPeak = 0.02, mPeak = 0.02, hPeak = 0.02, bSlow = 0, onset = 0, lastOn = 0;
  document.addEventListener('ys:tile', function (e) {
    readColours();
    if (!still && e.detail && e.detail.changed) { kick = e.detail.dir || 1; swell = 1; }
  });
  document.addEventListener('ys:theme', readColours);
  setTimeout(readColours, 300);

  /* places the waves stay off: videos, the slider, and the words on the last screen */
  // every video and thumbnail stays clean: the lines are cut out around them, never drawn across
  var KEEP_OFF = '.reel-media, .compare, .stage, .lb-stage, .ch-screen, .ch-wall, .hr-slot, .wt-th, .wt-sth, .wt-slide, .pt-img, .wk-guest, iframe' +
    ', #contact .cx > *, #contact .paybox, .site-footer';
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
    var dt = Math.min(0.1, (now - last) / 1000); last = now;
    acc += dt * 1000;
    if (document.hidden || root.classList.contains('modal-open')) {
      if (!blank) { g.clearRect(0, 0, W, H); blank = true; }
      return;
    }
    var light = lite();
    var bands = !still && YS.audioBands ? YS.audioBands() : null;
    var fps = still ? 4 : bands ? (light ? 15 : 30) : (light ? 6 : 10);
    if (acc < 1000 / fps) return;
    var step = still ? 0 : Math.min(0.25, acc / 1000); acc = 0;
    readHoles(now, light ? 600 : 300);
    if (still && !dirty && !blank) return;
    blank = false; dirty = false;
    t += step;
    kick *= Math.pow(0.12, step); swell *= Math.pow(0.25, step);
    // in time with the music: bass lifts the waves, mids push them along, highs add ripple, and each beat pulses
    var k = 1 - Math.pow(0.02, step), nb = 0, nm = 0, nh = 0;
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

    var amp = H * (0.018 + mBass * 0.018 + pulse * 0.045 + swell * 0.025);   // a narrow band: the swing stays small
    var dx = light ? 48 : 28;
    for (var b = 0; b < 3; b++) {
      var baseY = H * (0.22 + b * 0.3) + Math.sin(t * 0.13 + b * 2) * H * 0.04 - kick * H * 0.05 - pulse * H * 0.01 * (b - 1);
      g.strokeStyle = col[b];
      for (var l = light ? 2 : 0; l < (light ? 3 : 5); l++) {
        g.globalAlpha = Math.min(0.6, 0.12 + (l === 2 ? 0.14 : 0) + pulse * (l === 2 ? 0.25 : 0.1));
        g.lineWidth = (l === 2 ? 2.4 + pulse * 1.6 : 1.6 + pulse * 0.5);
        g.beginPath();
        for (var x = -dx; x <= W + dx; x += dx) {
          var u = x / W;
          var y = baseY + Math.sin(u * 5.2 + t * (0.5 + b * 0.12) + l * 0.2) * amp * (0.7 + l * 0.07) +
            Math.sin(u * 13 - t * 0.8 + b) * amp * (0.14 + mHigh * 0.22);
          if (x === -dx) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
      }
    }
    g.globalAlpha = 1;
    for (var h = 0; h < holes.length; h++) { var r = holes[h]; g.clearRect(r.left - 6, r.top - 6, r.width + 12, r.height + 12); }
  }
  requestAnimationFrame(frame);
})();
