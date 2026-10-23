/* Yunsan Studio — shared interactions (home + founders page) */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  window.addEventListener('pointermove', function (e) { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });
  window.YS = window.YS || {};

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
    if (themeMeta) themeMeta.setAttribute('content', t === 'corporate' ? '#f6f5f2' : '#0c0a09');
    document.dispatchEvent(new CustomEvent('ys:theme', { detail: t }));
  }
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
  var glow = document.querySelector('.hero-glow');
  var video = document.querySelector('.hero-media video');
  var tc = document.getElementById('timecode');
  if (video && reduced) { video.removeAttribute('autoplay'); video.pause(); }
  if (video && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (en) {
      if (reduced) return;
      if (en[0].isIntersecting) { var p = video.play(); if (p && p.catch) p.catch(function () {}); } else video.pause();
    }).observe(video);
  }
  var t0 = performance.now();
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  if (hero) {
    var gx = window.innerWidth * 0.62, gy = window.innerHeight * 0.4, lastTc = 0;
    (function loop(now) {
      var r = hero.getBoundingClientRect();
      if (r.bottom > 0) {
        if (glow) {
          var tx = finePointer && !reduced ? pointer.x : window.innerWidth * 0.62;
          var ty = finePointer && !reduced ? pointer.y - r.top : window.innerHeight * 0.4;
          gx += (tx - gx) * 0.04; gy += (ty - gy) * 0.04;
          glow.style.setProperty('--gx', gx + 'px');
          glow.style.setProperty('--gy', gy + 'px');
        }
        if (finePointer && !reduced) {      // the two title lines drift apart slightly with the cursor
          var mx = (pointer.x / innerWidth - 0.5), my = (pointer.y / innerHeight - 0.5);
          hero.style.setProperty('--mx', mx.toFixed(3));
          hero.style.setProperty('--my', my.toFixed(3));
        }
        if (tc && now - lastTc > 40) {
          lastTc = now;
          // the page is a 60-second reel: scrolling moves the playhead
          var max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
          var f = Math.round(Math.min(1, Math.max(0, scrollY / max)) * 60 * 24);
          tc.textContent = pad(Math.floor(f / 86400)) + ':' + pad(Math.floor(f / 1440) % 60) + ':' + pad(Math.floor(f / 24) % 60) + ':' + pad(f % 24);
        }
      }
      requestAnimationFrame(loop);
    })(performance.now());
  }

  /* ---------- custom cursor ---------- */
  var ring = document.querySelector('.cursor');
  var dot = document.querySelector('.cursor-dot');
  if (finePointer && ring && dot) {
    root.classList.add('has-cursor');
    var cx = pointer.x, cy = pointer.y;
    (function loop() {
      cx += (pointer.x - cx) * (reduced ? 1 : 0.18);
      cy += (pointer.y - cy) * (reduced ? 1 : 0.18);
      ring.style.transform = 'translate3d(' + cx + 'px,' + cy + 'px,0)';
      dot.style.transform = 'translate3d(' + pointer.x + 'px,' + pointer.y + 'px,0)';
      requestAnimationFrame(loop);
    })();
    document.addEventListener('pointerover', function (e) {
      var t = e.target;
      var onTrack = !!t.closest('.track, .compare');
      ring.classList.toggle('drag', onTrack);
      ring.classList.toggle('big', onTrack || !!t.closest('a, button, label, [data-wave], canvas'));
      var typing = !!t.closest('input:not([type="range"]):not([type="checkbox"]):not([type="radio"]), textarea, select');
      ring.classList.toggle('hide', typing);
      dot.classList.toggle('hide', typing);
    });
    document.addEventListener('pointerleave', function () { ring.classList.add('hide'); dot.classList.add('hide'); });
    document.addEventListener('pointerenter', function () { ring.classList.remove('hide'); dot.classList.remove('hide'); });
  }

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

  /* ---------- next-section tile ---------- */
  var tile = document.getElementById('next-tile');
  var sections = Array.prototype.slice.call(document.querySelectorAll('main > section[id]'));
  if (tile && sections.length > 1) {
    var tName = tile.querySelector('.nt-name');
    var tLabel = tName.querySelector('span');
    var tKicker = tile.querySelector('.nt-kicker');
    var tCount = tile.querySelector('.nt-count');
    var tPath = tile.querySelector('.nt-path');
    var shown = null;
    function titleOf(el) { return el.getAttribute('data-title') || el.id; }
    function updateTile() {
      var idx = 0;
      if (YS.currentIndex) idx = YS.currentIndex();
      else sections.forEach(function (s, i) { if (s.getBoundingClientRect().top <= innerHeight * 0.4) idx = i; });
      var atEnd = idx >= sections.length - 1 || (innerHeight + scrollY >= document.documentElement.scrollHeight - 8);
      document.querySelectorAll('.nav a').forEach(function (a) {
        var h = a.getAttribute('href') || '';
        if (h.charAt(0) !== '#') return;
        a.classList.toggle('is-current', h.indexOf('#') > -1 && h.split('#')[1] === sections[idx].id);
      });
      var target = atEnd ? sections[0] : sections[idx + 1];
      var key = (atEnd ? 'up:' : 'down:') + target.id;
      if (key === shown) return;
      var first = shown === null;
      shown = key;
      tile.href = '#' + target.id;
      tile.classList.toggle('up', atEnd);
      tile.setAttribute('aria-label', atEnd ? 'Back to the top' : 'Scroll to ' + titleOf(target));
      tile.querySelectorAll('.nt-arrow i').forEach(function (i) { i.textContent = '↓'; });
      var apply = function () {
        tLabel.textContent = atEnd ? 'Top' : titleOf(target);
        tKicker.textContent = atEnd ? 'Back to' : 'Next';
        tCount.textContent = String((atEnd ? 1 : idx + 2)).padStart(2, '0') + '/' + String(sections.length).padStart(2, '0');
        tName.classList.remove('swap');
        if (tPath) {
          var bit = tKicker.textContent + ' · ' + tLabel.textContent + ' · ' + tCount.textContent + ' · ';
          tPath.textContent = bit + bit;
        }
        tile.classList.remove('swap');
      };
      if (first || reduced) { apply(); return; }
      tName.classList.add('swap');
      tile.classList.add('swap');
      setTimeout(apply, 260);
    }
    var tileRaf = 0;
    window.addEventListener('scroll', function () {
      cancelAnimationFrame(tileRaf);
      tileRaf = requestAnimationFrame(function () { updateTile(); liftTile(); });
    }, { passive: true });
    var footer = document.querySelector('.site-footer');
    function liftTile() {     // rise above the footer instead of covering its links
      var lift = footer ? Math.max(0, innerHeight - footer.getBoundingClientRect().top) : 0;
      tile.style.setProperty('--lift', Math.round(lift) + 'px');
    }
    window.addEventListener('resize', function () { updateTile(); liftTile(); });
    liftTile();
    updateTile();
    tile.addEventListener('click', function (e) {
      var target = document.querySelector(tile.getAttribute('href'));
      if (!target) return;
      e.preventDefault();
      e.stopPropagation();
      tile.classList.remove('go'); void tile.offsetWidth; tile.classList.add('go');
      if (YS.goto) { YS.goto(target, 1.5); return; }
      target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    });
  }

  /* ---------- smooth scroll (Lenis, if it loaded) ---------- */
  function startLenis() {
    if (reduced || typeof window.Lenis !== 'function') return;
    var lenis = new window.Lenis({ duration: 1.25, easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); } });
    YS.lenis = lenis;
    (function raf(time) { lenis.raf(time); requestAnimationFrame(raf); })(performance.now());
    // in-page links are handled by stack.js (YS.goto), which knows where pinned sections really are
  }
  if (document.readyState === 'complete') startLenis(); else window.addEventListener('load', startLenis);

  /* ---------- the cat ---------- */
  var canvas = document.getElementById('cat');
  var hudRot = document.getElementById('hud-rot');
  if (canvas && window.YunsanCat) {
    var lastHud = 0;
    YS.cat = window.YunsanCat.mount(canvas, {
      onFrame: function (s) {
        var now = performance.now();
        if (hudRot && now - lastHud > 120) {
          lastHud = now;
          hudRot.textContent = 'Yaw ' + (s.yaw * 57.3).toFixed(1) + '° / Pitch ' + (s.pitch * 57.3).toFixed(1) + '°';
        }
      }
    });
  }

  /* ---------- copy email ---------- */
  var copyMail = document.getElementById('copy-mail');
  if (copyMail) {
    copyMail.addEventListener('click', function () {
      var done = function (ok) { copyMail.textContent = ok ? 'Copied' : 'Select it above'; setTimeout(function () { copyMail.textContent = 'Copy'; }, 1800); };
      if (navigator.clipboard) navigator.clipboard.writeText('studio.yunsan@gmail.com').then(function () { done(true); }, function () { done(false); });
      else done(false);
    });
  }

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
})();
