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
  function gpu() {
    try {
      var gl = document.createElement('canvas').getContext('webgl');
      if (!gl) return 'no WebGL';
      var dbg = gl.getExtension('WEBGL_debug_renderer_info');
      return dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : 'WebGL (renderer hidden)';
    } catch (e) { return 'WebGL error: ' + e.message; }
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
          var b = e.target.closest('[data-copy]'), t = dlg.querySelector('pre').textContent;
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
  if (/[?&]debug\b/.test(location.search)) {
    if (root.classList.contains('ready')) open(); else document.addEventListener('ys:ready', open, { once: true });
  }
  window.YS = window.YS || {};
  window.YS.report = report;
})();
