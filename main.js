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
  // scroll position and size as of the last event (core.js): never asked of the browser inside a frame
  var view = YS.view, sy = 0, vh = 0, vw = 0;
  function sync_() { sy = view.y; vh = view.h; vw = view.w; }
  sync_();
  function heroShown() { return !!hero && view.y < view.h * 1.05 && !hero.classList.contains('buried') && !document.hidden; }
  YS.heroShown = heroShown;
  var glow = document.querySelector('.hero-glow');
  var heroVideos = Array.prototype.slice.call(document.querySelectorAll('.hero-media video, .hero-go video'));
  var tc = document.getElementById('timecode');
  // the first screen's footage is decoration: it plays only while the first screen is on screen, the tab is showing
  // and nothing covers the page (the loader, the opener). core.js decides; reduced motion keeps the poster.
  // (the first screen is pinned, so it stays "on screen" under Work: stack.js marks it .buried once covered)
  var heroAmb = heroVideos.map(function (v) { return YS.ambient ? YS.ambient(v, { el: hero }) : null; });
  function heroVideoCheck() { var on = !(hero && hero.classList.contains('buried')); heroAmb.forEach(function (a) { if (a) a.set(on); }); }
  if (hero && window.MutationObserver) new MutationObserver(heroVideoCheck).observe(hero, { attributes: true, attributeFilter: ['class'] });
  heroVideoCheck();

  /* ---------- the opener: straight in from the gate, a burst of cuts before the first screen ----------
     Ten real moments, the Minecraft reel and Daisy Sue taking turns, cut on the theme's own grid (124 BPM, a 16th =
     121 ms): quarter notes for "We" and "cut", eighths for "videos" and "that", then 16ths into "watching.", which
     lands on the bar line at 2.49 s with the music's crash (sound.js lines the track up with this clock).
     The footage is one small silent file (assets/opener/opener-cuts.mp4, tools/render_opener.py) cut to this same
     clock, so a single video plays under the words and every cut lands with its word. All the rest is CSS keyframes
     on delays; this only builds it, starts it the moment the footage is playing, and clears it.
     The last cut is our showreel's poster, so as the reel ends the same frame is waiting in the first screen's tiles. */
  var OP = { src: './assets/opener/opener-cuts.mp4?v=1', still: './assets/opener/opener-cuts-', B: 0.071, S: 60 / 124 / 4, IMPACT: 2490 };
  var WORDS = ['We', 'cut', 'videos', 'that', 'keep', 'them', 'watching.'];
  var AT = [0, 4, 8, 10, 12, 14, 16], LEN = [4, 4, 2, 2, 2, 2, 4];   // each word's start and length, in 16ths
  var ROLL = [13, 15];   // footage cuts between words: a tick on each makes the 16th-note roll into "watching."
  var REEL = (YS.showreels || [])[0];   // the last cut is our showreel, and it becomes the first screen's tiles
  function opAt(k) { return OP.B + k * OP.S; }   // seconds from the start
  /* the footage loads while the visitor is on the entry screen (only then does the opener play), so it is ready on Enter */
  var opVid = null;
  (function () {
    if (reduced || !root.classList.contains('loading')) return;
    var c = navigator.connection; if (c && (c.saveData || /(^|-)(2g|3g)$/.test(c.effectiveType || ''))) return;
    var seen = null; try { seen = sessionStorage.getItem('ys-gate'); } catch (e) {}
    if (seen && !/[?&]intro\b/.test(location.search)) return;
    opVid = document.createElement('video');
    opVid.className = 'op-film'; opVid.muted = true; opVid.defaultMuted = true; opVid.playsInline = true;
    opVid.setAttribute('playsinline', ''); opVid.setAttribute('muted', ''); opVid.setAttribute('aria-hidden', 'true');
    opVid.preload = 'auto'; opVid.src = OP.src; opVid.load();
  })();
  function opener() {
    if (!root.classList.contains('opener') || reduced || YS.soft) { root.classList.remove('opener'); return; }
    YS.openerBusy = true; if (YS.hold) YS.hold('opener', true); document.dispatchEvent(new Event('ys:opener-start'));
    var el = document.createElement('div');
    el.className = 'opener-reel op-wait'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = WORDS.map(function (w, i) {
      // every word lands in its own style (s0-s6 in styles.css): slam, cut in half, glitch, typed, dropped, flipped, outline-to-fill
      var letters = Array.from(w).map(function (c, j) { return '<span class="l" style="--i:' + j + '">' + c + '</span>'; }).join('');
      var last = i === WORDS.length - 1, t = opAt(AT[i]), d = last ? OP.IMPACT / 1000 - t + .01 : LEN[i] * OP.S;
      // the stills only show if the footage can't play (a slow line); the last cut is always the showreel's poster
      var img = last && REEL ? ' src="' + REEL.poster + '"' : ' data-src="' + OP.still + i + '.webp"';
      return '<div class="op-cut s' + i + '" style="--k:' + i + ';--t:' + t.toFixed(3) + 's;--d:' + d.toFixed(3) + 's"><img' + img + ' alt=""><b data-text="' + w + '">' + letters + '</b>' +
        '<span class="op-tc mono">00:00:0' + i + ':' + pad(i * 8) + '</span></div>';
    }).join('') + finale() + '<div class="op-hud mono"><span><i></i>Rec</span><span>Yunsan · showreel</span></div><div class="op-flash"></div>';
    var film = opVid && opVid.readyState >= 2 && !opVid.error ? opVid : null;
    if (film) { film.style.setProperty('--end', opAt(AT[6]).toFixed(3) + 's'); el.insertBefore(film, el.firstChild); }
    document.body.appendChild(el);
    var fig = document.querySelector('.hero-reels');
    if (fig) fig.classList.add('hr-wait');
    var started = false;
    /* everything (the CSS, the ticks, the music's line-up, the landing) runs from one moment: when the footage is
       actually playing, so a slow first frame can't put the words ahead of the picture */
    function go(live) {
      if (started) return; started = true;
      el.classList.remove('op-wait'); el.classList.toggle('op-live', !!live);
      if (!live) { if (film) film.remove(); el.querySelectorAll('img[data-src]').forEach(function (im) { im.src = im.getAttribute('data-src'); }); }
      if (YS.musicCue) YS.musicCue(OP.IMPACT);
      setTimeout(function () { YS.openerBusy = false; if (YS.hold) YS.hold('opener', false); document.dispatchEvent(new Event('ys:opener-done')); }, OP.IMPACT);
      if (YS.sfx) {
        AT.forEach(function (k) { setTimeout(function () { YS.sfx('tick'); }, opAt(k) * 1000); });
        ROLL.forEach(function (k) { setTimeout(function () { YS.sfx('tick'); }, opAt(k) * 1000); });
        setTimeout(function () { YS.sfx('land'); }, opAt(AT[1]) * 1000);   // the hit on "cut", on the beat
        // the finale lands at 2.49 s: a shockwave rolls out, the screen splits open on the site, and the last frame flies into the tiles
        setTimeout(function () { YS.sfx('land'); YS.sfx('whoosh', { dir: 1 }); }, OP.IMPACT);
      }
      if (fig) setTimeout(function () { handoff(fig); }, OP.IMPACT);
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3700);
    }
    if (!film) return go(false);
    film.currentTime = 0;
    film.addEventListener('playing', function () { go(true); }, { once: true });
    var p = film.play(); if (p && p.catch) p.catch(function () { go(false); });
    setTimeout(function () { go(false); }, 400);   // not playing by now: the stills, on time, rather than a late picture
  }
  /* the handoff: at the impact the last card (our showreel) splits into the first screen's five slots. A copy of
     each slot starts as that card, in the middle of the screen, and flies out to the exact
     place, tilt and size its real tile has; the real tiles take over the moment
     the copies land, with a hit of their own (.hr-landed in styles.css). */
  function handoff(fig) {
    var tiles = Array.prototype.slice.call(fig.querySelectorAll('.hr-slot'));
    var done = function () { fig.classList.remove('hr-wait'); };
    if (!tiles.length || !document.body.animate) return done();
    var fr = fig.getBoundingClientRect(), ch = Math.min(innerHeight * .74, 760, innerWidth * 1.5), cw = ch * 9 / 16;
    var cx = innerWidth / 2, cy = innerHeight / 2, GRADE = 'none';   // the last cut is in true colour now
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
    // one task on the shared frame loop (core.js): runs only while the first screen is on screen and the tab shows
    YS.loop(function (now) {
      sync_();
      if (heroShown() && !YS.held()) {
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
    }, { el: hero });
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

  /* ---------- hero viewfinder: REC timer, audio meters, histogram ---------- */
  var hud = document.querySelector('.hero-hud');
  if (hud) {
    var recEl = document.getElementById('rec-time'), mL = document.getElementById('meter-l'), mR = document.getElementById('meter-r');
    var histo = document.getElementById('histo');
    if (histo) for (var hb = 0; hb < 16; hb++) histo.appendChild(document.createElement('b'));
    var hbars = histo ? histo.children : [];
    var histoHid = window.matchMedia('(max-width: 720px)');   // styles.css hides the histogram there
    var recStart = performance.now(), lvL = 0.2, lvR = 0.2, energy = 0, lastPX = null, lastPY = null, lastSY = scrollY, hT = 0, recS = -1;
    document.addEventListener('ys:ready', function () { recStart = performance.now(); }, { once: true });
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    function hudFrame(now) {
      sync_();
      if (!heroShown() || YS.held()) return;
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
        if (now - hT > 140 && histo && !histoHid.matches && !YS.soft) {
          hT = now;
          for (var k = 0; k < hbars.length; k++) {
            var x = k / (hbars.length - 1);
            var hgt = 3 + 13 * Math.exp(-Math.pow((x - 0.38 - Math.sin(now / 2300) * 0.08) / 0.22, 2)) * (0.75 + Math.random() * 0.25);
            hbars[k].style.transform = 'scaleY(' + (hgt / 16).toFixed(3) + ')';   // scaled, not resized: no page layout on every frame of the ease
          }
        }
      }
    }
    YS.loop(hudFrame, { el: hud, fps: 30 });     // the meters: 30 fps is plenty, on screen only
  }

  /* (light mode is gone: core.js decides once, from the visitor's own reduced-motion / data saver settings) */
  YS.goLite = function () {};

  /* ---------- drawn without the graphics card (YS.soft): endless CSS loops (glows, bobbing icons) hold still ---------- */
  if (YS.soft && document.getAnimations) {
    var stillLoops = function () {
      document.getAnimations().forEach(function (a) {
        if (a.playState === 'running' && a.animationName && a.effect && a.effect.getTiming().iterations === Infinity) a.pause();
      });
    };
    if (root.classList.contains('ready')) setTimeout(stillLoops, 600); else document.addEventListener('ys:ready', function () { setTimeout(stillLoops, 600); }, { once: true });
    document.addEventListener('ys:tile', function () { setTimeout(stillLoops, 1300); });
    setInterval(function () { if (!document.hidden && !YS.gliding) stillLoops(); }, 4000);
  }

  /* ---------- the studio's socials, on the left of every screen and every page (2026-11-13) ----------
     Visitors had to travel back to the first screen to find them. Wide screens get a slim rail in the left margin;
     tablets and phones get a small share tab on the left edge that opens the same icons. Built here because
     every page loads main.js, so the links live in one place. */
  (function () {
    if (!document.body || document.querySelector('.follow-rail')) return;
    /* solid brand glyphs (Simple Icons, CC0; the LinkedIn "in" drawn here), white on a brand-colour tile (2026-12-12) */
    function G(d) { return '<path d="' + d + '" fill="currentColor"/>'; }
    var LINKS = [
      ['ig', 'Instagram', 'https://instagram.com/Yunsan_Studio', 1, G('M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077')],
      ['yt', 'YouTube', 'https://youtube.com/@Yunsan_Studio', 0, G('M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z')],
      ['x', 'X', 'https://x.com/Yunsan_Studio', 1, G('M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z')],
      ['dc', 'Discord community', 'https://discord.gg/gkJB4z4kXd', 0, G('M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z'), 'Discord: a community for fellow editors'],
      ['li', 'LinkedIn', 'https://www.linkedin.com/company/yunsan', 0, G('M7 5.2a2.1 2.1 0 1 1-4.2 0 2.1 2.1 0 0 1 4.2 0zM3.1 8.6h3.8V21H3.1zM9.4 8.6H13v1.7h.05c.5-.95 1.75-1.95 3.6-1.95 3.85 0 4.55 2.53 4.55 5.82V21h-3.8v-6.05c0-1.44-.03-3.3-2-3.3-2.02 0-2.33 1.58-2.33 3.2V21H9.4z')],
      ['gh', 'GitHub', 'https://github.com/StudioYunsan', 0, G('M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12')]
    ];
    var nav = document.createElement('nav');
    nav.className = 'follow-rail mono';
    nav.setAttribute('aria-label', 'Follow Yunsan Studio');
    nav.innerHTML = '<button class="fr-tab" type="button" aria-expanded="false" aria-controls="fr-list" aria-label="Our socials">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3" fill="currentColor"/><circle cx="6" cy="12" r="3" fill="currentColor"/><circle cx="18" cy="19" r="3" fill="currentColor"/>' +
      '<path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4" stroke="currentColor" stroke-width="2"/></svg></button>' +
      '<div class="fr-list" id="fr-list">' +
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

})();
