/* Yunsan Studio — the contact form's playful layer (2026-11-15).
   1. A mini edit timeline on top of the form: one warm clip per field fills as you type, a playhead follows the field
      you're in, and the timecode counts the frames you've "cut". On send the playhead runs to the end and the card
      flashes like a cut (YS.formFx.wrap(), called by contact.js).
   The clip's label is drawn twice, muted on the track and dark on the colour, so the fill wipes across the word.
   2. A "Draw it" storyboard pad under the message: four warm inks, Undo, Clear. contact.js asks YS.doodle for the
      picture and sends it with the message.
   Nothing runs on its own: no animation loop, the pad only draws on pointer events, and the timeline is CSS
   transitions. Strokes are stored in 0..1 coordinates, so the pad redraws cleanly when the window changes size. */
(function () {
  'use strict';
  var form = document.getElementById('brief');
  if (!form) return;
  var YS = window.YS = window.YS || {};

  /* ---------- 1. the edit timeline ---------- */
  // [field id, clip label, colour token, characters that fill the clip]
  var LANES = [['f-name', 'Name', 'name', 10], ['f-email', 'Email', 'email', 18], ['f-message', 'Idea', 'idea', 120], ['f-links', 'Link', 'link', 24]];
  var tl = document.createElement('div');
  tl.className = 'tl';
  tl.setAttribute('aria-hidden', 'true');
  tl.innerHTML = '<div class="tl-top"><span class="tl-tc"><i></i><em>00:00:00:00</em></span><span class="tl-file">your_first_cut.mp4</span></div>' +
    '<div class="tl-track">' + LANES.map(function (l) {
      return '<div class="tl-clip" data-for="' + l[0] + '" style="--cc:var(--tl-' + l[2] + ')"><span>' + l[1] + '</span><b><span>' + l[1] + '</span></b></div>';
    }).join('') + '<i class="tl-ph"></i></div>';
  form.insertBefore(tl, form.firstChild);
  var track = tl.querySelector('.tl-track'), head = tl.querySelector('.tl-ph'), tc = tl.querySelector('.tl-tc em');
  var active = null;

  function lane(id) { for (var i = 0; i < LANES.length; i++) if (LANES[i][0] === id) return LANES[i]; return null; }
  function clip(id) { return track.querySelector('[data-for="' + id + '"]'); }
  function fill(id) {
    var l = lane(id), el = document.getElementById(id);
    return l && el ? Math.min(1, el.value.trim().length / l[3]) : 0;
  }
  function place() {
    var c = active && clip(active);
    if (!c) return;
    head.style.left = (c.offsetLeft + c.offsetWidth * fill(active)) + 'px';
  }
  function frames() {
    var n = 0;
    LANES.forEach(function (l) { var el = document.getElementById(l[0]); if (el) n += el.value.length; });
    var f = n * 6, s = Math.floor(f / 24);   // six frames a letter, 24 fps
    tc.textContent = '00:00:' + String(Math.min(59, s)).padStart(2, '0') + ':' + String(f % 24).padStart(2, '0');
  }
  function update(id) {
    var c = clip(id);
    if (!c) return;
    var v = fill(id);
    c.style.setProperty('--w', (v * 100).toFixed(1) + '%');
    frames();
    place();
  }
  form.addEventListener('focusin', function (e) { if (lane(e.target.id)) { active = e.target.id; place(); } });
  form.addEventListener('input', function (e) {
    if (e.target.id) update(e.target.id);
    else LANES.forEach(function (l) { update(l[0]); });   // contact.js fires a bare input event after a reset
  });
  window.addEventListener('resize', place);

  YS.formFx = {
    // the send: playhead to the end, one bright frame. Calls done() when the cut has landed.
    wrap: function (done) {
      var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      form.classList.remove('is-wrap'); void form.offsetWidth; form.classList.add('is-wrap');
      setTimeout(function () { form.classList.remove('is-wrap'); if (done) done(); }, still ? 0 : 950);
    },
    reset: function () { active = null; head.style.left = ''; LANES.forEach(function (l) { update(l[0]); }); clear(); setPad(false); }
  };

  /* ---------- 2. the storyboard pad ---------- */
  var msg = document.getElementById('f-message');
  var label = form.querySelector('label[for="f-message"]');
  if (!msg || !label) return;
  var wrap = label.parentNode;
  var top = document.createElement('div');
  top.className = 'f-head';
  wrap.insertBefore(top, label);
  top.appendChild(label);
  top.insertAdjacentHTML('beforeend', '<button type="button" class="dp-toggle" aria-pressed="false" aria-controls="doodle-pad">' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 4.5 5 5L9 20H4v-5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="m12.5 6.5 5 5" stroke="currentColor" stroke-width="2"/></svg>' +
    '<span>Draw it</span></button>');

  var INKS = [['Amber', 'var(--dp-amber)'], ['Ember', 'var(--dp-ember)'], ['Ink', 'var(--ink)'], ['Slate', 'var(--dp-slate)']];
  var pad = document.createElement('div');
  pad.className = 'dpad';
  pad.id = 'doodle-pad';
  pad.hidden = true;
  pad.innerHTML = '<div class="dp-frame"><span class="dp-tag mono">Frame 01</span><canvas role="img" aria-label="Drawing pad"></canvas>' +
    '<span class="dp-hint">Sketch it: a thumbnail, a scene, a vibe</span></div>' +
    '<div class="dp-bar" role="toolbar" aria-label="Drawing tools">' + INKS.map(function (k, i) {
      return '<button type="button" class="dp-ink" style="--ink-c:' + k[1] + '" data-ink="' + k[1] + '" aria-label="' + k[0] + ' ink" aria-pressed="' + (i ? 'false' : 'true') + '"></button>';
    }).join('') + '<span class="dp-gap"></span><button type="button" class="dp-btn" data-undo>Undo</button><button type="button" class="dp-btn" data-clear>Clear</button></div>';
  wrap.appendChild(pad);

  var toggle = top.querySelector('.dp-toggle'), frame = pad.querySelector('.dp-frame'), cv = frame.querySelector('canvas'), cx = cv.getContext('2d');
  var strokes = [], cur = null, ink = INKS[0][1], W = 1, H = 1;

  // inks are CSS tokens, so they follow Dark / Corporate; read them at draw time
  function colour(token) {
    var m = /^var\((--[\w-]+)\)$/.exec(token);
    return m ? (getComputedStyle(form).getPropertyValue(m[1]).trim() || '#f0a53a') : token;
  }
  function line(ctx, s, w, h) {
    ctx.strokeStyle = colour(s.c);
    ctx.lineWidth = s.w * w;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    s.p.forEach(function (p, i) { if (i) ctx.lineTo(p[0] * w, p[1] * h); else ctx.moveTo(p[0] * w, p[1] * h); });
    if (s.p.length === 1) ctx.lineTo(s.p[0][0] * w + 0.1, s.p[0][1] * h);
    ctx.stroke();
  }
  function redraw() {
    cx.clearRect(0, 0, W, H);
    strokes.forEach(function (s) { line(cx, s, W, H); });
    frame.classList.toggle('inked', strokes.length > 0);
  }
  function size() {
    var r = frame.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
    if (!r.width) return;
    W = r.width; H = r.height;
    cv.width = Math.round(W * d); cv.height = Math.round(H * d);
    cx.setTransform(d, 0, 0, d, 0, 0);
    redraw();
  }
  function at(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; }
  cv.addEventListener('pointerdown', function (e) {
    if (e.button > 0) return;
    e.preventDefault();
    cv.setPointerCapture(e.pointerId);
    var pr = e.pointerType === 'pen' && e.pressure ? e.pressure : 0.5;
    cur = { c: ink, w: (2.5 + 3 * pr) / 640, p: [at(e)] };   // about 4px on a 640px pad
    strokes.push(cur);
    redraw();
  });
  cv.addEventListener('pointermove', function (e) {
    if (!cur) return;
    var p = at(e), q = cur.p[cur.p.length - 1];
    cur.p.push(p);
    line(cx, { c: cur.c, w: cur.w, p: [q, p] }, W, H);
  });
  function end() { cur = null; }
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  cv.addEventListener('lostpointercapture', end);

  function clear() { strokes = []; redraw(); }
  function setPad(on) {
    pad.hidden = !on;
    toggle.setAttribute('aria-pressed', on ? 'true' : 'false');
    toggle.querySelector('span').textContent = on ? 'Hide pad' : 'Draw it';
    if (on) size();
  }
  toggle.addEventListener('click', function () { setPad(pad.hidden); if (YS.sfx) YS.sfx('tick'); });
  pad.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-ink')) {
      ink = b.getAttribute('data-ink');
      pad.querySelectorAll('.dp-ink').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
    } else if (b.hasAttribute('data-undo')) { strokes.pop(); redraw(); }
    else if (b.hasAttribute('data-clear')) clear();
  });
  if (window.ResizeObserver) new ResizeObserver(function () { if (!pad.hidden) size(); }).observe(frame);
  // the inks follow the theme switch
  new MutationObserver(function () { if (!pad.hidden) redraw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  YS.doodle = {
    has: function () { return strokes.length > 0; },
    // the drawing on the pad's own paper colour, 1200px wide, as a PNG blob (or null when the pad is empty)
    blob: function () {
      if (!strokes.length) return Promise.resolve(null);
      var w = 1200, h = Math.round(w * (H / W || 7 / 16));
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var g = c.getContext('2d');
      g.fillStyle = getComputedStyle(form).getPropertyValue('--bg').trim() || '#1c140d';
      g.fillRect(0, 0, w, h);
      strokes.forEach(function (s) { line(g, s, w, h); });
      return new Promise(function (ok) { c.toBlob(function (b) { ok(b); }, 'image/png'); });
    }
  };
})();
