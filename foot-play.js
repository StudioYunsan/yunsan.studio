/* Yunsan Studio — "Make the cut", the little game in the footer (2026-11-16).
   Yunsan wanted the footer to be more interactive. A playhead sweeps a tiny timeline; hit Cut while it is on the
   gold beat. Each clean cut makes the beat smaller and the playhead faster; one miss ends the run.
   Light on purpose: nothing runs until the visitor presses Play, the loop is one transform per frame, and it pauses
   whenever the footer is off screen or the tab is hidden. Sounds go through YS.sfx, so they follow the sound choice. */
(function () {
  'use strict';
  var box = document.querySelector('[data-foot-play]');
  if (!box) return;
  var track = box.querySelector('[data-fp-track]'), head = box.querySelector('[data-fp-head]'), zone = box.querySelector('[data-fp-zone]');
  var btn = box.querySelector('[data-fp-btn]'), say = box.querySelector('[data-fp-say]'), cta = box.querySelector('[data-fp-cta]');
  var scoreEl = box.querySelector('[data-fp-score]'), bestEl = box.querySelector('[data-fp-best]');
  var YS = window.YS || {};
  function sfx(n) { try { if (YS.sfx) YS.sfx(n); } catch (e) {} }

  var HIT = ['Clean cut!', 'Butter.', 'On the beat.', 'Chef’s kiss.', 'Smooth.', 'That’s the one.', 'Frame perfect.', 'Ooh, crispy.'];
  var MISS = ['Jump cut! Oops.', 'Off beat. The client noticed.', 'That’s a blooper.', 'Missed it by a frame.'];
  var KEY = 'ys-cut-best';
  var best = 0;
  try { best = parseInt(localStorage.getItem(KEY), 10) || 0; } catch (e) {}
  bestEl.textContent = best;

  var state = 'idle', p = 0, dir = 1, speed = 0.42, z0 = 0.4, zw = 0.16, score = 0, last = 0, raf = 0, w = 0, seen = true;
  function measure() { w = track.clientWidth; }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function placeZone() {
    var x;
    do { x = 0.06 + Math.random() * (0.88 - zw); } while (Math.abs(x + zw / 2 - p) < 0.18);   // never right under the playhead
    z0 = x;
    zone.style.left = (z0 * 100).toFixed(2) + '%';
    zone.style.width = (zw * 100).toFixed(2) + '%';
  }
  function draw() { head.style.transform = 'translateX(' + (p * w).toFixed(1) + 'px)'; }
  function line(html) { say.innerHTML = html; box.classList.remove('pop'); void say.offsetWidth; box.classList.add('pop'); }

  function frame(t) {
    raf = 0;
    if (state !== 'run' || !seen || document.hidden) { last = 0; return; }
    var dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
    last = t;
    p += dir * speed * dt;
    if (p >= 1) { p = 1; dir = -1; } else if (p <= 0) { p = 0; dir = 1; }   // ping-pong, like scrubbing
    draw();
    raf = requestAnimationFrame(frame);
  }
  function loop() { if (!raf && state === 'run' && seen) { last = 0; raf = requestAnimationFrame(frame); } }

  function start() {
    measure();
    score = 0; speed = 0.42; zw = 0.16; p = 0; dir = 1;
    scoreEl.textContent = '0';
    placeZone();
    state = 'run';
    box.classList.add('on'); box.classList.remove('over', 'win');
    cta.hidden = true;
    btn.innerHTML = '&#9986; Cut';
    line('Go! Cut on the <b>gold</b>.');
    sfx('tick');
    loop();
  }
  function scar() {   // a little cut mark where the blade landed
    var s = document.createElement('span');
    s.className = 'fp-scar';
    s.style.left = (p * 100).toFixed(2) + '%';
    track.appendChild(s);
    setTimeout(function () { s.remove(); }, 900);
  }
  function cut() {
    if (state !== 'run') { start(); return; }
    scar();
    if (p >= z0 && p <= z0 + zw) {
      score++;
      scoreEl.textContent = score;
      zw = Math.max(0.045, zw * 0.88);
      speed = Math.min(1.5, speed * 1.09);
      placeZone();
      box.classList.remove('hit'); void box.offsetWidth; box.classList.add('hit');
      sfx(score % 5 === 0 ? 'coin' : 'tick');
      if (score === 5) line('Five clean cuts. You could edit for us.');
      else if (score === 10) line('Ten! Okay, you’re one of us.');
      else line(pick(HIT) + ' <b>' + score + '</b>');
      return;
    }
    end();
  }
  function end() {
    state = 'over';
    box.classList.remove('on'); box.classList.add('over');
    sfx('oops');
    var record = score > best;
    if (record) { best = score; bestEl.textContent = best; try { localStorage.setItem(KEY, String(best)); } catch (e) {} }
    var msg = pick(MISS) + ' You made <b>' + score + '</b> clean cut' + (score === 1 ? '' : 's') + '.';
    if (record && score > 0) msg += ' New best!';
    line(msg);
    if (score >= 5) { box.classList.add('win'); cta.hidden = false; }
    btn.innerHTML = '&#8635; Again';
  }

  btn.addEventListener('click', cut);
  track.addEventListener('pointerdown', function (e) { e.preventDefault(); cut(); });
  document.addEventListener('keydown', function (e) {
    if (state !== 'run' || (e.key !== ' ' && e.code !== 'Space') || e.repeat) return;
    if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
    if (e.target === btn) return;   // the button's own click already cuts
    e.preventDefault();
    cut();
  });
  window.addEventListener('resize', function () { measure(); draw(); }, { passive: true });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { seen = en[0].isIntersecting; if (seen) loop(); }).observe(box);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) loop(); });
})();
