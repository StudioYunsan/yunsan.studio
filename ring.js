/* Yunsan Studio — the ring: video cards stood round a circle, seen from outside, so the one in front
   is full size and its neighbours curve away at the edges. The Work screen and the first screen's
   showreel strip both use it.

     YS.ring(el, { cards: [html, ...], gap, onFront(i), onPick(i), spin })

   Each card is a <div class="ring-card"> holding your html. The circle's size comes from the card
   width (measured on resize only) and how many cards there are. Turning it is one CSS transform
   on the ring, so nothing is measured or drawn per frame.
     spin: true   it turns by itself (a CSS animation) and pauses under the pointer: the first screen
     otherwise    it turns to a card: click a side card, drag or swipe, or use ← → (the Work screen);
                  clicking the card in front calls onPick
     flat: true   instead of a full circle, the cards stand in a shallow arc (cover-flow): the ones either
                  side of the front card turn only a little, so they read clearly (the Work screen) */
(function () {
  'use strict';
  var YS = window.YS = window.YS || {};
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  YS.ring = function (el, opts) {
    var n = opts.cards.length, pos = 0, front = 0;
    el.classList.add('ring');
    if (opts.spin) el.classList.add('ring-spins');
    if (opts.flat) el.classList.add('ring-flat');
    el.innerHTML = '<div class="ring-turn">' + opts.cards.map(function (html, i) {
      return '<div class="ring-card" style="--i:' + i + '" data-i="' + i + '">' + html + '</div>';
    }).join('') + '</div>';
    var turn = el.firstChild, cards = Array.prototype.slice.call(turn.children);
    el.style.setProperty('--ring-n', n);

    // the circle: n cards of width w with a gap between them go round a radius of (w + gap) / 2 / tan(π / n)
    function size() {
      var w = cards[0] ? cards[0].offsetWidth : 0;
      if (!w) return;
      var r = (w + (opts.gap || 0)) / 2 / Math.tan(Math.PI / Math.max(3, n));
      el.style.setProperty('--r', r.toFixed(1) + 'px');
    }
    size();
    if (typeof ResizeObserver === 'function') new ResizeObserver(size).observe(el);
    else window.addEventListener('resize', size);
    if (opts.spin) return { el: el, cards: cards };

    function mod(k) { return ((k % n) + n) % n; }
    // turn to card k the short way round (pos keeps counting past n, so the ring never spins back the long way)
    function go(k, quiet) {
      var d = mod(k - front);
      if (d > n / 2) d -= n;
      pos += d; front = mod(pos);
      el.style.setProperty('--pos', pos);
      cards.forEach(function (c, i) {
        var off = mod(i - front); if (off > n / 2) off -= n;
        c.classList.toggle('is-front', off === 0);
        c.classList.toggle('is-near', Math.abs(off) === 1);
        if (opts.flat) { c.style.setProperty('--off', off); c.style.setProperty('--abs', Math.abs(off)); c.classList.toggle('is-far', Math.abs(off) > 2); }
        c.setAttribute('aria-hidden', String(off !== 0));
        Array.prototype.forEach.call(c.querySelectorAll('a, button, video'), function (b) { if (off !== 0) b.setAttribute('tabindex', '-1'); else b.removeAttribute('tabindex'); });
      });
      if (opts.onFront && !quiet) opts.onFront(front);
    }

    // a click on a side card turns to it; a click on the front card picks it
    el.addEventListener('click', function (e) {
      if (dragged) { dragged = false; e.preventDefault(); e.stopPropagation(); return; }
      var c = e.target.closest && e.target.closest('.ring-card');
      if (!c || e.target.closest('[data-ring-skip]')) return;   // (a player sitting on a card handles its own clicks)
      var i = +c.getAttribute('data-i');
      if (i === front) { if (opts.onPick) opts.onPick(i, e); }
      else { e.preventDefault(); e.stopPropagation(); go(i); }
    }, true);
    // drag or swipe sideways: the ring follows the finger, then settles on the nearest card
    var x0 = null, y0 = 0, dx = 0, dragged = false, step = 360 / n, w0 = 1;
    el.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      x0 = e.clientX; y0 = e.clientY; dx = 0; dragged = false; w0 = (cards[front] && cards[front].offsetWidth) || 1;
    });
    window.addEventListener('pointermove', function (e) {
      if (x0 === null) return;
      dx = e.clientX - x0;
      if (!dragged && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(e.clientY - y0)) { dragged = true; el.classList.add('is-dragging'); }
      if (dragged) el.style.setProperty(opts.flat ? '--drag-x' : '--drag', opts.flat ? dx.toFixed(1) + 'px' : (dx / w0 * step).toFixed(2) + 'deg');
    }, { passive: true });
    window.addEventListener('pointerup', function () {
      if (x0 === null) return;
      x0 = null;
      if (!dragged) return;
      el.classList.remove('is-dragging'); el.style.setProperty('--drag', '0deg'); el.style.setProperty('--drag-x', '0px');
      var k = Math.round(dx / w0);
      if (k) go(front - k);
      setTimeout(function () { dragged = false; }, 0);
    });
    el.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d || (e.target.closest && e.target.closest('input, textarea'))) return;
      e.preventDefault(); go(front + d);
    });
    if (reduced) el.classList.add('ring-still');
    go(0, true);
    return { el: el, cards: cards, go: go, step: function (d) { go(front + d); }, front: function () { return front; } };
  };
})();
