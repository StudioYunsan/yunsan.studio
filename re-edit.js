/* Yunsan Studio — the before/after re-edit page (re-edit.html, served at /before-after).
   Two players, one transport: press play once and both sides run together; the "Hear" switch picks
   whose sound you get. Phones show one side at a time (Before / After tabs) and keep both in sync.
   Each side is a YouTube embed (IFrame API) or a self-hosted <video>; both sit behind the same
   little adapter (play, pause, seek, time, duration, mute). Nothing is drawn over either video.
   Data: re-edits.js (YS.reEdits).                                                                  */
(function () {
  'use strict';
  var YS = window.YS || {}, ALL = YS.reEdits || {};
  var root = document.getElementById('re-stage');
  if (!root) return;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(t) { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ':' + ('0' + (t % 60)).slice(-2); }

  // one page, every pair that has its raw footage, stacked (BrentTV first, then Daisy Sue)
  var keys = Object.keys(ALL).filter(function (k) { return !ALL[k].pending && !ALL[k].soon; });
  if (!keys.length) return;
  var ytWaiters = [];
  function whenYT(fn) {
    if (window.YT && window.YT.Player) return fn();
    ytWaiters.push(fn);
    if (ytWaiters.length > 1) return;
    var prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function () { if (prev) prev(); ytWaiters.splice(0).forEach(function (f) { f(); }); };
    var sc = document.createElement('script'); sc.src = 'https://www.youtube.com/iframe_api'; sc.async = true;
    sc.onerror = function () { document.querySelectorAll('.re-stage').forEach(function (s) { s.classList.add('is-offline'); }); };
    document.head.appendChild(sc);
  }
  keys.forEach(function (k, i) {
    var stage = i ? document.createElement('section') : root;
    if (i) { stage.className = 're-stage'; root.parentNode.insertBefore(stage, document.querySelector('.re-page .svc-cta')); }
    stage.id = 're-' + k;
    mount(ALL[k], stage, k);
  });

  function mount(item, stage, uid) {
    /* ---- players ----------------------------------------------------------------------------- */
    var sides = { before: item.before || {}, after: item.after || {} };
    var players = {}, hear = 'after', ready = 0, need = 0;

    function sideHTML(k) {
      var s = sides[k];
      return '<figure class="re-side" data-side="' + k + '">' +
        '<figcaption class="mono"><b>' + (k === 'before' ? 'Before' : 'After') + '</b>' +
        (s.yt || s.src ? '<button type="button" class="re-hear" data-hear="' + k + '" aria-pressed="false"><i aria-hidden="true"></i>Sound</button>' : '') + '</figcaption>' +
        '<div class="re-frame"><div class="re-host" id="re-host-' + uid + '-' + k + '"></div>' +
        // our own thumbnail over a YouTube side until the first play (YouTube shows the upload's old one)
        (s.yt && s.poster ? '<img class="re-poster" src="' + esc(s.poster) + '" alt="" decoding="async">' : '') +
        (!s.yt && !s.src ? '<p class="re-missing mono"><small>Coming soon</small></p>' : '') +
        '</div></figure>';
    }
    stage.innerHTML = '<h2 class="re-who">' + esc(item.creator) + '</h2><div class="re-tabs mono" role="tablist">' +
        '<button type="button" role="tab" data-tab="before">Before</button><button type="button" role="tab" data-tab="after">After</button></div>' +
      '<div class="re-pair">' + sideHTML('before') + sideHTML('after') + '</div>' +
      '<div class="re-transport mono">' +
        '<button type="button" class="re-play" aria-label="Play both"><span class="i-play" aria-hidden="true">▶</span><span class="i-pause" aria-hidden="true">❚❚</span><b>Play both</b></button>' +
        '<input class="re-scrub" type="range" min="0" max="1000" value="0" step="1" aria-label="Seek both">' +
        '<span class="re-time">0:00 / 0:00</span></div>';

    var pair = stage.querySelector('.re-pair');
    var playBtn = stage.querySelector('.re-play'), scrub = stage.querySelector('.re-scrub'), timeEl = stage.querySelector('.re-time');
    stage.querySelectorAll('.re-poster').forEach(function (im) { im.addEventListener('click', function () { if (!stage.classList.contains('has-played')) playBtn.click(); }); });

    // phones: one side at a time (After first); both keep running underneath, so switching is instant
    function tab(k) {
      pair.setAttribute('data-show', k);
      stage.querySelectorAll('[data-tab]').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.tab === k)); });
      if (window.matchMedia('(max-width: 760px)').matches) setHear(k);
    }
    stage.querySelectorAll('[data-tab]').forEach(function (b) { b.addEventListener('click', function () { tab(b.dataset.tab); }); });

    function setHear(k) {
      if (!players[k]) return;
      hear = k;
      Object.keys(players).forEach(function (j) { players[j].mute(j !== k); });
      stage.querySelectorAll('[data-hear]').forEach(function (b) {
        var on = b.dataset.hear === k;
        b.setAttribute('aria-pressed', String(on));
        b.closest('.re-side').classList.toggle('is-heard', on);
      
      });
    }
    stage.querySelectorAll('[data-hear]').forEach(function (b) { b.addEventListener('click', function () { setHear(b.dataset.hear); }); });

    /* adapters */
    function htmlPlayer(host, s) {
      var v = document.createElement('video');
      v.src = s.src; v.preload = 'metadata'; v.playsInline = true; v.setAttribute('playsinline', '');
      if (s.poster) v.poster = s.poster;
      host.appendChild(v);
      v.addEventListener('loadedmetadata', once);
      return {
        play: function () { var p = v.play(); if (p && p.catch) p.catch(function () {}); },
        pause: function () { v.pause(); },
        seek: function (t) { v.currentTime = t; },
        time: function () { return v.currentTime || 0; },
        duration: function () { return v.duration || 0; },
        playing: function () { return !v.paused && !v.ended; },
        mute: function (on) { v.muted = on; }
      };
    }
    function ytPlayer(host, s) {
      var api = { p: null, ok: false };
      whenYT(function () {
        api.p = new window.YT.Player(host, {
          host: 'https://www.youtube-nocookie.com', videoId: s.yt,
          playerVars: { controls: 0, rel: 0, modestbranding: 1, playsinline: 1, disablekb: 1, iv_load_policy: 3, fs: 0 },
          events: {
            onReady: function () { api.ok = true; once(); },
            onStateChange: function (e) { if (e.data === 0) ended(); }
          }
        });
      });
      function call(fn, a, b) { try { return api.ok ? api.p[fn](a, b) : undefined; } catch (e) { return undefined; } }
      return {
        play: function () { call('playVideo'); },
        pause: function () { call('pauseVideo'); },
        seek: function (t) { call('seekTo', t, true); },
        time: function () { return call('getCurrentTime') || 0; },
        duration: function () { return call('getDuration') || 0; },
        playing: function () { return call('getPlayerState') === 1; },
        mute: function (on) { call(on ? 'mute' : 'unMute'); }
      };
    }
    // build only when the stage is near the screen (keeps YouTube off the first paint)
    var built = false;
    function build() {
      if (built) return; built = true;
      ['before', 'after'].forEach(function (k) {
        var s = sides[k], host = document.getElementById('re-host-' + uid + '-' + k);
        if (s.src) { need++; players[k] = htmlPlayer(host, s); }
        else if (s.yt) { need++; players[k] = ytPlayer(host, s); }
      });
      if (!players.before) { stage.classList.add('is-single'); playBtn.querySelector('b').textContent = 'Play'; }
    }
    function once() {
      if (++ready < need) return;
      stage.classList.add('is-ready');
      setHear(players.after ? 'after' : 'before');
    }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); build(); } }, { rootMargin: '300px' });
      io.observe(stage);
    } else build();
    tab('after');

    /* ---- one transport for both ------------------------------------------------------------- */
    var lead = function () { return players.after || players.before; };
    var on = false, dragging = false;
    function each(fn) { Object.keys(players).forEach(function (k) { fn(players[k], k); }); }
    function setOn(v) { on = v; stage.classList.toggle('is-playing', v); if (v) stage.classList.add('has-played'); playBtn.querySelector('b').textContent = v ? 'Pause' : (players.before ? 'Play both' : 'Play'); playBtn.setAttribute('aria-label', v ? 'Pause both' : 'Play both'); }
    function ended() { if (!lead() || lead().time() >= lead().duration() - 0.3) { each(function (p) { p.pause(); }); setOn(false); } }
    playBtn.addEventListener('click', function () {
      if (!built) build();
      if (on) { each(function (p) { p.pause(); }); setOn(false); return; }
      var L = lead(); if (!L) return;
      if (L.duration() && L.time() >= L.duration() - 0.3) each(function (p) { p.seek(0); });
      else { var t = L.time(); each(function (p) { if (p !== L) p.seek(Math.min(t, p.duration() || t)); }); }
      each(function (p) { p.play(); });
      setOn(true);
    });
    scrub.addEventListener('input', function () {
      dragging = true;
      var L = lead(); if (!L || !L.duration()) return;
      var t = scrub.value / 1000 * L.duration();
      each(function (p) { p.seek(Math.min(t, (p.duration() || t) - 0.05)); });
      timeEl.textContent = fmt(t) + ' / ' + fmt(L.duration());
    });
    scrub.addEventListener('change', function () { dragging = false; });

    // keep the two sides within a few frames of each other while they play
    setInterval(function () {
      var L = lead(); if (!L) return;
      var d = L.duration(), t = L.time();
      if (!dragging && d) { scrub.value = Math.round(t / d * 1000); timeEl.textContent = fmt(t) + ' / ' + fmt(d); }
      if (!on) return;
      each(function (p) {
        if (p === L) return;
        var pd = p.duration();
        if (pd && t < pd && Math.abs(p.time() - t) > 0.25) p.seek(t);
        if (!p.playing() && t < pd - 0.3) p.play();
      });
      if (d && t >= d - 0.2 && !L.playing()) ended();
    }, 250);

  }
})();
