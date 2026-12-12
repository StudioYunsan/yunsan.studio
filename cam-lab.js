/* CAMERA TEST (draft, test only): the first screen dressed as a real camera's screen.
   ?cam=monitor  a cinema monitor: black status bars top and bottom, labelled fields, white frame lines, true-colour (709) footage
   ?cam=evf      a camera's own viewfinder: white readouts straight on the picture, exposure scale, warm film-LUT footage
   ?cam=off      the live look. The pick is remembered on this browser; a small switch sits bottom left.
   Runs right after the viewfinder's markup (before main.js), so main.js finds #rec-time, #timecode, #histo and the meters. */
(function () {
  var KEY = 'ys-cam', q = (location.search.match(/[?&]cam=(\w+)/) || [])[1], mode;
  try { if (q) { if (q === 'off') localStorage.removeItem(KEY); else localStorage.setItem(KEY, q); } mode = localStorage.getItem(KEY); } catch (e) { mode = q; }
  if (mode !== 'monitor' && mode !== 'evf') mode = null;
  var d = document.documentElement, hud = document.querySelector('.hero-hud');

  var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = './cam-lab.css?v=1'; document.head.appendChild(css);

  if (mode && hud) {
    d.setAttribute('data-cam', mode);
    var f = function (label, val, cls) { return '<span class="cf' + (cls ? ' ' + cls : '') + '"><small>' + label + '</small><b>' + val + '</b></span>'; };
    if (mode === 'monitor') {
      hud.innerHTML =
        '<div class="cm-bar cm-top">' +
          '<span class="cf cm-rec"><small>REC</small><b><i class="rec-dot"></i><span id="rec-time">00:00:00</span></b></span>' +
          f('FPS', '24.00') + f('ISO', '800') + f('SHUTTER', '180.0°') + f('IRIS', 'T2.8') + f('WB', '5600K', 'w1') + f('ND', '0.6', 'w1') +
          '<span class="cm-gap"></span>' +
          f('FORMAT', '6K 17:9', 'w2') + f('CODEC', 'RAW HQ', 'w2') + f('MEDIA', '82%', 'w1') +
          '<span class="cf cm-batt"><small>BATT</small><b><span class="batt"><i></i></span>14.8V</b></span>' +
        '</div>' +
        '<i class="fl"></i><i class="fl"></i><i class="fl"></i><i class="fl"></i><b class="cross"></b>' +
        '<div class="cm-bar cm-bot">' +
          '<span class="cf"><small>TC</small><b id="timecode">00:00:00:00</b></span>' +
          f('CLIP', 'A001_C014', 'w1') + f('LUT', 'REC 709', 'w2') +
          '<span class="cm-gap"></span>' +
          '<span class="cf cm-hist w1"><small>HIST</small><b><span class="histo" id="histo"></span></b></span>' +
          '<span class="cf cm-aud"><small>CH 1 · 2</small><b class="cm-m"><i><i id="meter-l"></i></i><i><i id="meter-r"></i></i></b></span>' +
          f('PROJECT', 'SHOWREEL', 'w2') +
        '</div>';
    } else {
      hud.innerHTML =
        '<i class="fl"></i><i class="fl"></i><i class="fl"></i><i class="fl"></i>' +
        '<div class="ev-row ev-top">' +
          '<span class="ev-rec"><i class="rec-dot"></i>REC</span><span class="ev-t" id="rec-time">00:00:00</span>' +
          '<span class="ev-box">M</span><span class="ev-w">4K · 24p · 10-bit 4:2:2</span>' +
          '<span class="ev-gap"></span>' +
          '<span class="ev-w ev-card"><b>1</b>1h 12m</span>' +
          '<span class="ev-batt"><span class="batt"><i></i></span>82%</span>' +
        '</div>' +
        '<div class="ev-aud"><span>CH1</span><span>CH2</span><b class="cm-m"><i><i id="meter-l"></i></i><i><i id="meter-r"></i></i></b></div>' +
        '<div class="ev-hist"><span class="histo" id="histo"></span></div>' +
        '<div class="ev-row ev-bot">' +
          '<span class="ev-big">1/48</span><span class="ev-big">F2.8</span>' +
          '<span class="ev-scale" aria-hidden="true"><span class="ev-ticks"></span><span class="ev-nums"><b>-3</b><b>2</b><b>1</b><b>0</b><b>1</b><b>2</b><b>+3</b></span><i class="ev-caret"></i></span>' +
          '<span class="ev-big">ISO 800</span><span class="ev-w">WB 5600K</span>' +
          '<span class="ev-gap"></span><span class="ev-tc">TC <b id="timecode">00:00:00:00</b></span>' +
        '</div>';
    }
    // the background: the same city footage, graded like a camera's picture instead of tinted amber
    var v = document.querySelector('.hero-media video');
    var swap = function () {
      if (!v || d.getAttribute('data-theme') === 'corporate') return;
      var n = mode === 'monitor' ? '709' : 'film', s = v.querySelector('source');
      v.poster = './assets/cam/hero-' + n + '-poster.webp';
      if (s && s.src.indexOf('/cam/') < 0) { s.src = './assets/cam/hero-' + n + '.mp4'; v.load(); }
    };
    swap();
    if (window.MutationObserver) new MutationObserver(function () { setTimeout(swap, 0); }).observe(d, { attributes: true, attributeFilter: ['data-theme'] });
  }

  // the test switch, bottom left
  var sw = document.createElement('div'); sw.className = 'cam-switch mono';
  [['off', 'Now'], ['monitor', 'Monitor'], ['evf', 'Viewfinder']].forEach(function (o) {
    var a = document.createElement('a'); a.href = '?cam=' + o[0]; a.textContent = o[1];
    if ((mode || 'off') === o[0]) a.className = 'on';
    sw.appendChild(a);
  });
  var add = function () { document.body.appendChild(sw); };
  if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
})();
