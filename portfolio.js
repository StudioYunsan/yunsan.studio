/* Yunsan Studio — Work carousels, project lightbox and the Raw-to-final playground */
(function () {
  'use strict';
  var YS = window.YS;
  if (!YS || !document.getElementById('work-cats')) return;
  var esc = YS.escape;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var catById = {};
  YS.categories.forEach(function (c) { catById[c.id] = c; });
  var HERO_VIDEO = 'https://assets.mixkit.co/videos/preview/mixkit-ink-swirling-in-water-in-slow-motion-11855-large.mp4';

  function isVideo(url) { return /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(url || ''); }
  function thumbUrl(p) {
    if (p.thumbnail_url) return p.thumbnail_url;
    if (p.youtube_id) return 'https://i.ytimg.com/vi/' + encodeURIComponent(p.youtube_id) + '/hqdefault.jpg';
    return '';
  }
  function metaLine(p) { return [p.client, p.year, p.runtime].filter(Boolean).map(esc).join(' · '); }
  function posterHTML(p) {
    return '<div class="poster" aria-hidden="true"><span class="p-title">' + esc(p.runtime || (catById[p.category] || {}).label || '') + '</span>' +
      '<span class="p-meta mono">' + esc(p.runtime ? 'Runtime' : 'Thumbnail coming soon') + '</span></div>';
  }

  YS.getProjects().then(function (res) {
    var projects = res.rows || [];
    renderWork(projects);
    renderPlayground(projects);
  });

  /* ================= WORK ================= */
  var flat = [];   // projects grouped in category order, for lightbox navigation

  function renderWork(projects) {
    var host = document.getElementById('work-cats');
    var chips = document.getElementById('work-chips');
    host.innerHTML = '';
    chips.innerHTML = '';
    var any = false;

    // Featured reel: the first real (non-sample) project with a playable video
    var feat = projects.filter(function (p) { return !p.is_sample && (p.video_url || p.youtube_id); })[0];
    var featBox = document.getElementById('reel');
    if (featBox) featBox.hidden = !feat;
    if (feat && featBox) renderFeatured(featBox, feat);

    YS.categories.forEach(function (cat) {
      var items = projects.filter(function (p) { return p.category === cat.id; });
      if (!items.length) return;
      any = true;
      var start = flat.length;
      items.forEach(function (p) { flat.push(p); });

      var chip = document.createElement('a');
      chip.className = 'chip-link';
      chip.href = '#cat-' + cat.id;
      chip.innerHTML = esc(cat.label) + ' <b>' + String(items.length).padStart(2, '0') + '</b>';
      chips.appendChild(chip);

      var block = document.createElement('div');
      block.className = 'cat';
      block.id = 'cat-' + cat.id;
      block.setAttribute('data-cat', cat.id);
      block.setAttribute('data-tone', cat.tone);
      block.style.setProperty('--tone', 'var(--tone-' + cat.tone + ')');
      block.innerHTML =
        '<div class="cat-head"><div>' +
          '<h3 data-wave>' + esc(cat.label) + '</h3><span class="count mono">' + items.length + (items.length === 1 ? ' project' : ' projects') + '</span>' +
          '<p class="cat-desc">' + esc(cat.desc) + '</p>' +
        '</div><div class="arrows">' +
          '<button class="arrow-btn" type="button" data-dir="-1" aria-label="Previous ' + esc(cat.label) + ' projects">←</button>' +
          '<button class="arrow-btn" type="button" data-dir="1" aria-label="Next ' + esc(cat.label) + ' projects">→</button>' +
        '</div></div>' +
        '<div class="track" role="list"></div>';
      var track = block.querySelector('.track');

      items.forEach(function (p, j) {
        var t = thumbUrl(p);
        var card = document.createElement('button');
        card.type = 'button';
        card.className = 'card';
        card.setAttribute('role', 'listitem');
        card.setAttribute('aria-label', p.title + ', open project');
        card.innerHTML =
          '<div class="thumb">' +
            (p.is_sample ? '<span class="badge mono">Sample</span>' : '') +
            (t ? '<img src="' + esc(t) + '" alt="" loading="lazy">' : posterHTML(p)) +
            (p.preview_url ? '<video class="hover-prev" muted loop playsinline preload="none" data-src="' + esc(p.preview_url) + '"></video>' : '') +
            '<span class="play" aria-hidden="true">▶</span>' +
          '</div>' +
          '<span class="card-title">' + esc(p.title) + '</span>' +
          '<span class="card-meta mono">' + metaLine(p) + '</span>' +
          (p.services && p.services.length ? '<span class="tags mono">' + p.services.slice(0, 4).map(function (s) { return '<span class="tag">' + esc(s) + '</span>'; }).join('') + '</span>' : '') +
          (p.result ? '<span class="card-result">' + esc(p.result) + '</span>' : '');
        card.addEventListener('click', function () { if (!track.dataset.dragged) openLightbox(start + j); });
        var hv = card.querySelector('.hover-prev');
        if (hv && !reduced) {
          card.addEventListener('pointerenter', function () { if (!hv.src) hv.src = hv.dataset.src; hv.play().catch(function () {}); card.classList.add('previewing'); });
          card.addEventListener('pointerleave', function () { hv.pause(); card.classList.remove('previewing'); });
        }
        track.appendChild(card);
      });

      host.appendChild(block);
      YS.split(block.querySelector('[data-wave]'));
      block.setAttribute('data-reveal', '');
      YS.reveal(block);
      YS.watchTone(block);
      wireTrack(block, track);
    });

    if (!any) host.innerHTML = '<p class="work-empty mono">New work is on the way.</p>';
  }

  /* Featured reel: silent preview loops while on screen; click plays the full cut with sound */
  function renderFeatured(box, p) {
    var cat = catById[p.category] || {};
    var poster = thumbUrl(p);
    box.style.setProperty('--tone', 'var(--tone-' + (cat.tone || 'amber') + ')');
    box.innerHTML =
      '<button class="reel-media" type="button" aria-label="Play ' + esc(p.title) + ' with sound">' +
        (p.preview_url
          ? '<video muted loop playsinline preload="none"' + (poster ? ' poster="' + esc(poster) + '"' : '') + ' data-src="' + esc(p.preview_url) + '"></video>'
          : (poster ? '<img src="' + esc(poster) + '" alt="">' : posterHTML(p))) +
        '<span class="reel-play mono"><i aria-hidden="true">▶</i> Play with sound</span>' +
        '<span class="reel-rec mono" aria-hidden="true">● Featured</span>' +
      '</button>' +
      '<div class="reel-info">' +
        '<p class="label mono" style="margin:0">Featured · ' + esc(cat.label || '') + '</p>' +
        '<h3>' + esc(p.title) + '</h3>' +
        (p.summary ? '<p>' + esc(p.summary) + '</p>' : '') +
        '<span class="card-meta mono">' + metaLine(p) + '</span>' +
        (p.services && p.services.length ? '<span class="tags mono">' + p.services.map(function (s) { return '<span class="tag">' + esc(s) + '</span>'; }).join('') + '</span>' : '') +
      '</div>';
    box.setAttribute('data-reveal', '');
    YS.reveal(box);
    box.querySelector('.reel-media').addEventListener('click', function () {
      var i = flat.indexOf(p);
      if (i > -1) openLightbox(i);
    });
    var v = box.querySelector('video');
    if (v && !reduced && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (en) {
        en.forEach(function (e) {
          if (e.isIntersecting) { if (!v.src) v.src = v.dataset.src; v.play().catch(function () {}); }
          else v.pause();
        });
      }, { threshold: 0.25 }).observe(v);
    } else if (v) { v.src = v.dataset.src; }
  }

  function wireTrack(block, track) {
    var prev = block.querySelector('[data-dir="-1"]');
    var next = block.querySelector('[data-dir="1"]');
    function step() { var c = track.querySelector('.card'); return c ? c.getBoundingClientRect().width + 20 : 300; }
    function update() {
      prev.disabled = track.scrollLeft < 4;
      next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
    }
    prev.addEventListener('click', function () { track.scrollBy({ left: -step(), behavior: reduced ? 'auto' : 'smooth' }); });
    next.addEventListener('click', function () { track.scrollBy({ left: step(), behavior: reduced ? 'auto' : 'smooth' }); });
    track.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();

    // mouse drag to scroll (touch already scrolls natively)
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
  }

  /* ================= LIGHTBOX ================= */
  var lb = document.getElementById('lightbox');
  var current = -1;

  function mediaHTML(p) {
    if (p.video_url) return '<video src="' + esc(p.video_url) + '" controls autoplay playsinline></video>';
    if (p.youtube_id) {
      return '<iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(p.youtube_id) +
        '?autoplay=1&rel=0&modestbranding=1" title="' + esc(p.title) + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>';
    }
    var t = thumbUrl(p);
    return (t ? '<img src="' + esc(t) + '" alt="" style="width:100%;height:100%;object-fit:cover">' : posterHTML(p)) +
      '<span class="lb-soon mono">Video coming soon</span>';
  }

  function openLightbox(i) {
    if (!lb || typeof lb.showModal !== 'function') return;
    var single = typeof i === 'object';
    var p = single ? i : flat[current = (i + flat.length) % flat.length];
    var cat = catById[p.category] || {};
    var facts = [['Type', cat.label], ['Client', p.client], ['Year', p.year], ['Runtime', p.runtime]]
      .filter(function (f) { return f[1]; })
      .map(function (f) { return '<dt>' + esc(f[0]) + '</dt><dd>' + esc(f[1]) + '</dd>'; }).join('');
    lb.style.setProperty('--tone', 'var(--tone-' + (cat.tone || 'amber') + ')');
    lb.innerHTML =
      '<div class="lb-grid">' +
        '<div class="lb-media' + (p.category === 'shorts' ? ' vertical' : '') + '">' + mediaHTML(p) + '</div>' +
        '<div class="lb-info">' +
          '<p class="label mono" style="margin:0">' + esc(p.kicker || cat.label || '') + (p.is_sample ? ' · Sample' : '') + '</p>' +
          '<h3 id="lb-title">' + esc(p.title) + '</h3>' +
          (p.summary ? '<p>' + esc(p.summary) + '</p>' : '') +
          (facts ? '<dl class="lb-facts mono">' + facts + '</dl>' : '') +
          (p.services && p.services.length ? '<div class="tags mono">' + p.services.map(function (s) { return '<span class="tag">' + esc(s) + '</span>'; }).join('') + '</div>' : '') +
          (p.result ? '<p class="card-result">' + esc(p.result) + '</p>' : '') +
          (p.youtube_id ? '<a class="more-link mono" href="https://www.youtube.com/watch?v=' + encodeURIComponent(p.youtube_id) + '" target="_blank" rel="noopener noreferrer">Watch on YouTube <span class="arrow" aria-hidden="true">↗</span></a>' : '') +
          '<a class="more-link mono" href="#contact" data-close>Start something similar <span class="arrow" aria-hidden="true">→</span></a>' +
        '</div>' +
      '</div>' +
      '<div class="lb-bar mono">' +
        (single ? '<span class="muted">' + esc(p.kicker || '') + '</span>' :
        '<div class="arrows" style="display:flex"><button class="arrow-btn" type="button" data-step="-1" aria-label="Previous project">←</button>' +
        '<button class="arrow-btn" type="button" data-step="1" aria-label="Next project">→</button></div>' +
        '<span class="muted">' + (current + 1) + ' / ' + flat.length + '</span>') +
        '<button class="lb-close" type="button" data-close>Close ✕</button>' +
      '</div>';
    if (!lb.open) { lb.showModal(); document.documentElement.classList.add('modal-open'); }
    if (YS.lenis) YS.lenis.stop();
  }

  if (lb) {
    lb.addEventListener('click', function (e) {
      if (e.target === lb) { lb.close(); return; }
      var s = e.target.closest('[data-step]');
      if (s) { openLightbox(current + Number(s.getAttribute('data-step'))); return; }
      if (e.target.closest('[data-close]')) lb.close();
    });
    // arrows step between projects while the popup is open (unless a video player has focus)
    document.addEventListener('keydown', function (e) {
      if (!lb.open || e.altKey || e.ctrlKey || e.metaKey || !lb.querySelector('[data-step]')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); openLightbox(current + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); openLightbox(current - 1); }
    });
    lb.addEventListener('close', function () {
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
    var pairs = projects.filter(function (p) { return (p.before_url && p.after_url) || (p.raw_youtube_id && (p.youtube_id || p.video_url)); }).map(function (p) {
      var cat = catById[p.category] || {};
      return {
        p: p, label: p.title, cat: cat.label || '',
        before: p.before_url || p.raw_thumbnail_url || yt(p.raw_youtube_id),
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
      b.addEventListener('click', function () { openLightbox(item); });
      return b;
    }

    var cur = 0;
    function show(i, scrollStrip) {
      cur = (i + pairs.length) % pairs.length;
      var pr = pairs[cur], p = pr.p;
      before.innerHTML = ''; after.innerHTML = '';
      before.classList.toggle('demo', pr.demo); after.classList.toggle('demo', pr.demo);
      var a = mediaEl(pr.after, pr.poster), b = mediaEl(pr.before, '');
      after.appendChild(a); before.appendChild(b);
      // Raw only on YouTube: once its still loads (so YouTube is reachable) play the raw upload, muted and looping, under the slider
      if (pr.beforeYt && !reduced && b.tagName === 'IMG') {
        var mine = cur;
        b.addEventListener('load', function () {
          if (mine !== cur || before.querySelector('iframe')) return;
          var id = encodeURIComponent(pr.beforeYt);
          var f = document.createElement('iframe');
          f.className = 'yt-loop'; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); f.title = 'Raw footage';
          f.allow = 'autoplay; encrypted-media';
          f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&mute=1&controls=0&loop=1&playlist=' + id + '&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3&disablekb=1';
          before.appendChild(f);
        }, { once: true });
      }
      if (a.tagName === 'VIDEO' && b.tagName === 'VIDEO') {
        a.addEventListener('timeupdate', function () {
          if (Math.abs(b.currentTime - a.currentTime) > 0.15) b.currentTime = a.currentTime;
        });
      }
      document.getElementById('cmp-l').textContent = pr.l;
      document.getElementById('cmp-r').textContent = pr.r;
      kicker.textContent = (pr.cat ? pr.cat + ' · ' : '') + 'Transformation ' + String(cur + 1).padStart(2, '0');
      title.textContent = pr.label;
      stat.textContent = p && p.raw_runtime && p.runtime ? p.raw_runtime + ' of footage → ' + p.runtime + ' final cut' : '';
      actions.innerHTML = '';
      if (p && p.raw_youtube_id) actions.appendChild(watchBtn('Watch raw', p.raw_runtime, { title: p.title, kicker: 'Raw footage', category: p.category, youtube_id: p.raw_youtube_id, runtime: p.raw_runtime, summary: 'The unedited footage, exactly as we received it. Compare it with the final cut.' }));
      if (p && (p.youtube_id || p.video_url)) actions.appendChild(watchBtn('Watch final', p.runtime, p));
      count.textContent = String(cur + 1).padStart(2, '0') + ' / ' + String(pairs.length).padStart(2, '0');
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
    tabs.hidden = !real;
    nav.hidden = !real;
    nav.addEventListener('click', function (e) { var s = e.target.closest('[data-pstep]'); if (s) show(cur + Number(s.getAttribute('data-pstep')), true); });
    show(0);

    // slider: drag anywhere on the frame; the hidden range keeps keyboard access
    function setPos(v) { v = Math.max(0, Math.min(100, v)); box.style.setProperty('--pos', v + '%'); range.value = v; }
    function fromEvent(e) { var r = box.getBoundingClientRect(); setPos((e.clientX - r.left) / r.width * 100); }
    var dragging = false;
    box.addEventListener('pointerdown', function (e) { dragging = true; box.classList.add('active'); box.setPointerCapture(e.pointerId); fromEvent(e); });
    box.addEventListener('pointermove', function (e) { if (dragging) fromEvent(e); });
    ['pointerup', 'pointercancel'].forEach(function (ev) { box.addEventListener(ev, function () { dragging = false; box.classList.remove('active'); }); });
    range.addEventListener('input', function () { setPos(Number(range.value)); });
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
