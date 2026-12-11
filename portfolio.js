/* Yunsan Studio — Work (the in-place player and its list), project lightbox and the Raw-to-final playground */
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
  var MAXI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="mx-o" d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path class="mx-i" d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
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
  // the creator on camera (YS.featuring in data.js), as a small "ft. Name ↗" link to their channel
  function featHTML(id) {
    var f = id && YS.featuring && YS.featuring[id];
    return f ? ' · <a class="wt-ft" href="' + esc(f.href) + '" target="_blank" rel="noopener noreferrer">ft. ' + esc(f.name) + ' <span aria-hidden="true">↗</span></a>' : '';
  }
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
    renderTheatre(real, feat);
  }

  /* ---- Work, on one screen: the big player plays every video right here (never in a pop-up), with arrows on
     either side to step through them. While Work is on screen the player loops the chosen video's preview without
     sound; Watch, a tap on the picture or a tile below plays the whole video in place, with sound. (The "How we cut
     it" breakdown on this screen was removed: Yunsan, 2026-12-11.) ---- */
  function pad2(n) { return String(n).padStart(2, '0'); }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  // a row's one line: what is in the edit, from the measured techniques (every video has a hook, so that one is skipped)
  function rowLine(p) {
    var t = ((p.analysis && p.analysis.techniques) || []).filter(function (s) { return !/^hook/i.test(s); }).slice(0, 3);
    return (t.length ? t : (p.services || [])).join(', ');
  }
  function kindName(c) { return c.noun || (c.id === '3d' ? '3D' : String(c.label || '').toLowerCase()); }

  function renderTheatre(real, feat) {
    var host = document.getElementById('ch-tv-host'), listEl = document.getElementById('wk-shelves');
    var rawEl = document.getElementById('ch-raw'), metaEl = document.getElementById('wt-meta');
    var workSec = document.getElementById('work'), wt = workSec && workSec.querySelector('.wt');
    if (!host || !listEl || !workSec) return;
    var reels = YS.showreels || [];
    function catOf(p) { return catById[p.category] || { id: p.category || '', label: 'Video', tone: 'amber' }; }
    // the list runs in the usual video-type order (a type the site doesn't list yet goes last)
    var items = [];
    YS.categories.forEach(function (c) { real.forEach(function (p) { if (p.category === c.id) items.push(p); }); });
    real.forEach(function (p) { if (items.indexOf(p) < 0) items.push(p); });
    // the one picked to open the screen (YS.workFirst) goes first, and the player starts on it
    var first = items.filter(function (p) { return YS.workFirst && p.youtube_id === YS.workFirst; })[0];
    if (first) { items.splice(items.indexOf(first), 1); items.unshift(first); feat = first; }
    // honest numbers: finished videos and our showreels, nothing cut out of them
    if (metaEl) metaEl.textContent = [plural(items.length, 'video', 'videos'), reels.length ? plural(reels.length, 'showreel', 'showreels') : '', 'more on the way'].filter(Boolean).join(' · ');

    /* ---- the player ---- */
    host.innerHTML =
      '<div class="wt-stage">' +
        '<div class="wt-row">' +
        '<button class="wt-side" type="button" data-step="-1" aria-label="Previous video"><span aria-hidden="true">&larr;</span></button>' +
        '<div class="wt-screen">' +
          '<img class="wt-poster" alt="" decoding="async">' +
          '<video class="wt-loop" muted loop playsinline preload="none" aria-hidden="true"></video>' +
          '<button type="button" class="wt-big"><span class="wt-badge" aria-hidden="true">' + PLAY_TRI + '</span><span class="wt-big-l mono"></span></button>' +
          '<button type="button" class="wt-maxbtn" aria-label="Play full screen">' + MAXI + '</button>' +
        '</div>' +
        '<button class="wt-side" type="button" data-step="1" aria-label="Next video"><span aria-hidden="true">&rarr;</span></button>' +
        '</div>' +
        '<div class="wt-cap"><div class="wt-id"><small class="mono"></small><h3></h3></div>' +
          '<div class="arrows wt-nav" role="group" aria-label="Step through our videos">' +
            '<button class="arrow-btn" type="button" data-step="-1" aria-label="Previous video">&larr;</button>' +
            '<span class="mono wt-count" aria-live="polite"></span>' +
            '<button class="arrow-btn" type="button" data-step="1" aria-label="Next video">&rarr;</button></div>' +
          '<div class="wt-acts"></div></div>' +
      '</div>';
    var stage = host.firstChild, screen = stage.querySelector('.wt-screen'), poster = screen.querySelector('.wt-poster');
    var loopV = screen.querySelector('.wt-loop'), big = screen.querySelector('.wt-big');
    var capKind = stage.querySelector('.wt-id small'), capTitle = stage.querySelector('.wt-id h3'), acts = stage.querySelector('.wt-acts');
    var countEl = stage.querySelector('.wt-count'), navEl = stage.querySelector('.wt-nav');
    var mode = 'ring', cur = -1, guestOn = null;

    /* ---- the list ---- */
    var counts = {};
    YS.categories.forEach(function (c) { counts[c.id] = items.filter(function (p) { return p.category === c.id; }).length; });
    counts.shorts = (counts.shorts || 0) + reels.length;
    // types with something to watch first, then the ones still to come (their count says 0)
    var chipCats = YS.categories.filter(function (c) { return counts[c.id]; }).concat(YS.categories.filter(function (c) { return !counts[c.id]; }));
    var chips = '<button type="button" class="wt-chip" data-f="*" aria-pressed="true">All <i class="mono">' + (items.length + reels.length) + '</i></button>' +
      chipCats.map(function (c) { return '<button type="button" class="wt-chip" data-f="' + esc(c.id) + '" aria-pressed="false">' + esc(c.label) + ' <i class="mono" data-n="' + counts[c.id] + '">' + counts[c.id] + '</i></button>'; }).join('');
    var rowsHTML = items.map(function (p, k) {
      var c = catOf(p), t = thumbUrl(p), clip = p.preview_url || '';
      return '<button type="button" class="wt-row" data-k="' + k + '" data-cat="' + esc(c.id) + '"' + (clip ? ' data-clip="' + esc(clip) + '"' : '') + '>' +
        '<span class="wt-th' + (c.id === 'shorts' ? ' is-tall' : '') + '">' + (t ? '<img src="' + esc(t) + '" alt="" loading="lazy" decoding="async">' : '<i class="wall-art" aria-hidden="true"></i>') +
          (p.runtime ? '<small class="mono">' + esc(p.runtime) + '</small>' : '') + '</span>' +
        '<span class="wt-tx"><small class="mono">' + esc(c.label) + '<em> · Now playing</em></small><b>' + esc(cleanTitle(p)) + '</b><span>' + esc(rowLine(p)) + '</span></span></button>';
    }).join('');
    var reelsHTML = reels.length ? '<p class="wt-sub mono" data-cat="shorts">Showreels</p>' + reels.map(function (r, i) {
      return '<button type="button" class="wt-row is-reel" data-reel="' + i + '" data-cat="shorts" data-clip="' + esc(r.src) + '">' +
        '<span class="wt-th is-tall"><img src="' + esc(r.poster) + '" alt="" loading="lazy" decoding="async" width="360" height="640"></span>' +
        '<span class="wt-tx"><small class="mono">Showreel ' + pad2(i + 1) + (r.len ? ' · ' + esc(r.len) : '') + '<em> · Now playing</em></small><b>' + esc(r.title) + '</b>' +
          (r.line ? '<span>' + esc(r.line) + '</span>' : '') + '</span></button>';
    }).join('') : '';
    /* one open slot closes the list: plainly an empty frame and an invite, never a fake video. It stays under every
       filter and takes the picked type's name, so a type with nothing yet still has somewhere to point. */
    var slotHTML = '<a class="wt-row is-slot" href="#contact" data-goto-contact="" data-cat="*"><span class="wt-th"><b>Your video</b></span>' +
      '<span class="wt-tx"><small class="mono">Open slot</small><b>Tell us your idea <span aria-hidden="true">→</span></b></span></a>';
    listEl.innerHTML =
      '<div class="wt-lhead"><h3>Up next</h3><small class="mono">Plays right here</small></div>' +
      '<div class="wt-rows" role="group" aria-label="Videos and showreels">' + rowsHTML + reelsHTML +
        '<p class="wt-empty" hidden></p>' + slotHTML + '</div>';
    var rowsBox = listEl.querySelector('.wt-rows'), chipBox = listEl.querySelector('.wt-chips');   // no filter row since 2026-11-14

    /* ---- further down, the same videos as a roomy grid you scroll through: big tiles that play under the pointer,
       the showreels, then the open slot. A tile plays its video up in the player. ---- */
    /* ---- under the player: a heading per kind of video with its videos beneath (Yunsan, 2026-11-13: no filter row,
       each type its own heading, the page scrolls a little). Only kinds that have a real video get a heading; each
       row ends with one quiet "coming soon" frame, and the open slot closes the list. A tile plays up in the player. ---- */
    var wallEl = document.getElementById('wt-wall'), wallBox = null;
    if (wallEl) {
      var tileFor = function (p) {
        var k = items.indexOf(p), c = catOf(p), t = thumbUrl(p), clip = p.preview_url || '';
        return '<button type="button" class="wt-tile" data-k="' + k + '" data-cat="' + esc(c.id) + '"' + (clip ? ' data-clip="' + esc(clip) + '"' : '') + '>' +
          '<span class="wt-th' + (c.id === 'shorts' ? ' is-tall' : '') + '">' + (t ? '<img src="' + esc(t) + '" alt="" loading="lazy" decoding="async">' : '<i class="wall-art" aria-hidden="true"></i>') +
            '<i class="wt-tplay" aria-hidden="true">' + PLAY_TRI + '</i>' + (p.runtime ? '<small class="mono">' + esc(p.runtime) + '</small>' : '') + '</span>' +
          '<span class="wt-tx"><small class="mono">' + esc(c.label) + '<em> · Now playing</em></small><b>' + esc(cleanTitle(p)) + '</b><span>' + esc(rowLine(p)) + '</span></span></button>';
      };
      var soonFor = function (what) {
        return '<span class="wt-tile wt-soon" aria-hidden="true"><span class="wt-th"><b>Coming soon</b></span>' +
          '<span class="wt-tx"><small class="mono">Next ' + esc(what) + '</small><b>In the edit</b></span></span>';
      };
      var section = function (id, title, count, tilesHTML) {
        return '<section class="wt-cat" data-cat-row="' + esc(id) + '" aria-label="' + esc(title) + '">' +
          '<div class="wt-chead"><h3>' + esc(title) + '</h3><small class="mono">' + esc(count) + '</small></div>' +
          '<div class="wt-grid">' + tilesHTML + '</div></section>';
      };
      /* every kind of video gets its own section, in a fixed order (Yunsan, 2026-11-14). A kind with real videos
         shows them plus one "coming soon" frame; a kind with none yet shows plainly labelled empty frames, never a
         made-up video. Showreels are vertical cuts, so they live under Shorts, which also links to the Shorts page. */
      var ORDER = ['irl', 'documentary', '3d', 'shorts'];
      var cats = ORDER.map(function (id) { return catById[id]; }).filter(Boolean)
        .concat(YS.categories.filter(function (c) { return ORDER.indexOf(c.id) < 0; }));
      var reelTile = function (r, i) {
        return '<button type="button" class="wt-tile is-reel" data-reel="' + i + '" data-cat="shorts" data-clip="' + esc(r.src) + '">' +
          '<span class="wt-th is-tall"><img class="wt-th-bg" src="' + esc(r.poster) + '" alt="" loading="lazy" decoding="async"><img src="' + esc(r.poster) + '" alt="" loading="lazy" decoding="async">' +
            '<i class="wt-tplay" aria-hidden="true">' + PLAY_TRI + '</i>' + (r.len ? '<small class="mono">' + esc(r.len) + '</small>' : '') + '</span>' +
          '<span class="wt-tx"><small class="mono">Showreel ' + pad2(i + 1) + '<em> · Now playing</em></small><b>' + esc(r.title) + '</b>' + (r.line ? '<span>' + esc(r.line) + '</span>' : '') + '</span></button>';
      };
      var emptyFor = function (c) {
        return '<span class="wt-tile wt-soon is-empty" aria-hidden="true"><span class="wt-th"><b>Coming soon</b></span>' +
          '<span class="wt-tx"><small class="mono">' + esc(c.label) + '</small><b>Nothing here yet</b></span></span>';
      };
      var html = cats.map(function (c) {
        var mine = items.filter(function (p) { return catOf(p).id === c.id; });
        var tiles = mine.map(tileFor).join(''), n = mine.length;
        if (c.id === 'shorts') { tiles += reels.map(reelTile).join(''); n += reels.length; }
        var more = c.id === 'shorts' ? '<div class="wt-more"><a class="wt-shorts mono" href="./shorts">Watch shorts <span aria-hidden="true">→</span></a></div>' : '';
        if (!n) return section(c.id, c.label, 'Coming soon', emptyFor(c) + emptyFor(c) + emptyFor(c)).replace('</section>', more + '</section>');
        return section(c.id, c.label, plural(n, c.id === 'shorts' && !mine.length ? 'showreel' : 'video', c.id === 'shorts' && !mine.length ? 'showreels' : 'videos'),
          tiles + soonFor(kindName(c) + ' video')).replace('</section>', more + '</section>');
      }).join('');
      var orphans = items.filter(function (p) { return !catById[p.category]; });   // a video with no known type still shows
      if (orphans.length) html += section('other', 'More', plural(orphans.length, 'video', 'videos'), orphans.map(tileFor).join(''));
      html += section('yours', 'Yours next', 'Open slot',
        '<a class="wt-tile is-slot" href="#contact" data-goto-contact="" data-cat="*"><span class="wt-th"><b>Your video here</b></span>' +
        '<span class="wt-tx"><small class="mono">Open slot</small><b>Tell us your idea <span aria-hidden="true">→</span></b></span></a>');
      /* (the moving strip of videos that sat under the player is gone: Yunsan, 2026-12-11, it looked "super weird"
         with the tall showreels in it. The arrows beside the caption step through the videos instead.) */
      wallEl.innerHTML = html;
      wallBox = wallEl;
    }
    var boxes = [rowsBox].concat(wallBox ? [wallBox] : []);
    function all(sel) { var out = []; boxes.forEach(function (b) { out = out.concat(Array.prototype.slice.call(b.querySelectorAll(sel))); }); return out; }
    var rows = all('.wt-row, .wt-tile');
    var slots = all('.is-slot'), empties = all('.wt-empty');

    function mark(sel) {   // what is on the big screen, in the list and the grid alike
      var m = /data-(k|reel)="(\d+)"/.exec(sel || '');
      if (m && countEl) countEl.textContent = pad2((m[1] === 'k' ? 0 : items.length) + +m[2] + 1) + ' / ' + pad2(items.length + reels.length);
      rows.forEach(function (r) { var on = !!sel && r.matches(sel); r.classList.toggle('is-on', on); if (on) r.setAttribute('aria-current', 'true'); else r.removeAttribute('aria-current'); });
    }
    function rowFor(i) { return '[data-k="' + i + '"]'; }

    /* ---- what the player shows ---- */
    function caption(p) {
      var c = catOf(p);
      capKind.innerHTML = esc(c.label + (p.runtime ? ' · ' + p.runtime : '')) + featHTML(p.youtube_id);
      capTitle.textContent = cleanTitle(p);
      var hasRaw = rawEl && ((p.before_url && p.after_url) || p.raw_url || p.raw_youtube_id);
      acts.innerHTML = '<button class="wt-btn is-go" type="button" data-act="watch">Watch <span aria-hidden="true">▶</span></button>' +
        (hasRaw ? '<button class="wt-btn" type="button" data-act="raw">Raw vs final</button>' : '') +
        '<a class="wt-btn" href="#contact" data-goto-contact="' + esc(c.id) + '" aria-label="Brief us on a ' + esc(kindName(c)) + ' video">Brief one like it <span aria-hidden="true">→</span></a>';
    }
    function show(i, quiet) {
      var p = items[i]; if (!p) return;
      stopGuest();
      cur = i;
      var t = thumbUrl(p);
      screen.classList.toggle('is-tall', catOf(p).id === 'shorts');
      if (t) poster.src = t; else poster.removeAttribute('src');
      loopV.pause(); loopV.removeAttribute('src'); loopV.load(); screen.classList.remove('is-looping');
      big.querySelector('.wt-big-l').textContent = 'Watch' + (p.runtime ? ' · ' + p.runtime : '');
      big.setAttribute('aria-label', 'Watch ' + cleanTitle(p) + ' here, with sound');
      caption(p); mark(rowFor(i));
      YS.work.select(p, 'work');
      if (!quiet && YS.sfx) YS.sfx('tick');
      sync();
    }
    function loopSrc(p) { return p ? p.preview_url || (isVideo(p.video_url) ? p.video_url : '') : ''; }
    function onScreen() {   // stacked sections stay "intersecting" underneath, so ask the page which one is up
      return YS.sections && YS.currentIndex ? YS.sections[YS.currentIndex()] === workSec : true;
    }
    // light mode (read each time: it can switch on mid-visit), data saver and reduced motion keep the poster
    function lowEndNow() { return reduced || document.documentElement.classList.contains('lite') || !!(navigator.connection && navigator.connection.saveData); }
    function sync() {
      if (guestOn && !onScreen()) stopGuest();   // the page moved off Work: a video playing aloud here stops
      var src = loopSrc(items[cur]);
      var want = !!src && mode === 'ring' && !guestOn && onScreen() && !document.hidden &&
        !document.documentElement.classList.contains('modal-open') && !lowEndNow();
      if (!want) { if (!loopV.paused) loopV.pause(); return; }
      if (loopV.getAttribute('src') !== src) { loopV.src = src; screen.classList.remove('is-looping'); }
      if (loopV.paused) { var pr = loopV.play(); if (pr && pr.then) pr.then(function () { screen.classList.add('is-looping'); }).catch(function () {}); }
    }
    setInterval(sync, 500);
    document.addEventListener('visibilitychange', sync);
    document.addEventListener('ys:tile', function () { setTimeout(sync, 50); });

    /* ---- playing a whole video in place: tap the picture to pause, the speaker to mute, the thin bar to jump,
       ✕ to go back to the preview. A project with only a YouTube link still opens the pop-up. ---- */
    function canInline(p) { return !!(p && (p.youtube_id || isVideo(p.video_url))); }
    function inView() { var r = screen.getBoundingClientRect(); return r.top >= -4 && r.bottom <= innerHeight + 4; }
    function bringUp() { if (onScreen() && inView()) return; if (YS.goto) YS.goto(workSec); else screen.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    function watch(p) {
      try { localStorage.setItem('ys-watched', '1'); } catch (x) {}
      if (!canInline(p)) return watchProject(p);
      bringUp();
      play({ p: p });
    }
    function stopGuest() { if (guestOn) { var g = guestOn; guestOn = null; g.stop(); } }
    function play(d) {
      if (YS.gliding) return setTimeout(function () { play(d); }, 100);
      d = d || {};
      if (d.yt && !d.p) { d = { p: items.filter(function (x) { return x.youtube_id === d.yt; })[0], t: d.t }; if (!d.p) return; }
      var r = d.reel, p = r ? null : d.p;
      if (!r && !p) return;
      if (p) {
        var k = items.indexOf(p);
        if (k < 0 || !canInline(p)) return watchProject(p);
        if (guestOn && guestOn.p === p) return;   // already playing
        if (k !== cur) show(k, true);
      }
      if (mode !== 'ring') setMode('ring');
      stopGuest(); loopV.pause();
      var tall = !!r || catOf(p).id === 'shorts', src = r ? (r.full || r.src) : p.video_url, pst = r ? r.poster : thumbUrl(p);
      var title = r ? r.title : cleanTitle(p), yt = r ? r.yt : p.youtube_id;
      if (yt) return playYouTube(p, r, yt, tall, title, d.t);
      var g = document.createElement('div');
      g.className = 'wk-guest' + (tall ? '' : ' is-wide');
      g.innerHTML = (tall && pst ? '<img class="wk-g-bg" src="' + esc(pst) + '" alt="">' : '') +
        '<video class="wk-g-v" playsinline loop' + (pst ? ' poster="' + esc(pst) + '"' : '') + ' src="' + esc(src) + '"></video>' +
        (r ? '<span class="wk-g-tag mono"><b>Showreel</b>' + esc(title) + '</span>' : '') +
        '<button type="button" class="wk-g-pp" aria-label="Pause"><span aria-hidden="true"></span></button>' +
        '<button type="button" class="wk-g-snd mono" aria-pressed="true" aria-label="Sound">' + SPEAKER + '<span>Sound <em>on</em></span></button>' +
        '<button type="button" class="wk-g-x" aria-label="Stop the video">&#10005;</button>' +
        '<button type="button" class="wk-g-max" aria-label="Full screen" aria-pressed="false">' + MAXI + '</button>' +
        '<div class="wk-g-bar" role="slider" tabindex="0" aria-label="Seek" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>';
      screen.appendChild(g); screen.classList.add('has-guest');
      var v = g.querySelector('video'), snd = g.querySelector('.wk-g-snd'), bar = g.querySelector('.wk-g-bar'), fill = bar.firstChild, pp = g.querySelector('.wk-g-pp');
      function loud(on) {
        v.muted = !on; snd.setAttribute('aria-pressed', String(on)); snd.querySelector('em').textContent = on ? 'on' : 'off';
        g.classList.toggle('is-loud', on);
        announce('wk-guest', on);
      }
      v.volume = VIDEO_VOL;
      try { if (d.t) v.currentTime = d.t; } catch (x) {}
      v.play().then(function () { loud(true); }).catch(function () { v.muted = true; loud(false); v.play().catch(function () {}); });
      snd.addEventListener('click', function (e) { e.stopPropagation(); loud(v.muted); });
      function paused() { var on = v.paused; g.classList.toggle('is-paused', on); pp.setAttribute('aria-label', on ? 'Play' : 'Pause'); }
      v.addEventListener('play', paused); v.addEventListener('pause', paused); paused();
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
        if (e.target.closest('.wk-g-x')) { stopGuest(); sync(); return; }
        if (e.target.closest('.wk-g-max')) { setMax(!maxOn); return; }
        if (e.target === v || e.target.closest('.wk-g-pp')) { if (v.paused) v.play().catch(function () {}); else v.pause(); }
      });
      if (r) {   // a showreel takes the caption while it plays; the list keeps the way to everything else
        var ri = reels.indexOf(r);
        capKind.innerHTML = esc('Showreel ' + pad2(ri + 1) + (r.len ? ' · ' + r.len : '')) + featHTML(r.yt);
        capTitle.textContent = r.title;
        acts.innerHTML = (r.yt ? '<a class="wt-btn" href="https://www.youtube.com/shorts/' + encodeURIComponent(r.yt) + '" target="_blank" rel="noopener noreferrer" data-act="yt">Watch on YouTube <span aria-hidden="true">↗</span></a>' : '') +
          '<a class="wt-btn" href="#contact" data-goto-contact="shorts" aria-label="Brief us on a short or a showreel">Brief one like it <span aria-hidden="true">→</span></a>';
        mark('.is-reel[data-reel="' + ri + '"]');
      }
      quest('watch');
      guestOn = {
        p: p, r: r,
        pause: function () { v.pause(); },
        stop: function () {
          setMax(false);
          v.pause(); if (!v.muted) announce('wk-guest', false);
          v.removeAttribute('src'); v.load(); g.remove(); screen.classList.remove('has-guest');
          if (r && items[cur]) { caption(items[cur]); mark(rowFor(cur)); }
        }
      };
    }
    /* A video with a YouTube link plays in YouTube's own player, in place on the big screen (Yunsan, 2026-11-17:
       "cleaner and easier for people to understand", and a fixed upload never leaves an old copy on the site).
       YouTube's controls do pause, sound, seeking and full screen; our ✕ goes back to the preview. */
    function playYouTube(p, r, yt, tall, title, t) {
      var g = document.createElement('div');
      g.className = 'wk-guest is-yt' + (tall ? '' : ' is-wide');
      g.innerHTML = '<iframe class="wk-g-yt" src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(yt) +
        '?autoplay=1&rel=0&modestbranding=1&playsinline=1&enablejsapi=1' + (t ? '&start=' + Math.floor(t) : '') + '" title="' + esc(title) +
        '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>' +
        '<button type="button" class="wk-g-x" aria-label="Stop the video">&#10005;</button>';
      screen.appendChild(g); screen.classList.add('has-guest');
      announce('wk-guest', true);   // the site's music steps back while the video has the floor
      g.addEventListener('click', function (e) { e.stopPropagation(); if (e.target.closest('.wk-g-x')) { stopGuest(); sync(); } });
      if (r) {
        var ri = reels.indexOf(r);
        capKind.innerHTML = esc('Showreel ' + pad2(ri + 1) + (r.len ? ' · ' + r.len : '')) + featHTML(r.yt);
        capTitle.textContent = r.title;
        acts.innerHTML = '<a class="wt-btn" href="https://www.youtube.com/shorts/' + encodeURIComponent(r.yt) + '" target="_blank" rel="noopener noreferrer" data-act="yt">Watch on YouTube <span aria-hidden="true">↗</span></a>' +
          '<a class="wt-btn" href="#contact" data-goto-contact="shorts" aria-label="Brief us on a short or a showreel">Brief one like it <span aria-hidden="true">→</span></a>';
        mark('.is-reel[data-reel="' + ri + '"]');
      }
      quest('watch');
      guestOn = {
        p: p, r: r,
        pause: function () { var f = g.querySelector('iframe'); if (f) f.contentWindow.postMessage('{"event":"command","func":"pauseVideo","args":""}', '*'); },
        stop: function () {
          setMax(false); announce('wk-guest', false);
          g.remove(); screen.classList.remove('has-guest');
          if (r && items[cur]) { caption(items[cur]); mark(rowFor(cur)); }
        }
      };
    }
    /* ---- full screen: the player fills the whole screen (the browser's own full screen where it has one for a
       page element, otherwise the page fills it, as on iPhones). Esc, the button or ✕ bring it back; while it is up,
       the wheel, swipes and keys can't move the page underneath it. ---- */
    var maxOn = false;
    function fsEl() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
    function guard(e) {
      if (!maxOn) return;
      if (e.type === 'keydown') {
        if (e.key === 'Escape') { e.preventDefault(); setMax(false); }
        else if (e.key === ' ' || e.key === 'k') { e.preventDefault(); var gv = screen.querySelector('.wk-g-v'); if (gv) { if (gv.paused) gv.play().catch(function () {}); else gv.pause(); } }
        else if (e.key === 'f') { e.preventDefault(); setMax(false); }
        else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); var sv = screen.querySelector('.wk-g-v'); if (sv) sv.currentTime = Math.max(0, sv.currentTime + (e.key === 'ArrowRight' ? 5 : -5)); }
        else if (e.key !== 'Tab') return;
        e.stopPropagation(); return;
      }
      e.stopPropagation();
    }
    ['wheel', 'touchstart', 'touchmove', 'touchend', 'keydown'].forEach(function (t) { window.addEventListener(t, guard, { capture: true, passive: t !== 'keydown' }); });
    function setMax(on) {
      on = !!on && !!guestOn;
      if (on === maxOn) return;
      maxOn = on;
      var fs = screen.requestFullscreen || screen.webkitRequestFullscreen;
      if (on) {
        if (fs && !fsEl()) { try { var pr = fs.call(screen); if (pr && pr.catch) pr.catch(function () { screen.classList.add('is-max'); }); } catch (x) { screen.classList.add('is-max'); } }
        else screen.classList.add('is-max');
      } else {
        screen.classList.remove('is-max');
        if (fsEl() === screen) { var ex = document.exitFullscreen || document.webkitExitFullscreen; try { var q = ex.call(document); if (q && q.catch) q.catch(function () {}); } catch (x) {} }
      }
      document.documentElement.classList.toggle('wt-maxed', on);
      var mb = screen.querySelector('.wk-g-max');
      if (mb) { mb.setAttribute('aria-pressed', String(on)); mb.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen'); }
    }
    function fsChange() { if (maxOn && fsEl() !== screen && !screen.classList.contains('is-max')) setMax(false); }
    document.addEventListener('fullscreenchange', fsChange); document.addEventListener('webkitfullscreenchange', fsChange);

    /* ---- the arrows: step through every video, then the showreels, and round again (Yunsan, 2026-12-11: "add arrow
       keys to scroll through videos again"). The buttons sit beside the caption; ← and → do the same while Work is up.
       A video that was playing hands over to the next one playing; otherwise the next one's preview comes up.
       A showreel only plays (it has no preview of its own), so stepping onto one starts it. ---- */
    function at() { return guestOn && guestOn.r ? items.length + reels.indexOf(guestOn.r) : cur; }
    function step(d) {
      var n = items.length + reels.length; if (n < 2) return;
      var k = ((at() < 0 ? 0 : at()) + d + n) % n, wasOn = !!guestOn;
      if (YS.sfx) YS.sfx('tick');
      if (k >= items.length) { play({ reel: reels[k - items.length] }); return; }
      if (wasOn) play({ p: items[k] }); else show(k, true);
    }
    if (navEl && items.length + reels.length < 2) { navEl.hidden = true; stage.classList.add('is-single'); }
    // the big buttons either side of the player (desktop) and the small ones in the caption (phones) both step
    stage.addEventListener('click', function (e) {
      var b = e.target.closest('[data-step]'); if (!b || !stage.contains(b)) return;
      e.stopPropagation(); step(+b.getAttribute('data-step'));
      if (b.classList.contains('wt-side')) { b.classList.remove('is-kick'); void b.offsetWidth; b.classList.add('is-kick'); }
    });
    /* "a bit of pull" (Yunsan, 2026-12-11): as the pointer comes near, the side button leans towards it, like a magnet.
       Only on devices with a real pointer; the button never moves onto the video (it leans at most a few px). */
    if (window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      Array.prototype.forEach.call(stage.querySelectorAll('.wt-side'), function (b) {
        var away = +b.getAttribute('data-step'), raf = 0, px = 0, py = 0;
        function lean() {
          raf = 0; var r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
          var dx = px - cx, dy = py - cy, d = Math.hypot(dx, dy), reach = 150;
          if (d > reach) { b.style.removeProperty('--px'); b.style.removeProperty('--py'); return; }
          var k = (1 - d / reach) * 0.35;
          // towards the pointer, but only outwards on x so it can't drift over the screen
          var tx = dx * k; tx = away < 0 ? Math.min(tx, 4) : Math.max(tx, -4);
          b.style.setProperty('--px', tx.toFixed(1) + 'px'); b.style.setProperty('--py', (dy * k).toFixed(1) + 'px');
        }
        stage.addEventListener('pointermove', function (e) { px = e.clientX; py = e.clientY; if (!raf) raf = requestAnimationFrame(lean); });
        stage.addEventListener('pointerleave', function () { b.style.removeProperty('--px'); b.style.removeProperty('--py'); });
      });
    }
    document.addEventListener('keydown', function (e) {
      if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (maxOn || mode !== 'ring' || !onScreen() || document.documentElement.classList.contains('modal-open')) return;
      var t = e.target; if (t && t.closest && t.closest('input, textarea, select, [contenteditable], .wk-g-bar, #ch-raw')) return;
      e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1);
    });
    screen.querySelector('.wt-maxbtn').addEventListener('click', function (e) {
      e.stopPropagation();
      if (!guestOn) { var p = items[cur]; if (!p) return; if (!canInline(p)) return watchProject(p); play({ p: p }); }
      setMax(true);
    });
    screen.addEventListener('dblclick', function (e) { if (guestOn && e.target.closest('.wk-guest') && !e.target.closest('button, .wk-g-bar')) setMax(!maxOn); });
    big.addEventListener('click', function () { if (items[cur]) watch(items[cur]); });
    acts.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]'); if (!b) return;
      var a = b.getAttribute('data-act');
      if (a === 'watch') watch(items[cur]);
      else if (a === 'raw') { setMode('raw'); if (YS.sfx) YS.sfx('tick'); }
      else if (a === 'yt' && guestOn) guestOn.pause();   // off to YouTube: don't keep playing here
    });

    /* ---- the list: filters, rows, a moving preview under the pointer ---- */
    // the filters sit over the list and over the grid; picking one sets both
    var chipBoxes = (chipBox ? [chipBox] : []).concat(wallEl ? Array.prototype.slice.call(wallEl.querySelectorAll('.wt-chips')) : []);
    function onChip(e) {
      var b = e.target.closest('.wt-chip'); if (!b) return;
      var f = b.getAttribute('data-f'), n = 0, cat = f !== '*' && catById[f];
      chipBoxes.forEach(function (box) { Array.prototype.forEach.call(box.querySelectorAll('.wt-chip'), function (x) { x.setAttribute('aria-pressed', String(x.getAttribute('data-f') === f)); }); });
      var cbx = b.closest('.wt-chips');
      all('[data-cat]').forEach(function (el) {
        var c = el.getAttribute('data-cat'), on = f === '*' || c === f || c === '*';
        el.hidden = !on;
        if (on && c !== '*' && el.classList.contains('wt-row')) n++;
      });
      slots.forEach(function (slot) {
        slot.setAttribute('data-goto-contact', cat ? cat.id : '');
        slot.querySelector('small').textContent = cat ? cat.label + ' · open slot' : 'Open slot';
      });
      empties.forEach(function (empty) { empty.textContent = cat ? 'No ' + kindName(cat) + ' videos yet. Yours could be the first.' : ''; empty.hidden = n > 0; });
      rowsBox.scrollTop = 0;
      // keep the picked filter in sight in the sliding row
      var cb = cbx.getBoundingClientRect(), r = b.getBoundingClientRect();
      if (r.left < cb.left) cbx.scrollLeft -= cb.left - r.left + 8; else if (r.right > cb.right - 28) cbx.scrollLeft += r.right - cb.right + 36;
      if (YS.sfx) YS.sfx('tick');
    }
    chipBoxes.forEach(function (box) { box.addEventListener('click', onChip); });
    boxes.forEach(function (box) {
      box.addEventListener('click', function (e) {
        // (a showreel is any button carrying data-reel: the rows and tiles, and the slides in the moving strip, which
        // have no .is-reel class and so did nothing when clicked)
        var rb = e.target.closest('[data-reel]');
        if (rb) { off(); bringUp(); play({ reel: reels[+rb.getAttribute('data-reel')] }); return; }
        var row = e.target.closest('[data-k]');
        if (row) { off(); watch(items[+row.getAttribute('data-k')]); }
      });
    });
    var hov = null;
    function on(c) {
      if (hov === c || lowEndNow() || !c.getAttribute('data-clip')) return;
      off();
      var v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.src = c.getAttribute('data-clip');
      v.addEventListener('playing', function () { c.classList.add('is-hov'); }, { once: true });
      c.querySelector('.wt-th').appendChild(v); hov = c;
      var pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
    }
    function off() {
      if (!hov) return;
      var v = hov.querySelector('video');
      if (v) { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); }
      hov.classList.remove('is-hov'); hov = null;
    }
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      boxes.forEach(function (box) {
        box.addEventListener('pointerover', function (e) { var c = e.target.closest('[data-clip]'); if (c) on(c); else off(); });
        box.addEventListener('pointerleave', off);
      });
    }
    document.addEventListener('ys:tile', off);
    // where content runs under the menu bar (a section's lower stops, or free scrolling inside the contact form on
    // phones, which never fires ys:tile), the bar turns solid. Read from the page itself: the section the bar sits on
    // has been scrolled into (its top is above the bar), or the footer has come up.
    // html.on-contact: Contact (or the footer after it) fills the screen, for the readability scrim in styles.css.
    var navSecs = Array.prototype.slice.call(document.querySelectorAll('main[data-tiles] > section')), navRaf = 0;
    var navFoot = document.querySelector('.site-footer');
    function navCheck() {
      navRaf = 0;
      var cur = null;
      for (var i = 0; i < navSecs.length; i++) { if (navSecs[i].getBoundingClientRect().top <= 2) cur = navSecs[i]; }
      var footUp = navFoot && navFoot.getBoundingClientRect().top < innerHeight;
      var html = document.documentElement;
      html.classList.toggle('nav-solid', !!cur && (cur.getBoundingClientRect().top < -4 || !!footUp));
      html.classList.toggle('on-contact', !!cur && cur.id === 'contact');
    }
    function navQueue() { if (!navRaf) navRaf = requestAnimationFrame(navCheck); }
    document.addEventListener('ys:tile', function () { navQueue(); setTimeout(navQueue, 700); });
    window.addEventListener('scroll', navQueue, { passive: true });
    window.addEventListener('resize', navQueue);
    navQueue();

    /* ---- Raw vs final takes the player's place; the list stays ---- */
    function setMode(m) {
      if (m !== 'raw') m = 'ring';   // (old names for the browsing view all land on the player)
      mode = m;
      if (wt) wt.setAttribute('data-mode', m);
      stage.hidden = m === 'raw';
      if (m === 'raw') { stopGuest(); loopV.pause(); }
      if (rawEl) { rawEl.hidden = m !== 'raw'; document.dispatchEvent(new CustomEvent('ys:rawview', { detail: m === 'raw' })); }
      setTimeout(sync, 0);
    }
    if (rawEl) {
      rawEl.querySelector('.ch-raw-back').addEventListener('click', function () { setMode('ring'); if (YS.sfx) YS.sfx('tick'); });
      document.addEventListener('keydown', function (e) {   // Escape also leaves the comparison
        if (e.key === 'Escape' && mode === 'raw' && !document.documentElement.classList.contains('modal-open')) setMode('ring');
      });
    }
    // follow the Raw to Final view: when it moves to a project, the player shows that project
    YS.work.on(function (p, from) {
      if (from === 'work') return;
      var k = items.indexOf(p);
      if (k > -1 && k !== cur) show(k, true);
    });

    if (items.length) show(Math.max(0, items.indexOf(feat)), true);
    else {   // nothing published yet: the player is the open slot
      screen.classList.add('is-empty'); big.hidden = true;
      capKind.textContent = 'Open slot'; capTitle.textContent = 'Your video could go here.';
      acts.innerHTML = '<a class="wt-btn is-go" href="#contact" data-goto-contact="">Tell us your idea <span aria-hidden="true">→</span></a>';
    }
    YS.workPlay = play;
    if (pendingPlay) { play(pendingPlay); pendingPlay = null; }
    var rawHash = /^#(playground|raw)$/.test(location.hash);   // old Playground links open Work on Raw to Final
    setMode(rawHash ? 'raw' : 'ring');
    if (rawHash) { try { history.replaceState(null, '', '#work'); } catch (e) {} setTimeout(function () { if (YS.goto) YS.goto(workSec); }, 400); }
    YS.workView = setMode;
    if (YS.reveal) [stage, listEl].forEach(function (el) { el.setAttribute('data-reveal', ''); YS.reveal(el); });
  }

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
    if (p.video_url && !p.youtube_id) return playerHTML(p, A);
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
    var own = !!p.video_url && !p.youtube_id;   // our own file plays in our player; a YouTube link plays in YouTube's
    var A = !single && p.analysis ? p.analysis : null;
    var B = A ? breakdown(A, own) : null;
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
          '<div class="lb-stage">' + (own ? '<canvas class="yp-glow" aria-hidden="true"></canvas>' : '') + '<div class="lb-media' + (p.category === 'shorts' ? ' vertical' : '') + (own ? ' has-yp' : '') + '">' + mediaHTML(p, A) + '</div></div>' +
          (B && !own ? B.timeline : '') +
        '</div>' +
        '<aside class="lb-rail">' +
          '<div class="lb-story">' +
            '<p class="label mono">' + [p.kicker || cat.label, client(p), p.year, p.runtime].filter(Boolean).map(esc).join(' · ') + featHTML(p.youtube_id) + (p.is_sample ? ' · Sample' : '') + '</p>' +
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
      lb.classList.toggle('yp-open', own);
      lb.showModal(); document.documentElement.classList.add('modal-open');
      if (own && lastPoint) {   // the player grows out of whatever was tapped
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
    function show(i, scrollStrip, quiet) {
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
      if (p && !quiet) YS.work.select(p, 'playground');   // (not on the first draw: that would take the Work player off the video it opens on)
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
    show(start, false, true);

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
