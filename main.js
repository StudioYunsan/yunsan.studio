/* Yunsan Studio — shared interactions (home + legal page) */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  window.addEventListener('pointermove', function (e) { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });
  window.YS = window.YS || {};

  /* ---------- <dialog> for browsers without it (iPhones before iOS 15.4, old Android WebViews) ----------
     There a <dialog> is an unknown element, so the reel player, profiles and the report would never open.
     This gives it showModal / close / open; perf.css shows it fixed over the page. */
  if (!window.HTMLDialogElement && window.HTMLUnknownElement) {
    var DP = HTMLUnknownElement.prototype;
    Object.defineProperty(DP, 'open', { configurable: true, get: function () { return this.hasAttribute('open'); }, set: function (v) { if (v) this.setAttribute('open', ''); else this.removeAttribute('open'); } });
    DP.showModal = DP.show = function () { this.classList.add('dlg-poly'); this.setAttribute('open', ''); };
    DP.close = function () { if (!this.hasAttribute('open')) return; this.removeAttribute('open'); this.dispatchEvent(new Event('close')); };
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      var open = document.querySelectorAll('.dlg-poly[open]');
      if (open.length) open[open.length - 1].close();
    });
  }

  /* ---------- split text into letters (keeps <em>, <br>, words intact) ---------- */
  function split(el) {
    if (el.dataset.splitDone) return;
    el.dataset.splitDone = '1';
    var i = 0;
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            var word = document.createElement('span');
            word.className = 'word';
            word.setAttribute('aria-hidden', 'true');
            Array.from(part).forEach(function (c) {
              var s = document.createElement('span');
              s.className = 'ch';
              s.style.setProperty('--i', i++);
              s.textContent = c;
              word.appendChild(s);
            });
            frag.appendChild(word);
          });
          child.parentNode.replaceChild(frag, child);
        } else if (child.nodeType === 1 && child.tagName !== 'BR') {
          walk(child);
        }
      });
    })(el);
    if (!el.hasAttribute('aria-label') && !el.closest('[aria-label]')) {
      var sr = document.createElement('span');
      sr.className = 'sr-only';
      sr.textContent = el.textContent.replace(/\s+/g, ' ').trim();
      el.appendChild(sr);
    }
  }
  YS.split = split;
  document.querySelectorAll('[data-split], [data-wave], [data-magnify]').forEach(split);

  /* ---------- theme: Dark / Corporate ---------- */
  var themeMeta = document.querySelector('meta[name="theme-color"]');
  function setTheme(t) {
    if (t === 'corporate') root.setAttribute('data-theme', 'corporate'); else root.removeAttribute('data-theme');
    try { localStorage.setItem('ys-theme', t); } catch (e) {}
    if (themeMeta) themeMeta.setAttribute('content', t === 'corporate' ? '#f6f1e9' : '#0c0a09');
    document.dispatchEvent(new CustomEvent('ys:theme', { detail: t }));
  }
  document.addEventListener('ys:theme', function (e) { if (themeMeta) themeMeta.setAttribute('content', e.detail === 'corporate' ? '#f6f1e9' : '#0c0a09'); });
  document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'corporate' ? 'dark' : 'corporate';
      btn.setAttribute('aria-pressed', String(next === 'corporate'));
      if (!document.startViewTransition || reduced) { setTheme(next); return; }
      var r = btn.getBoundingClientRect();
      var x = r.left + r.width / 2, y = r.top + r.height / 2;
      var radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      var vt = document.startViewTransition(function () { setTheme(next); });
      vt.ready.then(function () {
        root.animate(
          { clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + radius + 'px at ' + x + 'px ' + y + 'px)'] },
          { duration: 750, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', pseudoElement: '::view-transition-new(root)' }
        );
      }).catch(function () {});
    });
  });

  /* accent tone per section: see stack.js */

  /* ---------- hero: dock-style magnify on the giant letters ---------- */
  if (finePointer && !reduced) {
    document.querySelectorAll('[data-magnify]').forEach(function (line) {
      var chars = line.querySelectorAll('.ch');
      var raf = 0;
      function update(x, y) {
        chars.forEach(function (ch) {
          var r = ch.getBoundingClientRect();
          var dx = (x - (r.left + r.width / 2)) / r.height;
          var dy = (y - (r.top + r.height / 2)) / r.height;
          var f = Math.exp(-(dx * dx) / 0.35) * Math.exp(-(dy * dy) / 0.9);
          ch.style.transform = 'translateY(' + (-f * 16) + '%) scale(' + (1 + f * 0.38) + ')';
          ch.classList.toggle('hot', f > 0.45);
        });
      }
      line.addEventListener('pointermove', function (e) {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(function () { update(e.clientX, e.clientY); });
      });
      line.addEventListener('pointerleave', function () {
        cancelAnimationFrame(raf);
        chars.forEach(function (ch) { ch.style.transform = ''; ch.classList.remove('hot'); });
      });
    });
  }

  /* ---------- hero: glow, video and running timecode ---------- */
  var hero = document.querySelector('.hero');
  // scroll position as of the last scroll event: reading scrollY inside a frame, after other code has
  // changed styles, makes the browser redo the page layout first
  // (innerHeight too: Chrome brings layout up to date before answering)
  var sy = scrollY, vh = innerHeight, vw = innerWidth;
  window.addEventListener('scroll', function () { sy = scrollY; }, { passive: true });
  window.addEventListener('resize', function () { vh = innerHeight; vw = innerWidth; sy = scrollY; });
  function heroShown() { return !!hero && sy < vh * 1.05 && !hero.classList.contains('buried') && !document.hidden; }
  YS.heroShown = heroShown;
  var glow = document.querySelector('.hero-glow');
  var heroVideos = Array.prototype.slice.call(document.querySelectorAll('.hero-media video'));
  var video = heroVideos[0];
  var tc = document.getElementById('timecode');
  if (reduced) heroVideos.forEach(function (v) { v.removeAttribute('autoplay'); v.pause(); });
  // the hero is a pinned section, so "visible" means: we have not scrolled past it
  function heroVideoCheck() {
    if (reduced) return;
    // (and not while the opener covers the screen: decoding a full-screen video nobody can see, under ~60 starting
    // animations, was the heaviest moment of the visit for the graphics side)
    var on = sy < vh * 1.05 && !document.hidden && !(hero && hero.classList.contains('buried')) && !YS.openerBusy;
    heroVideos.forEach(function (v) { if (on && v.paused) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } else if (!on && !v.paused) v.pause(); });
  }
  window.addEventListener('scroll', heroVideoCheck, { passive: true });
  document.addEventListener('visibilitychange', heroVideoCheck);
  // the glide onto Work ends before stack.js marks the first screen covered (.buried), so no scroll event follows:
  // without this the full-screen city kept decoding under every other section
  if (hero && window.MutationObserver) new MutationObserver(heroVideoCheck).observe(hero, { attributes: true, attributeFilter: ['class'] });

  var TALL_DIR = './assets/reel/tall/t';
  var MOMENTS = YS.reelMoments || [];   // [start in the showreel, length, what it shows] (data.js)
  /* ---------- the opener: straight in from the gate, a burst of cuts before the first screen ----------
     Seven moments, 312 ms apart (the old theme's 96 BPM eighths; the opener isn't tied to the music's clock), a word on each. The last cut is
     the ring's first front card, so as the reel fades the same moment is waiting in the ring,
     dealt in around it. All CSS keyframes on delays; this only builds it and clears it. */
  var REEL = (YS.showreels || [])[0];   // the last cut is our showreel, and it becomes the first screen's tiles
  function opener() {
    if (!root.classList.contains('opener') || reduced) { root.classList.remove('opener'); return; }
    // the first screen's videos wait behind the opener and start as its doors open (2.49 s), see heroVideoCheck
    YS.openerBusy = true; heroVideoCheck(); document.dispatchEvent(new Event('ys:opener-start'));
    setTimeout(function () { YS.openerBusy = false; heroVideoCheck(); document.dispatchEvent(new Event('ys:opener-done')); }, 2490);
    var WORDS = ['We', 'cut', 'videos', 'that', 'keep', 'them', 'watching.'];
    var el = document.createElement('div');
    el.className = 'opener-reel'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = WORDS.map(function (w, i) {
      // every word lands in its own style (s0-s6 in styles.css): slam, cut in half, glitch, typed, dropped, flipped, outline-to-fill
      var letters = Array.from(w).map(function (c, j) { return '<span class="l" style="--i:' + j + '">' + c + '</span>'; }).join('');
      var img = i === 6 && REEL ? REEL.poster : TALL_DIR + ([2, 4, 8, 3, 5, 9, 1][i]) + '.webp';
      return '<div class="op-cut s' + i + '" style="--k:' + i + '"><img src="' + img + '" alt=""><b data-text="' + w + '">' + letters + '</b>' +
        '<span class="op-tc mono">00:00:0' + i + ':' + pad(i * 8) + '</span></div>';
    }).join('') + finale() + '<div class="op-hud mono"><span><i></i>Rec</span><span>Yunsan · showreel</span></div><div class="op-flash"></div>';
    document.body.appendChild(el);
    if (YS.sfx) WORDS.forEach(function (w, i) { setTimeout(function () { YS.sfx('tick'); }, 120 + i * 312); });
    // the finale lands at 2.49 s: a shockwave rolls out, the screen splits open on the site, and the last frame flies into the tiles
    if (YS.sfx) setTimeout(function () { YS.sfx('land'); YS.sfx('whoosh', { dir: 1 }); }, 2490);
    var fig = document.querySelector('.hero-reels');
    if (fig) { fig.classList.add('hr-wait'); setTimeout(function () { handoff(fig); }, 2490); }
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3700);
  }
  /* the handoff: at the impact the last card (our showreel) splits into the first screen's five slots. A copy of
     each slot starts as that card, in the middle of the screen in the opener's grade, and flies out to the exact
     place, tilt and size its real tile has, colour coming back on the way; the real tiles take over the moment
     the copies land, with a hit of their own (.hr-landed in styles.css). */
  function handoff(fig) {
    var tiles = Array.prototype.slice.call(fig.querySelectorAll('.hr-slot'));
    var done = function () { fig.classList.remove('hr-wait'); };
    if (!tiles.length || !document.body.animate) return done();
    var fr = fig.getBoundingClientRect(), ch = Math.min(innerHeight * .74, 760, innerWidth * 1.5), cw = ch * 9 / 16;
    var cx = innerWidth / 2, cy = innerHeight / 2, GRADE = 'grayscale(1) sepia(1) saturate(1.6) hue-rotate(-6deg) contrast(1.1) brightness(.72)';
    // the reels first (middle slot out), then the empty frames, each 45 ms behind the one before
    var order = tiles.slice().sort(function (a, b) { return (a.classList.contains('is-empty') - b.classList.contains('is-empty')) || (Math.abs(+a.style.getPropertyValue('--s') - 2) - Math.abs(+b.style.getPropertyValue('--s') - 2)); });
    var last = 0, ghosts = [];
    order.forEach(function (t, i) {
      var w = t.offsetWidth, h = t.offsetHeight, x = fr.left + t.offsetLeft, y = fr.top + t.offsetTop;
      var end = getComputedStyle(t).transform; if (!end || end === 'none') end = 'matrix(1,0,0,1,0,0)';
      var g = t.cloneNode(true), v = g.querySelector('video');
      if (v) { v.removeAttribute('src'); v.preload = 'none'; }
      g.classList.add('hr-flying'); g.classList.remove('is-gone');
      g.removeAttribute('data-slot'); g.setAttribute('aria-hidden', 'true');
      g.style.cssText += ';position:fixed;left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px;z-index:' + (240 - i) + ';margin:0;pointer-events:none';
      document.body.appendChild(g);
      var start = 'translate(' + (cx - (x + w / 2)) + 'px,' + (cy - (y + h / 2)) + 'px) scale(' + (cw / w) + ')';
      var delay = i * 45, dur = 640;
      g.animate([
        { transform: start, filter: GRADE, opacity: i ? 0 : 1 },
        { opacity: 1, offset: .12 },
        { transform: end, filter: t.classList.contains('is-empty') ? 'none' : getComputedStyle(t).filter, opacity: 1 }
      ], { duration: dur, delay: delay, easing: 'cubic-bezier(.2,.95,.25,1.08)', fill: 'both' });
      last = Math.max(last, delay + dur);
      ghosts.push(g);
    });
    setTimeout(function () {
      done();
      ghosts.forEach(function (g) { g.remove(); });
      fig.classList.add('hr-landed');
      if (YS.sfx) { YS.sfx('land'); YS.sfx('sting'); }
      setTimeout(function () { fig.classList.remove('hr-landed'); }, 1600);
    }, last);
  }
  /* the finale's pieces: two doors that hold the opener's backdrop and slide apart, a shockwave ring, light
     streaks, and the last word punching through the camera (the last frame itself goes into the tiles, handoff()). All CSS keyframes; this only builds them. */
  function finale() {
    var streaks = '';
    for (var k = 0; k < 14; k++) streaks += '<i style="--a:' + Math.round(k * 360 / 14 + Math.random() * 12) + 'deg;--l:' + Math.round(30 + Math.random() * 30) + 'vmax"></i>';
    return '<div class="op-door l"></div><div class="op-door r"></div>' +
      '<div class="op-ring"></div><div class="op-ring two"></div><div class="op-streaks">' + streaks + '</div>' +
      '<b class="op-thru">watching.</b>';
  }
  if (root.classList.contains('ready')) opener(); else document.addEventListener('ys:ready', opener, { once: true });
  var t0 = performance.now();
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  if (hero) {
    var gx = vw * 0.62, gy = vh * 0.4, lastTc = 0, tcY = -1, lastMx = '', lastMy = '';
    // the drift is set on the headline itself, not the whole first screen: only its two lines restyle as the cursor moves
    var heroTitle = hero.querySelector('.hero-title') || hero;
    (function loop(now) {
      if (heroShown()) {
        if (glow) {
          var tx = finePointer && !reduced ? pointer.x : vw * 0.62;
          // the hero is pinned (sticky at --stick), so its top is known without reading layout
          var ty = finePointer && !reduced ? pointer.y - Math.max(-sy, parseFloat(hero.style.getPropertyValue('--stick')) || 0) : vh * 0.4;
          if (Math.abs(tx - gx) + Math.abs(ty - gy) > 0.5) {
            gx += (tx - gx) * 0.04; gy += (ty - gy) * 0.04;
            glow.style.setProperty('--gx', gx.toFixed(1) + 'px');
            glow.style.setProperty('--gy', gy.toFixed(1) + 'px');
          }
        }
        if (finePointer && !reduced) {      // the two title lines drift apart slightly with the cursor
          var mx = (pointer.x / vw - 0.5).toFixed(3), my = (pointer.y / vh - 0.5).toFixed(3);
          if (mx !== lastMx) { lastMx = mx; heroTitle.style.setProperty('--mx', mx); }
          if (my !== lastMy) { lastMy = my; heroTitle.style.setProperty('--my', my); }
        }
        if (tc && now - lastTc > 40 && sy !== tcY) {      // only when the page has moved
          lastTc = now; tcY = sy;
          // the page is a 60-second reel: scrolling moves the playhead
          var max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
          var f = Math.round(Math.min(1, Math.max(0, sy / max)) * 60 * 24);
          tc.textContent = pad(Math.floor(f / 86400)) + ':' + pad(Math.floor(f / 1440) % 60) + ':' + pad(Math.floor(f / 24) % 60) + ':' + pad(f % 24);
        }
      }
      requestAnimationFrame(loop);
    })(performance.now());
  }

  /* ---------- cursor ----------
     The custom follower cursor (a ring and dot chasing the pointer every frame) is gone: it lagged on slower
     machines and fought some browsers. Everyone gets the normal system cursor, which is never wrong. */

  /* ---------- magnetic buttons ---------- */
  YS.magnetic = function (el) {
    if (!finePointer || reduced) return;
    el.addEventListener('pointermove', function (e) {
      var r = el.getBoundingClientRect();
      el.style.transform = 'translate(' + (e.clientX - (r.left + r.width / 2)) * 0.25 + 'px,' + (e.clientY - (r.top + r.height / 2)) * 0.35 + 'px)';
    });
    el.addEventListener('pointerleave', function () { el.style.transform = ''; });
  };
  document.querySelectorAll('[data-magnetic]').forEach(YS.magnetic);

  /* ---------- reveal on scroll ---------- */
  var revealIO = ('IntersectionObserver' in window && !reduced) ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); revealIO.unobserve(en.target); } });
  }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }) : null;
  YS.reveal = function (el) { if (revealIO) revealIO.observe(el); else el.classList.add('in'); };
  document.querySelectorAll('[data-reveal]').forEach(YS.reveal);

  /* ---------- mobile menu ---------- */
  var menuBtn = document.querySelector('.menu-btn');
  var menu = document.getElementById('mobile-menu');
  if (menuBtn && menu) {
    var label = menuBtn.querySelector('span');
    function toggleMenu(open) {
      menu.classList.toggle('open', open);
      root.classList.toggle('menu-open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
      label.textContent = open ? 'Close' : 'Menu';
      label.setAttribute('data-text', open ? 'Menu' : 'Close');
      document.body.style.overflow = open ? 'hidden' : '';
    }
    menuBtn.addEventListener('click', function () { toggleMenu(!menu.classList.contains('open')); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) toggleMenu(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.classList.contains('open')) toggleMenu(false); });
  }

  /* ---------- the dock (bottom right): section dots, sound, and the next arrow ----------
     On the tiled home page the arrow moves one tile; inside a tall section it says "Keep going". */
  var tile = document.getElementById('next-tile');
  var dock = document.getElementById('dock');
  var sections = Array.prototype.slice.call(document.querySelectorAll('main > section[id]'));
  if (tile && sections.length > 1) {
    var tName = tile.querySelector('.nt-name');
    var tLabel = tName.querySelector('span');
    var tKicker = tile.querySelector('.nt-kicker');
    var tCount = tile.querySelector('.nt-count');
    var dotsBox = document.getElementById('dock-dots');
    var dots = [];
    function titleOf(el) { return el.getAttribute('data-title') || el.id; }
    if (dotsBox) {
      sections.forEach(function (sec, i) {
        var a = document.createElement('a');
        a.href = '#' + sec.id;
        a.className = 'dd';
        a.innerHTML = '<span class="dd-l">' + String(i + 1).padStart(2, '0') + ' ' + titleOf(sec) + '</span><i aria-hidden="true"></i>';
        a.setAttribute('aria-label', titleOf(sec));
        dotsBox.appendChild(a);
        dots.push(a);
      });
    }
    var shown = null;
    function updateTile() {
      var idx = YS.currentIndex ? YS.currentIndex() : 0;
      var info = YS.tileInfo ? YS.tileInfo() : null;
      var atEnd, target, inside = false;
      if (info && info.stops.length) {
        atEnd = info.at >= info.stops.length - 1;
        idx = info.stopSec[info.at];
        var nxt = atEnd ? 0 : info.at + 1;
        inside = !atEnd && info.stopSec[nxt] === idx;
        target = sections[info.stopSec[nxt]];
      } else {
        atEnd = idx >= sections.length - 1 || (innerHeight + scrollY >= document.documentElement.scrollHeight - 8);
        target = atEnd ? sections[0] : sections[idx + 1];
      }
      document.querySelectorAll('.nav a').forEach(function (a) {
        var h = a.getAttribute('href') || '';
        if (h.charAt(0) !== '#') return;
        a.classList.toggle('is-current', h.split('#')[1] === (sections[idx].getAttribute('data-nav') || sections[idx].id));
      });
      dots.forEach(function (d, i) { d.classList.toggle('on', i === idx); if (i === idx) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
      var key = (atEnd ? 'up:' : inside ? 'in:' : 'down:') + target.id + ':' + idx;
      if (key === shown) return;
      var first = shown === null;
      shown = key;
      tile.href = '#' + target.id;
      tile.classList.toggle('up', atEnd);
      tile.setAttribute('aria-label', atEnd ? 'Back to the top' : inside ? 'Keep going through ' + titleOf(target) : 'Go to ' + titleOf(target));
      var apply = function () {
        tLabel.textContent = atEnd ? 'Top' : titleOf(target);
        tKicker.textContent = atEnd ? 'Back to' : inside ? 'Keep going' : 'Next';
        tCount.textContent = String((atEnd ? 1 : sections.indexOf(target) + 1)).padStart(2, '0') + '/' + String(sections.length).padStart(2, '0');
        tName.classList.remove('swap');
        tile.classList.remove('swap');
      };
      if (first || reduced) { apply(); return; }
      tName.classList.add('swap');
      tile.classList.add('swap');
      setTimeout(apply, 260);
    }
    var tileRaf = 0;
    function queueTile() { cancelAnimationFrame(tileRaf); tileRaf = requestAnimationFrame(function () { updateTile(); liftDock(); }); }
    window.addEventListener('scroll', queueTile, { passive: true });
    document.addEventListener('ys:tile', queueTile);
    var footer = document.querySelector('.site-footer');
    function liftDock() {     // rise above the footer instead of covering its links
      var lift = footer ? Math.max(0, innerHeight - footer.getBoundingClientRect().top) : 0;
      (dock || tile).style.setProperty('--lift', Math.round(lift) + 'px');
    }
    window.addEventListener('resize', queueTile);
    liftDock();
    updateTile();
    tile.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      tile.classList.remove('go'); void tile.offsetWidth; tile.classList.add('go');
      if (YS.tileStep && YS.tileInfo().stops.length) {
        var info = YS.tileInfo();
        if (info.at >= info.stops.length - 1) YS.tileTo(0); else YS.tileStep(1);
        return;
      }
      var target = document.querySelector(tile.getAttribute('href'));
      if (!target) return;
      if (YS.goto) { YS.goto(target, 1.5); return; }
      target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    });
  }

  /* ---------- smooth scroll (Lenis, if it loaded) ---------- */
  function startLenis() {
    if (reduced || typeof window.Lenis !== 'function' || document.querySelector('main[data-tiles]')) return;   // tiled pages glide on their own
    var lenis = new window.Lenis({ duration: 1.25, easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); } });
    YS.lenis = lenis;
    (function raf(time) { lenis.raf(time); requestAnimationFrame(raf); })(performance.now());
    // in-page links are handled by stack.js (YS.goto), which knows where pinned sections really are
  }
  if (document.readyState === 'complete') startLenis(); else window.addEventListener('load', startLenis);

  /* ---------- the crew: the hero frame's Cat / Panda / Rabbit / Fox switch ----------
     The framed mascot (bg3d.js) swaps on ys:mascot, and every peek and avatar on the page follows. */
  var mascots = document.querySelector('.mascots');
  if (mascots && window.YunsanCat) {
    var heroFile = document.getElementById('hero-file');
    try { if (localStorage.getItem('ys-crew-seen')) mascots.classList.add('seen'); } catch (e) {}
    mascots.addEventListener('click', function (e) {
      var b = e.target.closest('[data-mascot]'); if (!b) return;
      var name = b.getAttribute('data-mascot');
      if (b.querySelector('.mz-new')) { mascots.classList.add('seen'); try { localStorage.setItem('ys-crew-seen', '1'); } catch (e) {} }
      Array.prototype.forEach.call(mascots.children, function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      if (heroFile) heroFile.textContent = 'yunsan_' + name;
      window.YunsanCat.setLead(name);
      if (YS.sfx) YS.sfx('pop');
    });
  }

  /* ---------- copy email: the default way to email us (opening a mail app is slow, or missing) ---------- */
  var MAIL = 'contact@yunsan.studio';
  var mailbox = document.querySelector('.cx-mail, .mailbox'), mailTag = mailbox && mailbox.querySelector('.mbx-tag');
  var tagWas = mailTag ? mailTag.textContent : '';
  function copyMail(btn) {
    var lab = btn.querySelector('span:not(.mbx-mail)') || btn, was = lab.textContent;
    var done = function (ok) {
      lab.textContent = ok ? 'Copied ✓' : 'Hold to select';
      if (mailTag && lab !== mailTag) mailTag.textContent = ok ? 'Copied ✓' : 'Hold to select';
      if (mailbox && ok) { mailbox.classList.remove('copied'); void mailbox.offsetWidth; mailbox.classList.add('copied'); }
      if (YS.sfx && ok) YS.sfx('land');
      setTimeout(function () { lab.textContent = was; if (mailTag && lab !== mailTag) mailTag.textContent = tagWas; if (mailbox) mailbox.classList.remove('copied'); }, 1900);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(MAIL).then(function () { done(true); }, function () { done(false); });
    else done(false);
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-copy-mail]'), function (b) {
    b.addEventListener('click', function () { copyMail(b); });
  });

  /* ---------- copy link ---------- */
  var copyBtn = document.getElementById('copy-link');
  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      var label = copyBtn.querySelector('span');
      var done = function (ok) {
        label.textContent = ok ? 'Copied!' : 'yunsan.studio';
        setTimeout(function () { label.textContent = 'Copy URL'; }, 1800);
      };
      if (navigator.clipboard) navigator.clipboard.writeText('https://yunsan.studio').then(function () { done(true); }, function () { done(false); });
      else done(false);
    });
  }

  var year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- logo: the cat's ears twitch now and then ---------- */
  var mark = document.querySelector('.site-header .logo-mark');
  if (mark && !reduced) {
    (function twitch() {
      setTimeout(function () {
        if (!document.hidden) { mark.classList.remove('twitch'); void mark.getBoundingClientRect(); mark.classList.add('twitch'); setTimeout(function () { mark.classList.remove('twitch'); }, 800); }
        twitch();
      }, 6000 + Math.random() * 7000);
    })();
  }

  /* ---------- hero viewfinder: REC timer, audio meters, histogram, autofocus box ---------- */
  var hud = document.querySelector('.hero-hud');
  if (hud) {
    var recEl = document.getElementById('rec-time'), mL = document.getElementById('meter-l'), mR = document.getElementById('meter-r');
    var histo = document.getElementById('histo'), af = document.getElementById('af');
    var heroEl = hud.closest('.hero');
    if (histo) for (var hb = 0; hb < 16; hb++) histo.appendChild(document.createElement('b'));
    var hbars = histo ? histo.children : [];
    var histoHid = window.matchMedia('(max-width: 720px)');   // styles.css hides the histogram there
    var recStart = performance.now(), lvL = 0.2, lvR = 0.2, energy = 0, lastPX = null, lastPY = null, lastSY = scrollY, hT = 0, recS = -1;
    var afX = 0, afY = 0, afW = 120, afH = 80, afReady = false, afAt = 0, afHit = null, afRect = null, afHitRect = null;
    document.addEventListener('ys:ready', function () { recStart = performance.now(); }, { once: true });
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    function hudFrame(now) {
      requestAnimationFrame(hudFrame);
      if (!heroShown()) return;
      var s = Math.floor((now - recStart) / 1000);
      if (recEl && s !== recS) { recS = s; recEl.textContent = p2(Math.floor(s / 3600)) + ':' + p2(Math.floor(s / 60) % 60) + ':' + p2(s % 60); }
      // "audio": movement and scrolling make the meters jump
      if (finePointer && pointer.x != null) {
        if (lastPX !== null) energy += Math.min(1, Math.hypot(pointer.x - lastPX, pointer.y - lastPY) / 60) * 0.5;
        lastPX = pointer.x; lastPY = pointer.y;
      }
      energy += Math.min(1, Math.abs(sy - lastSY) / 40) * 0.6; lastSY = sy;
      if (YS.audioLevel) energy += YS.audioLevel() * 0.35;     // with the sound on, the meters follow the real music
      energy *= 0.9;
      if (!reduced) {
        var base = 0.22 + Math.sin(now / 410) * 0.06 + Math.sin(now / 157) * 0.05;
        lvL += ((base + energy * 0.7 + Math.random() * 0.12) - lvL) * 0.35;
        lvR += ((base + energy * 0.65 + Math.random() * 0.12) - lvR) * 0.35;
        if (mL) mL.style.transform = 'scaleY(' + Math.min(1, lvL).toFixed(3) + ')';
        if (mR) mR.style.transform = 'scaleY(' + Math.min(1, lvR).toFixed(3) + ')';
        // (the bars are hidden on phones and in light mode: then nothing is touched)
        if (now - hT > 140 && histo && !histoHid.matches && !root.classList.contains('lite')) {
          hT = now;
          for (var k = 0; k < hbars.length; k++) {
            var x = k / (hbars.length - 1);
            var hgt = 3 + 13 * Math.exp(-Math.pow((x - 0.38 - Math.sin(now / 2300) * 0.08) / 0.22, 2)) * (0.75 + Math.random() * 0.25);
            hbars[k].style.transform = 'scaleY(' + (hgt / 16).toFixed(3) + ')';   // scaled, not resized: no page layout on every frame of the ease
          }
        }
      }
      // autofocus: follows the cursor, locks onto whatever you hover in the hero
      if (af && finePointer && !reduced) {
        var tx, ty, tw = 120, th = 80, lock = false;
        if (now - afAt > 80 || !afRect) {
          afAt = now;
          var under = pointer.x != null ? document.elementFromPoint(pointer.x, pointer.y) : null;
          afHit = under && under.closest && heroEl && heroEl.contains(under) ? under.closest('.hero-title .line, .hero-line, .hero-foot p, a, button') : null;
          afRect = hud.getBoundingClientRect(); afHitRect = afHit ? afHit.getBoundingClientRect() : null;
        }
        var hr = afRect, hit = afHit;
        if (hit) {
          var r = afHitRect;
          tx = r.left - hr.left - 10; ty = r.top - hr.top - 10; tw = r.width + 20; th = r.height + 20; lock = true;
        } else if (pointer.x != null && pointer.y > hr.top && pointer.y < hr.bottom) {
          tx = pointer.x - hr.left - tw / 2; ty = pointer.y - hr.top - th / 2;
        } else {
          tx = hr.width * 0.5 - tw / 2; ty = hr.height * 0.5 - th / 2;
        }
        if (!afReady) { afX = tx; afY = ty; afReady = true; }
        afX += (tx - afX) * 0.16; afY += (ty - afY) * 0.16; afW += (tw - afW) * 0.2; afH += (th - afH) * 0.2;
        af.style.setProperty('--ax', afX.toFixed(1) + 'px'); af.style.setProperty('--ay', afY.toFixed(1) + 'px');
        af.style.setProperty('--aw', afW.toFixed(1) + 'px'); af.style.setProperty('--ah', afH.toFixed(1) + 'px');
        af.classList.toggle('lock', lock);
      }
    }
    requestAnimationFrame(hudFrame);
  }

  /* ---------- light mode by measurement: if frames are slow after the intro, lighten the page ----------
     Checks ~1.5s of frames shortly after the intro, then again on every move to another section (the heavy
     parts are spread around the page), and switches to light mode for the rest of the visit when it stutters. */
  (function probe() {
    if (root.classList.contains('lite') || reduced) return;
    var busy = false, checks = 0, strikes = 0;
    function run() {
      if (busy || document.hidden || root.classList.contains('lite') || checks >= 1) return;
      busy = true; checks++;
      var times = [], last = 0, n = 0;
      (function f(now) {
        if (last) times.push(now - last);
        last = now;
        if (++n < 90 && !document.hidden) { requestAnimationFrame(f); return; }
        busy = false;
        if (times.length < 60) return;
        times.sort(function (a, b) { return a - b; });
        /* Judged against the steadiest frames this browser gives us, not against 60 fps: Chrome's Energy Saver (on by
           default on laptops on battery, and "always on" for some people) caps every page at 30 fps, and a 30 Hz or
           capped screen does the same. Those frames are slow but perfectly even, and the page is not struggling, so it
           must not flip to light mode (it did, in Chrome only, which made the site look and move differently there
           than in Firefox). A struggling page has frames well behind its own best ones. */
        var base = times[Math.floor(times.length * 0.1)], median = times[Math.floor(times.length / 2)];
        var late = Math.max(34, base * 1.9), slow = times.filter(function (t) { return t > late; }).length / times.length;
        // clearly slow → light now; borderline twice → light too
        if (median > Math.max(24, base * 1.45) || median > 45 || slow > 0.25 || (slow > 0.12 && ++strikes >= 2)) YS.goLite();
        else if (checks === 1) { try { sessionStorage.setItem('ys-lite', ''); } catch (e) {} }
      })(performance.now());
    }
    /* One check per visit, once the opening has settled. It used to check again after every section change and
       could switch the page to light mode in the middle of a visit: the look and movement changed under the
       visitor (waves thinner, loops frozen mid-move), which read as the site glitching. Now the page a visitor
       starts with is the page they keep. */
    var go = function () {
      if (YS.openerBusy) document.addEventListener('ys:opener-done', function () { setTimeout(run, 1500); }, { once: true });
      else setTimeout(run, 2500);
    };
    if (root.classList.contains('ready')) go(); else document.addEventListener('ys:ready', go, { once: true });
  })();
  YS.goLite = function () {
    if (root.classList.contains('lite')) return;
    root.classList.add('lite');
    try { sessionStorage.setItem('ys-lite', '1'); sessionStorage.setItem('ys-lite-why', 'frames were dropping'); } catch (e) {}
    document.dispatchEvent(new Event('ys:lite'));
  };

  /* ---------- the studio's socials, on the left of every screen and every page (2026-11-13) ----------
     Visitors had to travel back to the first screen to find them. Wide screens get a slim rail in the left margin;
     tablets and phones get a small "Follow" tab on the left edge that opens the same icons. Built here because
     every page loads main.js, so the links live in one place. */
  (function () {
    if (!document.body || document.querySelector('.follow-rail')) return;
    var S = ' fill="none" stroke="currentColor" stroke-width="1.8"';
    var LINKS = [
      ['ig', 'Instagram', 'https://instagram.com/Yunsan_Studio', 1, '<rect x="3" y="3" width="18" height="18" rx="5"' + S + '/><circle cx="12" cy="12" r="4"' + S + '/><circle cx="17.3" cy="6.7" r="1.1" fill="currentColor"/>'],
      ['yt', 'YouTube', 'https://youtube.com/@Yunsan_Studio', 0, '<rect x="2.5" y="5.5" width="19" height="13" rx="4"' + S + '/><path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor"/>'],
      ['x', 'X', 'https://x.com/Yunsan_Studio', 1, '<path d="M4.5 4h4.2l10.8 16h-4.2z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M19 4l-5.9 6.8M5 20l5.9-6.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'],
      ['dc', 'Discord community', 'https://discord.gg/vTcVBp5ngj', 0, '<path d="M8.6 5.2a15 15 0 0 0-3.6 1.2C2.9 9.6 2.3 12.8 2.6 16a14 14 0 0 0 4.3 2.2l.9-1.5M15.4 5.2a15 15 0 0 1 3.6 1.2c2.1 3.2 2.7 6.4 2.4 9.6a14 14 0 0 1-4.3 2.2l-.9-1.5M6.6 15.9c3.5 1.7 7.3 1.7 10.8 0M7.3 7.5c3.1-1 6.3-1 9.4 0" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="9" cy="12.3" rx="1.4" ry="1.6" fill="currentColor"/><ellipse cx="15" cy="12.3" rx="1.4" ry="1.6" fill="currentColor"/>', 'Discord: a community for fellow editors'],
      ['li', 'LinkedIn', 'https://www.linkedin.com/company/yunsan', 0, '<rect x="3" y="3" width="18" height="18" rx="4"' + S + '/><path d="M8 10.5V17M8 7.4v.1M11.5 17v-6.5M11.5 13.2c0-1.6 1-2.7 2.4-2.7s2.1 1 2.1 2.6V17"' + S + ' stroke-linecap="round"/>'],
      ['gh', 'GitHub', 'https://github.com/StudioYunsan', 0, '<path d="M9 19c-4 1.3-4-2-5.5-2.5M14.5 21v-3.2c0-1 .1-1.5-.5-2.1 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.3 4.3 0 0 0-.1-3.2s-1-.3-3.4 1.3a11.6 11.6 0 0 0-6 0C6.3 3 5.3 3.3 5.3 3.3a4.3 4.3 0 0 0-.1 3.2A4.6 4.6 0 0 0 3.9 9.7c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2.1V21" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>']
    ];
    var nav = document.createElement('nav');
    nav.className = 'follow-rail mono';
    nav.setAttribute('aria-label', 'Follow Yunsan Studio');
    nav.innerHTML = '<button class="fr-tab" type="button" aria-expanded="false" aria-controls="fr-list"><span>Follow</span></button>' +
      '<span class="fr-label" aria-hidden="true">Follow</span><div class="fr-list" id="fr-list">' +
      LINKS.map(function (l) {
        return '<a class="hs ' + l[0] + '" href="' + l[2] + '" target="_blank" rel="noopener noreferrer"' + (l[3] ? ' data-hello' : '') +
          ' title="' + (l[5] || l[1]) + '" aria-label="' + l[1] + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + l[4] + '</svg></a>';
      }).join('') + '</div>';
    document.body.appendChild(nav);
    var tab = nav.querySelector('.fr-tab');
    function setOpen(open) {
      if (nav.classList.contains('open') === open) return;
      nav.classList.toggle('open', open);
      tab.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    tab.addEventListener('click', function () { setOpen(!nav.classList.contains('open')); });
    nav.querySelector('.fr-list').addEventListener('click', function (e) { if (e.target.closest('a')) setTimeout(function () { setOpen(false); }, 300); });
    document.addEventListener('pointerdown', function (e) { if (!nav.contains(e.target)) setOpen(false); }, { passive: true });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && nav.classList.contains('open')) { setOpen(false); tab.focus(); } });
    document.addEventListener('ys:tile', function () { setOpen(false); });
  })();

  /* ---------- light mode: looping CSS animations (glows, bobbing icons, blinking dots) hold still ---------- */
  function stillLoops() {
    if (!root.classList.contains('lite') || !document.getAnimations) return;
    document.getAnimations().forEach(function (a) {
      if (a.playState === 'running' && a.animationName && a.effect && a.effect.getTiming().iterations === Infinity) a.pause();
    });
  }
  document.addEventListener('ys:lite', stillLoops);
  // (it walks every animation on the page, so it waits until a section change has finished gliding)
  document.addEventListener('ys:tile', function () { setTimeout(stillLoops, 1300); });
  if (root.classList.contains('ready')) setTimeout(stillLoops, 600); else document.addEventListener('ys:ready', function () { setTimeout(stillLoops, 600); }, { once: true });
  setInterval(function () { if (!document.hidden && !YS.gliding) stillLoops(); }, 4000);
})();
