/* The first screen: our vertical showreels (YS.showreels), stood up in five slots that always fall the same
   way, a scatter on a fixed pattern. A spotlight walks the slots in order (01, 02 ...), straightening the one it
   lands on, and that tile says where it goes: click any tile and it flies down onto the Work screen, which plays
   it there with sound (portfolio.js listens for ys:work-play). A slot with no showreel yet is an empty, numbered
   frame: more reels are coming, and nothing stands in for them. */
/* "Worked with": the clients in YS.clients (data.js), as one quiet row in the Studio section, under the toolkit.
   Names only, linked to the client's own page; with nobody listed the row stays hidden. */
(function () {
  'use strict';
  var row = document.getElementById('studio-clients'), list = (window.YS && YS.clients) || [];
  if (!row || !list.length) return;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var IG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="17.3" cy="6.7" r="1.1" fill="currentColor"/></svg>';
  row.innerHTML = '<span class="hc-k mono">Worked with</span>' + list.map(function (c) {
    var ig = /instagram\.com/i.test(c.href || '');
    var inner = (ig ? IG : '') + '<b>' + esc(c.name) + '</b>';
    return c.href
      ? '<a class="hc" href="' + esc(c.href) + '" target="_blank" rel="noopener noreferrer" title="' + esc(c.name + (c.via ? ' on ' + c.via : '')) + '">' + inner + '<i aria-hidden="true">↗</i></a>'
      : '<span class="hc">' + inner + '</span>';
  }).join('');
  row.hidden = false;
})();

