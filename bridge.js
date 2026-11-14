/* The bridge from the videos into the form (see bridge.css). It only reads where the bridge sits and writes
   --a (the stage rising, 0 to 1) and --b (the stage opening onto the form, 0 to 1). The scroll stays the
   browser's own: nothing here holds or moves the page. It wakes only while the bridge is near the screen. */
(function () {
  var br = document.getElementById('bridge');
  if (!br) return;
  var pick = new URLSearchParams(location.search).get('bridge');
  if (pick && /^(wash|iris|cut)$/.test(pick)) br.setAttribute('data-style', pick);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var stage = br.querySelector('.br-stage'), tc = br.querySelector('.br-cut .tc');
  var near = false, raf = 0, la = -1, lb = -1, done = false;
  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function tick() {
    raf = 0;
    var h = stage.offsetHeight || innerHeight, y = -br.getBoundingClientRect().top;
    var a = clamp((y + h) / h), b = clamp(y / h);
    a = Math.round(a * 1000) / 1000; b = Math.round(b * 1000) / 1000;
    if (a === la && b === lb) return;
    la = a; lb = b;
    var s = br.style;
    s.setProperty('--a', a); s.setProperty('--b', b);
    s.setProperty('--r', (0.6 + Math.pow(b, 2.2) * 125).toFixed(2));     // the lens hole, in vmax
    var d = b >= 1;
    if (d !== done) { done = d; br.classList.toggle('done', d); }
    if (tc) { var f = Math.round((a + b) * 12 * 24), fr = f % 24, sec = (f / 24) | 0; tc.textContent = '00:00:' + String(sec).padStart(2, '0') + ':' + String(fr).padStart(2, '0'); }
  }
  function onScroll() { if (near && !raf) raf = requestAnimationFrame(tick); }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { near = es[0].isIntersecting; if (near) onScroll(); }, { rootMargin: '50% 0px' }).observe(br);
  } else near = true;
  tick();
})();
