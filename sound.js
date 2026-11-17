/* Yunsan Studio — the score.
   One audio engine for the whole site: the theme music plus short sound effects, all running
   through Web Audio so they can be shaped together.

     • Entry: choosing "Enter with sound" plays the logo sting, then a soft landing hit, and the
       theme fades in under it.
     • Every page tile has its own tempo and tone (SCORE below). Moving between tiles plays a
       whoosh, briefly pushes the tempo, and sweeps the filter. At the brief form the theme slows
       right down and goes soft, so the visitor can think.
     • Popups and videos with their sound on duck the theme; hidden tabs pause it.

   Browsers only allow sound after a click, tap or key press, so nothing plays until then, and
   the choice (on/off) is remembered. Real sound files go in FILES and MUSIC below. */
(function () {
  'use strict';
  var YS = window.YS = window.YS || {};
  var root = document.documentElement;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- the score: tweak freely. cutoff = how bright it sounds in Hz (20000 = fully open),
     level = loudness of the theme. The track always plays at its own speed: nudging playbackRate
     made Chrome stutter and drift off the beat, so each section only changes tone and level. ---- */
  var SCORE = {
    top:        { cutoff: 20000, level: 1.00 },
    work:       { cutoff: 20000, level: 0.95 },
    process:    { cutoff: 9000,  level: 0.90 },
    playground: { cutoff: 20000, level: 1.00 },
    about:      { cutoff: 9000,  level: 0.85 },
    contact:    { cutoff: 4000,  level: 0.75 },
    _default:   { cutoff: 20000, level: 1.00 }
  };
  /* real sound files (e.g. from Epidemic Sound). Save them under these names in assets/audio/;
     any file that isn't there falls back to the built-in synth version. LEVEL sets each one's loudness. */
  var FILES = {
    sting:  './assets/audio/sting.mp3',    // logo sting when the visitor enters with sound
    land:   './assets/audio/land.mp3',     // soft hit as the page lands
    whoosh: './assets/audio/whoosh.mp3',   // moving between tiles
    tick:   './assets/audio/tick.mp3',     // small UI clicks (idea machine reels, steps)
    chime:  './assets/audio/chime.mp3'     // a little success (the idea machine's jackpot)
  };
  var LEVEL = { sting: 0.55, land: 0.5, whoosh: 0.45, tick: 0.35, chime: 0.6 };
  /* more effects, synth only for now: hover (buttons), pop (game bursts, picking a mascot), open / close (popups and
     the menu), send (the brief went through), oops (the form needs something), coin (a jackpot) */
  /* the theme: the first file that loads wins, so a new track can sit beside the old one */
  /* the theme: one track, the same in every browser. (There used to be a backup track that played if this one
     failed to load, so a browser that hit a load error, or held a stale cached copy, quietly played a different song.)
     Bump ?v= whenever the file changes so no browser keeps an old copy. */
  var MUSIC = './assets/audio/music.mp3?v=3';
  var KEY_HZ = 349.23;   // its home note (F4), so pitched effects play in the same key
  var MUSIC_LEVEL = 0.2, SFX_LEVEL = 0.45;   // music sits well under conversation level; it fades in over several seconds
  /* the way in is quiet: the entry sting and the opener's burst of cuts (ticks, hits, a whoosh, about 4 s) play at a
     quarter of the normal effects level (-12 dB), then the effects ease back up over the next 8 s while the music fades in */
  var INTRO_SFX = 0.25, INTRO_HOLD = 4, INTRO_RISE = 8, MUSIC_FADE_IN = 10;

  var btns = Array.prototype.slice.call(document.querySelectorAll('[data-sound]'));
  var want = null;   // null = never asked, true/false = the visitor's choice
  // the volume slider in the dock: 0..1, 0.6 = the level the music was mixed at
  // everyone starts a little under that (VOL_REC, marked on the sliders as the recommended level)
  var VOL_DEFAULT = 0.6, VOL_REC = 0.45, vol = VOL_REC;
  YS.VOL_REC = VOL_REC;
  try { var sv = parseFloat(localStorage.getItem('ys-vol')); if (sv >= 0 && sv <= 1) vol = sv; } catch (e) {}
  try { var stored = localStorage.getItem('ys-sound'); if (stored === 'on') want = true; else if (stored === 'off') want = false; } catch (e) {}

  // settings first, then the source: new Audio(url) would start fetching before preload/crossOrigin apply
  var audio = new Audio(), retried = false;
  audio.loop = true; audio.preload = 'none'; audio.crossOrigin = 'anonymous';
  audio.src = MUSIC;
  audio.addEventListener('error', function () {     // a failed load gets one fresh retry of the same track, never another song
    console.warn('music.mp3 failed to load', audio.error && audio.error.code);
    if (retried) return;
    retried = true;
    var wasPlaying = playing;
    audio.src = MUSIC + '&r=' + Date.now(); audio.load();
    if (wasPlaying) audio.play().catch(function () {});
  });
  // the music is the biggest file on the page (850 KB): it is fetched only for visitors who chose sound, and only
  // after everything else has loaded (play() fetches it right away if they turn the sound on sooner). Visitors who
  // never asked for sound, or who turned it off, never download it.
  // (not on Save-Data or in lite mode: there it waits for the visitor to press play)
  function warm() { setTimeout(function () { var c = navigator.connection; if (want === true && audio.preload === 'none' && !(c && c.saveData) && !document.documentElement.classList.contains('lite')) audio.preload = 'auto'; }, 1200); }
  if (document.readyState === 'complete') warm(); else window.addEventListener('load', warm, { once: true });
  try { var at = parseFloat(sessionStorage.getItem('ys-sound-t')); if (at > 0) audio.currentTime = at; } catch (e) {}

  var ctx = null, master, musicGain, filter, sfxGain, analyser, levels = null, buffers = {};
  function build() {
    if (ctx) return true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.9;
      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 3;
      analyser = ctx.createAnalyser(); analyser.fftSize = 256; levels = new Uint8Array(analyser.frequencyBinCount);
      master.connect(comp); comp.connect(analyser); analyser.connect(ctx.destination);
      filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 20000; filter.Q.value = 0.7;
      musicGain = ctx.createGain(); musicGain.gain.value = 0;
      ctx.createMediaElementSource(audio).connect(filter); filter.connect(musicGain); musicGain.connect(master);
      sfxGain = ctx.createGain(); sfxGain.gain.value = SFX_LEVEL; sfxGain.connect(master);
      Object.keys(FILES).forEach(function (k) {
        if (!FILES[k]) return;
        fetch(FILES[k]).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { return ctx.decodeAudioData(b); })
          .then(function (buf) { buffers[k] = buf; }).catch(function () {});
      });
    } catch (e) { ctx = null; return false; }
    return true;
  }

  /* ---------- state ---------- */
  var playing = false, ducks = {}, scene = SCORE._default;
  function ducked() { return Object.keys(ducks).some(function (k) { return ducks[k]; }); }
  function setUI() {
    btns.forEach(function (b) {
      b.setAttribute('aria-pressed', String(playing));
      b.setAttribute('aria-label', playing ? 'Turn the sound off' : 'Turn the sound on');
      b.classList.toggle('pending', !playing && want === true);
      b.classList.toggle('ducked', playing && ducked());
      var l = b.querySelector('.snd-label'); if (l) l.textContent = playing ? 'Sound on' : 'Sound off';
    });
    root.classList.toggle('sound-on', playing);
  }
  function ramp(param, v, secs) {
    if (!ctx) return;
    var t = ctx.currentTime;
    param.cancelScheduledValues(t);
    param.setValueAtTime(param.value, t);
    param.linearRampToValueAtTime(v, t + secs);
  }
  function musicTarget() { return playing && !ducked() ? MUSIC_LEVEL * scene.level * vol / VOL_DEFAULT : 0; }
  function applyMix(secs) {
    if (!ctx) return;
    ramp(musicGain.gain, musicTarget(), secs == null ? 0.8 : secs);
    filter.frequency.cancelScheduledValues(ctx.currentTime);
    filter.frequency.setTargetAtTime(scene.cutoff, ctx.currentTime, 0.35);
  }
  function start(withSting) {
    if (!build()) {     // no Web Audio: plain music, no effects, faded in by hand
      var to = Math.min(1, MUSIC_LEVEL * vol / VOL_DEFAULT), k = 0;
      audio.volume = 0;
      var fi = setInterval(function () { k++; audio.volume = Math.min(to, to * k / 40); if (k >= 40) clearInterval(fi); }, 100);
    }
    else if (ctx.state === 'suspended') ctx.resume();
    var p = audio.play();
    var ok = function () {
      playing = true; setUI();
      if (withSting && ctx) {
        var t = ctx.currentTime, g = sfxGain.gain;
        g.cancelScheduledValues(t);
        g.setValueAtTime(SFX_LEVEL * INTRO_SFX, t);
        g.setValueAtTime(SFX_LEVEL * INTRO_SFX, t + INTRO_HOLD);
        g.linearRampToValueAtTime(SFX_LEVEL, t + INTRO_HOLD + INTRO_RISE);
      }
      // (through the gate the opener plays its own hit on the beat instead of this one, main.js)
      if (withSting) { sfx('sting'); setTimeout(function () { if (!document.documentElement.classList.contains('opener')) sfx('land'); applyMix(MUSIC_FADE_IN); }, 650); }
      else applyMix(4);
      align();
    };
    if (p && p.then) p.then(ok).catch(function () { playing = false; setUI(); });
    else ok();
  }
  /* the opener lands on the music: YS.musicCue(ms) lines the track up so its loop point (the downbeat after the
     last bar's riser, with the crash) is heard ms from now, right on the opener's impact. main.js calls it the
     moment the opener starts; if the music isn't playing yet it lines up as soon as it is. It only ever happens at
     the very start of a visit, while the music is still fading in from silence, so the jump is never heard. */
  var cueAt = null, cueTries = 0, TRACK_LEN = 61.936;
  YS.musicCue = function (ms) { cueAt = performance.now() + ms; cueTries = 0; align(); };
  function align() {
    if (cueAt == null || !playing || audio.paused) return;
    var left = (cueAt - performance.now()) / 1000;   // seconds until the impact
    if (left < 0.15 || cueTries >= 3) { cueAt = null; return; }   // too late to move it now
    var dur = isFinite(audio.duration) && audio.duration > 0 ? audio.duration : TRACK_LEN;
    var lag = ctx ? (ctx.outputLatency || 0) + (ctx.baseLatency || 0) : 0;   // what plays now is heard this much later
    var want = ((dur - left + lag) % dur + dur) % dur, now = audio.currentTime, off = Math.abs(now - want);
    if (Math.min(off, dur - off) < 0.03) return;
    cueTries++;
    try { audio.currentTime = want; } catch (e) { cueAt = null; }
  }
  // a seek that had to wait for the end of the file to download starts late: check again once it plays on
  audio.addEventListener('playing', function () { align(); });
  audio.addEventListener('seeked', function () { setTimeout(align, 60); });
  function stop() {
    playing = false; setUI();
    if (ctx) { ramp(musicGain.gain, 0, 0.4); setTimeout(function () { if (!playing) audio.pause(); }, 450); }
    else audio.pause();
  }
  function remember(on) { want = on; try { localStorage.setItem('ys-sound', on ? 'on' : 'off'); } catch (e) {} }

  /* the entry gate (in the loader) calls this with the visitor's choice */
  YS.soundChoice = function () { return want; };
  YS.enter = function (withSound) {
    remember(!!withSound);
    if (withSound) start(true); else setUI();
  };
  if (window.__ysEnter != null) { YS.enter(window.__ysEnter); window.__ysEnter = null; }

  btns.forEach(function (b) {
    b.addEventListener('click', function () {
      if (playing) { remember(false); stop(); } else { remember(true); start(false); sfx('tick'); }
    });
  });
  /* music volume: the slider beside the sound button */
  var vols = Array.prototype.slice.call(document.querySelectorAll('[data-vol]'));
  var recs = Array.prototype.slice.call(document.querySelectorAll('[data-vol-rec]'));
  function drawVol() {
    vols.forEach(function (el) {
      var r = el.querySelector('input');
      if (r && +r.value !== Math.round(vol * 100)) r.value = Math.round(vol * 100);
      if (r) r.setAttribute('aria-valuetext', vol === 0 ? 'Music muted' : Math.round(vol * 100) + '%');
      el.style.setProperty('--v', (vol * 100).toFixed(1) + '%');
      el.classList.toggle('is-zero', vol === 0);
      el.style.setProperty('--rec-f', String(VOL_REC));
    });
    recs.forEach(function (b) { b.setAttribute('aria-pressed', String(Math.abs(vol - VOL_REC) < 0.015)); });
  }
  // quiet: set the level without starting the music (the entry screen, before anyone has entered)
  YS.musicVolume = function (v, quiet) {
    if (v == null) return vol;
    vol = Math.max(0, Math.min(1, v)); drawVol();
    try { localStorage.setItem('ys-vol', String(vol)); } catch (e) {}
    if (ctx) applyMix(0.15); else audio.volume = Math.min(1, MUSIC_LEVEL * vol / VOL_DEFAULT);
    if (vol > 0 && !playing && !quiet) { remember(true); start(false); }
  };
  vols.forEach(function (el) {
    var r = el.querySelector('input'); if (!r) return;
    r.addEventListener('input', function () { YS.musicVolume(r.value / 100, !!el.closest('.ld-gate')); });
    r.addEventListener('change', function () { sfx('tick'); });
  });
  recs.forEach(function (b) { b.addEventListener('click', function () { YS.musicVolume(VOL_REC, !!b.closest('.ld-gate')); }); });
  drawVol();

  // a returning visitor who left the sound on: start on their first click / tap / key
  function firstGesture(e) {
    if (e && e.target && e.target.closest && e.target.closest('[data-sound], [data-vol], .ld-gate')) return;
    ['pointerdown', 'keydown', 'touchend'].forEach(function (ev) { window.removeEventListener(ev, firstGesture, true); });
    if (want === true && !playing) start(false);
  }
  ['pointerdown', 'keydown', 'touchend'].forEach(function (ev) { window.addEventListener(ev, firstGesture, true); });
  setUI();

  /* ---------- sound effects (synthesised unless FILES has one) ---------- */
  var noise = null;
  function noiseBuf() {
    if (noise) return noise;
    noise = ctx.createBuffer(1, ctx.sampleRate * 1.2, ctx.sampleRate);
    var d = noise.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return noise;
  }
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function tone(type, f, t, a, peak, d, out, f2) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + d);
    env(g, t, a, peak, d); o.connect(g); g.connect(out || sfxGain);
    o.start(t); o.stop(t + a + d + 0.05);
  }
  // every pitched effect is in the theme's key, so effects land as part of the music, not on top of it
  function k(semi) { return KEY_HZ * Math.pow(2, semi / 12); }
  var MAJ = [0, 4, 7, 12, 16, 19, 24];
  var SYNTH = {
    sting: function (t) {                // the logo: a rising music-box sparkle up the major chord
      MAJ.slice(1, 6).concat([24]).forEach(function (s, i) {
        tone('sine', k(s + 12), t + i * 0.065, 0.004, 0.22 - i * 0.025, 1.2);
        tone('sine', k(s + 12) * 4, t + i * 0.065, 0.002, 0.03, 0.25);
      });
      tone('sine', k(-12), t, 0.04, 0.18, 1.4);
    },
    land: function (t) {                 // the landing: a soft warm chord bloom
      [0, 4, 7].forEach(function (s, i) { tone('sine', k(s), t + i * 0.02, 0.05, 0.12, 1.1); });
    },
    whoosh: function (t, o) {            // moving between tiles; o.dir: 1 down, -1 up
      var dir = (o && o.dir) || 1, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noiseBuf(); f.type = 'bandpass'; f.Q.value = 1.4;
      f.frequency.setValueAtTime(dir > 0 ? 500 : 2800, t);
      f.frequency.exponentialRampToValueAtTime(dir > 0 ? 2800 : 500, t + 0.5);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.22); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      var out = g;
      if (ctx.createStereoPanner) { var p = ctx.createStereoPanner(); p.pan.setValueAtTime(-0.5 * dir, t); p.pan.linearRampToValueAtTime(0.5 * dir, t + 0.6); g.connect(p); out = p; }
      s.connect(f); f.connect(g); out.connect(sfxGain); s.start(t); s.stop(t + 0.65);
    },
    tick: function (t) { tone('square', 1800, t, 0.002, 0.06, 0.03); },
    chime: function (t) { [24, 28, 31, 36].forEach(function (s, i) { tone('triangle', k(s), t + i * 0.07, 0.004, 0.16, 0.45); }); },
    hover: function (t) { tone('sine', k(31), t, 0.003, 0.035, 0.05); },          // a soft glint on buttons (fine pointers only)
    pop: function (t) {                  // a bubble: a quick upward blip with a little body
      tone('sine', k(12), t, 0.002, 0.2, 0.09, null, k(24));
      tone('triangle', k(19), t + 0.01, 0.002, 0.06, 0.06);
    },
    open: function (t) {                 // a popup or menu opens: two notes up and a breath of air
      tone('triangle', k(7), t, 0.003, 0.14, 0.16);
      tone('triangle', k(12), t + 0.06, 0.003, 0.14, 0.22);
      air(t, 1800, 5200, 0.25, 0.08);
    },
    close: function (t) {                // ...and closes: the same two notes back down
      tone('triangle', k(12), t, 0.003, 0.12, 0.12);
      tone('triangle', k(7), t + 0.05, 0.003, 0.12, 0.18);
      air(t, 4200, 1400, 0.2, 0.06);
    },
    send: function (t) {                 // the brief is sent: a swish up into a bright major run
      air(t, 600, 6000, 0.45, 0.14);
      [0, 4, 7, 12, 16, 19, 24].forEach(function (s, i) { tone('triangle', k(s + 12), t + 0.18 + i * 0.05, 0.003, 0.13, 0.4); });
      tone('sine', k(-12), t + 0.18, 0.02, 0.16, 0.9);
    },
    oops: function (t) {                 // something to fix: two soft low notes, never a buzzer
      tone('sine', k(7), t, 0.006, 0.12, 0.14);
      tone('sine', k(5), t + 0.11, 0.006, 0.12, 0.22);
    },
    coin: function (t) {                 // a jackpot or bonus: the classic two-step ding
      tone('square', k(31), t, 0.002, 0.05, 0.07);
      tone('square', k(36), t + 0.07, 0.002, 0.05, 0.3);
    }
  };
  function air(t, f1, f2, dur, peak) {   // a short filtered-noise sweep
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf(); f.type = 'bandpass'; f.Q.value = 1.1;
    f.frequency.setValueAtTime(f1, t); f.frequency.exponentialRampToValueAtTime(f2, t + dur);
    env(g, t, dur * 0.4, peak, dur * 0.6);
    s.connect(f); f.connect(g); g.connect(sfxGain); s.start(t); s.stop(t + dur + 0.05);
  }
  function sfx(name, o) {
    if (!playing || !ctx) return;
    var t = ctx.currentTime + 0.01;
    if (buffers[name]) {
      var s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = buffers[name]; g.gain.value = LEVEL[name] == null ? 1 : LEVEL[name];
      s.connect(g); g.connect(sfxGain); s.start(t);
      return;
    }
    if (SYNTH[name]) SYNTH[name](t, o || {});
  }
  YS.sfx = sfx;
  document.addEventListener('ys:sfx', function (e) { var d = e.detail || {}; sfx(typeof d === 'string' ? d : d.name, d); });

  /* ---------- tempo follows the page ---------- */
  document.addEventListener('ys:tile', function (e) {
    var d = e.detail || {};
    var next = SCORE[d.id] || SCORE._default;
    if (d.changed && !d.free) sfx('whoosh', { dir: d.dir });     // only the intro <-> Work cut, not plain scrolling
    if (next !== scene) { scene = next; applyMix(1.2); }
    if (d.changed && ctx && playing && !reduced) {     // the filter dips and opens with the move
      var t = ctx.currentTime;
      filter.frequency.cancelScheduledValues(t);
      filter.frequency.setValueAtTime(filter.frequency.value, t);
      filter.frequency.exponentialRampToValueAtTime(Math.min(scene.cutoff, 900), t + 0.25);
      filter.frequency.exponentialRampToValueAtTime(scene.cutoff, t + 1.1);
    }
  });

  /* the hero meters (and anything else) can read the real level: 0..1 */
  YS.audioLevel = function () {
    if (!playing || !analyser) return 0;
    analyser.getByteFrequencyData(levels);
    var s = 0; for (var i = 2; i < 40; i++) s += levels[i];
    return Math.min(1, s / (38 * 190));
  };

  /* the music waves (waves.js) follow the track itself: they read where the track is right now (minus the
     speakers' delay, so they move with what you hear) and how loud the music is in the mix (fades and ducking),
     and look that moment up in the track's own bass / mid / high / kick map (tools/waves/analyse.py). */
  YS.audioClock = function () {
    if (!playing || audio.paused || !ctx) return null;
    var lag = (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
    return { t: Math.max(0, audio.currentTime - lag), src: MUSIC, gain: musicGain ? musicGain.gain.value : 0 };
  };

  /* ---------- ducking ---------- */
  function duck(id, on) { ducks[id] = !!on; setUI(); applyMix(0.35); }
  var wasOpen = { modal: false, menu: false };
  new MutationObserver(function () {
    var m = root.classList.contains('modal-open'), n = root.classList.contains('menu-open');
    if (m !== wasOpen.modal || n !== wasOpen.menu) sfx((m && !wasOpen.modal) || (n && !wasOpen.menu) ? 'open' : 'close');
    if (m !== wasOpen.modal) duck('modal', m);
    wasOpen.modal = m; wasOpen.menu = n;
  }).observe(root, { attributes: true, attributeFilter: ['class'] });

  /* a soft glint when a mouse finds a button (not on touch, where hover follows the tap) */
  var HOVER = 'a[class*="btn"], button[class*="btn"], .cta, [data-mascot], [data-sound]';
  var lastHover = 0, hoverEl = null;
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.addEventListener('pointerover', function (e) {
      var el = e.target.closest && e.target.closest(HOVER);
      if (!el || el === hoverEl) { if (!el) hoverEl = null; return; }
      hoverEl = el;
      var now = performance.now();
      if (now - lastHover > 90) { lastHover = now; sfx('hover'); }
    }, { passive: true });
  }
  document.addEventListener('ys:media-sound', function (e) { duck('media:' + e.detail.id, e.detail.on); });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && playing) { audio.pause(); audio.dataset.hid = '1'; }
    else if (!document.hidden && audio.dataset.hid) { delete audio.dataset.hid; if (playing) audio.play().catch(function () {}); }
  });
  window.addEventListener('pagehide', function () { try { sessionStorage.setItem('ys-sound-t', String(audio.currentTime || 0)); } catch (e) {} });
})();
