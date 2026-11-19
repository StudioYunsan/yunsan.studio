/* Yunsan Studio — "Something broken?" (footer button, or open the site with ?debug)
   Shows what this browser is actually running: browser, device, light mode and why, WebGL, sound,
   errors caught on the page. "Copy report" puts it on the clipboard for a tester to paste to us;
   "Reset site" clears everything the site saved in this browser and reloads fresh.
   ?reset in the address does the same reset straight away. */
(function () {
  'use strict';
  var root = document.documentElement;

  function reset() {
    try { Object.keys(localStorage).forEach(function (k) { if (/^ys-/.test(k)) localStorage.removeItem(k); }); } catch (e) {}
    try { sessionStorage.clear(); } catch (e) {}
    var jobs = [];
    if (window.caches && caches.keys) jobs.push(caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }).catch(function () {}));
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) jobs.push(navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); }).catch(function () {}));
    Promise.all(jobs).then(function () { location.replace(location.pathname + '?fresh=' + Date.now() + location.hash); });
  }
  if (/[?&]reset\b/.test(location.search)) { reset(); return; }

  function browser() {
    var ua = navigator.userAgent, b = navigator.brave ? 'Brave' : '';
    var m = ua.match(/(Edg|OPR|SamsungBrowser|Firefox|FxiOS|CriOS|Chrome|Version)\/([\d.]+)/);
    var name = b || (m ? { Edg: 'Edge', OPR: 'Opera', SamsungBrowser: 'Samsung Internet', FxiOS: 'Firefox (iOS)', CriOS: 'Chrome (iOS)', Version: 'Safari' }[m[1]] || m[1] : 'unknown');
    return name + (m ? ' ' + m[2].split('.')[0] : '');
  }
  var gpuName = null;
  function gpu() {
    if (gpuName) return gpuName;
    // (core.js already asked once this visit: creating another WebGL context next to the page's own can stall)
    var known = (window.YS && YS.renderer) || store('ys-renderer', true);
    if (known && known !== 'blocked') return (gpuName = known);
    try {
      var gl = document.createElement('canvas').getContext('webgl');
      if (!gl) return (gpuName = 'no WebGL');
      var dbg = gl.getExtension('WEBGL_debug_renderer_info');
      gpuName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER) || 'WebGL (renderer hidden)');
      var lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();   // let the test context go straight away
      return gpuName;
    } catch (e) { return 'WebGL error: ' + e.message; }
  }

  /* ?debug stays on for the rest of the tab (reloads and other pages too), so a tester who has to reload after a
     freeze can still send a report that covers it */
  var debugOn = /[?&]debug\b/.test(location.search);
  try { if (debugOn) sessionStorage.setItem('ys-debug', '1'); else debugOn = sessionStorage.getItem('ys-debug') === '1'; } catch (e) {}

  /* Diary (debug mode only): slow clicks and key presses, wheel turns the page ignored, and every 2 s a note of where
     the visit is, saved in this tab. After a reload the report shows how the previous visit ended. */
  var diary = { slow: [], ignored: [], beats: [] }, prevVisit = null;
  if (debugOn) {
    try { prevVisit = JSON.parse(sessionStorage.getItem('ys-diary') || 'null'); } catch (e) {}
    try {
      new PerformanceObserver(function (l) {
        l.getEntries().forEach(function (e) {
          if (diary.slow.length < 30) diary.slow.push([Math.round(e.startTime), e.name, Math.round(e.duration), (e.target && (e.target.className || e.target.tagName) || '').toString().slice(0, 30)]);
        });
      }).observe({ type: 'event', durationThreshold: 120, buffered: true });
    } catch (e) {}
    // the wheel turned but the page didn't move for over a second (and nothing was gliding or covering it)
    var wFirst = 0, wY = -1, wLast = 0;
    window.addEventListener('wheel', function (e) {
      var now = performance.now();
      if (Math.abs(scrollY - wY) > 2 || now - wLast > 600) { wFirst = now; wY = scrollY; }
      wLast = now;
      if (now - wFirst > 1200 && diary.ignored.length < 20) {
        diary.ignored.push([Math.round(wFirst), Math.round(now - wFirst), Math.round(scrollY), root.className.replace(/\b(js|intro|tiled|ready)\b\s*/g, '').trim(), e.defaultPrevented ? 'held by the page' : 'not held']);
        wFirst = now;
      }
    }, { passive: true });
    var beat = function () {
      var F = (window.YS && YS.frames) ? YS.frames() : null, sec = window.YS && YS.sections && YS.currentIndex ? YS.sections[YS.currentIndex()] : null;
      diary.beats.push([Math.round(performance.now()), Math.round(scrollY), sec ? sec.id : '', F && F.secs.length ? F.secs[F.secs.length - 1][1] : 0]);
      if (diary.beats.length > 10) diary.beats.shift();
      try { sessionStorage.setItem('ys-diary', JSON.stringify({ at: Date.now(), page: location.pathname, stalls: F ? F.stalls.slice(-10) : [], longs: F ? F.longs.slice(-10) : [], slow: diary.slow.slice(-10), ignored: diary.ignored.slice(-10), beats: diary.beats, state: root.className })); } catch (e) {}
    };
    setInterval(beat, 2000);
    // keep the frame log running on every screen (it normally rests when nothing moves), so a freeze anywhere is caught
    if (window.YS && YS.loop) YS.loop(function () {});
    window.addEventListener('pagehide', beat);
  }
  function diaryText() {
    var out = '';
    if (diary.slow.length) out += '\n  slow clicks/keys (>0.12 s): ' + diary.slow.slice(-10).map(function (x) { return (x[0] / 1000).toFixed(1) + 's ' + x[1] + ' ' + x[2] + 'ms on ' + x[3]; }).join(', ');
    if (diary.ignored.length) out += '\n  wheel turned but page didn\u2019t move: ' + diary.ignored.map(function (x) { return (x[0] / 1000).toFixed(1) + 's for ' + (x[1] / 1000).toFixed(1) + 's at y=' + x[2] + ' [' + x[3] + '] ' + x[4]; }).join(', ');
    return out;
  }
  function prevText() {
    var p = prevVisit;
    if (!p || !p.beats || !p.beats.length) return '';
    var last = p.beats[p.beats.length - 1];
    var out = '\nBefore the last reload (' + Math.round((Date.now() - p.at) / 1000) + ' s ago, ' + p.page + '): last seen at ' + (last[0] / 1000).toFixed(1) + 's, y=' + last[1] + ' on ' + (last[2] || '?') + ', ' + last[3] + ' fps';
    out += '\n  fps every 2 s: ' + p.beats.map(function (b) { return b[3]; }).join(' ');
    if (p.stalls && p.stalls.length) out += '\n  freezes: ' + p.stalls.map(function (x) { return (x[0] / 1000).toFixed(1) + 's ' + x[1] + 'ms (' + x[2] + ')'; }).join(', ');
    if (p.longs && p.longs.length) out += '\n  long script runs: ' + p.longs.map(function (x) { return (x[0] / 1000).toFixed(1) + 's ' + x[1] + 'ms'; }).join(', ');
    if (p.slow && p.slow.length) out += '\n  slow clicks/keys: ' + p.slow.map(function (x) { return (x[0] / 1000).toFixed(1) + 's ' + x[1] + ' ' + x[2] + 'ms'; }).join(', ');
    if (p.ignored && p.ignored.length) out += '\n  wheel ignored: ' + p.ignored.map(function (x) { return (x[0] / 1000).toFixed(1) + 's for ' + (x[1] / 1000).toFixed(1) + 's [' + x[3] + ']'; }).join(', ');
    out += '\n  page state: ' + p.state;
    return out;
  }

  /* Frame log: kept by core.js's shared frame loop from the start of the visit (fps for each second while anything
     moves, every freeze longer than 0.25 s and what was on screen then, long script runs in Chrome/Edge) */
  var t0 = (window.YS && YS.frames) ? YS.frames().t0 : performance.now();
  function frameLog() {
    if (!window.YS || !YS.frames) return 'not available';
    var F = YS.frames(), secs = F.secs, stalls = F.stalls, longs = F.longs;
    var done = secs.filter(function (x) { return x[0] > 0; }).map(function (x) { return x[1]; });
    if (!done.length) return 'not enough frames yet';
    var sorted = done.slice().sort(function (a, b) { return a - b; });
    var out = 'median ' + sorted[Math.floor(sorted.length / 2)] + ' fps, slowest second ' + sorted[0] + ' fps, best ' + sorted[sorted.length - 1] + ' fps';
    out += '\n  per second: ' + secs.slice(-60).map(function (x) { return x[1]; }).join(' ');
    out += '\n  freezes (>0.25 s): ' + (stalls.length ? stalls.map(function (x) { return (x[0] / 1000).toFixed(1) + 's ' + x[1] + 'ms (' + x[2] + ')'; }).join(', ') : 'none');
    if (longs.length) out += '\n  long script runs: ' + longs.slice(-12).map(function (x) { return (x[0] / 1000).toFixed(1) + 's ' + x[1] + 'ms'; }).join(', ');
    return out + diaryText();
  }
  function videos() {
    var v = Array.prototype.filter.call(document.querySelectorAll('video'), function (x) { return x.currentSrc; });
    return v.length ? v.map(function (x) { return x.currentSrc.split('/').pop().split('?')[0] + (x.paused ? ' paused' : ' playing'); }).join(', ') : 'none loaded';
  }
  function store(k, s) { try { return (s ? sessionStorage : localStorage).getItem(k); } catch (e) { return 'blocked'; } }
  function music() {
    var e = performance.getEntriesByType ? performance.getEntriesByType('resource').filter(function (r) { return /music\.mp3/.test(r.name); }).pop() : null;
    return e ? 'loaded ' + Math.round((e.encodedBodySize || e.transferSize || 0) / 1024) + ' KB' : 'not loaded yet';
  }
  function report() {
    var n = navigator;
    var rows = [
      ['Page', location.href],
      ['Time', new Date().toISOString()],
      ['Browser', browser()],
      ['User agent', n.userAgent],
      ['Screen', screen.width + '×' + screen.height + ' @' + (window.devicePixelRatio || 1) + 'x, window ' + innerWidth + '×' + innerHeight],
      ['Device', (n.deviceMemory ? n.deviceMemory + ' GB, ' : '') + (n.hardwareConcurrency || '?') + ' cores, ' + (matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse')],
      ['Graphics', gpu()],
      ['Drawing', (window.YS && YS.soft) ? 'WITHOUT the graphics card (hardware acceleration off?): lighter version' : 'graphics card'],
      ['Calm mode', (window.YS && YS.calm) ? 'on (' + (YS.reduced ? 'reduced motion' : 'data saver') + ')' : 'off'],
      ['Look', (root.getAttribute('data-theme') || 'dark') + (matchMedia('(prefers-reduced-motion: reduce)').matches ? ', reduced motion' : '')],
      ['3D mascot', document.querySelector('.cat-gl') ? 'WebGL model' : 'drawn version'],
      ['Sound', (store('ys-sound') || 'not chosen') + ', music ' + music()],
      ['Page state', root.className],
      ['Time on page', ((performance.now() - t0) / 1000).toFixed(1) + ' s'],
      ['Frames', frameLog()],
      ['Videos', videos()],
      ['Errors', (window.YS_ERR || []).length ? '' : 'none']
    ];
    var text = rows.map(function (r) { return r[0] + ': ' + r[1]; }).join('\n');
    (window.YS_ERR || []).forEach(function (e) { text += '\n  ' + (e.t / 1000).toFixed(1) + 's ' + e.m + (e.at ? ' (' + e.at + ')' : ''); });
    text += prevText();
    return text;
  }

  var dlg = null;
  function open() {
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.className = 'ys-report';
      dlg.setAttribute('aria-label', 'Something broken?');
      dlg.innerHTML =
        '<h2>Something broken?</h2>' +
        '<p>Copy this and send it to us with a line on what went wrong. It says which browser and device you’re on and any errors the page hit. Nothing personal is in it. Best taken right after the problem; if you had to reload, it still covers the visit before.</p>' +
        '<pre tabindex="0"></pre>' +
        '<div class="ysr-acts"><button type="button" data-copy>Copy report</button><button type="button" data-reset>Reset site in this browser</button><button type="button" data-close>Close</button></div>' +
        '<p class="ysr-note">Reset clears what the site saved here (sound, look, light mode) and reloads the newest version.</p>';
      document.body.appendChild(dlg);
      dlg.addEventListener('click', function (e) {
        if (e.target === dlg || e.target.closest('[data-close]')) dlg.close();
        else if (e.target.closest('[data-reset]')) reset();
        else if (e.target.closest('[data-copy]')) {
          var b = e.target.closest('[data-copy]'), t = report();
          dlg.querySelector('pre').textContent = t;
          var ok = function () { b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy report'; }, 1600); };
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, function () { select(); });
          else select();
        }
      });
    }
    function select() { var r = document.createRange(); r.selectNodeContents(dlg.querySelector('pre')); var s = getSelection(); s.removeAllRanges(); s.addRange(r); }
    dlg.querySelector('pre').textContent = report();
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
  }
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-report]')) { e.preventDefault(); open(); } });
  /* ?debug: a small "Report" button stays in the corner while the tester uses the site, so the report can be taken
     right when something goes wrong (it used to open at once, before the opener and the first screen had even run) */
  if (debugOn) {
    var pill = function () {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'ys-report-pill mono'; b.setAttribute('data-report', '');
      b.textContent = 'Something wrong? Report';
      document.body.appendChild(b);
    };
    if (document.body) pill(); else document.addEventListener('DOMContentLoaded', pill);
  }
  window.YS = window.YS || {};
  window.YS.report = report;
})();
