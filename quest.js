/* Yunsan Studio — the studio tour: a light game that walks visitors toward saying hi.
   Watching a project, opening a breakdown, dragging Raw to final, spinning the idea machine and meeting the team each tick
   a box; the last level is reaching out (brief, email or Instagram DM). Progress is remembered per
   visitor. Other scripts report progress with: document.dispatchEvent(new CustomEvent('ys:quest', { detail: id }))
   Also here: "Want one like this?" prefills the brief, and the brief shows how close it is to ready. */
(function () {
  'use strict';
  var YS = window.YS = window.YS || {};
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var esc = YS.escape || function (s) { return String(s); };
  var IG = 'https://ig.me/m/Yunsan_Studio';
  var MAIL = 'mailto:studio.yunsan@gmail.com?subject=Hello%20Yunsan';

  var QUESTS = [
    { id: 'watch', label: 'Watch one of our edits', xp: 20 },
    { id: 'breakdown', label: 'Open an edit breakdown', xp: 20 },
    { id: 'slider', label: 'Drag the Raw to final slider', xp: 20 },
    { id: 'spin', label: 'Spin up a video idea', xp: 20, href: './blog#games' },   // the games live on the blog
    { id: 'process', label: 'Speedrun brief to final cut', xp: 20, href: './blog#games' },
    { id: 'team', label: 'Meet the studio', xp: 20 },
    { id: 'hello', label: 'Say hi', xp: 100, boss: true }
  ];
  var byId = {};
  QUESTS.forEach(function (q) { byId[q.id] = q; });

  var state = { done: {} };
  try { state = JSON.parse(localStorage.getItem('ys-quest')) || state; } catch (e) {}
  if (!state.done) state.done = {};
  function save() { try { localStorage.setItem('ys-quest', JSON.stringify(state)); } catch (e) {} }
  function count(explore) { return QUESTS.filter(function (q) { return state.done[q.id] && (!explore || !q.boss); }).length; }
  function xp() { return QUESTS.reduce(function (n, q) { return n + (state.done[q.id] ? q.xp : 0); }, 0); }

  /* ---------- HUD + panel ---------- */
  var hud = null, panel = null;
  function buildHud() {
    hud = document.createElement('button');
    hud.type = 'button';
    hud.className = 'qhud mono';
    hud.setAttribute('aria-expanded', 'false');
    hud.setAttribute('aria-controls', 'qpanel');
    panel = document.createElement('div');
    panel.className = 'qpanel';
    panel.id = 'qpanel';
    panel.hidden = true;
    document.body.appendChild(hud);
    document.body.appendChild(panel);
    hud.addEventListener('click', function () { toggle(panel.hidden); });
    panel.addEventListener('click', function (e) {
      if (e.target.closest('[data-qclose]')) { toggle(false); return; }
      if (e.target.closest('a')) toggle(false);
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) { toggle(false); hud.focus(); } });
    render();
    setTimeout(function () { peek(6000); }, 2500);   // say hello once, then tuck away
  }
  var peekTimer = 0;
  function peek(ms) { hud.classList.add('peek'); clearTimeout(peekTimer); peekTimer = setTimeout(function () { hud.classList.remove('peek'); }, ms); }
  function toggle(open) {
    panel.hidden = !open;
    hud.setAttribute('aria-expanded', String(open));
    if (open) render();
  }
  function render() {
    var n = count(), total = QUESTS.length;
    hud.style.setProperty('--p', (n / total).toFixed(3));
    hud.classList.toggle('complete', !!state.done.hello);
    hud.innerHTML = '<span class="q-ring" aria-hidden="true"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15"/><circle class="q-fill" cx="18" cy="18" r="15" pathLength="100"/></svg><b>' + (state.done.hello ? '★' : n) + '</b></span>' +
      '<span class="q-lbl">' + (state.done.hello ? 'Tour complete' : 'Studio tour') + '<small>' + xp() + ' XP</small></span>';
    hud.setAttribute('aria-label', 'Studio tour: ' + n + ' of ' + total + ' done. Open the checklist');
    panel.innerHTML =
      '<div class="qp-head"><span class="studio-av" aria-hidden="true"><canvas class="cat-av"></canvas></span>' +
        '<div><b>Yunsan Studio here</b><p>Have a look around. When you’re ready, the last level is the fun one.</p></div>' +
        '<button type="button" class="qp-x" data-qclose aria-label="Close">✕</button></div>' +
      '<ol class="qp-list">' + QUESTS.map(function (q) {
        return '<li class="' + (state.done[q.id] ? 'done' : '') + (q.boss ? ' boss' : '') + '"><i aria-hidden="true">' + (state.done[q.id] ? '✓' : '') + '</i><span>' + (q.boss ? '<em class="mono">Final level</em>' : '') + (q.href && !state.done[q.id] ? '<a href="' + q.href + '">' + esc(q.label) + '</a>' : esc(q.label)) + '</span><small class="mono">+' + q.xp + ' XP</small></li>';
      }).join('') + '</ol>' +
      '<div class="qp-go">' +
        '<a class="send" href="#contact" data-path="brief">Tell us your idea <span class="arrow" aria-hidden="true">→</span></a>' +
        '<a class="qp-alt" href="' + IG + '" target="_blank" rel="noopener noreferrer" data-hello>DM on Instagram ↗</a>' +
        '<a class="qp-alt" href="' + MAIL + '" data-hello>Email us</a>' +
      '</div>';
  }

  /* ---------- toasts ---------- */
  var toastEl = null, toastTimer = 0;
  function toast(html, opts) {
    opts = opts || {};
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'qtoast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastEl);
      toastEl.addEventListener('click', function (e) {
        if (e.target.closest('[data-qclose]') || e.target.closest('a')) hideToast();
      });
    }
    toastEl.classList.remove('show');
    // inside an open popup the page underneath is covered, so the toast rides along in the popup
    var host = document.querySelector('dialog[open]') || document.body;
    if (toastEl.parentNode !== host) host.appendChild(toastEl);
    clearTimeout(toastTimer);
    toastEl.className = 'qtoast' + (opts.big ? ' big' : '');
    toastEl.innerHTML = html;
    requestAnimationFrame(function () { toastEl.classList.add('show'); });
    toastTimer = setTimeout(hideToast, opts.big ? 14000 : 2800);
  }
  function hideToast() { if (toastEl) toastEl.classList.remove('show'); }

  function nudge() {
    if (state.done.hello) return;
    var contact = document.getElementById('contact');
    if (contact && YS.sections && YS.currentIndex && YS.sections[YS.currentIndex()] === contact) return;   // already there
    try { if (sessionStorage.getItem('ys-nudged')) return; sessionStorage.setItem('ys-nudged', '1'); } catch (e) {}
    toast('<span class="studio-av" aria-hidden="true"><canvas class="cat-av"></canvas></span>' +
      '<div class="qt-body"><b>You’ve seen how we work.</b><p>Last level: say hi. Tell us what you’re making, we’d love to hear it.</p>' +
      '<div class="qt-go"><a class="send" href="#contact" data-path="brief">Tell us your idea <span class="arrow" aria-hidden="true">→</span></a>' +
      '<a class="qp-alt" href="' + IG + '" target="_blank" rel="noopener noreferrer" data-hello>DM on Instagram ↗</a></div></div>' +
      '<button type="button" class="qp-x" data-qclose aria-label="Dismiss">✕</button>', { big: true });
  }

  function complete(id) {
    var q = byId[id];
    if (!q || state.done[id]) return;
    state.done[id] = Date.now();
    save();
    if (!hud) return;
    render();
    hud.classList.remove('bump'); void hud.offsetWidth; hud.classList.add('bump');
    peek(4000);
    if (YS.sfx) YS.sfx('chime');
    if (id === 'hello') {
      toast('<b class="qt-xp mono">+' + q.xp + ' XP</b><span>Tour complete. Talk soon!</span>');
      confetti();
      return;
    }
    toast('<b class="qt-xp mono">+' + q.xp + ' XP</b><span>' + esc(q.label) + '</span><small class="mono">' + count() + ' / ' + QUESTS.length + '</small>');
    if (count(true) >= 3) setTimeout(nudge, 3200);
  }
  document.addEventListener('ys:quest', function (e) { complete(e.detail); });

  /* ---------- a small burst of cat-coloured confetti ---------- */
  function confetti() {
    if (reduced) return;
    var box = document.createElement('div');
    box.className = 'confetti';
    box.setAttribute('aria-hidden', 'true');
    var tones = ['#f0a53a', '#e2702a', '#f2c35c', '#f08a5d', '#f5efe6'];
    for (var i = 0; i < 70; i++) {
      var s = document.createElement('i');
      s.style.setProperty('--x', (Math.random() * 100).toFixed(1) + 'vw');
      s.style.setProperty('--dx', ((Math.random() - 0.5) * 30).toFixed(1) + 'vw');
      s.style.setProperty('--r', Math.round(Math.random() * 720 - 360) + 'deg');
      s.style.setProperty('--d', (1.6 + Math.random() * 1.4).toFixed(2) + 's');
      s.style.setProperty('--delay', (Math.random() * 0.4).toFixed(2) + 's');
      s.style.background = tones[i % tones.length];
      box.appendChild(s);
    }
    (document.querySelector('dialog[open]') || document.body).appendChild(box);
    setTimeout(function () { box.remove(); }, 3600);
  }

  /* ---------- what counts ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target;
    if (!t) return;
    if (t.closest('[data-hello]')) complete('hello');
    var go = t.closest('[data-goto-contact]');
    if (go) prefill(go.getAttribute('data-goto-contact'), go.getAttribute('data-project'));
    if (go || t.closest('[data-path="brief"]')) focusBrief();
  });
  // reaching the Studio section counts as meeting the team
  var about = document.getElementById('about');
  if (about) {
    var raf = 0;
    window.addEventListener('scroll', function () {
      if (raf || state.done.team) return;
      raf = requestAnimationFrame(function () {
        raf = 0;
        var on = YS.sections && YS.currentIndex ? YS.sections[YS.currentIndex()] === about : (function () { var r = about.getBoundingClientRect(); return r.top < innerHeight * 0.4 && r.bottom > 0; })();
        if (on) complete('team');
      });
    }, { passive: true });
  }
  // playing the featured reel with sound counts as watching
  document.addEventListener('ys:media-sound', function (e) { if (e.detail && e.detail.on) complete('watch'); });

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

  /* ---------- the brief meter: each field moves the bar, the copy talks back ---------- */
  if (form && form.querySelector('.brief-meter')) {
    var meter = form.querySelector('.brief-meter');
    var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    function val(id) { var el = form.querySelector(id); return el ? String(el.value || '').trim() : ''; }
    function updateMeter() {
      var first = val('#f-name').split(/\s+/)[0];
      var typeSel = form.querySelector('#f-type');
      var typeLabel = typeSel && typeSel.value ? (typeSel.options[typeSel.selectedIndex].textContent || '').toLowerCase() : '';
      var steps = [
        [!!first, 'Let’s start with your name.'],
        [EMAIL.test(val('#f-email')), 'Hi ' + esc(first) + '! Where can we reach you?'],
        [!!typeLabel, 'Lovely. What are we making together?'],
        [val('#f-message').length >= 20, typeLabel ? 'Ooh, ' + esc(typeLabel) + '. Tell us a little more.' : 'Tell us a little more about it.'],
        [!!(form.querySelector('#f-consent') || {}).checked, 'Sounds fun. Tick the box and send it our way.']
      ];
      var done = steps.filter(function (s) { return s[0]; }).length;
      var next = steps.filter(function (s) { return !s[0]; })[0];
      var pct = Math.round(done / steps.length * 100);
      meter.style.setProperty('--p', pct / 100);
      meter.classList.toggle('ready', !next);
      meter.querySelector('.bm-msg').innerHTML = next ? next[1] : 'Ready when you are ✓';
      meter.querySelector('.bm-pct').textContent = pct + '%';
    }
    form.addEventListener('input', updateMeter);
    form.addEventListener('change', updateMeter);
    updateMeter();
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
            complete('spin');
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

  if (document.getElementById('work')) buildHud();
})();
