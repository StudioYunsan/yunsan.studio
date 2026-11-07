/* Yunsan Studio — Work carousels, project lightbox and the Raw-to-final playground */
(function () {
  'use strict';
  var YS = window.YS;
  if (!YS || !document.getElementById('work-cats')) return;
  var esc = YS.escape;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* the showcase videos are mastered loud for YouTube; every video on the page starts at this volume
     (the visitor can still turn it up in the player) */
  var VIDEO_VOL = 0.3;
  // every "open the video" button uses the same plain play triangle, so it reads as play at a glance
  var PLAY_TRI = '<svg class="pb-tri" viewBox="0 0 24 24"><path d="M8.2 5.2c0-.8.9-1.3 1.6-.9l9.4 6c.6.4.6 1.4 0 1.8l-9.4 6c-.7.4-1.6-.1-1.6-.9z" fill="currentColor"/></svg>';
  document.addEventListener('play', function (e) {
    var v = e.target;
    if (v && v.tagName === 'VIDEO' && !v.hasAttribute('data-vol')) { v.setAttribute('data-vol', ''); v.volume = VIDEO_VOL; }
  }, true);
  // iPhones ignore video.volume (only the side buttons set it), so the player shows a volume slider only where it works
  var CAN_VOL = (function () { try { var t = document.createElement('video'); t.volume = 0.5; return t.volume === 0.5; } catch (e) { return false; } })();
  var catById = {};
  YS.categories.forEach(function (c) { catById[c.id] = c; });
  var HERO_VIDEO = './assets/hero-ink.mp4';

  function isVideo(url) { return /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(url || ''); }
  function thumbUrl(p) {
    if (p.thumbnail_url) return p.thumbnail_url;
    if (p.youtube_id) return 'https://i.ytimg.com/vi/' + encodeURIComponent(p.youtube_id) + '/hqdefault.jpg';
    return '';
  }
  // placeholder rows carry instructions for us ("Your client here", "Replace this row."): keep those off the page
  function client(p) { return p.client && !/your client here/i.test(p.client) ? p.client : ''; }
  function cleanTitle(p) { return String(p.title || '').replace(/^Sample\s*[—–-]\s*/i, ''); }
  function cleanSummary(p) { return String(p.summary || '').replace(/^Replace this row[^.]*\.\s*/i, ''); }
  function metaLine(p) { return [client(p), p.year, p.runtime].filter(Boolean).map(esc).join(' · '); }
  function tagsHTML(list, max) { return list && list.length ? '<div class="rp-tags mono">' + list.slice(0, max || list.length).map(function (s) { return '<span class="tag">' + esc(s) + '</span>'; }).join('') + '</div>' : ''; }
  function quest(id) { document.dispatchEvent(new CustomEvent('ys:quest', { detail: id })); }
  function posterHTML(p) {
    return '<div class="poster" aria-hidden="true"><span class="p-title">' + esc(p.runtime || (catById[p.category] || {}).label || '') + '</span>' +
      '<span class="p-meta mono">' + esc(p.runtime ? 'Runtime' : 'Thumbnail coming soon') + '</span></div>';
  }

  /* ---- sound on videos: one source at a time; background music steps aside while any video has sound ---- */
  var SPEAKER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path class="w1" d="M16 9.5a3.5 3.5 0 0 1 0 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path class="w2" d="M18.5 7a7 7 0 0 1 0 10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path class="x" d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  function announce(id, on) { document.dispatchEvent(new CustomEvent('ys:media-sound', { detail: { id: id, on: on } })); }

  // "Watch the reel" on the first screen takes the visitor to Work, where the showreel plays in place on the big screen
  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('[data-watch-reel]');
    if (!btn) return;
    // a tile that names its video (data-watch-yt) plays that one, else the showreel; data-t starts it at a moment
    var yt = btn.getAttribute('data-watch-yt');
    var p = (yt && flat.filter(function (x) { return x.youtube_id === yt; })[0]) || YS.work.feat || flat[0], work = document.getElementById('work');
    if (YS.goto) YS.goto(work);
    if (!p) return;
    var at = parseFloat(btn.getAttribute('data-t'));
    document.dispatchEvent(new CustomEvent('ys:work-play', { detail: { p: p, t: at > 0 ? at : 0 } }));
  });
  // the first screen and the shelves ask Work to play a showreel; one asked for before Work is built waits for it
  var pendingPlay = null;
  document.addEventListener('ys:work-play', function (e) { if (YS.workPlay) YS.workPlay(e.detail || {}); else pendingPlay = e.detail || {}; });
  YS.getProjects().then(function (res) {
    var projects = res.rows || [];
    renderWork(projects);
    renderPlayground(projects);
  });

  /* ================= WORK ================= */
  var flat = [];   // projects grouped in category order, for lightbox navigation

  /* phones get a 480p cut of the preview loops: same footage, well under half the download */
  var PHONE_CUT = { './assets/reel/showreel-loop-720a.mp4': './assets/reel/showreel-loop-480.mp4', './assets/work/daisy-sue-loop-720.mp4': './assets/work/daisy-sue-loop-480.mp4' };
  var smallScreen = window.matchMedia('(max-width: 820px)').matches;

  function renderWork(projects) {
    var host = document.getElementById('work-cats');
    host.innerHTML = '';
    if (smallScreen) projects.forEach(function (p) { if (PHONE_CUT[p.preview_url]) p.preview_url = PHONE_CUT[p.preview_url]; });

    // everything below reads the shared store: real work only, and the featured reel is its first playable project
    var W = YS.work.load(projects), feat = W.feat, real = W.real;
    flat = real.slice();
    if (feat && flat.indexOf(feat) < 0) flat.unshift(feat);
    renderRing(host, real, feat);
  }

  /* ---- Work: every piece of work, and every video type, stands on one ring (ring.js): the card in
     front is the big screen and plays, its neighbours curve away at the edges, and you turn it to browse.
     A channel with real work plays it; a channel with nothing public yet runs a short live demo of
     how we cut that kind of video, labelled as such. Every channel has "How we cut it": the measured
     breakdown when a video has one, otherwise the short recipe below. ---- */
  var DEMO = {
    documentary: { line: 'Archive, maps and a voice that carries the story.' },
    animation: { line: 'Hand-built 2D: characters, kinetic type, explainers.' },
    '3d': { line: 'Our Blender cat, rendered live in your browser.' },
    shorts: { line: 'Hooked in the first second, captions on every word.' },
    gaming: { line: 'Punch-ins, pop-ups and meme timing.' }
  };
  var RECIPE = {
    gaming: ['Find the three funniest seconds first', 'Punch-ins and zooms on every reaction', 'Pop-up text and memes on the beat', 'Sound effects layered under each hit'],
    documentary: ['Script and scratch voiceover', 'Archive pull, maps and stills', 'Pace the story to the voice', 'Colour and a quiet score to finish'],
    animation: ['Storyboard and animatic', 'Characters and kinetic type', 'Motion timed to the voice', 'Sound design and a final polish'],
    '3d': ['Model and light in Blender', 'Camera moves that sell the shape', 'Render passes and a grade', 'Cut to music for the final loop'],
    shorts: ['A hook in the first second', 'Reframed for 9:16, face always in shot', 'Captions on every word', 'A loop point that begs a replay']
  };
  function renderRing(host, real, feat) {
    var reel = real.filter(function (p) { return p.preview_url || isVideo(p.video_url); })[0];   // footage the demos can borrow
    var box = document.querySelector('#work .work-grid') || host;
    var featBox = document.getElementById('reel');
    if (featBox) { featBox.hidden = true; featBox.innerHTML = ''; }
    box.classList.add('chan', 'ringed');
    // one card per piece of real work, a live demo for a channel with none yet, and a card for yours
    var items = [];
    YS.categories.forEach(function (cat, ci) {
      var ps = real.filter(function (p) { return p.category === cat.id; });
      ps.forEach(function (p) { items.push({ cat: cat, ci: ci, p: p }); });   // real work only: no style demos
    });
    items.push({ more: true });
    host.innerHTML = '';   // (the video types are filters on the wall below now, not a switcher up here)
    var tvHost = document.getElementById('ch-tv-host') || host;
    tvHost.innerHTML =
      '<div class="wk">' +
        '<div class="wk-ring" tabindex="0" aria-roledescription="carousel" aria-label="Our work: drag, or use the arrow keys"></div>' +
        '<div class="ch-recipe" hidden></div>' +
        '<button class="wk-arrow prev" type="button" data-step="-1" aria-label="Previous video"><span aria-hidden="true">←</span></button>' +
        '<button class="wk-arrow next" type="button" data-step="1" aria-label="Next video"><span aria-hidden="true">→</span></button>' +
        '<div class="ch-info"><p class="ch-desc"></p><span class="wk-count mono"></span><div class="ch-acts"></div></div>' +
        '<button class="wk-down mono" type="button" data-wk-down><span>More to watch</span><b class="wk-down-n"></b><i aria-hidden="true">↓</i></button>' +
      '</div>';
    var wk = tvHost.querySelector('.wk'), recipeEl = wk.querySelector('.ch-recipe');
    var btns = Array.prototype.slice.call(host.querySelectorAll('.ch-btn'));
    var rawEl = document.getElementById('ch-raw');
    var cards = items.map(function (it) {
      if (it.more) return '<a class="wk-card wk-more" href="#contact" data-goto-contact=""><b>Your video here</b><small class="mono">Tell us your idea →</small></a>';
      var p = it.p, t = p ? thumbUrl(p) : '', loop = p ? p.preview_url || (isVideo(p.video_url) ? p.video_url : '') : '';
      return '<div class="wk-card' + (p ? ' is-real' : '') + '" style="--tone:var(--tone-' + esc(it.cat.tone) + ')">' +
        (t ? '<img src="' + esc(t) + '" alt="" loading="lazy" decoding="async">' : '<i class="wall-art" aria-hidden="true"></i>') +
        (loop ? '<video class="wk-loop" muted loop playsinline preload="none" data-src="' + esc(loop) + '"></video>' : '<div class="ch-stage wk-stage" aria-hidden="true"></div>') +
        (p ? '<span class="wall-play" aria-hidden="true"><span class="rp-logo play-badge"><i class="rp-ring"></i><i class="rp-ring"></i>' + PLAY_TRI + '</span><span class="mono">Watch it big' + (p.runtime ? ' · ' + esc(p.runtime) : '') + '</span></span>'
           : '<span class="wk-flag mono">Style demo</span>') +
        '<span class="wall-cap"><span class="mono">CH ' + String(it.ci + 1).padStart(2, '0') + '</span><b>' + esc(it.cat.label) + '</b><small class="mono">' + (p ? esc(cleanTitle(p)) : 'Demo') + '</small></span></div>';
    });
    // under the ring, a screen further down: every video as a big card, then the shorts (shelves()), and a cue to it
    var shelf = shelves(items, function (k) { ring.go(k); }, function (p) { watch(p); });
    var thumbs = shelf.cards;
    wk.querySelector('.wk-down-n').textContent = shelf.count;
    function toShelves() {
      if (!shelf.el) return;
      // focus moves down with the page, or the settle-on-focus would pull the page back up to the cue
      var to = shelf.el.querySelector('.ws-tile') || shelf.el; to.focus({ preventScroll: true });
      if (YS.goto) YS.goto(shelf.el); else shelf.el.scrollIntoView({ behavior: 'smooth' });
    }
    wk.querySelector('[data-wk-down]').addEventListener('click', toShelves);
    var mode = 'ring', front = -1, live = null, liveEl = null, shown = null;
    var workSec = box.closest('main > section');
    function onScreen() {   // stacked sections stay "intersecting" underneath, so ask the page which one is up
      if (YS.sections && YS.currentIndex && workSec) return YS.sections[YS.currentIndex()] === workSec;
      return true;
    }
    function isLive() { return mode === 'ring' && onScreen() && !document.hidden && !document.documentElement.classList.contains('modal-open'); }
    // light mode (read each time: it can switch on mid-visit) and data saver keep the card's poster
    function lowEndNow() { return document.documentElement.classList.contains('lite') || !!(navigator.connection && navigator.connection.saveData); }

    // only the card in front plays: real work loops its preview, a channel without any runs its live demo
    function stopLive() {
      if (live) { live(); live = null; }
      if (liveEl) { liveEl.classList.remove('live'); liveEl = null; }
    }
    function sync() {
      var c = ring && ring.cards[front], el = c && c.firstChild;
      if (!el || el.classList.contains('wk-more')) return;
      var on = isLive();
      if (!on) { if (liveEl) stopLive(); return; }
      if (liveEl === el) return;
      stopLive(); liveEl = el;
      var v = el.querySelector('video.wk-loop'), st = el.querySelector('.wk-stage');
      var lowEnd = lowEndNow();
      if (v && !lowEnd) {
        // visitors rarely click a card, so the one in front plays the whole edit right there. When they turned
        // the site's sound on (and have touched the page, so the browser allows it) it plays with sound on desktop.
        var fp = items[front] && items[front].p, full = !smallScreen && fp && isVideo(fp.video_url) ? fp.video_url : '';
        var loud = full && YS.soundChoice && YS.soundChoice() && (!navigator.userActivation || navigator.userActivation.hasBeenActive);
        var src = loud ? full : v.dataset.src;
        if (v.getAttribute('src') !== src) v.src = src;
        v.loop = true; v.muted = !loud;
        if (loud) { v.volume = VIDEO_VOL; try { v.currentTime = 0; } catch (x) {} }
        var started = function () { if (liveEl !== el) return; el.classList.add('live'); el.classList.toggle('loud', !v.muted); if (!v.muted) announce('wk-card', true); };
        v.play().then(started).catch(function () { v.muted = true; v.play().then(started).catch(function () {}); });
        live = function () { v.pause(); if (!v.muted) { v.muted = true; announce('wk-card', false); } el.classList.remove('loud'); };
      } else if (st && !lowEnd) {
        var it = items[front], stop = (DEMOS[it.cat.id] || DEMOS.generic)(st, reel, it.cat);
        el.classList.add('live');
        live = function () { if (stop) stop(); st.innerHTML = ''; };
      }
    }
    setInterval(sync, 500);
    document.addEventListener('ys:tile', function () { setTimeout(sync, 50); });

    function caption(i) {
      var it = items[i], acts = wk.querySelector('.ch-acts'), desc = wk.querySelector('.ch-desc');
      wk.querySelector('.wk-count').textContent = String(i + 1).padStart(2, '0') + ' / ' + String(items.length).padStart(2, '0');
      thumbs.forEach(function (b) { if (b.getAttribute('data-k') === String(i)) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
      recipeEl.hidden = true;
      shown = it.p || null;
      btns.forEach(function (b) { var me = !it.more && b.getAttribute('data-cat') === it.cat.id; b.setAttribute('aria-selected', String(me)); });
      if (it.more) {
        box.style.setProperty('--tone', 'var(--accent)');
        desc.innerHTML = '<small class="mono">Open slot</small><b>Your video could go here.</b>';
        acts.innerHTML = '<a class="ch-brief" href="#contact" data-goto-contact="">Tell us your idea <span aria-hidden="true">→</span></a>';
        return;
      }
      var cat = it.cat, p = it.p, kind = cat.id === '3d' ? '3D' : cat.label.toLowerCase();
      box.style.setProperty('--tone', 'var(--tone-' + cat.tone + ')');
      var how = '<button type="button" class="ch-how">How we cut it</button>';
      var brief = '<a class="ch-brief" href="#contact" data-goto-contact="' + esc(cat.id) + '" aria-label="Brief us on a ' + esc(kind) + ' video">Brief one like it <span aria-hidden="true">→</span></a>';
      if (p) {
        YS.work.select(p, 'work');
        // the type and length sit as a small line over the title (the card itself carries no caption)
        desc.innerHTML = '<small class="mono">' + esc(cat.label) + (p.runtime ? ' · ' + esc(p.runtime) : '') + '</small><b>' + esc(cleanTitle(p)) + '</b>';
        var hasRaw = rawEl && ((p.before_url && p.after_url) || p.raw_url || p.raw_youtube_id);
        acts.innerHTML = '<button class="ch-watch" type="button">Watch <span aria-hidden="true">▶</span></button>' +
          (hasRaw ? '<button class="ch-how ch-rawbtn" type="button">Raw vs final</button>' : '') + how + brief;
        acts.querySelector('.ch-watch').addEventListener('click', function () { watch(p); });
        if (hasRaw) acts.querySelector('.ch-rawbtn').addEventListener('click', function () { setMode('raw'); if (YS.sfx) YS.sfx('tick'); });
      } else {
        desc.textContent = (DEMO[cat.id] || {}).line || cat.desc;
        acts.innerHTML = how + brief;
      }
      acts.querySelector('.ch-how:not(.ch-rawbtn)').addEventListener('click', howWeCut);
    }
    function watch(p) {
      try { localStorage.setItem('ys-watched', '1'); } catch (x) {}
      if (!canInline(p)) return watchProject(p);
      if (YS.goto && YS.currentIndex && YS.sections && YS.sections[YS.currentIndex()] !== workSec) YS.goto(workSec);
      guest({ p: p });
    }
    function howWeCut() {
      var it = items[front]; if (!it || it.more) return;
      if (shown && shown.analysis) { var i = flat.indexOf(shown); openLightbox(i > -1 ? i : shown, i > -1 ? { breakdown: true } : { single: true }); return; }
      var steps = RECIPE[it.cat.id] || (shown && shown.services) || [];
      recipeEl.innerHTML = '<button type="button" class="ch-rx-x" aria-label="Close">✕</button>' +
        '<p class="label mono">How we cut ' + (it.cat.id === '3d' ? '3D' : esc(it.cat.label.toLowerCase())) + '</p>' +
        '<ol>' + steps.map(function (t, k) { return '<li style="--k:' + k + '">' + esc(t) + '</li>'; }).join('') + '</ol>';
      recipeEl.hidden = false;
      quest('breakdown');
    }
    recipeEl.addEventListener('click', function (e) { if (e.target.closest('.ch-rx-x') || e.target === recipeEl) recipeEl.hidden = true; });

    var ring = YS.ring(wk.querySelector('.wk-ring'), {
      cards: cards, gap: 28, flat: true,
      onFront: function (i) { front = i; stopLive(); caption(i); sync(); if (YS.sfx) YS.sfx('tick'); if (pendingGuest) { var pg = pendingGuest; pendingGuest = null; if (pg.p === (items[i] && items[i].p)) guest(pg); } },
      onPick: function (i) { var it = items[i]; if (it.p) watch(it.p); else if (!it.more) howWeCut(); }
    });
    front = 0; caption(0);
    wk.addEventListener('click', function (e) {
      var b = e.target.closest('.wk-arrow'); if (b) ring.step(+b.getAttribute('data-step'));
    });
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        if (mode !== 'ring') setMode('ring');
        var id = b.getAttribute('data-cat');
        for (var k = 0; k < items.length; k++) if (items[k].cat && items[k].cat.id === id) { ring.go(k); break; }
      });
    });
    // follow the Raw to Final view: when it moves to a project, turn to that project
    YS.work.on(function (p, from) {
      if (from === 'work') return;
      for (var k = 0; k < items.length; k++) if (items[k].p === p) { if (k !== ring.front()) ring.go(k); break; }
    });

    function setMode(m) {
      if (m !== 'raw') m = 'ring';   // (old names for the browsing view all land on the ring)
      mode = m;
      box.setAttribute('data-mode', m);
      wk.hidden = m === 'raw';
      if (m === 'raw') stopLive();
      if (rawEl) { rawEl.hidden = m !== 'raw'; document.dispatchEvent(new CustomEvent('ys:rawview', { detail: m === 'raw' })); }
      setTimeout(sync, 0);
    }
    if (rawEl) {
      rawEl.querySelector('.ch-raw-back').addEventListener('click', function () { setMode('ring'); if (YS.sfx) YS.sfx('tick'); });
      document.addEventListener('keydown', function (e) {   // Escape also leaves the comparison
        if (e.key === 'Escape' && mode === 'raw' && !document.documentElement.classList.contains('modal-open')) setMode('ring');
      });
    }
    /* Every video plays right here on the big screen, in place, never in a pop-up: a showreel (from the first screen
       or the shelves, via ys:work-play) stands tall in the middle of the front card with its poster blurred behind it;
       a project fills the card. It starts with sound (the visitor just asked for it). Tap the picture to pause, the
       speaker to mute, the thin bar along the bottom to jump. It stays until the ring turns or the page moves off
       Work, then the card goes back to its own loop. A project with only a YouTube link still opens the pop-up. */
    var pendingGuest = null;
    function canInline(p) { return !!(p && isVideo(p.video_url)); }
    function guest(d) {
      if (YS.gliding) return setTimeout(function () { guest(d); }, 100);
      if (d.yt && !d.p) {   // a named project (from the first screen): find it
        for (var y = 0; y < items.length; y++) if (items[y].p && items[y].p.youtube_id === d.yt) { d = { p: items[y].p, t: d.t }; break; }
        if (!d.p) return;
      }
      var r = d.reel, p = d.p;
      if (p) {
        var k = -1;
        for (var j = 0; j < items.length; j++) if (items[j].p === p) { k = j; break; }
        if (k < 0 || !canInline(p)) return watchProject(p);
        if (k !== front) { pendingGuest = d; ring.go(k); return; }   // turn to it first; onFront plays it
        if (liveEl && liveEl.classList.contains('has-guest') && liveEl.querySelector('.wk-guest[data-for="p' + k + '"]')) return;   // already playing
      }
      var c = ring.cards[ring.front()], el = c && c.firstChild;
      if (!(r || p) || !el) return;
      if (mode !== 'ring') setMode('ring');
      stopLive();
      var tall = !!r, src = tall ? (r.full || r.src) : p.video_url, poster = tall ? r.poster : thumbUrl(p);
      var title = tall ? r.title : cleanTitle(p), len = tall ? r.len : p.runtime;
      var g = document.createElement('div');
      g.className = 'wk-guest' + (tall ? '' : ' is-wide'); g.setAttribute('data-ring-skip', '');
      if (p) g.setAttribute('data-for', 'p' + front);
      g.innerHTML = (tall ? '<img class="wk-g-bg" src="' + esc(poster) + '" alt="">' : '') +
        '<video class="wk-g-v" playsinline loop' + (poster ? ' poster="' + esc(poster) + '"' : '') + ' src="' + esc(src) + '"></video>' +
        (tall ? '<span class="wk-g-tag mono"><b>Showreel</b>' + esc(title) + '</span>' : '') +
        '<button type="button" class="wk-g-pp" aria-label="Pause"><span aria-hidden="true"></span></button>' +
        '<button type="button" class="wk-g-snd mono" aria-pressed="true" aria-label="Sound">' + SPEAKER + '<span>Sound <em>on</em></span></button>' +
        '<button type="button" class="wk-g-x" aria-label="Stop the video">&#10005;</button>' +
        '<div class="wk-g-bar" role="slider" tabindex="0" aria-label="Seek" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>';
      el.appendChild(g);
      var v = g.querySelector('video'), snd = g.querySelector('.wk-g-snd'), bar = g.querySelector('.wk-g-bar'), fill = bar.firstChild;
      function loud(on) {
        v.muted = !on; snd.setAttribute('aria-pressed', String(on)); snd.querySelector('em').textContent = on ? 'on' : 'off';
        g.classList.toggle('is-loud', on);
        announce('wk-guest', on);
      }
      v.volume = VIDEO_VOL;
      try { if (d.t) v.currentTime = d.t; } catch (x) {}
      v.play().then(function () { loud(true); }).catch(function () { v.muted = true; loud(false); v.play().catch(function () {}); });
      snd.addEventListener('click', function (e) { e.stopPropagation(); loud(v.muted); });
      // tap the picture (or the badge in the middle) to pause and carry on
      var pp = g.querySelector('.wk-g-pp');
      function paused() { var on = v.paused; g.classList.toggle('is-paused', on); pp.setAttribute('aria-label', on ? 'Play' : 'Pause'); }
      v.addEventListener('play', paused); v.addEventListener('pause', paused); paused();
      // the thin bar along the bottom shows where it is and jumps on a click or drag
      v.addEventListener('timeupdate', function () {
        var f = v.duration ? v.currentTime / v.duration : 0;
        fill.style.transform = 'scaleX(' + f.toFixed(4) + ')'; bar.setAttribute('aria-valuenow', Math.round(f * 100));
      });
      function seekTo(e) { var b = bar.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)); if (v.duration) v.currentTime = f * v.duration; }
      var dragging = false;
      bar.addEventListener('pointerdown', function (e) { dragging = true; try { bar.setPointerCapture(e.pointerId); } catch (x) {} seekTo(e); });
      bar.addEventListener('pointermove', function (e) { if (dragging) seekTo(e); });
      bar.addEventListener('pointerup', function () { dragging = false; });
      bar.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); v.currentTime = Math.max(0, v.currentTime + (e.key === 'ArrowRight' ? 5 : -5)); }
      });
      g.addEventListener('click', function (e) {
        e.stopPropagation();
        if (e.target.closest('.wk-g-x')) return stopLive();
        if (e.target === v || e.target.closest('.wk-g-pp')) { if (v.paused) v.play().catch(function () {}); else v.pause(); }
      });
      g.addEventListener('pointerdown', function (e) { e.stopPropagation(); });   // (no ring drag from inside the player)
      if (tall) {   // the caption and buttons belong to the card underneath, so they step aside for one way back
        wk.querySelector('.ch-desc').innerHTML = '<b>' + esc(title) + '</b>' + (len ? ' <span class="mono">' + esc(len) + '</span>' : '');
        var acts = wk.querySelector('.ch-acts');
        acts.innerHTML = (r.yt ? '<a class="ch-brief" href="https://www.youtube.com/shorts/' + encodeURIComponent(r.yt) + '" target="_blank" rel="noopener noreferrer">Watch on YouTube <span aria-hidden="true">↗</span></a>' : '') +
          '<button class="ch-brief" type="button">Back to our work <span aria-hidden="true">→</span></button>';
        acts.querySelector('button').addEventListener('click', stopLive);
        if (r.yt) acts.firstChild.addEventListener('click', function () { v.pause(); });   // off to YouTube: don't keep playing here
      }
      el.classList.add('has-guest');
      liveEl = el;
      live = function () {
        v.pause(); if (!v.muted) announce('wk-guest', false);
        v.removeAttribute('src'); v.load(); g.remove(); el.classList.remove('has-guest');
        setTimeout(function () { if (!liveEl || !liveEl.classList.contains('has-guest')) { if (tall) caption(ring.front()); sync(); } }, 0);
      };
    }
    YS.workPlay = guest;
    if (pendingPlay) { guest(pendingPlay); pendingPlay = null; }
    var startAt = feat ? items.map(function (it) { return it.p; }).indexOf(feat) : 0;
    if (startAt > 0) ring.go(startAt);
    var rawHash = /^#(playground|raw)$/.test(location.hash);   // old Playground links open Work on Raw to Final
    setMode(rawHash ? 'raw' : 'ring');
    if (rawHash) { try { history.replaceState(null, '', '#work'); } catch (e) {} setTimeout(function () { if (YS.goto) YS.goto(document.getElementById('work')); }, 400); }
    YS.workView = setMode;
    if (YS.reveal) { box.setAttribute('data-reveal', ''); YS.reveal(box); }
  }

  /* ---- the demos: each builds itself into the screen and returns a stop() ---- */
  function loopWords(el, words, ms) {
    var i = 0, t = setInterval(function () { i = (i + 1) % words.length; el.textContent = words[i]; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }, ms);
    el.textContent = words[0];
    return function () { clearInterval(t); };
  }
  function borrow(reel, cls) {
    if (!reel) return '';
    var src = reel.preview_url || reel.video_url;
    return '<video class="' + cls + '" src="' + esc(src) + '" muted loop playsinline autoplay ' + (reel.thumbnail_url ? 'poster="' + esc(reel.thumbnail_url) + '"' : '') + '></video>';
  }
  var DEMOS = {
    documentary: function (stage) {
      stage.innerHTML =
        '<div class="dm dm-doc">' +
          '<svg class="dm-map" viewBox="0 0 400 225" aria-hidden="true">' +
            '<g class="dm-grid">' + [40, 80, 120, 160, 200].map(function (y) { return '<path d="M0 ' + y + ' H400"/>'; }).join('') + [80, 160, 240, 320].map(function (x) { return '<path d="M' + x + ' 0 V225"/>'; }).join('') + '</g>' +
            '<path class="dm-land" d="M30 150 C60 110 90 120 120 95 S190 60 230 80 S300 70 330 100 S380 140 370 170 S300 200 250 185 S150 195 100 185 S20 180 30 150 Z"/>' +
            '<path class="dm-route" d="M70 160 C110 140 130 110 170 105 S240 120 270 100 S320 120 340 150"/>' +
            '<circle class="dm-pin p1" cx="70" cy="160" r="4"/><circle class="dm-pin p2" cx="170" cy="105" r="4"/><circle class="dm-pin p3" cx="340" cy="150" r="4"/>' +
          '</svg>' +
          '<div class="dm-lower"><span class="mono">Part one</span><b>The long road north</b></div>' +
          '<p class="dm-vo"></p><i class="dm-bars" aria-hidden="true"></i>' +
        '</div>';
      return loopWords(stage.querySelector('.dm-vo'), ['“Nobody expected the letter to arrive.”', '“It took eleven years to find out why.”', '“And it started here.”'], 2600);
    },
    animation: function (stage) {
      stage.innerHTML =
        '<div class="dm dm-ani">' +
          '<span class="dm-shape s1"></span><span class="dm-shape s2"></span><span class="dm-shape s3"></span>' +
          '<svg class="dm-cat" viewBox="0 0 64 64" aria-hidden="true"><use href="#ys-cat"/></svg>' +
          '<b class="dm-kin pop"></b>' +
        '</div>';
      return loopWords(stage.querySelector('.dm-kin'), ['Hand-built.', 'Frame by frame.', 'Squash & stretch.', 'Made to move.'], 1400);
    },
    '3d': function (stage) {
      stage.innerHTML = '<div class="dm dm-3d"><canvas class="dm-cv"></canvas><span class="dm-wire mono">Blender · 588 faces · live</span></div>';
      var cv = stage.querySelector('canvas'), g = cv.getContext('2d'), raf = 0, t0 = performance.now(), lastF = 0;
      if (!window.YunsanCat || !g) return function () {};
      // the canvas size comes from a ResizeObserver (measuring it every frame made the page lay out again each frame);
      // phones draw ~24 frames a second, and nothing is drawn while the page glides or the tab is hidden
      var coarse = matchMedia('(pointer: coarse)').matches, r = { width: 0, height: 0 }, ro = null;
      if (typeof ResizeObserver === 'function') { ro = new ResizeObserver(function (en) { var c = en[0].contentRect; r = { width: c.width, height: c.height }; }); ro.observe(cv); }
      function f(now) {
        raf = requestAnimationFrame(f);
        if (document.hidden || YS.gliding || (coarse && now - lastF < 40)) return;
        lastF = now;
        if (!ro) r = cv.getBoundingClientRect();
        var dpr = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2);
        if (!r.width) return;
        if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
        g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, r.width, r.height);
        var t = reduced ? 0.4 : (now - t0) / 1000;
        YunsanCat.render(g, { w: r.width, h: r.height, cx: r.width / 2, cy: r.height * 0.54, size: Math.min(r.width, r.height) * 0.62, yaw: Math.sin(t * 0.6) * 0.75, pitch: -0.05 + Math.sin(t * 0.4) * 0.06, roll: 0, blink: 0, dilate: 0, edge: 'rgba(0,0,0,0.25)' });
      }
      raf = requestAnimationFrame(f);
      return function () { cancelAnimationFrame(raf); if (ro) ro.disconnect(); };
    },
    shorts: function (stage, reel) {
      stage.innerHTML =
        '<div class="dm dm-short">' + borrow(reel, 'dm-bg') +
          '<div class="dm-phone">' + borrow(reel, 'dm-fg') +
            '<i class="dm-prog"></i><b class="dm-cap pop"></b>' +
            '<span class="dm-side" aria-hidden="true"><i>♥</i><i>💬</i><i>↗</i></span>' +
          '</div>' +
        '</div>';
      return loopWords(stage.querySelector('.dm-cap'), ['WAIT', 'FOR', 'IT…', 'THIS', 'IS', 'THE', 'HOOK'], 520);
    },
    generic: function (stage, reel, cat) {
      stage.innerHTML = '<div class="dm dm-ani"><b class="dm-kin pop">' + esc(cat.label) + '</b></div>';
      return function () {};
    }
  };
  DEMOS.gaming = function (stage, reel) {
    stage.innerHTML = '<div class="dm dm-game">' + borrow(reel, 'dm-bg') + '<b class="dm-pop pop"></b></div>';
    return loopWords(stage.querySelector('.dm-pop'), ['NO WAY', 'CLUTCH', 'GG'], 1200);
  };

  /* the measured breakdown, in pieces: stats for the side rail, the pace graph as a timeline under the video
     (click a bar to jump there), then techniques and palette */
  function breakdown(A, seekable) {
    function stat(v, label, note) { return '<div class="rp-stat"><b>' + esc(v) + '</b><span>' + esc(label) + '</span>' + (note ? '<small>' + esc(note) + '</small>' : '') + '</div>'; }
    var bins = A.pace_bins || [], bs = A.bin_seconds || 2, max = Math.max.apply(null, bins.concat([1]));
    var barsHTML = bins.map(function (n, i) {
      return '<button type="button" class="rp-bar" data-t="' + (i * bs) + '" style="--h:' + (n / max) + '" aria-label="' + (i * bs) + '–' + ((i + 1) * bs) + ' seconds: ' + n + ' visual beats"><i></i><em class="mono">' + (i * bs) + 's · ' + n + '</em></button>';
    }).join('');
    var total = bins.length * bs;
    return {
      stats: '<div class="rp-stats">' +
          (A.beats != null ? stat(A.beats, 'visual beats', A.beat_every_s ? 'a new visual every ' + A.beat_every_s + ' s' : '') : '') +
          (A.hard_cuts != null ? stat(A.hard_cuts, 'hard cuts', 'plus punch-ins and pop-ups') : '') +
          (A.first_change_s != null ? stat(A.first_change_s + ' s', 'first change', A.first_change_s < 1 ? 'hooks in under a second' : '') : '') +
          (A.loudness_lufs != null ? stat(A.loudness_lufs + ' LUFS', 'loudness', A.lra_lu != null ? 'range ' + A.lra_lu + ' LU, steady level' : '') : '') +
        '</div>',
      timeline: bins.length ? '<div class="lb-tl"><p class="mono rp-k">Pace · visual beats per ' + bs + ' s' + (seekable ? ' <span>click a bar to jump</span>' : '') + '</p>' +
          '<div class="rp-bars">' + barsHTML + '<b class="tl-head" aria-hidden="true"></b></div>' +
          '<div class="rp-axis mono"><span>0s</span><span>' + Math.round(total / 2) + 's</span><span>' + total + 's</span></div></div>' : '',
      extra: (A.techniques && A.techniques.length ? '<div><p class="mono rp-k">Techniques spotted</p>' + tagsHTML(A.techniques) + '</div>' : '') +
        (A.palette && A.palette.length ? '<div><p class="mono rp-k">Colour palette</p><div class="rp-pal">' + A.palette.map(function (c) { return '<i style="background:' + esc(c) + '" title="' + esc(c) + '"></i>'; }).join('') + '</div></div>' : '') +
        (A.method ? '<p class="rp-method mono">' + esc(A.method) + '</p>' : '')
    };
  }

  /* ---- Work, further down: every finished video in an even grid, filtered by video type. A tile plays its
     clip under the pointer (on touch, the one in the middle of the screen) and plays big on click. ---- */
  function shelves(items, goTo, play) {
    var el = document.getElementById('wk-shelves');
    if (!el) return { el: null, cards: [], shorts: 0, count: '' };
    var vids = items.map(function (it, k) {
      if (it.more) return '<a class="ws-card ws-tile is-more" href="#contact" data-goto-contact="" role="listitem" data-cat="*"><span class="ws-pic"><b>Your video here</b></span>' +
        '<span class="ws-txt"><small class="mono">Next up</small><b>Tell us your idea →</b></span></a>';
      if (it.cat.id === 'shorts') return '';   // real shorts stand in the shorts row below, tall
      var p = it.p, t = thumbUrl(p), loop = p.preview_url || (isVideo(p.video_url) ? p.video_url : '');
      return '<button type="button" class="ws-card ws-tile" role="listitem" data-k="' + k + '" data-cat="' + esc(it.cat.id) + '" style="--tone:var(--tone-' + esc(it.cat.tone) + ')"' + (loop ? ' data-clip="' + esc(loop) + '"' : '') + '>' +
        '<span class="ws-pic">' + (t ? '<img src="' + esc(t) + '" alt="" loading="lazy" decoding="async">' : '<i class="wall-art" aria-hidden="true"></i>') +
        '<span class="ws-play" aria-hidden="true">▶</span>' + (p.runtime ? '<span class="ws-time mono">' + esc(p.runtime) + '</span>' : '') + '</span>' +
        '<span class="ws-txt"><small class="mono">' + esc(it.cat.label) + '</small><b>' + esc(cleanTitle(p)) + '</b></span></button>';
    });
    // honest numbers: finished pieces only (no style demos, no moments cut out of a video)
    var real = items.filter(function (it) { return it.p; });
    /* one open slot closes the wall: plainly an empty frame and an invite, never a fake video. It stays under every
       filter and takes the picked type's name, so a type with nothing yet still has somewhere to point. */
    vids = vids.filter(function (v, k) { return v && !items[k].more; });
    var reels = YS.showreels || [], nVids = vids.length;
    vids.push('<a class="ws-card ws-tile is-more ws-slot" href="#contact" data-goto-contact="" role="listitem" data-cat="*">' +
      '<span class="ws-pic"><b>Your video here</b></span><span class="ws-txt"><small class="mono">Open slot</small><b>Tell us your idea →</b></span></a>');
    /* the tall row: our vertical showreels (YS.showreels, the same ones as the first screen), playing on hover;
       a tile plays that reel on the big screen above. Up to five slots, the ones without a reel yet plainly empty. */
    if (reels.length) {
      var row = reels.map(function (r, i) {
        return '<button type="button" class="wsh-tile wsh-reel" data-reel="' + i + '" data-clip="' + esc(r.src) + '"><span class="ws-pic">' +
          '<img src="' + esc(r.poster) + '" alt="" loading="lazy" decoding="async" width="360" height="640"><span class="ws-play" aria-hidden="true">▶</span>' +
          '</span><span class="wsh-cap mono"><small>Showreel ' + String(i + 1).padStart(2, '0') + (r.len ? ' · ' + esc(r.len) : '') + '</small>' + esc(r.title) + '</span></button>';
      }).join('');
      for (var e2 = reels.length; e2 < 5; e2++) row += '<span class="wsh-tile wsh-soon" aria-hidden="true"><b>Showreel ' + String(e2 + 1).padStart(2, '0') + '</b><small class="mono">Dropping soon</small></span>';
      vids.splice(nVids, 0, '<div class="ws-shorts" role="listitem" data-cat="shorts">' +
        '<div class="wsh-head"><h4>Showreels<small class="mono">' + reels.length + (reels.length === 1 ? ' vertical reel' : ' vertical reels') + ' · more on the way</small></h4></div>' +
        '<div class="wsh-row">' + row + '</div></div>');
    }
    var count = real.length + (real.length === 1 ? ' video' : ' videos');
    // the video types sit here as filters on the wall; one with nothing yet says so instead of showing filler
    var filters = '<button type="button" class="ws-f" data-f="*" aria-pressed="true">All <i class="mono">' + real.length + '</i></button>' +
      YS.categories.map(function (cat) {
        var n = cat.id === 'shorts' && reels.length ? reels.length : real.filter(function (it) { return it.cat.id === cat.id; }).length;
        return '<button type="button" class="ws-f" data-f="' + esc(cat.id) + '" aria-pressed="false">' + esc(cat.label) + ' <i class="mono" data-n="' + n + '">' + n + '</i></button>';
      }).join('');
    el.innerHTML =
      '<div class="ws-shelf">' +
        '<div class="ws-head" data-reveal><h3>All videos<small class="mono">' + esc(count) + '</small></h3>' +
          '<div class="ws-filters" role="group" aria-label="Filter by video type">' + filters + '</div></div>' +
        '<div class="ws-wall" role="list" aria-label="Our videos" data-reveal>' + vids.join('') +
          '<p class="ws-empty" hidden>Nothing here yet. <a href="#contact" data-goto-contact="">Yours could be the first →</a></p></div></div>';
    var fWall = el.querySelector('.ws-wall'), empty = el.querySelector('.ws-empty');
    el.querySelector('.ws-filters').addEventListener('click', function (e) {
      var b = e.target.closest('.ws-f'); if (!b) return;
      var f = b.getAttribute('data-f'), shown = 0;
      Array.prototype.forEach.call(el.querySelectorAll('.ws-f'), function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      Array.prototype.forEach.call(fWall.querySelectorAll('.ws-tile, .ws-shorts'), function (t) {
        var c = t.getAttribute('data-cat'), show = f === '*' || c === f || c === '*';
        t.hidden = !show; if (show) shown++;
      });
      var slot = fWall.querySelector('.ws-slot'), cat = f !== '*' && YS.categories.filter(function (x) { return x.id === f; })[0];
      if (slot) {
        slot.setAttribute('data-goto-contact', cat ? cat.id : '');
        slot.querySelector('small').textContent = cat ? cat.label + ' · open slot' : 'Open slot';
      }
      empty.hidden = shown > 0;
      fWall.scrollTop = 0;
    });

    var lowEnd = document.documentElement.classList.contains('lite') || (navigator.connection && navigator.connection.saveData) || reduced;
    var wall = fWall;
    el.addEventListener('click', function (e) {
      var rb = e.target.closest('.wsh-reel');
      if (rb) {
        off();
        if (YS.goto) YS.goto(document.getElementById('work'));
        document.dispatchEvent(new CustomEvent('ys:work-play', { detail: { reel: reels[+rb.getAttribute('data-reel')] } }));
        return;
      }
      var c = e.target.closest('.ws-card[data-k]');
      if (!c) return;
      var k = +c.getAttribute('data-k'), it = items[k];
      if (it.p) { off(); if (YS.goto) YS.goto(document.getElementById('work')); play(it.p); }   // plays in place on the big screen
      else { goTo(k); if (YS.goto) YS.goto(document.getElementById('work')); }
    });
    var cur = null;
    function on(c) {
      if (cur === c || lowEnd || !c.getAttribute('data-clip')) return;
      off();
      var v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.src = c.getAttribute('data-clip');
      v.addEventListener('playing', function () { c.classList.add('is-on'); }, { once: true });
      c.querySelector('.ws-pic').appendChild(v); cur = c;
      var pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
    }
    function off() {
      if (!cur) return;
      var v = cur.querySelector('video');
      if (v) { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); }
      cur.classList.remove('is-on'); cur = null;
    }
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      wall.addEventListener('pointerover', function (e) { var c = e.target.closest('[data-clip]'); if (c) on(c); });
      wall.addEventListener('pointerleave', off);
    } else if (typeof IntersectionObserver === 'function') {
      var io = new IntersectionObserver(function (en) {
        en.forEach(function (e) { if (e.isIntersecting) on(e.target); else if (e.target === cur) off(); });
      }, { rootMargin: '-45% 0px -45% 0px' });
      Array.prototype.forEach.call(wall.querySelectorAll('[data-clip]'), function (c) { io.observe(c); });
    }
    document.addEventListener('ys:tile', off);
    // at the wall's own stop the player's foot sits under the menu bar, so the bar turns solid there
    document.addEventListener('ys:tile', function (e) {
      var d = e.detail || {}, ti = YS.tileInfo && YS.tileInfo();
      document.documentElement.classList.toggle('nav-solid', d.id === 'work' && !!ti && ti.stopSec.indexOf(ti.stopSec[d.index]) !== d.index);
    });
    if (YS.reveal) Array.prototype.forEach.call(el.querySelectorAll('[data-reveal]'), YS.reveal);
    return { el: el, cards: Array.prototype.slice.call(wall.querySelectorAll('.ws-card')), count: count };
  }

  // mouse drag to scroll a row (touch already scrolls natively); a drag doesn't count as a click
  function dragScroll(track) {
    var down = false, sx = 0, sl = 0, moved = 0;
    track.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true; sx = e.clientX; sl = track.scrollLeft; moved = 0;
    });
    window.addEventListener('pointermove', function (e) {
      if (!down) return;
      var dx = e.clientX - sx;
      moved = Math.max(moved, Math.abs(dx));
      if (moved > 6) { track.classList.add('dragging'); track.scrollLeft = sl - dx; }
    });
    window.addEventListener('pointerup', function () {
      if (!down) return;
      down = false;
      if (moved > 6) {
        track.dataset.dragged = '1';
        setTimeout(function () { delete track.dataset.dragged; }, 50);
      }
      track.classList.remove('dragging');
    });
    track.addEventListener('click', function (e) { if (track.dataset.dragged) { e.preventDefault(); e.stopPropagation(); } }, true);
  }

  /* ================= LIGHTBOX ================= */
  var lb = document.getElementById('lightbox');
  var current = -1;

  function mediaHTML(p, A) {
    if (p.video_url) return playerHTML(p, A);
    if (p.youtube_id) {
      return '<iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(p.youtube_id) +
        '?autoplay=1&rel=0&modestbranding=1" title="' + esc(p.title) + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>';
    }
    var t = thumbUrl(p);
    return (t ? '<img src="' + esc(t) + '" alt="' + esc(p.title || '') + '" loading="lazy" decoding="async" style="width:100%;height:100%;object-fit:cover">' : posterHTML(p)) +
      '<span class="lb-soon mono">Video coming soon</span>';
  }

  /* The popup is the "maximised" view and the edit room in one: the video with its pace timeline underneath,
     and beside it the story (title, a line, three tags) followed by the measured breakdown and how to get one.
     opts.breakdown spotlights the numbers (and scrolls to them on narrow screens). */
  // one way to watch a project, wherever the button is: Screen, Raw → Final, anywhere else
  function watchProject(p) { var i = flat.indexOf(p); openLightbox(i < 0 ? p : i, i < 0 ? { single: true } : undefined); }
  function openLightbox(i, opts) {
    if (!lb || typeof lb.showModal !== 'function') return;
    opts = opts || {};
    var single = typeof i === 'object';
    var p = single ? i : flat[current = (i + flat.length) % flat.length];
    var cat = catById[p.category] || {};
    var A = !single && p.analysis ? p.analysis : null;
    var B = A ? breakdown(A, !!p.video_url) : null;
    var summary = cleanSummary(p);
    if (ypStop) { ypStop(); ypStop = null; }
    lb.style.setProperty('--tone', 'var(--tone-' + (cat.tone || 'amber') + ')');
    lb.innerHTML =
      '<div class="lb-bar mono">' +
        (single || flat.length < 2 ? '<span class="muted">' + esc(single ? p.kicker || '' : '') + '</span>' :
        '<div class="arrows" style="display:flex"><button class="arrow-btn" type="button" data-step="-1" aria-label="Previous project">←</button>' +
        '<button class="arrow-btn" type="button" data-step="1" aria-label="Next project">→</button></div>' +
        '<span class="muted">' + (current + 1) + ' / ' + flat.length + '</span>') +
        '<button class="lb-close" type="button" data-close>Close ✕</button>' +
      '</div>' +
      '<div class="lb-room' + (A ? ' has-a' : '') + '">' +
        '<div class="lb-main">' +
          '<div class="lb-stage">' + (p.video_url ? '<canvas class="yp-glow" aria-hidden="true"></canvas>' : '') + '<div class="lb-media' + (p.category === 'shorts' ? ' vertical' : '') + (p.video_url ? ' has-yp' : '') + '">' + mediaHTML(p, A) + '</div></div>' +
          (B && !p.video_url ? B.timeline : '') +
        '</div>' +
        '<aside class="lb-rail">' +
          '<div class="lb-story">' +
            '<p class="label mono">' + [p.kicker || cat.label, client(p), p.year, p.runtime].filter(Boolean).map(esc).join(' · ') + (p.is_sample ? ' · Sample' : '') + '</p>' +
            '<h3 id="lb-title">' + esc(cleanTitle(p)) + '</h3>' +
            (summary ? '<p>' + esc(summary) + '</p>' : '') +
            tagsHTML(p.services, 3) +
          '</div>' +
          (B ? '<button type="button" class="lb-jump mono" data-jump>How we cut it ↓</button>' +
            '<section class="lb-breakdown" aria-label="Edit breakdown"><p class="label mono">How we cut it</p>' + B.stats + B.extra + '</section>' : '') +
          '<div class="lb-cta">' +
            '<a class="send" href="#contact" data-goto-contact="' + esc(p.category || '') + '" data-project="' + esc(cleanTitle(p)) + '">Want one like this? <span class="arrow" aria-hidden="true">→</span></a>' +
            '<div class="lb-alt mono">' +
              '<a href="https://ig.me/m/Yunsan_Studio" target="_blank" rel="noopener noreferrer" data-hello>DM on Instagram ↗</a>' +
              (p.youtube_id && !p.raw ? '<a href="https://www.youtube.com/watch?v=' + encodeURIComponent(p.youtube_id) + '" target="_blank" rel="noopener noreferrer">Watch on YouTube ↗</a>' : '') +
            '</div>' +
          '</div>' +
        '</aside>' +
      '</div>';
    if (!lb.open) {
      lb.classList.toggle('yp-open', !!p.video_url);
      lb.showModal(); document.documentElement.classList.add('modal-open');
      if (p.video_url && lastPoint) {   // the player grows out of whatever was tapped
        var lr = lb.getBoundingClientRect();
        lb.style.setProperty('--ox', Math.round(lastPoint[0] - lr.left) + 'px');
        lb.style.setProperty('--oy', Math.round(lastPoint[1] - lr.top) + 'px');
      }
    }
    // always start at the top with focus on Close (otherwise the browser focuses the video and scrolls to it)
    lb.scrollTop = 0;
    var closeBtn = lb.querySelector('.lb-close');
    if (closeBtn) closeBtn.focus({ preventScroll: true });
    requestAnimationFrame(function () { lb.scrollTop = 0; });
    if (opts.breakdown) setTimeout(jumpToBreakdown, reduced ? 0 : 450);   // after the pop-in, so it reads
    if (YS.lenis) YS.lenis.stop();
    quest('watch');
    if (A) quest('breakdown');
    // side by side, the rail is as tall as the video + timeline and scrolls on its own
    var main = lb.querySelector('.lb-main'), rail = lb.querySelector('.lb-rail');
    function fitRail() { rail.style.maxHeight = innerWidth > 900 ? Math.max(360, main.offsetHeight) + 'px' : ''; }
    fitRail();
    var mv = main.querySelector('video'); if (mv) mv.addEventListener('loadedmetadata', fitRail);

    var yp = lb.querySelector('.yp');
    if (yp) ypStop = player(yp, p, A);
  }
  /* ================= THE PLAYER =================
     Every video on the page opens here: the Wall, the Screen and Raw → Final all call watchProject().
     Our own controls instead of the browser's: the seek bar is the edit's pace (one bar per couple of
     seconds, as tall as the number of visual beats in it), a live beat counter, slow-mo to see the cuts,
     an ambient glow sampled from the picture, and an end card that says what to do next. */
  var ypStop = null, lastPoint = null;
  document.addEventListener('pointerdown', function (e) { lastPoint = [e.clientX, e.clientY]; }, true);
  var ICON = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" fill="currentColor"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4.5v16H6zM13.5 4H18v16h-4.5z" fill="currentColor"/></svg>',
    full: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    replay: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  function clock(t) { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); }
  function playerHTML(p, A) {
    var bins = A && A.pace_bins && A.pace_bins.length ? A.pace_bins : null, max = bins ? Math.max.apply(null, bins.concat([1])) : 1;
    var bars = bins ? bins.map(function (n) { return '<i style="--h:' + (n / max).toFixed(3) + '"></i>'; }).join('') : '<i style="--h:1"></i>';
    var t = thumbUrl(p), hasRaw = (p.before_url && p.after_url) || p.raw_url || p.raw_youtube_id;
    return '<div class="yp is-paused' + (bins ? ' has-pace' : '') + '" data-ui="1">' +
      '<video src="' + esc(p.video_url) + '" playsinline preload="auto"' + (t ? ' poster="' + esc(t) + '"' : '') + '></video>' +
      '<button type="button" class="yp-big" aria-label="Play"><span class="rp-logo play-badge" aria-hidden="true"><i class="rp-ring"></i><i class="rp-ring"></i>' + PLAY_TRI + '</span></button>' +
      '<span class="yp-spin" aria-hidden="true"></span>' +
      '<span class="yp-hint mono" aria-hidden="true"></span>' +
      '<div class="yp-end" hidden><p class="label mono">That was ' + esc(p.runtime || 'the cut') + (A && A.beats ? ' · ' + esc(A.beats) + ' visual beats' : '') + '</p>' +
        '<div class="yp-end-acts"><a class="send" href="#contact" data-goto-contact="' + esc(p.category || '') + '" data-project="' + esc(cleanTitle(p)) + '">Want one like this? <span class="arrow" aria-hidden="true">→</span></a>' +
        '<button type="button" class="yp-chip mono" data-yp="replay">' + ICON.replay + 'Replay</button>' +
        (hasRaw ? '<button type="button" class="yp-chip mono" data-yp="raw">See the raw footage</button>' : '') + '</div></div>' +
      '<div class="yp-ui">' +
        '<div class="yp-scrub" role="slider" tabindex="0" aria-label="Seek" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0">' +
          '<div class="yp-bars">' + bars + '</div><div class="yp-bars yp-done" aria-hidden="true">' + bars + '</div>' +
          '<b class="yp-head" aria-hidden="true"></b><em class="yp-tip mono" aria-hidden="true"></em></div>' +
        '<div class="yp-row mono">' +
          '<button type="button" class="yp-btn" data-yp="play" aria-label="Play">' + ICON.play + '</button>' +
          '<span class="yp-time"><b>0:00</b> / <span>' + esc(p.runtime ? p.runtime.replace(/^00:/, '0:') : '0:00') + '</span></span>' +
          (bins ? '<span class="yp-beat" title="Visual beats so far: every cut, punch-in and pop-up"><i aria-hidden="true"></i><b>0</b> / ' + esc(A.beats != null ? A.beats : bins.reduce(function (a, b) { return a + b; }, 0)) + ' beats</span>' : '') +
          '<span class="yp-gap"></span>' +
          '<button type="button" class="yp-btn yp-rate" data-yp="rate" title="Slow it down to see every cut">1×</button>' +
          '<span class="yp-volume"><button type="button" class="yp-btn yp-snd" data-yp="mute" aria-label="Mute">' + SPEAKER + '</button>' +
          (CAN_VOL ? '<span class="yp-volwrap" title="Volume (the mark is the recommended level)"><input class="yp-vol" type="range" min="0" max="100" step="1" value="' + Math.round(VIDEO_VOL * 100) + '" aria-label="Volume"></span>' : '') + '</span>' +
          '<button type="button" class="yp-btn" data-yp="full" aria-label="Full screen">' + ICON.full + '</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }
  function player(yp, p, A) {
    var v = yp.querySelector('video'), scrub = yp.querySelector('.yp-scrub'), done = yp.querySelector('.yp-done');
    var head = yp.querySelector('.yp-head'), tip = yp.querySelector('.yp-tip'), hint = yp.querySelector('.yp-hint');
    var timeEl = yp.querySelector('.yp-time b'), totEl = yp.querySelector('.yp-time > span'), beatEl = yp.querySelector('.yp-beat b');
    var ppBtn = yp.querySelector('[data-yp="play"]'), big = yp.querySelector('.yp-big'), endEl = yp.querySelector('.yp-end');
    var bins = A && A.pace_bins && A.pace_bins.length ? A.pace_bins : null, bs = (A && A.bin_seconds) || 2;
    var barEls = yp.querySelectorAll('.yp-bars:not(.yp-done) i'), lastBin = -1, alive = true, idleT = 0, raf = 0;
    var RATES = [1, 0.5, 0.25], rate = 0;
    function dur() { return isFinite(v.duration) && v.duration ? v.duration : (bins ? bins.length * bs : 0); }
    function paint() {
      var d = dur(), t = v.currentTime, f = d ? Math.min(1, t / d) : 0;
      yp.style.setProperty('--p', (f * 100).toFixed(2) + '%');
      timeEl.textContent = clock(t);
      scrub.setAttribute('aria-valuenow', Math.round(t)); scrub.setAttribute('aria-valuetext', clock(t) + ' of ' + clock(d));
      if (bins) {
        var bi = Math.min(bins.length - 1, Math.floor(t / bs));
        if (bi !== lastBin) {
          if (barEls[lastBin]) barEls[lastBin].classList.remove('now');
          if (barEls[bi]) barEls[bi].classList.add('now');
          lastBin = bi;
        }
        var n = 0; for (var k = 0; k < bi; k++) n += bins[k];
        n += Math.floor(bins[bi] * Math.min(1, (t - bi * bs) / bs));
        if (beatEl && beatEl.textContent !== String(n)) { beatEl.textContent = n; beatEl.parentNode.classList.remove('tick'); void beatEl.offsetWidth; beatEl.parentNode.classList.add('tick'); }
      }
    }
    function loop() { if (!alive) return; paint(); raf = requestAnimationFrame(loop); }
    function setPlaying(on) {
      yp.classList.toggle('is-paused', !on);
      ppBtn.innerHTML = on ? ICON.pause : ICON.play;
      ppBtn.setAttribute('aria-label', on ? 'Pause' : 'Play');
      big.setAttribute('aria-label', on ? 'Pause' : 'Play');
      cancelAnimationFrame(raf);
      if (on) { endEl.hidden = true; yp.classList.remove('is-end'); loop(); glowLoop(); poke(); } else { paint(); showUI(); }
    }
    function toggle() { if (v.paused || v.ended) { if (v.ended) v.currentTime = 0; v.play().catch(function () {}); } else v.pause(); }
    function seek(t) { v.currentTime = Math.max(0, Math.min(dur() - 0.05, t)); paint(); }
    function flash(text) { hint.textContent = text; hint.classList.remove('on'); void hint.offsetWidth; hint.classList.add('on'); }
    // controls fade out while it plays and nobody touches anything
    function showUI() { yp.setAttribute('data-ui', '1'); clearTimeout(idleT); }
    function poke() { showUI(); idleT = setTimeout(function () { if (!v.paused && !scrub.matches(':hover') && !yp.contains(document.activeElement && document.activeElement.closest('.yp-ui'))) yp.setAttribute('data-ui', '0'); }, 2400); }

    v.addEventListener('play', function () { setPlaying(true); });
    v.addEventListener('pause', function () { setPlaying(false); });
    v.addEventListener('waiting', function () { yp.classList.add('is-wait'); });
    ['playing', 'canplay', 'seeked'].forEach(function (e) { v.addEventListener(e, function () { yp.classList.remove('is-wait'); }); });
    v.addEventListener('loadedmetadata', function () { totEl.textContent = clock(v.duration); scrub.setAttribute('aria-valuemax', Math.round(v.duration)); paint(); });
    v.addEventListener('ended', function () { endEl.hidden = false; yp.classList.add('is-end'); showUI(); });
    var volEl = yp.querySelector('.yp-vol');
    function paintVol() {
      var on = v.muted ? 0 : Math.round(v.volume * 100);
      yp.classList.toggle('is-muted', v.muted || v.volume === 0);
      if (volEl) { if (document.activeElement !== volEl) volEl.value = on; volEl.style.setProperty('--v', on + '%'); volEl.setAttribute('aria-valuetext', on + '%'); }
    }
    v.addEventListener('volumechange', paintVol);
    if (volEl) {
      volEl.addEventListener('input', function () { var n = volEl.value / 100; v.volume = n; v.muted = n === 0; poke(); });
      volEl.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    }
    paintVol();

    // tap the picture: play/pause on a mouse; on touch the first tap brings the controls back, double-tap a side skips 5 s
    var lastTap = 0, tapT = 0;
    v.addEventListener('click', function (e) {
      if (e.pointerType === 'mouse' || !matchMedia('(hover: none)').matches) { toggle(); return; }
      var now = Date.now(), r = v.getBoundingClientRect(), side = (e.clientX - r.left) / r.width;
      if (now - lastTap < 300 && (side < 0.33 || side > 0.67)) { clearTimeout(tapT); seek(v.currentTime + (side < 0.5 ? -5 : 5)); flash(side < 0.5 ? '« 5s' : '5s »'); lastTap = 0; poke(); return; }
      lastTap = now;
      tapT = setTimeout(function () { if (yp.getAttribute('data-ui') === '0') poke(); else toggle(); }, 280);
    });
    big.addEventListener('click', toggle);
    yp.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') poke(); });
    yp.addEventListener('click', function (e) {
      var b = e.target.closest('[data-yp]'); if (!b) return;
      var k = b.getAttribute('data-yp');
      if (k === 'play') toggle();
      else if (k === 'replay') { v.currentTime = 0; v.play().catch(function () {}); }
      else if (k === 'mute') { v.muted = !v.muted; if (!v.muted && !v.volume) v.volume = VIDEO_VOL; }
      else if (k === 'rate') { rate = (rate + 1) % RATES.length; v.playbackRate = RATES[rate]; b.textContent = RATES[rate] === 0.25 ? '¼×' : RATES[rate] === 0.5 ? '½×' : '1×'; b.classList.toggle('on', rate > 0); flash(rate ? 'Slow-mo · watch the cuts' : 'Normal speed'); }
      else if (k === 'full') fullscreen();
      else if (k === 'raw') { lb.close(); if (YS.workView) { YS.workView('raw'); if (YS.goto) YS.goto(document.getElementById('work')); } }
      poke();
    });
    function fullscreen() {
      var d = document;
      if (d.fullscreenElement || d.webkitFullscreenElement) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
      if (yp.requestFullscreen) yp.requestFullscreen().catch(function () {});
      else if (yp.webkitRequestFullscreen) yp.webkitRequestFullscreen();
      else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen();   // iPhone: only the video itself can go full screen
    }
    yp.addEventListener('dblclick', function (e) { if (e.target === v && matchMedia('(hover: hover)').matches) fullscreen(); });

    // the pace bars are the seek bar: drag along them, hover to read the time
    function at(e) { var r = scrub.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); }
    var dragging = false, wasPlaying = false;
    scrub.addEventListener('pointerdown', function (e) {
      dragging = true; wasPlaying = !v.paused; v.pause();
      try { scrub.setPointerCapture(e.pointerId); } catch (x) {}
      yp.classList.add('is-drag'); seek(at(e) * dur());
    });
    scrub.addEventListener('pointermove', function (e) {
      var f = at(e); tip.textContent = clock(f * dur()); scrub.style.setProperty('--tip', (f * 100) + '%');
      if (dragging) seek(f * dur());
    });
    function release() { if (!dragging) return; dragging = false; yp.classList.remove('is-drag'); if (wasPlaying) v.play().catch(function () {}); }
    scrub.addEventListener('pointerup', release);
    scrub.addEventListener('pointercancel', release);

    function onKey(e) {
      if (!lb.open || e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      var k = e.key, d = dur();
      if (k === ' ' || k === 'k' || k === 'K') { if (e.target.closest && e.target.closest('button, a') && k === ' ') return; e.preventDefault(); toggle(); }
      else if (k === 'ArrowRight' || k === 'l' || k === 'L') { e.preventDefault(); seek(v.currentTime + 5); flash('5s »'); }
      else if (k === 'ArrowLeft' || k === 'j' || k === 'J') { e.preventDefault(); seek(v.currentTime - 5); flash('« 5s'); }
      else if (k === 'm' || k === 'M') { v.muted = !v.muted; flash(v.muted ? 'Muted' : 'Sound on'); }
      else if (k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); v.muted = false; v.volume = Math.max(0, Math.min(1, Math.round(v.volume * 10 + (k === 'ArrowUp' ? 1 : -1)) / 10)); flash('Volume ' + Math.round(v.volume * 100) + '%'); }
      else if (k === 'f' || k === 'F') fullscreen();
      else if (/^[0-9]$/.test(k)) seek(d * Number(k) / 10);
      else return;
      poke();
    }
    document.addEventListener('keydown', onKey);

    // ambient glow: a tiny copy of the picture, blown up and blurred behind the frame (skipped on slow phones)
    var glow = lb.querySelector('.yp-glow'), g = glow && glow.getContext('2d'), gT = 0;
    function glowLoop() {
      if (!g || reduced || document.documentElement.classList.contains('lite')) return;
      clearTimeout(gT);
      (function step() {
        if (!alive || v.paused) return;
        try { glow.width = 32; glow.height = 18; g.drawImage(v, 0, 0, 32, 18); glow.classList.add('on'); } catch (x) {}
        gT = setTimeout(step, 180);
      })();
    }
    v.addEventListener('loadeddata', function () { if (g && !reduced) { try { glow.width = 32; glow.height = 18; g.drawImage(v, 0, 0, 32, 18); glow.classList.add('on'); } catch (x) {} } });

    // it opens because someone asked to watch: start with sound, and if the browser says no, show the big button
    var go = v.play();
    if (go && go.catch) go.catch(function () { setPlaying(false); });
    paint();
    return function () { alive = false; clearTimeout(idleT); clearTimeout(gT); cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey); v.pause(); v.removeAttribute('src'); v.load(); };
  }
  function jumpToBreakdown() {
    var sec = lb.querySelector('.lb-breakdown');
    if (!sec) return;
    sec.classList.remove('spot'); void sec.offsetWidth; sec.classList.add('spot');
    var rail = lb.querySelector('.lb-rail');
    var scroller = rail && rail.scrollHeight > rail.clientHeight + 4 && getComputedStyle(rail).overflowY !== 'visible' ? rail : lb;
    var top = sec.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 12;
    scroller.scrollTo({ top: top, behavior: reduced ? 'auto' : 'smooth' });
  }


  if (lb) {
    lb.addEventListener('click', function (e) {
      if (e.target === lb) { lb.close(); return; }
      var s = e.target.closest('[data-step]');
      if (s) { openLightbox(current + Number(s.getAttribute('data-step'))); return; }
      if (e.target.closest('[data-jump]')) { jumpToBreakdown(); return; }
      if (e.target.closest('[data-close]')) lb.close();
    });
    // arrows step between projects while the popup is open (unless a video player has focus)
    document.addEventListener('keydown', function (e) {
      if (!lb.open || e.altKey || e.ctrlKey || e.metaKey || !lb.querySelector('[data-step]') || lb.querySelector('.yp')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); openLightbox(current + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); openLightbox(current - 1); }
    });
    window.addEventListener('resize', function () { var m = lb.querySelector('.lb-main'), r = lb.querySelector('.lb-rail'); if (m && r) r.style.maxHeight = innerWidth > 900 ? Math.max(360, m.offsetHeight) + 'px' : ''; });
    lb.addEventListener('close', function () {
      if (ypStop) { ypStop(); ypStop = null; }
      lb.innerHTML = '';
      document.documentElement.classList.remove('modal-open');
      if (YS.lenis) YS.lenis.start();
    });
  }

  /* ================= PLAYGROUND ================= */
  function renderPlayground(projects) {
    var box = document.getElementById('compare');
    if (!box) return;
    var tabs = document.getElementById('play-tabs');
    var before = document.getElementById('cmp-before');
    var after = document.getElementById('cmp-after');
    var range = document.getElementById('cmp-range');

    var title = document.getElementById('cmp-title');
    var kicker = document.getElementById('cmp-kicker');
    var stat = document.getElementById('cmp-stat');
    var actions = document.getElementById('cmp-actions');
    var nav = document.getElementById('play-nav');
    var count = document.getElementById('play-count');

    // A pair is either two self-hosted clips (before_url/after_url, played in sync)
    // or a YouTube pair (raw_youtube_id + the project's youtube_id): stills to compare, both cuts one click away.
    var pairs = YS.work.real.filter(function (p) { return (p.before_url && p.after_url) || ((p.raw_url || p.raw_youtube_id) && (p.youtube_id || p.video_url)); }).map(function (p) {
      var cat = catById[p.category] || {};
      return {
        p: p, label: p.title, cat: cat.label || '',
        before: p.before_url || p.raw_url || p.raw_thumbnail_url || yt(p.raw_youtube_id),
        beforeYt: !p.before_url && p.raw_youtube_id ? p.raw_youtube_id : '',
        after: p.after_url || p.preview_url || p.thumbnail_url || yt(p.youtube_id),
        poster: p.thumbnail_url || (p.youtube_id ? yt(p.youtube_id) : ''),
        thumb: p.thumbnail_url || (p.youtube_id ? yt(p.youtube_id) : ''),
        l: p.before_label || 'Raw', r: p.after_label || 'Final', demo: false
      };
    });
    if (!pairs.length) pairs.push({ label: 'Demo · Colour grade', cat: 'Colour', before: HERO_VIDEO, after: HERO_VIDEO, poster: './assets/cat-side.webp', thumb: './assets/cat-side.webp', l: 'Log / raw', r: 'Graded', demo: true });

    function yt(id) { return id ? 'https://i.ytimg.com/vi/' + encodeURIComponent(id) + '/maxresdefault.jpg' : ''; }
    function ytFallback(img) {   // maxres does not exist for every upload: YouTube then serves a 120px placeholder
      img.addEventListener('load', function () {
        if (img.naturalWidth <= 120 && /maxresdefault/.test(img.src)) img.src = img.src.replace('maxresdefault', 'mqdefault');
      });
    }

    function mediaEl(url, poster) {
      var el;
      if (isVideo(url)) {
        el = document.createElement('video');
        el.muted = true; el.loop = true; el.playsInline = true; el.autoplay = !reduced;
        el.setAttribute('muted', ''); el.setAttribute('playsinline', '');
        if (poster) el.poster = poster;
        el.src = url;
        el.addEventListener('error', function () {
          if (!poster) return;
          var img = document.createElement('img'); img.src = poster; img.alt = '';
          el.replaceWith(img);
        });
      } else {
        el = document.createElement('img');
        el.alt = ''; ytFallback(el);
        el.addEventListener('error', function () {
          var ph = document.createElement('div');
          ph.className = 'still-fallback';
          ph.innerHTML = '<span>Raw footage</span><small class="mono">Unedited, as received</small>';
          if (el.parentNode) el.replaceWith(ph);
        });
        el.src = url;
      }
      return el;
    }

    function watchBtn(label, sub, item) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'watch';
      b.innerHTML = '<i aria-hidden="true">▶</i><span>' + esc(label) + (sub ? '<small class="mono">' + esc(sub) + '</small>' : '') + '</span>';
      b.addEventListener('click', function () { if (typeof item === 'function') item(); else openLightbox(item); });
      return b;
    }

    /* ---- synced playback --------------------------------------------------------------
       Raw (left) and final (right) only start together, once BOTH can play. If either one
       stalls, the other pauses until it catches up. Raw comes from a self-hosted clip when
       there is one, otherwise from YouTube (muted, no controls). Nothing loads until the
       slider scrolls into view. If the raw cannot load, both sides stay on still frames.   */
    var badge = document.createElement('span');
    badge.className = 'sync-badge mono';
    badge.setAttribute('aria-live', 'polite');
    box.appendChild(badge);
    function setState(st, msg) { box.dataset.sync = st; badge.textContent = msg || ''; }

    var ytApi = null;
    function loadYT() {
      if (ytApi) return ytApi;
      ytApi = new Promise(function (resolve, reject) {
        if (window.YT && window.YT.Player) { resolve(window.YT); return; }
        var prev = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = function () { if (prev) prev(); resolve(window.YT); };
        var s = document.createElement('script');
        s.src = 'https://www.youtube.com/iframe_api'; s.async = true;
        s.onerror = function () { ytApi = null; reject(new Error('YouTube API unavailable')); };
        document.head.appendChild(s);
      });
      return ytApi;
    }

    var sync = null, boxVisible = false;
    var soundSide = 'off', soundVol = VIDEO_VOL;
    // one sound button on the video: Off, then Final, then Raw
    var SIDES = ['off', 'final', 'raw'], LBL = { off: 'Sound off', final: 'Final sound', raw: 'Raw sound' };
    var sndWrap = document.createElement('button');
    sndWrap.type = 'button';
    sndWrap.className = 'cmp-snd mono';
    sndWrap.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    box.appendChild(sndWrap);
    function applySound() {
      sndWrap.innerHTML = SPEAKER + '<span>' + LBL[soundSide] + '</span>';
      sndWrap.setAttribute('aria-label', LBL[soundSide] + '. Change sound');
      sndWrap.classList.toggle('on', soundSide !== 'off');
      if (!sync) { announce('compare', false); return; }
      var playing = sync.started && boxVisible && !document.hidden;
      if (sync.fin) { sync.fin.muted = soundSide !== 'final'; sync.fin.volume = soundVol; }
      if (sync.rawVid) { sync.rawVid.muted = soundSide !== 'raw'; sync.rawVid.volume = soundVol; }
      if (sync.player && sync.player.mute) {
        if (soundSide === 'raw') { sync.player.unMute(); sync.player.setVolume(Math.round(soundVol * 100)); } else sync.player.mute();
      }
      announce('compare', soundSide !== 'off' && playing);
    }
    sndWrap.addEventListener('click', function (e) { e.stopPropagation(); soundSide = SIDES[(SIDES.indexOf(soundSide) + 1) % SIDES.length]; applySound(); });
    applySound();
    function teardown() {
      if (!sync) return;
      sync.dead = true;
      clearTimeout(sync.timer);
      if (sync.player && sync.player.destroy) { try { sync.player.destroy(); } catch (e) {} }
      if (sync.fin) sync.fin.pause();
      if (sync.rawVid) sync.rawVid.pause();
      if (sync.tap) sync.tap.remove();
      sync = null;
      box.classList.remove('raw-live');
      setState('');
    }
    function silentVideo(url, poster) {
      var v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'none';
      v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
      if (poster) v.poster = poster;
      v.dataset.src = url;
      return v;
    }

    function setupMedia(pr) {
      teardown();
      var finUrl = isVideo(pr.after) ? pr.after : '';
      var rawUrl = isVideo(pr.before) ? pr.before : '';
      var useYt = !rawUrl && pr.beforeYt && finUrl && !reduced;

      // simple cases: demo / stills only / reduced motion — no syncing needed
      if (pr.demo || !finUrl || (!rawUrl && !useYt)) {
        var a0 = mediaEl(pr.after, pr.poster), b0 = mediaEl(pr.before, '');
        if (a0.tagName === 'VIDEO' && !pr.demo) { a0.autoplay = false; a0.removeAttribute('autoplay'); }
        after.appendChild(a0); before.appendChild(b0);
        if (a0.tagName === 'VIDEO' && b0.tagName === 'VIDEO') a0.addEventListener('timeupdate', function () { if (Math.abs(b0.currentTime - a0.currentTime) > 0.15) b0.currentTime = a0.currentTime; });
        return;
      }

      var s = sync = { fin: silentVideo(finUrl, pr.poster), rawVid: null, player: null, rawOK: false, finOK: false, started: false, begun: false, dead: false, timer: 0 };
      after.appendChild(s.fin);
      // the raw side always shows a still first, so it is never blank
      var still = mediaEl(pr.beforeYt ? yt(pr.beforeYt) : (pr.p && pr.p.raw_thumbnail_url) || '', '');
      if (still.tagName === 'IMG' && still.getAttribute('src')) before.appendChild(still);
      if (rawUrl) { s.rawVid = silentVideo(rawUrl, ''); s.rawVid.className = 'raw-clip'; before.appendChild(s.rawVid); }
      var holder = null;
      if (useYt) { holder = document.createElement('div'); holder.className = 'yt-wrap'; holder.innerHTML = '<div></div>'; before.appendChild(holder); }
      setState('idle', '');

      function playBoth() {
        if (s.dead || !boxVisible) return;
        if (s.player) s.player.playVideo();
        if (s.rawVid) s.rawVid.play().catch(function () {});
        s.fin.play().catch(function () {});
      }
      function pauseBoth() {
        if (s.player && s.player.pauseVideo) s.player.pauseVideo();
        if (s.rawVid) s.rawVid.pause();
        s.fin.pause();
      }
      function go() {
        if (s.dead || s.started || !s.rawOK || !s.finOK || !boxVisible) return;
        s.started = true;
        clearTimeout(s.timer);
        s.fin.currentTime = 0;
        if (s.player) s.player.seekTo(0, true);
        if (s.rawVid) s.rawVid.currentTime = 0;
        box.classList.add('raw-live');
        setState('live', '');
        playBoth();
        applySound();
      }
      function fail() {
        if (s.dead || s.started || s.tapped) return;
        clearTimeout(s.timer);
        if (s.player && s.player.destroy) { try { s.player.destroy(); } catch (e) {} s.player = null; }
        pauseBoth();
        box.classList.remove('raw-live');
        if (!pr.beforeYt) { setState('stills', ''); return; }
        setState('tap', '');
        var tap = document.createElement('button');
        tap.type = 'button'; tap.className = 'raw-tap';
        tap.innerHTML = '<i aria-hidden="true">▶</i><span>Play raw + final</span>';
        tap.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
        tap.addEventListener('click', function (e) {
          e.stopPropagation();
          tap.remove();
          var w = document.createElement('div'); w.className = 'yt-wrap';
          w.innerHTML = '<iframe allow="autoplay; encrypted-media" title="Raw footage" src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(pr.beforeYt) +
            '?autoplay=1&mute=1&controls=0&loop=1&playlist=' + encodeURIComponent(pr.beforeYt) + '&playsinline=1&rel=0&modestbranding=1"></iframe>';
          before.appendChild(w);
          box.classList.add('raw-live');
          s.tapped = true; s.started = true;    // the tap is the user's go: keep both sides running from here
          if (!s.fin.src) { s.fin.src = s.fin.dataset.src; s.fin.load(); }
          s.fin.preload = 'auto';
          try { s.fin.currentTime = 0; } catch (err) {}
          var again = function () { if (!s.dead && boxVisible && s.fin.paused) s.fin.play().catch(function () {}); };
          s.fin.play().catch(function () { s.fin.addEventListener('canplay', again, { once: true }); });
          setState('live', '');
        });
        box.appendChild(tap);
        s.tap = tap;
      }

      // final side
      function finReady() { if (!s.finOK) { s.finOK = true; go(); } }
      s.fin.addEventListener('canplay', finReady);
      s.fin.addEventListener('loadeddata', finReady);
      s.fin.addEventListener('waiting', function () { if (!s.started) return; if (s.player) s.player.pauseVideo(); if (s.rawVid) s.rawVid.pause(); setState('buffering', 'Buffering…'); });
      s.fin.addEventListener('playing', function () { if (!s.started) return; if (s.player && boxVisible) s.player.playVideo(); if (s.rawVid && boxVisible) s.rawVid.play().catch(function () {}); setState('live', ''); });
      s.fin.addEventListener('error', fail);

      // self-hosted raw side
      if (s.rawVid) {
        s.rawVid.addEventListener('canplay', function () { if (!s.rawOK) { s.rawOK = true; go(); } });
        s.rawVid.addEventListener('waiting', function () { if (s.started) { s.fin.pause(); setState('buffering', 'Buffering…'); } });
        s.rawVid.addEventListener('playing', function () { if (s.started && boxVisible) { s.fin.play().catch(function () {}); setState('live', ''); } });
        s.rawVid.addEventListener('error', fail);
      }

      s.begin = function () {
        if (s.begun || s.dead) return;
        s.begun = true;
        setState('loading', 'Loading raw + final…');
        s.timer = setTimeout(fail, 15000);
        s.fin.src = s.fin.dataset.src; s.fin.preload = 'auto'; s.fin.load();
        // phones (iOS above all) often won't fetch a video until it is asked to play: start the muted
        // final, then hold it on its first frame until the raw side is ready too
        var kick = s.fin.play();
        if (kick && kick.then) kick.then(function () { if (!s.started) s.fin.pause(); if (!s.finOK) { s.finOK = true; go(); } }, function () {});
        if (s.rawVid) { s.rawVid.src = s.rawVid.dataset.src; s.rawVid.preload = 'auto'; s.rawVid.load(); }
        if (holder) {
          loadYT().then(function (YT) {
            if (s.dead) return;
            s.player = new YT.Player(holder.firstChild, {
              host: 'https://www.youtube-nocookie.com',
              videoId: pr.beforeYt,
              playerVars: { autoplay: 1, mute: 1, controls: 0, loop: 1, playlist: pr.beforeYt, playsinline: 1, rel: 0, modestbranding: 1, iv_load_policy: 3, disablekb: 1, fs: 0, enablejsapi: 1, origin: location.origin },
              events: {
                onReady: function (e) { if (s.dead) return; e.target.mute(); e.target.playVideo(); },
                onStateChange: function (e) {
                  if (s.dead) return;
                  var YS_ = window.YT.PlayerState;
                  if (e.data === YS_.PLAYING) {
                    if (!s.rawOK) { s.rawOK = true; if (!s.started) e.target.pauseVideo(); go(); return; }
                    if (s.started && boxVisible && s.fin.paused) s.fin.play().catch(function () {});
                    if (s.started) setState('live', '');
                  } else if (e.data === YS_.BUFFERING && s.started) {
                    s.fin.pause(); setState('buffering', 'Buffering…');
                  } else if (e.data === YS_.ENDED) {
                    e.target.seekTo(0, true); e.target.playVideo();
                  }
                },
                onError: fail
              }
            });
          }).catch(fail);
        }
      };
      if (boxVisible) s.begin();
    }

    // load and play only while the Playground is the section on screen. (Sections are stacked
    // and stay pinned underneath later ones, so IntersectionObserver would call them "visible".)
    var host = box.closest('main > section');
    function onVisChange() {
      setTimeout(applySound, 0);
      if (!sync) return;
      if (boxVisible) { if (!sync.begun) sync.begin(); else if (sync.started) { if (sync.player) sync.player.playVideo(); if (sync.rawVid) sync.rawVid.play().catch(function () {}); sync.fin.play().catch(function () {}); } }
      else if (sync.started) { if (sync.player && sync.player.pauseVideo) sync.player.pauseVideo(); if (sync.rawVid) sync.rawVid.pause(); sync.fin.pause(); }
    }
    function checkVis() {
      var vis;
      if (YS.sections && YS.currentIndex && host) {
        var r = box.getBoundingClientRect();
        vis = YS.sections[YS.currentIndex()] === host && r.bottom > 0 && r.top < innerHeight;
      } else {
        var rr = box.getBoundingClientRect();
        vis = rr.bottom > 0 && rr.top < innerHeight;
      }
      if (vis !== boxVisible) { boxVisible = vis; onVisChange(); }
    }
    var visRaf = 0;
    window.addEventListener('scroll', function () { if (!visRaf) visRaf = requestAnimationFrame(function () { visRaf = 0; checkVis(); }); }, { passive: true });
    window.addEventListener('resize', checkVis);
    document.addEventListener('ys:rawview', function () { setTimeout(checkVis, 0); });
    setTimeout(checkVis, 0);
    document.addEventListener('visibilitychange', function () {
      if (!sync || !sync.started) return;
      if (document.hidden) { if (sync.player && sync.player.pauseVideo) sync.player.pauseVideo(); if (sync.rawVid) sync.rawVid.pause(); sync.fin.pause(); }
      else if (boxVisible) { if (sync.player) sync.player.playVideo(); if (sync.rawVid) sync.rawVid.play().catch(function () {}); sync.fin.play().catch(function () {}); }
    });

    var cur = 0;
    function show(i, scrollStrip) {
      cur = (i + pairs.length) % pairs.length;
      var pr = pairs[cur], p = pr.p;
      before.innerHTML = ''; after.innerHTML = '';
      before.classList.toggle('demo', pr.demo); after.classList.toggle('demo', pr.demo);
      setupMedia(pr);
      document.getElementById('cmp-l').textContent = pr.l;
      document.getElementById('cmp-r').textContent = pr.r;
      kicker.textContent = (pr.cat ? pr.cat + ' · ' : '') + 'Transformation ' + String(cur + 1).padStart(2, '0');
      title.textContent = pr.label;
      stat.textContent = p && p.raw_runtime && p.runtime ? p.raw_runtime + ' of footage → ' + p.runtime + ' final cut' : '';
      actions.innerHTML = '';
      if (p && p.raw_url) actions.appendChild(watchBtn('Watch raw', p.raw_runtime, { title: p.title, kicker: 'Raw footage', category: p.category, video_url: p.raw_url, runtime: p.raw_runtime, summary: 'The unedited footage, exactly as we received it. Compare it with the final cut.' }));
      else if (p && p.raw_youtube_id) actions.appendChild(watchBtn('Watch raw', p.raw_runtime, { title: p.title, kicker: 'Raw footage', category: p.category, youtube_id: p.raw_youtube_id, runtime: p.raw_runtime, raw: true, summary: 'The unedited footage, exactly as we received it. Compare it with the final cut.' }));
      if (p && (p.youtube_id || p.video_url)) actions.appendChild(watchBtn('Watch final', p.runtime, function () { watchProject(p); }));
      count.textContent = String(cur + 1).padStart(2, '0') + ' / ' + String(pairs.length).padStart(2, '0');
      if (p) YS.work.select(p, 'playground');
      Array.prototype.forEach.call(tabs.children, function (t, j) {
        t.setAttribute('aria-current', String(cur === j));
        if (cur === j && scrollStrip) tabs.scrollTo({ left: t.offsetLeft - tabs.clientWidth / 2 + t.offsetWidth / 2, behavior: reduced ? 'auto' : 'smooth' });
      });
    }

    tabs.innerHTML = '';
    pairs.forEach(function (pr, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'pthumb'; b.setAttribute('role', 'listitem');
      b.setAttribute('aria-label', pr.label);
      b.innerHTML = '<span class="pt-img">' + (pr.thumb ? '<img src="' + esc(pr.thumb) + '" alt="" loading="lazy">' : '') + '<b class="mono">' + String(i + 1).padStart(2, '0') + '</b></span>' +
        '<span class="pt-title">' + esc(pr.label) + '</span>';
      var im = b.querySelector('img'); if (im) ytFallback(im);
      b.addEventListener('click', function () { show(i, true); });
      tabs.appendChild(b);
    });
    var real = !pairs[0].demo;
    dragScroll(tabs);
    tabs.hidden = !real || pairs.length < 2;
    nav.hidden = !real || pairs.length < 2;
    nav.addEventListener('click', function (e) { var s = e.target.closest('[data-pstep]'); if (s) show(cur + Number(s.getAttribute('data-pstep')), true); });
    // follow Work: a project picked there comes up here too, when it has a raw-to-final pair
    YS.work.on(function (p, from) {
      if (from === 'playground') return;
      for (var k = 0; k < pairs.length; k++) if (pairs[k].p === p) { if (k !== cur) show(k, true); return; }
    });
    var start = 0;
    pairs.forEach(function (pr, k) { if (pr.p && pr.p === YS.work.current) start = k; });
    show(start);

    // slider: drag anywhere on the frame; the hidden range keeps keyboard access
    var wrap = box.parentNode;
    function setPos(v) { v = Math.max(0, Math.min(100, v)); box.style.setProperty('--pos', v + '%'); wrap.style.setProperty('--pos', v + '%'); range.value = v; }
    function fromEvent(e) { var r = box.getBoundingClientRect(); setPos((e.clientX - r.left) / r.width * 100); }
    var dragging = false;
    box.addEventListener('pointerdown', function (e) { quest('slider'); box.classList.add('touched'); dragging = true; box.classList.add('active'); box.setPointerCapture(e.pointerId); fromEvent(e); });
    box.addEventListener('pointermove', function (e) { if (dragging) fromEvent(e); });
    ['pointerup', 'pointercancel'].forEach(function (ev) { box.addEventListener(ev, function () { dragging = false; box.classList.remove('active'); }); });
    range.addEventListener('input', function () { setPos(Number(range.value)); quest('slider'); });
    var hovering = false;
    box.addEventListener('pointerenter', function () { hovering = true; });
    box.addEventListener('pointerleave', function () { hovering = false; });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (document.documentElement.classList.contains('modal-open')) return;
      var t = e.target;
      if (t !== range && t.closest && t.closest('input, textarea, select, [contenteditable]')) return;
      var r = box.getBoundingClientRect();
      var onScreen = r.top < innerHeight * 0.75 && r.bottom > innerHeight * 0.25;
      if (!(hovering || onScreen || t === range)) return;
      e.preventDefault();
      dragging = false;
      var stepSize = e.shiftKey ? 12 : 4;
      setPos(Number(range.value) + (e.key === 'ArrowRight' ? stepSize : -stepSize));
      box.classList.add('active');
      clearTimeout(box._kt); box._kt = setTimeout(function () { box.classList.remove('active'); }, 400);
    });

    // the cat rides the seam and watches the frame
    var seamCat = wrap.querySelector('.cmp-cat');
    if (seamCat && YS.catStage) YS.catStage(seamCat, { mode: 'peek', host: host, watch: box });

    // first time it scrolls into view: a little sweep so people see it moves
    if (!reduced && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (en) {
        if (!en[0].isIntersecting) return;
        io.disconnect();
        var keys = [50, 18, 82, 50], k = 0, t0 = null;
        function frame(t) {
          if (dragging) return;
          if (!t0) t0 = t;
          var d = (t - t0) / 700;
          if (d >= 1) { k++; t0 = t; d = 0; if (k >= keys.length - 1) { setPos(50); return; } }
          var e = 1 - Math.pow(1 - d, 3);
          setPos(keys[k] + (keys[k + 1] - keys[k]) * e);
          requestAnimationFrame(frame);
        }
        setTimeout(function () { requestAnimationFrame(frame); }, 400);
      }, { threshold: 0.5 });
      io.observe(box);
    }
  }
})();
