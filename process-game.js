/* Yunsan Studio — "Brief to final cut", the playable version.
   Six tiny levels, one per step of working with us. Each is a single tap, pick, hold or mash, so
   a run takes 10–20 seconds. The clock runs from Start to the final render; the best time is kept
   in this browser. Finishing a run completes the "process" quest and offers the real brief.

   Levels live in LEVELS below: each builds its little scene into the play area and calls done()
   when the visitor has finished it. */
(function () {
  'use strict';
  var YS = window.YS = window.YS || {};
  var game = document.getElementById('pgame');
  if (!game) return;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var play = game.querySelector('.pg-play'), map = game.querySelectorAll('.pg-map li');
  var lvlEl = game.querySelector('.pg-lvl'), timeEl = game.querySelector('.pg-time'), bestEl = game.querySelector('.pg-best');
  var bar = game.querySelector('.pg-bar i');
  var vibe = null, t0 = 0, raf = 0, at = -1, hintT = 0, running = false;

  function sfx(n) { if (YS.sfx) YS.sfx(n); }
  // Coach Panda (the Blender panda, drawn by cat3d.js) bounces and cheers at each level
  var coachCv = document.querySelector('.pg-coach canvas'), coachSay = document.querySelector('.pg-coach .pg-say');
  var coachLive = coachCv && window.YunsanCat ? window.YunsanCat.mount(coachCv, { mascot: coachCv.getAttribute('data-mascot') || 'panda' }) : null;
  var CHEER = ['Say hi!', 'Pick a vibe, quick!', 'Hold it… hold it…', 'Grab a free day!', 'Snip the dead air!', 'Mash it! Render!', 'Shipped! Nice cut.'];
  function coach(i) {
    document.dispatchEvent(new CustomEvent('ys:pg', { detail: { level: i } }));
    if (coachLive) coachLive.poke();
    if (coachSay) { coachSay.textContent = CHEER[Math.min(i, CHEER.length - 1)]; coachSay.classList.remove('pop'); void coachSay.offsetWidth; coachSay.classList.add('pop'); }
  }
  function quest(id) { document.dispatchEvent(new CustomEvent('ys:quest', { detail: id })); }
  function fmt(ms) { var s = ms / 1000; return Math.floor(s / 60) + ':' + (s % 60).toFixed(1).padStart(4, '0'); }
  function best() { try { return Number(localStorage.getItem('ys-pg-best')) || 0; } catch (e) { return 0; } }
  function showBest() { var b = best(); bestEl.textContent = b ? 'Best ' + fmt(b) : ''; }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function tick() { if (!running) return; timeEl.textContent = fmt(performance.now() - t0); raf = requestAnimationFrame(tick); }

  // the visitor is stuck: point at the thing to press
  function hint(target) {
    clearTimeout(hintT);
    hintT = setTimeout(function () { if (target && target.isConnected) target.classList.add('pg-hint'); }, 3500);
  }
  function burst(x, y, emoji) {
    if (reduced) return;
    var b = el('div', 'pg-burst');
    b.style.left = x + 'px'; b.style.top = y + 'px';
    for (var i = 0; i < 10; i++) {
      var a = Math.random() * 6.283, d = 40 + Math.random() * 70;
      var s = el('i', '', i % 3 === 0 && emoji ? emoji : '');
      s.style.cssText = '--x:' + Math.round(Math.cos(a) * d) + 'px;--y:' + Math.round(Math.sin(a) * d) + 'px';
      b.appendChild(s);
    }
    play.appendChild(b);
    setTimeout(function () { b.remove(); }, 900);
  }
  function burstAt(node, emoji) {
    sfx('pop');
    var r = node.getBoundingClientRect(), p = play.getBoundingClientRect();
    burst(r.left - p.left + r.width / 2, r.top - p.top + r.height / 2, emoji);
  }

  var LEVELS = [
    { name: 'Hello', task: 'Tap to say hi', build: function (done) {
      var chat = el('div', 'pg-chat');
      var btn = el('button', 'pg-bubble you', 'Hey 👋 I need edits for my channel <b class="mono">Send ➤</b>');
      btn.type = 'button';
      chat.appendChild(btn);
      play.appendChild(chat);
      btn.addEventListener('click', function () {
        btn.disabled = true; btn.classList.add('sent'); btn.querySelector('b').remove();
        sfx('tick');
        var typing = el('div', 'pg-typing', '<i></i><i></i><i></i>');
        chat.appendChild(typing);
        setTimeout(function () {
          typing.replaceWith(el('div', 'pg-bubble us', '<span class="pg-av"><svg viewBox="0 0 64 64"><use href="#ys-cat"/></svg></span>Let’s go! Quick call? ✨'));
          setTimeout(done, 450);
        }, reduced ? 100 : 450);
      });
      hint(btn);
      return btn;
    } },
    { name: 'Kickoff', task: 'Pick your vibe', build: function (done) {
      var row = el('div', 'pg-chips');
      [['⚡', 'Fast & meme-y'], ['🎬', 'Cinematic'], ['🌿', 'Clean & calm']].forEach(function (c) {
        var b = el('button', 'pg-chip', '<i>' + c[0] + '</i>' + c[1]);
        b.type = 'button';
        b.addEventListener('click', function () {
          vibe = c[1];
          Array.prototype.forEach.call(row.children, function (x) { x.disabled = true; x.classList.toggle('picked', x === b); });
          sfx('tick'); burstAt(b, c[0]);
          setTimeout(done, 350);
        });
        row.appendChild(b);
      });
      play.appendChild(row);
      hint(row);
      return row.firstChild;
    } },
    { name: 'Proposal', task: 'Hold to sign', build: function (done) {
      var doc = el('div', 'pg-doc',
        '<p class="mono">Proposal</p><ul><li><b>Style</b>' + (vibe || 'Your call') + '</li><li><b>Reviews</b>2 rounds</li><li><b>Price</b>Fixed</li></ul>');
      var sign = el('button', 'pg-hold', '<span>Hold to sign</span><i></i>');
      sign.type = 'button';
      doc.appendChild(sign);
      play.appendChild(doc);
      var held = 0, start = 0, f = 0, HOLD = reduced ? 300 : 650, signed = false;
      function step(now) {
        held = Math.min(1, (now - start) / HOLD);
        sign.style.setProperty('--h', held.toFixed(3));
        if (held >= 1) { finish(); return; }
        f = requestAnimationFrame(step);
      }
      function down(e) { if (signed) return; if (e) e.preventDefault(); start = performance.now(); cancelAnimationFrame(f); f = requestAnimationFrame(step); sign.classList.add('holding'); }
      function up() { if (signed) return; cancelAnimationFrame(f); sign.classList.remove('holding'); sign.style.setProperty('--h', 0); }
      function finish() {
        signed = true; sign.classList.remove('holding'); sign.classList.add('ok'); sign.querySelector('span').textContent = 'Signed ✓';
        doc.appendChild(el('span', 'pg-stamp mono', 'Accepted'));
        sfx('tick'); burstAt(sign, '✍️');
        setTimeout(done, 450);
      }
      sign.addEventListener('pointerdown', down);
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { sign.addEventListener(ev, up); });
      sign.addEventListener('keydown', function (e) { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) down(e); });
      sign.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Enter') up(); });
      sign.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      hint(sign);
      return sign;
    } },
    { name: 'Book', task: 'Grab a free slot', build: function (done) {
      var cal = el('div', 'pg-cal mono');
      var taken = [1, 4];
      ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].forEach(function (d, i) {
        var b = el('button', 'pg-day' + (taken.indexOf(i) > -1 ? ' taken' : ''), '<small>' + d + '</small><b>' + (taken.indexOf(i) > -1 ? 'Full' : 'Free') + '</b>');
        b.type = 'button';
        if (taken.indexOf(i) > -1) { b.disabled = true; b.setAttribute('aria-label', d + ', full'); }
        else b.addEventListener('click', function () {
          Array.prototype.forEach.call(cal.children, function (x) { x.disabled = true; });
          b.classList.add('picked'); b.querySelector('b').textContent = 'Yours ✓';
          sfx('tick'); burstAt(b, '📅');
          setTimeout(done, 400);
        });
        cal.appendChild(b);
      });
      play.appendChild(cal);
      hint(cal.querySelector('.pg-day:not(.taken)'));
      return cal.querySelector('.pg-day:not(.taken)');
    } },
    { name: 'Edit', task: 'Cut the 3 dead-air clips', build: function (done) {
      var tl = el('div', 'pg-tl');
      var segs = [0, 1, 0, 0, 1, 0, 1, 0];   // 1 = dead air
      var left = 3, count = el('span', 'pg-count mono', '0 / 3');
      segs.forEach(function (dead, i) {
        var s = el(dead ? 'button' : 'i', 'pg-seg' + (dead ? ' dead' : ''), dead ? '<span class="mono">dead air</span>' : '');
        s.style.setProperty('--k', i);
        if (dead) {
          s.type = 'button'; s.setAttribute('aria-label', 'Cut dead air');
          s.addEventListener('click', function () {
            if (s.classList.contains('cut')) return;
            s.classList.add('cut'); left--; count.textContent = (3 - left) + ' / 3';
            sfx('tick'); burstAt(s, '✂️');
            if (!left) { tl.classList.add('clean'); setTimeout(done, 450); }
          });
        }
        tl.appendChild(s);
      });
      tl.appendChild(el('b', 'pg-head'));
      play.appendChild(tl);
      play.appendChild(count);
      hint(tl.querySelector('.dead'));
      return tl.querySelector('.dead');
    } },
    { name: 'Final cut', task: 'Mash to render!', build: function (done) {
      var wrap = el('div', 'pg-render');
      var btn = el('button', 'pg-mash', '<span>Render</span><i class="mono">0%</i>');
      btn.type = 'button';
      var pr = el('div', 'pg-rbar', '<i></i>');
      wrap.appendChild(pr); wrap.appendChild(btn);
      play.appendChild(wrap);
      var p = 0, fin = false, auto = setInterval(function () { bump(2); }, 120);   // it renders on its own too, mashing just helps
      function bump(n) {
        if (fin) return;
        p = Math.min(100, p + n);
        pr.style.setProperty('--r', p + '%');
        btn.querySelector('i').textContent = Math.round(p) + '%';
        if (p >= 100) { fin = true; clearInterval(auto); sfx('chime'); burstAt(btn, '🎉'); setTimeout(done, 300); }
      }
      btn.addEventListener('click', function () { bump(9); sfx('tick'); btn.classList.remove('bop'); void btn.offsetWidth; btn.classList.add('bop'); });
      return btn;
    } }
  ];

  function setMap(i) {
    Array.prototype.forEach.call(map, function (li, k) {
      li.classList.toggle('done', k < i);
      li.classList.toggle('on', k === i);
    });
    bar.style.setProperty('--p', (Math.max(0, i) / LEVELS.length * 100).toFixed(1) + '%');
  }
  function level(i) {
    clearTimeout(hintT);
    at = i;
    play.innerHTML = '';
    setMap(i);
    if (i >= LEVELS.length) { finish(); return; }
    coach(i);
    var L = LEVELS[i];
    lvlEl.textContent = 'Level ' + (i + 1) + ' / ' + LEVELS.length + ' · ' + L.name;
    var task = el('p', 'pg-task', L.task);
    play.appendChild(task);
    var first = L.build(function () { if (at === i && running) { sfx('whoosh'); level(i + 1); } });
    play.classList.remove('in'); void play.offsetWidth; play.classList.add('in');
    if (first && first.focus && game.contains(document.activeElement)) first.focus({ preventScroll: true });
  }
  function start() {
    vibe = null; running = true; t0 = performance.now();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
    game.classList.add('playing'); game.classList.remove('won');
    level(0);
  }
  function finish() {
    running = false; cancelAnimationFrame(raf);
    var ms = performance.now() - t0, prev = best(), record = !prev || ms < prev;
    if (record) { try { localStorage.setItem('ys-pg-best', String(Math.round(ms))); } catch (e) {} }
    timeEl.textContent = fmt(ms); showBest();
    game.classList.remove('playing'); game.classList.add('won');
    lvlEl.textContent = 'Shipped 🎉';
    coach(LEVELS.length);
    var rank = ms < 9000 ? 'Speedrunner' : ms < 16000 ? 'Pro editor' : 'Steady hands';
    var card = el('div', 'pg-win',
      '<p class="mono pg-rank">' + rank + (record && prev ? ' · new best!' : '') + '</p>' +
      '<h3>Brief to final cut in <em>' + fmt(ms) + '</em></h3>' +
      '<p class="pg-real">The real one takes a little longer, and you keep doing the fun parts.</p>' +
      '<div class="pg-acts"><a class="send" href="#contact" data-goto-contact="">Start a real one <span class="arrow" aria-hidden="true">→</span></a>' +
      '<button type="button" class="pg-again mono">Play again ↻</button></div>');
    play.innerHTML = '';
    play.appendChild(card);
    if (!reduced) for (var k = 0; k < 3; k++) setTimeout(function () { burst(play.clientWidth * (0.2 + Math.random() * 0.6), play.clientHeight * (0.25 + Math.random() * 0.3), '🎉'); }, k * 180);
    card.querySelector('.pg-again').addEventListener('click', start);
    quest('process');
  }
  function intro() {
    running = false; cancelAnimationFrame(raf);
    game.classList.remove('playing', 'won');
    setMap(-1);
    lvlEl.textContent = 'P1 · Speedrun';
    timeEl.textContent = '0:00.0';
    showBest();
    play.innerHTML = '';
    var card = el('div', 'pg-intro',
      '<p class="mono"><span class="game-chip">Mini game</span>1 player · 6 levels · 1 tap each</p>' +
      '<h3>Ship a video in <em>20 seconds.</em></h3>' +
      '<button type="button" class="pg-start"><span class="pg-go" aria-hidden="true">▶</span>Press start</button>' +
      '<p class="pg-blink mono" aria-hidden="true">Insert coin · free play</p>');
    play.appendChild(card);
    card.querySelector('.pg-start').addEventListener('click', function () { sfx('tick'); start(); });
  }
  // tapping the level map starts a run too
  Array.prototype.forEach.call(map, function (li) {
    li.addEventListener('click', function () { if (!running) start(); });
  });
  intro();
})();
