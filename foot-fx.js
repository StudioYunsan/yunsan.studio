/* footer payoff options (preview builder): ?fx=scrub | strip | iris rebuilds the end card for that option */
(function () {
  var fx = (location.search.match(/fx=(\w+)/) || [])[1];
  var foot = document.querySelector('.site-footer-fin'), fin = foot && foot.querySelector('.fin');
  if (!fx || !fin) return;
  foot.setAttribute('data-fx', fx);
  var tc = fin.querySelector('.fin-tc'), by = fin.querySelector('.fin-by'), title = fin.querySelector('.fin-title'), cta = fin.querySelector('.fin-cta');
  function el(html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }
  function pin(inner) { var p = el('<div class="fx-pin"><div class="fx-stick"></div></div>'); inner.forEach(function (n) { p.firstChild.appendChild(n); }); return p; }
  if (fx === 'scrub') {
    var mon = el('<div class="fx-mon" aria-hidden="true"><div class="fx-scr"><i class="fx-frames"></i><div class="fx-end"><p>Your video, <em>next.</em></p></div></div>' +
      '<div class="fx-bar"><span class="fx-tcode"></span><i class="fx-track"><b></b></i><span>Yunsan_showreel.mov</span></div></div>');
    fin.insertBefore(pin([tc, by, mon]), cta);
  } else if (fx === 'iris') {
    var iris = el('<div class="fx-iris" aria-hidden="true"><i class="fx-shot" style="--y:84.6%"></i><i class="fx-cat"></i></div>');
    var line = el('<p class="fx-wrap" aria-hidden="true">Your video, <em>next.</em></p>');
    fin.insertBefore(pin([tc, iris, line, by]), cta);
  } else if (fx === 'strip') {
    function strip(cls, from) {
      var s = '<div class="fx-strip ' + cls + '" aria-hidden="true"><div class="fx-row">';
      for (var i = 0; i < 16; i++) { var k = (from + i * 5) % 40; s += '<i style="--y:' + (k / 39 * 100).toFixed(3) + '%"></i>'; }
      return el(s + '</div></div>');
    }
    fin.insertBefore(strip('s1', 0), title);
    fin.insertBefore(strip('s2', 2), cta);
  }
})();
