/* TEST — the video-first first screen: our real videos in place of the 3D mascot.
   .hr-wide  cuts between our long-form edits (one <video> each, so a cut never waits on a download)
   .hr-reel  the vertical showreel, muted, with a sound switch (music steps aside while it has sound)
   .hr-shorts runs through the shorts cut from our videos (YS.clipSets), one after another */
(function () {
  'use strict';
  var fig = document.querySelector('.hero-reels');
  if (!fig) return;
  var conn = navigator.connection, slow = conn && (conn.saveData || /(^|-)(2g|3g)$/.test(conn.effectiveType || ''));
  var phone = window.matchMedia('(max-width: 820px)').matches;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function load(v, src) { if (!slow && src && v.getAttribute('src') !== src) { v.src = src; } }
  function play(v) { if (slow) return; var r = v.play(); if (r && r.catch) r.catch(function () {}); }

  /* ---- wide: a hard cut between our videos every CUT seconds ---- */
  var wide = fig.querySelector('.hr-wide'), wv = wide.querySelectorAll('video'), wi = 0, CUT = 8;
  var wTitle = wide.querySelector('.hr-title');
  Array.prototype.forEach.call(wv, function (v) { load(v, (phone && v.dataset.phone) || v.dataset.src); });
  function cutTo(n) {
    var a = wv[wi], b = wv[n]; wi = n;
    try { b.currentTime = 0; } catch (e) {}
    play(b);
    b.classList.add('on'); a.classList.remove('on');
    setTimeout(function () { a.pause(); }, 400);
    wide.setAttribute('data-watch-yt', b.dataset.yt);
    wide.setAttribute('aria-label', 'Watch ' + b.dataset.title);
    wTitle.textContent = b.dataset.title;
    if (!reduce) { wide.classList.remove('cut'); void wide.offsetWidth; wide.classList.add('cut'); }
  }
  play(wv[0]);
  if (wv.length > 1 && !reduce) setInterval(function () { if (!document.hidden && heroOn()) cutTo((wi + 1) % wv.length); }, CUT * 1000);
  Array.prototype.forEach.call(wv, function (v) { v.loop = true; });

  /* ---- tall: the vertical showreel with a sound switch ---- */
  var rv = fig.querySelector('.hr-reel video'), snd = fig.querySelector('.hr-snd');
  load(rv, rv.dataset.src); play(rv);
  function setSound(on) {
    rv.muted = !on; snd.setAttribute('aria-pressed', String(on));
    snd.setAttribute('aria-label', on ? 'Sound off' : 'Sound on');
    snd.querySelector('em').textContent = on ? 'on' : 'off';
    if (on) { rv.volume = 0.6; try { rv.currentTime = 0; } catch (e) {} play(rv); }
    document.dispatchEvent(new CustomEvent('ys:media-sound', { detail: { id: 'hero-reel', on: on } }));
  }
  snd.addEventListener('click', function (e) { e.stopPropagation(); setSound(rv.muted); });
  fig.querySelector('.hr-reel').addEventListener('click', function (e) { if (e.target !== snd && !snd.contains(e.target)) setSound(rv.muted); });

  /* ---- shorts: every clip cut tall from our videos, in turn ---- */
  var sv = fig.querySelector('.hr-shorts video'), sTitle = fig.querySelector('.hr-shorts .hr-title');
  var list = [];
  (window.YS && YS.clipSets || []).forEach(function (set) {
    set.moments.forEach(function (m) { list.push({ src: set.clip + m[3] + '.mp4', poster: set.still + m[3] + '.webp', label: m[2] }); });
  });
  // interleave the two videos so the strip doesn't sit on one for long
  if (YS && YS.clipSets && YS.clipSets.length > 1) {
    var a = list.slice(0, YS.clipSets[0].moments.length), b = list.slice(a.length), mix = [];
    for (var i = 0; i < Math.max(a.length, b.length); i++) { if (a[i]) mix.push(a[i]); if (b[i]) mix.push(b[i]); }
    list = mix;
  }
  var si = 0;
  function nextShort() {
    if (!list.length) return;
    var c = list[si]; si = (si + 1) % list.length;
    sv.poster = c.poster; sTitle.textContent = c.label;
    load(sv, c.src); play(sv);
  }
  sv.addEventListener('ended', nextShort);
  sv.addEventListener('error', nextShort);
  if (phone || reduce) { sv.loop = true; }
  nextShort();

  /* pause everything once the first screen is covered (stack.js marks covered sections .buried) */
  var hero = document.getElementById('top');
  function heroOn() { return !hero || !hero.classList.contains('buried'); }
  if (hero && window.MutationObserver) new MutationObserver(function () {
    var on = heroOn();
    [wv[wi], rv, sv].forEach(function (v) { if (on) play(v); else v.pause(); });
    if (!on && !rv.muted) setSound(false);
  }).observe(hero, { attributes: true, attributeFilter: ['class'] });
})();
