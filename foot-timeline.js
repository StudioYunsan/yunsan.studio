/* Yunsan Studio — the footer's socials timeline (2026-11-16).
   The studio socials are clips on one video track. A red playhead snaps to the clip you point at (or tab to) and
   its timecode tag reads where that clip starts; the bar above names the clip. When the footer first comes into
   view, the playhead sweeps the track once and parks on Instagram. No loops: one transform per change. */
(function () {
  'use strict';
  // the end card's title renders in with a playhead wipe. Chrome/Edge tie it to the scroll in CSS; other browsers
  // get the same wipe once, on a timer, when the title comes into view.
  var fin = document.querySelector('.fin-title');
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (fin && !still && !(window.CSS && CSS.supports && CSS.supports('animation-timeline: view()')) && 'IntersectionObserver' in window) {
    fin.classList.add('fin-wait');
    var fo = new IntersectionObserver(function (en) {
      if (!en[0].isIntersecting) return;
      fo.disconnect();
      fin.classList.add('fin-play');
    }, { threshold: 0.6 });
    fo.observe(fin);
  }
  var box = document.querySelector('[data-foot-tl]');
  if (!box) return;
  var track = box.querySelector('.tl-track'), ph = box.querySelector('[data-tl-ph]');
  var tc = box.querySelector('[data-tl-tc]'), now = box.querySelector('[data-tl-now]');
  var clips = Array.prototype.slice.call(track.querySelectorAll('.clip'));
  if (!clips.length || !ph) return;
  var FPS = 24, LEN = 30;   // the sequence is 30 seconds long; each clip starts where its share of the track starts
  var total = 0, starts = clips.map(function (c) { var s = total; total += parseFloat(c.style.getPropertyValue('--w')) || 1; return s; });
  function stamp(sec) {
    var f = Math.round(sec * FPS), ff = f % FPS, s = Math.floor(f / FPS);
    function two(n) { return (n < 10 ? '0' : '') + n; }
    return '00:' + two(Math.floor(s / 60)) + ':' + two(s % 60) + ':' + two(ff);
  }
  var cur = clips[0];
  function go(c) {
    cur = c;
    var i = clips.indexOf(c);
    ph.style.setProperty('--x', c.offsetLeft + 'px');
    ph.style.setProperty('--y', (c.offsetTop - 8) + 'px');
    ph.style.height = (c.offsetHeight + 16) + 'px';
    tc.textContent = stamp(starts[i] / total * LEN);
    var name = c.querySelector('b'), sub = c.querySelector('small');
    if (now) now.textContent = (name ? name.textContent : '') + (sub ? ' · ' + sub.textContent : '');
  }
  clips.forEach(function (c) {
    c.addEventListener('pointerenter', function () { go(c); });
    c.addEventListener('focus', function () { go(c); });
  });
  window.addEventListener('resize', function () { go(cur); }, { passive: true });
  go(cur);

  // one sweep across the track when the footer first shows up
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !('IntersectionObserver' in window)) return;
  var io = new IntersectionObserver(function (en) {
    if (!en[0].isIntersecting) return;
    io.disconnect();
    box.classList.add('sweeping');
    var i = 0;
    (function step() {
      clips.forEach(function (c) { c.classList.remove('lit'); });
      if (i < clips.length) { clips[i].classList.add('lit'); go(clips[i]); i++; setTimeout(step, 170); return; }
      box.classList.remove('sweeping');
      go(clips[0]);
    })();
  }, { threshold: 0.6 });
  io.observe(box);
})();
