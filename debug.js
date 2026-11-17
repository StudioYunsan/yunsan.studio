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
    try {
      var gl = document.createElement('canvas').getContext('webgl');
      if (!gl) return (gpuName = 'no WebGL');
      var dbg = gl.getExtension('WEBGL_debug_renderer_info');
      gpuName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER) || 'WebGL (renderer hidden)');
      var lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();   // let the test context go straight away
      return gpuName;
    } catch (e) { return 'WebGL error: ' + e.message; }
  }

  /* Frame log: how smoothly this browser is actually drawing the page, kept from the start of the visit so the report
     shows what happened before the tester pressed the button. Frames per second for each second (last 2 minutes),
     every freeze longer than 0.25 s while the tab was showing, and long script runs (Chrome/Edge only). One tiny
     callback per frame; it costs nothing measurable. */
  var t0 = performance.now(), secs = [], cur = 0, curSec = 0, lastF = 0, stalls = [], longs = [], hiddenAt = -1;
  function fr(now) {
    var s = Math.floor((now - t0) / 1000);
    if (s !== curSec) { secs.push([curSec, cur]); if (secs.length > 120) secs.shift(); curSec = s; cur = 0; }
    cur++;
    if (lastF && now - lastF > 250 && hiddenAt < 0 && stalls.length < 40) stalls.push([Math.round(lastF - t0), Math.round(now - lastF), stateNow()]);
    lastF = now;
    requestAnimationFrame(fr);
  }
  requestAnimationFrame(fr);
  document.addEventListener('visibilitychange', function () { if (document.hidden) hiddenAt = performance.now(); else { hiddenAt = -1; lastF = 0; } });
  try { new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { if (longs.length < 40) longs.push([Math.round(e.startTime - t0), Math.round(e.duration)]); }); }).observe({ type: 'longtask', buffered: true }); } catch (e) {}
  function stateNow() {
    var c = root.classList;
    return c.contains('loading') ? 'loading' : (window.YS && YS.openerBusy) ? 'opener' : (window.YS && YS.gliding) ? 'cut' : 'page';
  }
  function frameLog() {
    var done = secs.filter(function (x) { return x[0] > 0; }).map(function (x) { return x[1]; });
    if (!done.length) return 'not enough frames yet';
    var sorted = done.slice().sort(function (a, b) { return a - b; });
    var out = 'median ' + sorted[Math.floor(sorted.length / 2)] + ' fps, slowest second ' + sorted[0] + ' fps, best ' + sorted[sorted.length - 1] + ' fps';
    out += '\n  per second: ' + secs.slice(-60).map(function (x) { return x[1]; }).join(' ');
    out += '\n  freezes (>0.25 s): ' + (stalls.length ? stalls.map(function (x) { return (x[0] / 1000).toFixed(1) + 's ' + x[1] + 'ms (' + x[2] + ')'; }).join(', ') : 'none');
    if (longs.length) out += '\n  long script runs: ' + longs.slice(-12).map(function (x) { return (x[0] / 1000).toFixed(1) + 's ' + x[1] + 'ms'; }).join(', ');
    return out;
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
    var n = navigator, lite = root.classList.contains('lite');
    var rows = [
      ['Page', location.href],
      ['Time', new Date().toISOString()],
      ['Browser', browser()],
      ['User agent', n.userAgent],
      ['Screen', screen.width + '×' + screen.height + ' @' + (window.devicePixelRatio || 1) + 'x, window ' + innerWidth + '×' + innerHeight],
      ['Device', (n.deviceMemory ? n.deviceMemory + ' GB, ' : '') + (n.hardwareConcurrency || '?') + ' cores, ' + (matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse')],
      ['Graphics', gpu()],
      ['Light mode', lite ? 'on (' + (store('ys-lite-why', true) || 'earlier in this tab') + ')' : 'off'],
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
        '<p>Copy this and send it to us with a line on what went wrong. It says which browser and device you’re on and any errors the page hit. Nothing personal is in it.</p>' +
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
  if (/[?&]debug\b/.test(location.search)) {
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
