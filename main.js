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
  var heroVideos = Array.prototype.slice.call(document.querySelectorAll('.hero-media video'));
  var video = heroVideos[0];
  var tc = document.getElementById('timecode');
  if (reduced) heroVideos.forEach(function (v) { v.removeAttribute('autoplay'); v.pause(); });
  // the hero is a pinned section, so "visible" means: we have not scrolled past it
  function heroVideoCheck() {
    if (reduced) return;
    var on = scrollY < innerHeight * 1.05 && !document.hidden;
    heroVideos.forEach(function (v) { if (on && v.paused) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } else if (!on && !v.paused) v.pause(); });
  }
  window.addEventListener('scroll', heroVideoCheck, { passive: true });
  document.addEventListener('visibilitychange', heroVideoCheck);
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

  /* ---------- hero viewfinder: REC timer, audio meters, histogram, autofocus box ---------- */
  var hud = document.querySelector('.hero-hud');
  if (hud) {
    var recEl = document.getElementById('rec-time'), mL = document.getElementById('meter-l'), mR = document.getElementById('meter-r');
    var histo = document.getElementById('histo'), af = document.getElementById('af');
    var heroEl = hud.closest('.hero');
    if (histo) for (var hb = 0; hb < 16; hb++) histo.appendChild(document.createElement('b'));
    var hbars = histo ? histo.children : [];
    var recStart = performance.now(), lvL = 0.2, lvR = 0.2, energy = 0, lastPX = null, lastPY = null, lastSY = scrollY, hT = 0;
    var afX = 0, afY = 0, afW = 120, afH = 80, afReady = false;
    document.addEventListener('ys:ready', function () { recStart = performance.now(); }, { once: true });
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    function hudFrame(now) {
      requestAnimationFrame(hudFrame);
      if (document.hidden || scrollY > innerHeight * 1.1) return;
      var s = Math.floor((now - recStart) / 1000);
      if (recEl) recEl.textContent = p2(Math.floor(s / 3600)) + ':' + p2(Math.floor(s / 60) % 60) + ':' + p2(s % 60);
      // "audio": movement and scrolling make the meters jump
      if (finePointer && pointer.x != null) {
        if (lastPX !== null) energy += Math.min(1, Math.hypot(pointer.x - lastPX, pointer.y - lastPY) / 60) * 0.5;
        lastPX = pointer.x; lastPY = pointer.y;
      }
      energy += Math.min(1, Math.abs(scrollY - lastSY) / 40) * 0.6; lastSY = scrollY;
      energy *= 0.9;
      if (!reduced) {
        var base = 0.22 + Math.sin(now / 410) * 0.06 + Math.sin(now / 157) * 0.05;
        lvL += ((base + energy * 0.7 + Math.random() * 0.12) - lvL) * 0.35;
        lvR += ((base + energy * 0.65 + Math.random() * 0.12) - lvR) * 0.35;
        if (mL) mL.style.transform = 'scaleY(' + Math.min(1, lvL).toFixed(3) + ')';
        if (mR) mR.style.transform = 'scaleY(' + Math.min(1, lvR).toFixed(3) + ')';
        if (now - hT > 140) {
          hT = now;
          for (var k = 0; k < hbars.length; k++) {
            var x = k / (hbars.length - 1);
            var hgt = 3 + 13 * Math.exp(-Math.pow((x - 0.38 - Math.sin(now / 2300) * 0.08) / 0.22, 2)) * (0.75 + Math.random() * 0.25);
            hbars[k].style.height = hgt.toFixed(1) + 'px';
          }
        }
      }
      // autofocus: follows the cursor, locks onto whatever you hover in the hero
      if (af && finePointer && !reduced) {
        var hr = hud.getBoundingClientRect(), tx, ty, tw = 120, th = 80, lock = false;
        var under = pointer.x != null ? document.elementFromPoint(pointer.x, pointer.y) : null;
        var hit = under && under.closest && heroEl && heroEl.contains(under) ? under.closest('.hero-title .line, .hero-line, .hero-foot p, a, button') : null;
        if (hit) {
          var r = hit.getBoundingClientRect();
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

  /* ---------- background music ----------
     Browsers only allow sound after the visitor interacts, so the theme starts on the first
     click / tap / key press (unless they turned it off before), fades in quietly, pauses while a
     video popup is open or the tab is hidden, and carries on from the same spot across pages. */
  var sndBtn = document.querySelector('[data-sound]');
  if (sndBtn) {
    var audio = new Audio('./assets/audio/theme.mp3');
    audio.loop = true; audio.preload = 'auto'; audio.volume = 0;
    var TARGET = 0.32, fadeRaf = 0, wantOn = true, modalPaused = false;
    try { wantOn = localStorage.getItem('ys-sound') !== 'off'; } catch (e) {}
    try { var at = parseFloat(sessionStorage.getItem('ys-sound-t')); if (at > 0) audio.currentTime = at; } catch (e) {}
    function fadeTo(v, dur, done) {
      cancelAnimationFrame(fadeRaf);
      var from = audio.volume, t0 = performance.now();
      (function f(now) {
        var k = Math.min(1, (now - t0) / dur);
        audio.volume = Math.max(0, Math.min(1, from + (v - from) * k));
        if (k < 1) fadeRaf = requestAnimationFrame(f); else if (done) done();
      })(t0);
    }
    function setUI(on) { sndBtn.setAttribute('aria-pressed', String(on)); sndBtn.classList.toggle('pending', !on && wantOn); sndBtn.setAttribute('aria-label', on ? 'Mute background music' : 'Play background music'); }
    function play() {
      var p = audio.play();
      if (p && p.then) p.then(function () { setUI(true); fadeTo(TARGET, 2200); }).catch(function () { setUI(false); });
      else { setUI(true); fadeTo(TARGET, 2200); }
    }
    function stop() { setUI(false); fadeTo(0, 500, function () { audio.pause(); }); }
    sndBtn.addEventListener('click', function () {
      if (!audio.paused && audio.volume > 0.01) { wantOn = false; try { localStorage.setItem('ys-sound', 'off'); } catch (e) {} stop(); sndBtn.classList.remove('pending'); }
      else { wantOn = true; try { localStorage.setItem('ys-sound', 'on'); } catch (e) {} play(); }
    });
    function firstGesture(e) {
      if (e && e.target && e.target.closest && e.target.closest('[data-sound]')) return;   // the button handles itself
      ['pointerdown', 'keydown', 'touchend'].forEach(function (ev) { window.removeEventListener(ev, firstGesture, true); });
      if (wantOn && audio.paused && !root.classList.contains('modal-open')) play();
    }
    ['pointerdown', 'keydown', 'touchend'].forEach(function (ev) { window.addEventListener(ev, firstGesture, true); });
    if (wantOn) { setUI(false); play(); } else setUI(false);   // try straight away; most browsers wait for a gesture
    new MutationObserver(function () {
      var modal = root.classList.contains('modal-open');
      if (modal && !audio.paused) { modalPaused = true; fadeTo(0, 300, function () { audio.pause(); }); }
      else if (!modal && modalPaused) { modalPaused = false; if (wantOn) play(); }
    }).observe(root, { attributes: true, attributeFilter: ['class'] });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && !audio.paused) { audio.pause(); audio.dataset.hiddenPause = '1'; }
      else if (!document.hidden && audio.dataset.hiddenPause) { delete audio.dataset.hiddenPause; if (wantOn) play(); }
    });
    window.addEventListener('pagehide', function () { try { sessionStorage.setItem('ys-sound-t', String(audio.currentTime || 0)); } catch (e) {} });
    // a video with its sound on takes over; the theme comes back when every video is muted again
    var mediaOn = {}, mediaPaused = false;
    document.addEventListener('ys:media-sound', function (e) {
      mediaOn[e.detail.id] = !!e.detail.on;
      var any = Object.keys(mediaOn).some(function (k) { return mediaOn[k]; });
      sndBtn.classList.toggle('ducked', any);
      if (any && !audio.paused) { mediaPaused = true; fadeTo(0, 300, function () { audio.pause(); }); }
      else if (!any && mediaPaused) { mediaPaused = false; if (wantOn && !root.classList.contains('modal-open')) play(); }
    });
  }

  /* ---------- next button: dodge anything clickable underneath (carousel arrows, buttons, links) ---------- */
  var ntile = document.getElementById('next-tile');
  if (ntile) {
    var dodgeRaf = 0;
    function dodge() {
      dodgeRaf = 0;
      var btn = ntile.querySelector('.nt-btn') || ntile;
      // resting position = where it is now minus the translate currently applied (it may be mid-transition)
      var m = getComputedStyle(ntile).transform, ty = 0;
      if (m && m !== 'none') { var mv = m.match(/matrix\(([^)]+)\)/); if (mv) ty = parseFloat(mv[1].split(',')[5]) || 0; }
      var cur = btn.getBoundingClientRect();
      var footerLift = parseFloat(ntile.style.getPropertyValue('--lift')) || 0;
      var r = { left: cur.left, right: cur.right, top: cur.top - ty - footerLift, bottom: cur.bottom - ty - footerLift };
      var lift = 0;
      // controls in the section that is on screen (pinned sections underneath don't count)
      var sec = (YS.sections && YS.currentIndex) ? YS.sections[YS.currentIndex()] : document.body;
      var ctrls = Array.prototype.filter.call((sec || document.body).querySelectorAll('a, button, input, select, textarea, label, [role="button"], .rp-bar, .compare'), function (c) { return !ntile.contains(c); })
        .map(function (c) { return c.getBoundingClientRect(); })
        .filter(function (q) { return q.width > 0 && q.height > 0 && q.bottom > 0 && q.top < innerHeight; });
      for (var pass = 0; pass < 6; pass++) {
        var top = r.top - lift - 6, bottom = r.bottom - lift + 6, hitTop = null;
        for (var q = 0; q < ctrls.length; q++) {
          var c = ctrls[q];
          if (c.right > r.left - 6 && c.left < r.right + 6 && c.bottom > top && c.top < bottom) hitTop = hitTop === null ? c.top : Math.min(hitTop, c.top);
        }
        if (hitTop === null) break;
        lift += Math.max(16, (r.bottom - lift) - hitTop + 14);
      }
      ntile.classList.toggle('dodged', lift > innerHeight * 0.4);
      ntile.style.setProperty('--dodge', (lift > innerHeight * 0.4 ? 0 : lift) + 'px');
    }
    var scheduleDodge = function () { if (!dodgeRaf) dodgeRaf = requestAnimationFrame(dodge); };
    window.addEventListener('scroll', scheduleDodge, { passive: true });
    window.addEventListener('resize', scheduleDodge);
    document.addEventListener('scroll', scheduleDodge, { passive: true, capture: true });   // carousels scroll sideways too
    setInterval(scheduleDodge, 1200);
    scheduleDodge();
  }

  /* ---------- light mode by measurement: if frames are slow after the intro, lighten the page ---------- */
  (function probe() {
    if (root.classList.contains('lite') || reduced) return;
    function run() {
      var times = [], last = 0, n = 0;
      (function f(now) {
        if (last) times.push(now - last);
        last = now;
        if (++n < 100 && !document.hidden) { requestAnimationFrame(f); return; }
        if (times.length < 60) return;
        times.sort(function (a, b) { return a - b; });
        var median = times[Math.floor(times.length / 2)], slow = times.filter(function (t) { return t > 34; }).length / times.length;
        if (median > 24 || slow > 0.25) {
          root.classList.add('lite');
          try { sessionStorage.setItem('ys-lite', '1'); } catch (e) {}
          document.dispatchEvent(new Event('ys:lite'));
        } else { try { sessionStorage.setItem('ys-lite', ''); } catch (e) {} }
      })(performance.now());
    }
    var go = function () { setTimeout(run, 2500); };
    if (root.classList.contains('ready')) go(); else document.addEventListener('ys:ready', go, { once: true });
  })();
})();
