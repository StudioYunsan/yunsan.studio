/* Yunsan Studio — interactions */
(function () {
  'use strict';

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  window.addEventListener('pointermove', function (e) { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });

  /* ---------- split text into letters (keeps <em>, <br>, words intact) ---------- */
  function split(el) {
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
  document.querySelectorAll('[data-split], [data-wave], [data-magnify]').forEach(split);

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
          ch.style.transform = 'translateY(' + (-f * 18) + '%) scale(' + (1 + f * 0.42) + ') skewX(' + (-f * 12) + 'deg)';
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

  /* ---------- hero glow drifts after the cursor ---------- */
  var hero = document.querySelector('.hero');
  var glow = document.querySelector('.hero-glow');
  if (hero && glow) {
    var gx = window.innerWidth * 0.62, gy = window.innerHeight * 0.4;
    (function loop() {
      var r = hero.getBoundingClientRect();
      if (r.bottom > 0) {
        var tx = finePointer && !reduced ? pointer.x : window.innerWidth * 0.62;
        var ty = finePointer && !reduced ? pointer.y - r.top : window.innerHeight * 0.4;
        gx += (tx - gx) * 0.04;
        gy += (ty - gy) * 0.04;
        glow.style.setProperty('--gx', gx + 'px');
        glow.style.setProperty('--gy', gy + 'px');
      }
      requestAnimationFrame(loop);
    })();
  }

  /* ---------- custom cursor ---------- */
  if (finePointer) {
    var ring = document.querySelector('.cursor');
    var dot = document.querySelector('.cursor-dot');
    document.documentElement.classList.add('has-cursor');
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
      var big = t.closest('a, button, .work-row, [data-wave], canvas');
      ring.classList.toggle('big', !!big);
      ring.classList.toggle('on-amber', !!t.closest('.work-row, .cta:hover'));
      var typing = !!t.closest('input, textarea');
      ring.classList.toggle('hide', typing);
      dot.classList.toggle('hide', typing);
    });
    document.addEventListener('pointerleave', function () { ring.classList.add('hide'); dot.classList.add('hide'); });
    document.addEventListener('pointerenter', function () { ring.classList.remove('hide'); dot.classList.remove('hide'); });
  }

  /* ---------- work rows: floating preview follows the cursor ---------- */
  var preview = document.querySelector('.work-preview');
  if (preview && finePointer) {
    var pimg = preview.querySelector('img');
    var px = pointer.x, py = pointer.y, lastX = px, tilt = 0, active = false;
    document.querySelectorAll('.work-row').forEach(function (row) {
      var src = row.getAttribute('data-img');
      if (src) { var pre = new Image(); pre.src = src; }
      row.addEventListener('pointerenter', function () {
        if (src) pimg.src = src;
        preview.classList.add('on');
        active = true;
      });
      row.addEventListener('pointerleave', function () { preview.classList.remove('on'); active = false; });
    });
    (function loop() {
      px += (pointer.x - px) * 0.14;
      py += (pointer.y - py) * 0.14;
      tilt += (Math.max(-14, Math.min(14, (px - lastX) * 0.9)) - tilt) * 0.12;
      lastX = px;
      var s = active ? 1 : 0.6;
      preview.style.transform = 'translate3d(' + (px + 40) + 'px,' + (py - 120) + 'px,0) translate(0,0) rotate(' + (reduced ? 0 : tilt) + 'deg) scale(' + s + ')';
      requestAnimationFrame(loop);
    })();
  }

  /* ---------- magnetic CTA ---------- */
  if (finePointer && !reduced) {
    document.querySelectorAll('[data-magnetic]').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var mx = (e.clientX - (r.left + r.width / 2)) * 0.25;
        var my = (e.clientY - (r.top + r.height / 2)) * 0.35;
        el.style.transform = 'translate(' + mx + 'px,' + my + 'px)';
      });
      el.addEventListener('pointerleave', function () { el.style.transform = ''; });
    });
  }

  /* ---------- reveal on scroll ---------- */
  var reveals = document.querySelectorAll('[data-reveal]');
  if ('IntersectionObserver' in window && !reduced) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- smooth scroll (Lenis, if it loaded) ---------- */
  function startLenis() {
    if (reduced || typeof window.Lenis !== 'function') return;
    var lenis = new window.Lenis({ duration: 1.25, easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); } });
    (function raf(time) { lenis.raf(time); requestAnimationFrame(raf); })(performance.now());
    document.querySelectorAll('a[href^="#"]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var target = document.querySelector(a.getAttribute('href'));
        if (!target) return;
        e.preventDefault();
        lenis.scrollTo(target, { offset: a.getAttribute('href') === '#top' ? 0 : -40 });
      });
    });
  }
  if (document.readyState === 'complete') startLenis(); else window.addEventListener('load', startLenis);

  /* ---------- the cat ---------- */
  var canvas = document.getElementById('cat');
  var hudRot = document.getElementById('hud-rot');
  if (canvas && window.YunsanCat) {
    var lastHud = 0;
    window.YunsanCat.mount(canvas, {
      onFrame: function (s) {
        var now = performance.now();
        if (hudRot && now - lastHud > 120) {
          lastHud = now;
          hudRot.textContent = 'Yaw ' + (s.yaw * 57.3).toFixed(1) + '° / Pitch ' + (s.pitch * 57.3).toFixed(1) + '°';
        }
      }
    });
  }

  /* ---------- copy link ---------- */
  var copyBtn = document.getElementById('copy-link');
  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      var label = copyBtn.querySelector('span');
      var done = function () {
        label.textContent = 'Copied!';
        setTimeout(function () { label.textContent = 'Copy URL'; }, 1800);
      };
      if (navigator.clipboard) navigator.clipboard.writeText('https://yunsan.studio').then(done, done);
      else done();
    });
  }

  var year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();
})();