(function () {
  'use strict';
  var fig = document.querySelector('.hero-reels');
  if (!fig || !window.YS) return;
  var conn = navigator.connection, slow = conn && (conn.saveData || /(^|-)(2g|3g)$/.test(conn.effectiveType || ''));
  var phone = window.matchMedia('(max-width: 820px)').matches;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function play(v) { if (slow || !v) return; var r = v.play(); if (r && r.catch) r.catch(function () {}); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var SLOTS = 5, FILL = [2, 1, 3, 0, 4];   // reels fill from the middle slot outwards
  var reels = (YS.showreels || []).slice(0, SLOTS), bySlot = [];
  reels.forEach(function (r, i) { bySlot[FILL[i]] = r; });
  /* showreels still in the edit (YS.comingSoon, category shorts) take the next free slots (Yunsan: Emily on 04, 05 stays empty): their picture under a
     shadow with a big "Coming soon", not clickable, not counted (Yunsan, 2026-12-12) */
  var soonBySlot = [];
  (YS.comingSoon || []).filter(function (u) { return u.category === 'shorts' && u.thumb; })
    .slice(0, SLOTS - reels.length).forEach(function (u, i) { soonBySlot[FILL[reels.length + i]] = u; });   // the next numbers after the real reels (04, then 05)
  var html = '';
  for (var s = 0; s < SLOTS; s++) {
    var r = bySlot[s], u = soonBySlot[s], n = String(FILL.indexOf(s) + 1).padStart(2, '0');   // numbered in the order reels fill them
    if (u) {
      html += '<span class="hr-tile hr-slot is-soon" data-slot="' + s + '" style="--s:' + s + '" aria-label="' + esc(u.title) + ': coming soon">' +
        '<img class="hr-still" src="' + esc(u.thumb) + '" alt="" decoding="async"><span class="hr-num mono">' + n + '</span>' +
        '<b class="hr-soon-big">Coming soon</b></span>';
      continue;
    }
    html += r
      ? '<button class="hr-tile hr-slot" type="button" style="--s:' + s + '" data-slot="' + s + '" aria-label="Play ' + esc(r.title) + ' on the Work screen">' +
          (r.src ? '<video muted loop playsinline preload="none" poster="' + esc(r.poster) + '" data-src="' + esc(r.src) + '"></video>'
            : '<img class="hr-still" src="' + esc(r.poster) + '" alt="" decoding="async">') +   // no loop cut yet: its poster, still
          '<span class="hr-num mono">' + n + '</span>' +
          '<span class="hr-tag mono"><b>Showreel</b><span>' + esc(r.title.replace(/ showreel$/i, '')) + (r.len ? ' · ' + esc(r.len) : '') + '</span></span>' +
          '<span class="hr-go mono" aria-hidden="true"><i>&#9654;</i>Play on Work</span>' +
        '</button>'
      : '<span class="hr-tile hr-slot is-empty" style="--s:' + s + '" aria-hidden="true"><span class="hr-num mono">' + n + '</span>' +
          '<span class="hr-soon mono"><b>Showreel ' + n + '</b>Dropping soon</span></span>';
  }
  fig.innerHTML = html + '<span class="hr-rail mono" aria-hidden="true"><i></i></span>';
  var tiles = Array.prototype.slice.call(fig.querySelectorAll('.hr-slot:not(.is-empty):not(.is-soon)'));
  var rail = fig.querySelector('.hr-rail i');

  /* ---- the spotlight: it rests on the first reel in YS.showreels (the middle slot) and only moves when the visitor
     hovers, focuses or taps a tile. (It used to walk the tiles every 4 s; Yunsan, 2026-12-11: too slow, it threw
     people off.) ---- */
  var held = null;
  var at = tiles.indexOf(fig.querySelector('.hr-slot[data-slot="' + FILL[0] + '"]')) - 1;
  function spot(t) {
    tiles.forEach(function (x) { x.classList.toggle('is-spot', x === t); });
    if (rail && t) rail.textContent = t.querySelector('.hr-num').textContent + ' / ' + String(tiles.length).padStart(2, '0');   // the tile's own number, out of the real reels
    // phones and light mode (weak or software-drawn graphics) play only the tile in the spotlight; the rest hold their poster
    var one = phone || document.documentElement.classList.contains('lite');
    tiles.forEach(function (x) {
      var v = x.querySelector('video');
      if (!v) return;
      if (!one || x === t) { if (!v.getAttribute('src') && !slow) v.src = v.dataset.src; if (heroOn()) play(v); }
      else v.pause();
    });
  }
  function step() { if (held || !tiles.length) return; at = (at + 1) % tiles.length; spot(tiles[at]); }
  tiles.forEach(function (t) {
    t.addEventListener('pointerenter', function () { held = t; spot(t); });
    t.addEventListener('pointerleave', function () { held = null; if (tiles[at]) spot(tiles[at]); });
    t.addEventListener('focus', function () { held = t; spot(t); });
    t.addEventListener('blur', function () { held = null; });
    t.addEventListener('click', function () { fly(t); });
  });
  step();
  // light mode can switch on later (main.js sees frames dropping): from then on only the spotlit tile plays
  document.addEventListener('ys:lite', function () { if (tiles[at]) spot(tiles[at]); });

  /* ---- the link down: the tile lifts off, the page goes to Work, and it lands on the big screen there ---- */
  function fly(t) {
    var r = bySlot[+t.getAttribute('data-slot')], work = document.getElementById('work');
    if (!r || !work) return;
    var v = t.querySelector('video') || t.querySelector('img'), from = t.getBoundingClientRect(), at0 = (v && v.currentTime) || 0;
    var go = function () { document.dispatchEvent(new CustomEvent('ys:work-play', { detail: { reel: r, t: at0 } })); };
    if (YS.sfx) YS.sfx('whoosh');
    if (reduce || !YS.goto || !document.body.animate) { if (YS.goto) YS.goto(work); setTimeout(go, 50); return; }
    // a copy of the tile, holding the frame it was on, rides above the page while the page moves
    var ghost = document.createElement('div'), cv = document.createElement('canvas');
    ghost.className = 'hr-ghost';
    cv.width = 270; cv.height = 480;
    if (v && v.tagName === 'VIDEO') try { cv.getContext('2d').drawImage(v, 0, 0, cv.width, cv.height); } catch (e) {}
    ghost.style.backgroundImage = 'url("' + ((v && v.tagName === 'IMG' && v.currentSrc) || r.poster) + '")';
    ghost.appendChild(cv);
    ghost.style.cssText += ';left:' + from.left + 'px;top:' + from.top + 'px;width:' + from.width + 'px;height:' + from.height + 'px';
    document.body.appendChild(ghost);
    t.classList.add('is-gone');
    var vw = innerWidth, vh = innerHeight, h1 = vh * 0.62, w1 = h1 * 9 / 16;
    var lift = ghost.animate([
      { transform: 'none' },
      { transform: 'translate(' + (vw / 2 - w1 / 2 - from.left) + 'px,' + (vh / 2 - h1 / 2 - from.top) + 'px) scale(' + (w1 / from.width) + ') rotate(0deg)' }
    ], { duration: 700, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'forwards' });
    YS.goto(work);
    var waited = 0;
    (function land() {
      if ((YS.gliding || lift.playState === 'running') && waited < 3000) { waited += 50; return setTimeout(land, 50); }
      go();
      // the Work screen now holds the reel; the copy drops into the spot it plays in, then gets out of the way
      setTimeout(function () {
        var target = document.querySelector('#work .wk-guest video') || document.querySelector('#work .wt-screen');
        var to = target ? target.getBoundingClientRect() : null;
        var k = to ? Math.min(to.height / from.height, (to.width || 1) / from.width) : 1;
        var tw = from.width * k, th = from.height * k;
        var tx = to ? to.left + (to.width - tw) / 2 : vw / 2 - tw / 2, ty = to ? to.top + (to.height - th) / 2 : vh / 2 - th / 2;
        ghost.animate([
          { transform: getComputedStyle(ghost).transform, opacity: 1 },
          { transform: 'translate(' + (tx - from.left) + 'px,' + (ty - from.top) + 'px) scale(' + k + ')', opacity: 1, offset: 0.8 },
          { transform: 'translate(' + (tx - from.left) + 'px,' + (ty - from.top) + 'px) scale(' + k + ')', opacity: 0 }
        ], { duration: 520, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' }).onfinish = function () {
          ghost.remove(); t.classList.remove('is-gone');
          if (YS.sfx) YS.sfx('land');
        };
      }, 60);
    })();
  }

  /* pause everything once the first screen is covered (stack.js marks covered sections .buried) */
  var hero = document.getElementById('top');
  // (also off while the opener covers the screen: main.js sets YS.openerBusy until its doors open)
  // (and not while the loader/gate or the opener cover the page (YS.held), and not until a beat after they lift: the
  // first screen's footage starts first, the reel cards follow, so the video decoders don't all spin up in one frame)
  var heldUntil = 0, wasHeld = true;
  function heroOn() { return !YS.soft && (!hero || !hero.classList.contains('buried')) && !YS.openerBusy && !(YS.held && YS.held()) && performance.now() >= heldUntil; }
  document.addEventListener('ys:hold', function () {
    var h = YS.held && YS.held();
    if (wasHeld && !h) { heldUntil = performance.now() + 900; setTimeout(sync, 920); }
    wasHeld = h; sync();
  });
  function sync() {
    var on = heroOn();
    tiles.forEach(function (x) { var v = x.querySelector('video'); if (!v) return; if (on && v.getAttribute('src') && (!(phone || document.documentElement.classList.contains('lite')) || x.classList.contains('is-spot'))) play(v); else v.pause(); });
  }
  if (hero && window.MutationObserver) new MutationObserver(sync).observe(hero, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('ys:opener-start', sync);
  document.addEventListener('ys:opener-done', sync);
})();
