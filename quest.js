/* Yunsan Studio — brief helpers and the idea machine.
   "Want one like this?" prefills the brief and brings it into focus; the idea machine (a three-reel slot on the blog's
   games page) turns a spin into a started brief, carried over to the home page when it's spun on the blog.
   (This file used to run the studio tour: a badge, a checklist panel, XP toasts and "Tour complete" confetti.
   It was removed on 2026-11-14 as too gimmicky. Other scripts still fire 'ys:quest' events; nothing listens.) */
(function () {
  'use strict';
  var YS = window.YS = window.YS || {};
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // the tour's saved progress is no longer used
  try { localStorage.removeItem('ys-quest'); sessionStorage.removeItem('ys-nudged'); } catch (e) {}

  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target;
    if (!t) return;
    var go = t.closest('[data-goto-contact]');
    if (go) prefill(go.getAttribute('data-goto-contact'), go.getAttribute('data-project'));
    if (go || t.closest('[data-path="brief"]')) focusBrief();
  });

  /* ---------- "Want one like this?" → the brief, already started ---------- */
  var form = document.getElementById('brief');
  function prefill(type, project) {
    if (!form) return;
    var sel = form.querySelector('#f-type');
    if (sel && type && sel.querySelector('option[value="' + type + '"]')) sel.value = type;
    var msg = form.querySelector('#f-message');
    if (msg && project && !msg.value.trim()) msg.value = 'Hi Yunsan Studio! I’d love an edit like “' + project + '”. ';
    form.dispatchEvent(new Event('input'));
  }
  function focusBrief() {
    if (!form) return;
    setTimeout(function () {
      var f = form.querySelector('#f-name');
      if (f && !f.value) f.focus({ preventScroll: true });
      form.classList.remove('glow'); void form.offsetWidth; form.classList.add('glow');
    }, reduced ? 50 : 1400);
  }

  /* ---------- the idea machine: a three-reel slot that turns into a started brief ---------- */
  var spin = document.getElementById('spin');
  if (spin) {
    var REELS = {
      vibe: ['Hype', 'Cinematic', 'Cozy & funny', 'Dark & moody', 'Retro arcade', 'Clean & premium', 'Chaotic', 'Dreamy'],
      format: [['gaming', 'Gaming highlight'], ['documentary', 'Mini documentary'], ['shorts', 'Shorts series'], ['animation', '2D explainer'], ['3d', '3D product spin'], ['gaming', 'Let’s Play episode'], ['other', 'Music video'], ['shorts', 'Reels pack']],
      length: ['30 seconds', '60 seconds', '3 minutes', '8 minutes', '12 minutes', '20 minutes', 'a 5-part series']
    };
    var cols = Array.prototype.slice.call(spin.querySelectorAll('.spin-col'));
    var go = spin.querySelector('.spin-go'), use = spin.querySelector('.spin-use');
    var pick = { vibe: 'Hype', format: REELS.format[0], length: '60 seconds' }, busy = false;
    // it's a game: Fox hosts, every pull is rated out of three stars, three stars is a jackpot
    var buddyCv = spin.querySelector('.spin-buddy'), sayEl = spin.querySelector('.spin-say span');
    var buddy = buddyCv && window.YunsanCat ? window.YunsanCat.mount(buddyCv, { mascot: buddyCv.getAttribute('data-mascot') || 'fox' }) : null;
    var nEl = spin.querySelector('.ss-n'), jEl = spin.querySelector('.ss-j'), starEl = spin.querySelector('.ss-stars');
    var spins = 0, jackpots = 0;
    var LINES = {
      pull: ['Here we go…', 'Reels are rolling!', 'Come on, big idea…', 'Spinning!'],
      1: ['Hmm. Bold. Spin again?', 'A cult classic, maybe.', 'Weird. We could make it work.'],
      2: ['Ooh, that could pop.', 'Nice combo! Brief it?', 'I would watch that.'],
      3: ['JACKPOT! That’s a banger.', 'Three stars! Send it to us now.', 'JACKPOT! The algorithm will love this.']
    };
    function say(t) { if (!sayEl) return; sayEl.textContent = t; sayEl.parentNode.classList.remove('pop'); void sayEl.parentNode.offsetWidth; sayEl.parentNode.classList.add('pop'); }
    function any(a) { return a[Math.floor(Math.random() * a.length)]; }
    function label(k, v) { return k === 'format' ? v[1] : v; }
    function rand(list, not) { var v; do { v = list[Math.floor(Math.random() * list.length)]; } while (list.length > 1 && v === not); return v; }
    go.addEventListener('click', function () {
      if (busy) return;
      busy = true;
      spin.classList.remove('jackpot');
      spin.classList.add('spinning');
      spins++; if (nEl) nEl.textContent = spins;
      if (starEl) starEl.textContent = '☆☆☆';
      if (buddy) buddy.poke();
      say(any(LINES.pull));
      go.classList.remove('pulled'); void go.offsetWidth; go.classList.add('pulled');
      var left = cols.length;
      cols.forEach(function (col, i) {
        var k = col.getAttribute('data-col'), val = col.querySelector('.spin-val');
        var final = rand(REELS[k], pick[k]);
        var stopAt = performance.now() + (reduced ? 0 : 650 + i * 380), gap = 50;
        col.classList.add('rolling');
        (function roll() {
          if (performance.now() < stopAt) {
            val.textContent = label(k, rand(REELS[k]));
            if (YS.sfx) YS.sfx('tick');
            gap *= 1.07;
            setTimeout(roll, gap);
            return;
          }
          pick[k] = final;
          val.textContent = label(k, final);
          col.classList.remove('rolling');
          col.classList.remove('landed'); void col.offsetWidth; col.classList.add('landed');
          if (YS.sfx) YS.sfx('land');
          if (--left === 0) {
            busy = false;
            spin.classList.remove('spinning');
            go.lastChild.textContent = 'Spin again';
            use.hidden = false;
            var stars = Math.random() < 0.22 ? 3 : Math.random() < 0.6 ? 2 : 1;
            if (starEl) starEl.textContent = '★★★'.slice(0, stars) + '☆☆☆'.slice(stars);
            if (stars === 3) { jackpots++; if (jEl) jEl.textContent = jackpots; spin.classList.add('jackpot'); if (YS.sfx) { YS.sfx('chime'); YS.sfx('coin'); } }
            if (buddy) buddy.poke();
            say(any(LINES[stars]));
          }
        })();
      });
    });
    use.addEventListener('click', function () {
      var line = 'Idea from the machine: a ' + pick.vibe.toLowerCase() + ' ' + pick.format[1].charAt(0).toLowerCase() + pick.format[1].slice(1) + ', ' + pick.length + '. ';
      // on the blog there's no brief: the link opens the home page's, and the idea goes along
      if (!form) { try { sessionStorage.setItem('ys-idea', JSON.stringify({ type: pick.format[0], line: line })); } catch (e) {} return; }
      briefIdea(pick.format[0], line);
    });
  }
  function briefIdea(type, line) {
    var sel = form.querySelector('#f-type');
    if (sel && sel.querySelector('option[value="' + type + '"]')) sel.value = type;
    var msg = form.querySelector('#f-message');
    if (msg) msg.value = msg.value.trim() && msg.value.indexOf('Idea from the machine:') !== 0 ? msg.value : line;
    form.dispatchEvent(new Event('input'));
    focusBrief();
  }
  // an idea spun on the blog arrives with the visitor
  if (form) {
    try {
      var carried = JSON.parse(sessionStorage.getItem('ys-idea') || 'null');
      sessionStorage.removeItem('ys-idea');
      if (carried && carried.line) briefIdea(carried.type, carried.line);
    } catch (e) {}
  }

})();
