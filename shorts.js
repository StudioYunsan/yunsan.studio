/* Yunsan Studio — the Shorts page (/shorts).
   A wall of 9:16 cuts. It opens on one tall frame recording, which bursts out into the wall: every
   tile flies in from the centre, nearest first, while the camera pulls back and tilts the wall away,
   then the columns drift up and down for good (one CSS animation each, nothing per frame).
   Under it, the list of every short, and one player (translucent, swipe or ↑ ↓ between shorts).

   The shorts come from YS.work.shorts() (data.js): seven clips cut tall from each of our videos
   (YS.clipSets), then any real project in the Shorts category. */
(function () {
  'use strict';
  var YS = window.YS = window.YS || {};
  var esc = YS.escape;
  var root = document.documentElement;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var conn = navigator.connection || {};
  var saver = !!conn.saveData || /(^|-)(2g|3g)$/.test(conn.effectiveType || '');


  var stage = document.getElementById('wall'), wallEl = stage && stage.querySelector('[data-wall]');
  var listEl = document.querySelector('[data-list]');
  if (!stage || !wallEl) return;

  function clientOf(p) { return p && p.client && !/your client here/i.test(p.client) ? p.client : ''; }
  function titleOf(p) { return String((p && p.title) || '').replace(/^Sample\s*[—–-]\s*/i, ''); }

  var cat = (YS.categories || []).filter(function (c) { return c.id === 'shorts'; })[0];
  if (cat) Array.prototype.forEach.call(document.querySelectorAll('[data-cat-desc]'), function (el) { el.textContent = cat.desc; });

  var items = [];
  function build(rows) {
    YS.work.load(rows);
    // one shared list (data.js), so the Work wall and this page always show the same shorts
    items = YS.work.shorts();
    var srcs = items.sources || [];
    var sources = items.reduce(function (a, it) { if (it.p && a.indexOf(it.p) < 0) a.push(it.p); return a; }, []);
    var clients = sources.map(clientOf).filter(Boolean);
    var stat = document.querySelector('[data-stat]');
    // say where the samples come from, not a count (Yunsan, 2026-11-17: "14 clips cut from 2 videos" read like a package)
    var froms = (YS.clipSets || []).map(function (c) { return c.from; }).filter(Boolean);
    if (stat && froms.length) stat.textContent = 'Samples cut from our own edits: ' + froms.join(' · ') + (clients.length ? ' · for ' + clients.join(', ') : '');
    var line = document.querySelector('[data-src-line]');
    if (line && srcs.length) {
      line.innerHTML = 'Cut tall from ' + (srcs.length === 1 ? 'one edit' : 'our edits') + ': ' + srcs.map(function (p) {
        var k = items.map(function (it) { return it.p; }).indexOf(p);
        return '<b>' + esc(titleOf(p)) + '</b>' + (clientOf(p) ? ' for ' + esc(clientOf(p)) : '') + (p.runtime ? ' (' + esc(p.runtime) + ')' : '') +
          ' <button type="button" class="sw-orig mono" data-orig="' + k + '">Watch it →</button>';
      }).join(' · ');
    }
    buildWall();
    buildList();
    intro();
    // a link to one short (#s3, from the Work screen) opens it straight away
    var want = /^#s(\d+)$/.exec(location.hash), wk = want ? +want[1] - 1 : -1;
    if (items[wk]) setTimeout(function () { open(wk); }, 700);
  }

  /* ---------- the floating "Shorts packages" button: shows once the hero is gone, hides while the packages are on screen ---------- */
  (function () {
    var fl = document.querySelector('[data-float]'), packs = document.getElementById('packages');
    if (!fl || !packs || !('IntersectionObserver' in window)) return;
    var heroOn = true, packsOn = false;
    function set() { fl.classList.toggle('is-on', !heroOn && !packsOn); }
    new IntersectionObserver(function (es) { heroOn = es[0].isIntersecting; set(); }, { threshold: 0.35 }).observe(stage);
    new IntersectionObserver(function (es) { packsOn = es[0].isIntersecting; set(); }, { threshold: 0.15 }).observe(packs);
  })();

  /* ---------- shorts packages: the size toggle, and "Pick this" carries the package to the brief ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('.sw-pack[data-size]'), function (card) {
    var n = card.querySelector('[data-size-n]');
    card.addEventListener('click', function (e) {
      var b = e.target.closest('[data-size-btn]');
      if (!b) return;
      var v = b.getAttribute('data-size-btn');
      card.setAttribute('data-size', v);
      Array.prototype.forEach.call(card.querySelectorAll('[data-size-btn]'), function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      if (n) { n.textContent = v; n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump'); }
      if (YS.sfx) YS.sfx('tick');
    });
  });
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-pick]');
    if (!a) return;
    var card = a.closest('[data-pack]'), name = card && card.getAttribute('data-pack');
    if (!name) return;
    var size = card.getAttribute('data-size');
    var line = /custom/i.test(name) ? 'Hi Yunsan Studio! I’m after shorts, but something custom: '
      : 'Hi Yunsan Studio! I’d like the ' + name + (size ? ' with ' + size + ' shorts. ' : ' package. ');
    // the home page's brief picks this up (quest.js) and starts the message for them
    try { sessionStorage.setItem('ys-idea', JSON.stringify({ type: 'shorts', line: line })); } catch (err) {}
  });

  /* ---------- the wall ---------- */
  var C, R = 6;   // columns, rows in one copy of a column (each column holds two copies, so its drift loops)
  function cols() { return innerWidth < 600 ? 5 : innerWidth < 1100 ? 7 : 9; }
  function tileHTML(k, attrs) {
    var it = items[k];
    return '<button type="button" class="sw-tile" data-k="' + k + '" ' + attrs + ' aria-label="Play ' + esc(it.label) + '">' +
      (it.poster ? '<img src="' + esc(it.poster) + '" alt="" decoding="async" width="360" height="640">' : '<i class="wall-art"></i>') +
      '</button>';
  }
  function buildWall() {
    C = cols();
    var n = items.length, cc = (C - 1) / 2, rc = (R - 1) / 2, html = '';
    for (var c = 0; c < C; c++) {
      var rev = c % 2 === 1, tiles = '';
      for (var r = 0; r < R * 2; r++) {
        var k = (c * 2 + (r % R) * 5) % n;
        var vr = rev ? r - R : r;                   // a reversed column starts a copy further up, so its second copy is the one in view
        var dx = cc - c, dy = rc - vr, d = Math.sqrt(dx * dx + dy * dy);
        var dup = r >= R !== rev;                   // the copy out of view at the start is hidden from tab order and readers
        tiles += tileHTML(k, 'style="--dx:' + dx + ';--dy:' + dy + ';--d:' + d.toFixed(2) + ';--rot:' + (((c * 7 + r * 3) % 9) - 4) * 3 + 'deg"' + (dup ? ' tabindex="-1" aria-hidden="true"' : ''));
      }
      html += '<div class="sw-col' + (rev ? ' rev' : '') + '" style="--dur:' + (40 + (c * 13) % 22) + 's"><div class="sw-track">' + tiles + '</div></div>';
    }
    wallEl.style.setProperty('--C', C);
    wallEl.style.setProperty('--R', R);
    wallEl.innerHTML = html;
    watchTiles();
  }
  wallEl.addEventListener('click', function (e) {
    var t = e.target.closest('.sw-tile');
    if (t) open(+t.getAttribute('data-k'));
  });
  var resizeT;
  window.addEventListener('resize', function () {
    clearTimeout(resizeT);
    resizeT = setTimeout(function () { if (items.length && cols() !== C) buildWall(); }, 250);
  });

  /* Tiles in view play their clip, up to a few at a time; one leaving the view lets go of its video.
     Slow phones, data saver and reduced motion keep the stills. */
  var MAX = innerWidth < 700 ? 4 : 10, playing = [], io = null;
  function canPlay() { return !saver && !reduced && !root.classList.contains('lite') && !document.hidden && !player.open; }
  function startTile(t) {
    if (t._v || playing.length >= MAX || !canPlay()) return;
    var it = items[+t.getAttribute('data-k')];
    if (!it.clip) return;
    var v = document.createElement('video');
    v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true');
    v.preload = 'auto'; v.src = it.clip;
    v.addEventListener('playing', function () { t.classList.add('is-on'); }, { once: true });
    t.appendChild(v); t._v = v; playing.push(t);
    var pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
  }
  function stopTile(t) {
    if (!t._v) return;
    t._v.pause(); t._v.removeAttribute('src'); t._v.load(); t._v.remove(); t._v = null;
    t.classList.remove('is-on');
    playing.splice(playing.indexOf(t), 1);
  }
  var seen = [];
  function watchTiles() {
    playing.slice().forEach(stopTile);
    if (io) io.disconnect();
    seen = [];
    if (typeof IntersectionObserver !== 'function') return;
    io = new IntersectionObserver(function (en) {
      en.forEach(function (e) {
        var i = seen.indexOf(e.target);
        if (e.isIntersecting) { if (i < 0) seen.push(e.target); startTile(e.target); }
        else { if (i >= 0) seen.splice(i, 1); stopTile(e.target); if (playing.length < MAX) seen.forEach(startTile); }
      });
    }, { rootMargin: '-8% 0px' });
    Array.prototype.forEach.call(wallEl.querySelectorAll('.sw-tile'), function (t) { io.observe(t); });
  }
  function pauseWall(off) {
    if (off) playing.slice().forEach(stopTile);
    else seen.forEach(startTile);
  }
  document.addEventListener('visibilitychange', function () { pauseWall(document.hidden); });

  // the wall leans a little after the pointer (cached size, no layout reads)
  if (fine && !reduced) {
    var vw = innerWidth, vh = innerHeight;
    window.addEventListener('resize', function () { vw = innerWidth; vh = innerHeight; });
    stage.addEventListener('pointermove', function (e) {
      stage.style.setProperty('--px', ((e.clientX / vw - 0.5) * -40).toFixed(1) + 'px');
      stage.style.setProperty('--py', ((e.clientY / vh - 0.5) * -26).toFixed(1) + 'px');
    });
  }

  /* ---------- the opener ----------
     0 s      one tall frame records in the middle ("One long video.")
     0.9 s    it bursts into the wall, nearest tiles first; the camera pulls back and tilts the wall
     1.7 s    the headline comes up; the columns start drifting
     Second visits in a session start at the burst. Skip, a click or a key jump to the end. */
  function intro() {
    var one = stage.querySelector('.sw-one'), rec = stage.querySelector('[data-rec]'), say = stage.querySelector('[data-say]');
    var oneV = one && one.querySelector('video');
    var again = false;
    try { again = sessionStorage.getItem('ys-shorts') === '1'; sessionStorage.setItem('ys-shorts', '1'); } catch (e) {}
    if (reduced) { stage.classList.add('sw-done'); return; }
    var timers = [], t0 = performance.now(), raf;
    function at(ms, fn) { timers.push(setTimeout(fn, ms)); }
    function burst() {
      if (say) { say.textContent = 'Cut into a wall of shorts.'; say.classList.add('pop'); }
      stage.classList.add('sw-burst');
    }
    function done() {
      timers.forEach(clearTimeout); cancelAnimationFrame(raf);
      stage.classList.add('sw-burst', 'sw-done');
      if (say) say.textContent = 'Cut into a wall of shorts.';
      if (oneV) { oneV.pause(); oneV.removeAttribute('src'); oneV.load(); }
    }
    stage.classList.add('sw-run');
    if (again) { if (oneV) { oneV.removeAttribute('src'); oneV.load(); } burst(); at(900, done); }
    else {
      stage.classList.add('sw-filming');
      if (oneV) { var pr = oneV.play(); if (pr && pr.catch) pr.catch(function () {}); }
      (function tick(now) {   // the REC counter: one text write a frame, only for the first second
        var s = (now - t0) / 1000;
        rec.textContent = '00:' + String(Math.floor(s * 10) / 10).padStart(4, '0');
        if (s < 1) raf = requestAnimationFrame(tick);
      })(t0);
      at(950, burst);
      at(2900, done);
    }
    var skip = stage.querySelector('[data-skip]');
    if (skip) skip.addEventListener('click', done);
    window.addEventListener('keydown', function k() { done(); window.removeEventListener('keydown', k); });
  }

  /* ---------- the list ---------- */
  function buildList() {
    if (!listEl) return;
    var more = listEl.querySelector('.sw-more');
    listEl.innerHTML = items.map(function (it, k) {
      var from = it.p ? titleOf(it.p) : '';
      return '<button type="button" class="sw-card" data-k="' + k + '" style="--i:' + k + '" aria-label="Play ' + esc(it.label) + (from ? ', from ' + esc(from) : '') + '">' +
        '<span class="sw-card-pic">' + (it.poster ? '<img src="' + esc(it.poster) + '" alt="" loading="lazy" decoding="async" width="360" height="640">' : '<i class="wall-art"></i>') +
        '<span class="sw-card-play" aria-hidden="true">▶</span></span>' +
        '</button>';   // pictures only, no small text under them (Yunsan, 2026-12-12)
    }).join('');
    if (more) listEl.appendChild(more);
    listEl.addEventListener('click', function (e) {
      var c = e.target.closest('.sw-card[data-k]');
      if (c) open(+c.getAttribute('data-k'));
    });
    // a card plays its clip under the pointer, or (on touch) while it's in the middle of the screen
    var cur = null;
    function cardOn(c) {
      if (cur === c || saver || reduced) return;
      cardOff();
      var it = items[+c.getAttribute('data-k')];
      if (!it.clip) return;
      var v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.src = it.clip;
      v.addEventListener('playing', function () { c.classList.add('is-on'); }, { once: true });
      c.querySelector('.sw-card-pic').appendChild(v); cur = c;
      var pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
    }
    function cardOff() {
      if (!cur) return;
      var v = cur.querySelector('video');
      if (v) { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); }
      cur.classList.remove('is-on'); cur = null;
    }
    if (fine) {
      listEl.addEventListener('pointerover', function (e) { var c = e.target.closest('.sw-card[data-k]'); if (c) cardOn(c); });
      listEl.addEventListener('pointerleave', cardOff);
    } else if (typeof IntersectionObserver === 'function') {
      var mid = new IntersectionObserver(function (en) {
        en.forEach(function (e) { if (e.isIntersecting) cardOn(e.target); else if (e.target === cur) cardOff(); });
      }, { rootMargin: '-42% 0px -42% 0px' });
      Array.prototype.forEach.call(listEl.querySelectorAll('.sw-card[data-k]'), function (c) { mid.observe(c); });
    }
    YS.cardOff = cardOff;
  }

  /* ---------- the player ----------
     One video: the source, shown tall (cropped to 9:16) from the short's moment and playing on from
     there, so ↑ ↓ (or a swipe, or the wheel) move between shorts and the rail shows where you are.
     "Full frame" widens it to the original 16:9. */
  var pl = document.querySelector('[data-player]');
  var player = { open: false };
  var pv = pl && pl.querySelector('video'), cur = -1, lastFocus = null, bar = pl && pl.querySelector('.swp-bar i');
  function announce(on) { document.dispatchEvent(new CustomEvent('ys:media-sound', { detail: { id: 'shorts', on: on } })); }
  function show(k) {
    k = (k + items.length) % items.length;
    var it = items[k], sameSrc = pv.getAttribute('src') === it.video;
    cur = k;
    pl.querySelector('[data-n]').textContent = String(k + 1).padStart(2, '0') + ' / ' + String(items.length).padStart(2, '0');
    pl.querySelector('[data-t]').textContent = it.label;
    pl.querySelector('[data-from]').innerHTML = it.p ? 'From <b>' + esc(titleOf(it.p)) + '</b>' + (clientOf(it.p) ? ' · ' + esc(clientOf(it.p)) : '') + (it.p.year ? ' · ' + esc(it.p.year) : '') : '';
    Array.prototype.forEach.call(pl.querySelectorAll('.swp-th'), function (b, i) { if (i === k) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    var th = pl.querySelectorAll('.swp-th')[k];
    if (th && th.scrollIntoView) th.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    pl.classList.remove('swp-swap'); void pl.offsetWidth; pl.classList.add('swp-swap');
    if (!sameSrc) { pv.src = it.video; if (it.poster) pv.poster = it.poster; }
    function go() { try { pv.currentTime = it.at; } catch (e) {} var pr = pv.play(); if (pr && pr.catch) pr.catch(function () {}); }
    if (pv.readyState >= 1) go(); else pv.addEventListener('loadedmetadata', go, { once: true });
  }
  // the rail follows the video as it plays on into the next moment
  if (pv) pv.addEventListener('timeupdate', function () {
    if (bar && pv.duration) bar.style.transform = 'scaleX(' + (pv.currentTime / pv.duration).toFixed(3) + ')';
    var it = items[cur], nx = items[cur + 1];
    if (it && nx && nx.video === it.video && pv.currentTime >= nx.at && pv.currentTime < nx.at + nx.len + 1) {
      cur++;
      pl.querySelector('[data-n]').textContent = String(cur + 1).padStart(2, '0') + ' / ' + String(items.length).padStart(2, '0');
      pl.querySelector('[data-t]').textContent = nx.label;
      Array.prototype.forEach.call(pl.querySelectorAll('.swp-th'), function (b, i) { if (i === cur) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    }
  });
  if (pv) {
    pv.addEventListener('play', function () { announce(!pv.muted); });
    pv.addEventListener('pause', function () { announce(false); });
    pv.addEventListener('volumechange', function () { announce(!pv.paused && !pv.muted); });
  }
  function open(k, wide) {
    if (!pl || !items.length) return;
    if (!pl._built) {
      pl._built = true;
      pl.querySelector('[data-rail]').innerHTML = items.map(function (it, i) {
        return '<button type="button" class="swp-th" data-k="' + i + '" aria-label="' + esc(it.label) + '">' + (it.poster ? '<img src="' + esc(it.poster) + '" alt="" loading="lazy">' : '') + '<span class="mono">' + esc(it.label) + '</span></button>';
      }).join('');
    }
    lastFocus = document.activeElement;
    player.open = true;
    pauseWall(true);
    if (YS.cardOff) YS.cardOff();
    pl.hidden = false;
    pl.classList.toggle('wide', !!wide);
    setPressed('[data-wide]', !!wide);
    root.classList.add('modal-open');
    requestAnimationFrame(function () { pl.classList.add('on'); });
    pv.preload = 'auto';   // (preload stays none until the player is first opened)
    pv.muted = false; setPressed('[data-mute]', false);
    show(k);
    pl.querySelector('.swp-x').focus({ preventScroll: true });
    if (YS.sfx) YS.sfx('tick');
  }
  function close() {
    if (!player.open) return;
    player.open = false;
    pv.pause(); announce(false);
    pl.classList.remove('on');
    root.classList.remove('modal-open');
    setTimeout(function () { if (!player.open) pl.hidden = true; }, 300);
    pauseWall(false);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  function setPressed(sel, on) {
    var b = pl.querySelector(sel); if (!b) return;
    b.setAttribute('aria-pressed', String(on));
    if (sel === '[data-mute]') b.textContent = on ? 'Sound off' : 'Sound on';
  }
  if (pl) {
    pl.addEventListener('click', function (e) {
      if (e.target === pl || e.target.closest('.swp-x')) return close();
      if (e.target.closest('[data-next]')) return show(cur + 1);
      if (e.target.closest('[data-prev]')) return show(cur - 1);
      if (e.target.closest('[data-mute]')) { pv.muted = !pv.muted; return setPressed('[data-mute]', pv.muted); }
      if (e.target.closest('[data-wide]')) { var w = pl.classList.toggle('wide'); return setPressed('[data-wide]', w); }
      if (e.target.closest('.swp-tap')) { if (pv.paused) { var pr = pv.play(); if (pr && pr.catch) pr.catch(function () {}); } else pv.pause(); return; }
      var th = e.target.closest('.swp-th');
      if (th) show(+th.getAttribute('data-k'));
    });
    document.addEventListener('keydown', function (e) {
      if (!player.open) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); show(cur + 1); }
      else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); show(cur - 1); }
      else if (e.key === 'm') { pv.muted = !pv.muted; setPressed('[data-mute]', pv.muted); }
      else if (e.key === 'Tab') {   // keep focus inside the player
        var f = pl.querySelectorAll('button'), first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    // swipe or scroll the frame like a Shorts feed
    var frame = pl.querySelector('.swp-frame'), sy0 = null, wheelAt = 0;
    frame.addEventListener('touchstart', function (e) { sy0 = e.touches[0].clientY; }, { passive: true });
    frame.addEventListener('touchend', function (e) {
      if (sy0 == null) return;
      var dy = e.changedTouches[0].clientY - sy0; sy0 = null;
      if (Math.abs(dy) > 50) show(cur + (dy < 0 ? 1 : -1));
    }, { passive: true });
    frame.addEventListener('wheel', function (e) {
      e.preventDefault();
      var now = Date.now();
      if (now - wheelAt < 600 || Math.abs(e.deltaY) < 20) return;
      wheelAt = now; show(cur + (e.deltaY > 0 ? 1 : -1));
    }, { passive: false });
  }
  document.addEventListener('click', function (e) {
    var og = e.target.closest('[data-orig]'); if (og) open(+og.getAttribute('data-orig') || 0, true);
    else if (e.target.closest('[data-play-first]')) { e.preventDefault(); open(0); }
  });

  YS.getProjects().then(function (res) { build(res.rows); });
})();
