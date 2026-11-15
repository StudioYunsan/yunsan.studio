/* The bridge from the videos into the form (see bridge.css). It only reads where the bridge sits and writes
   --p (the playhead), --k (the razor line) and --s (the halves sliding apart), each 0 to 1. The scroll stays the
   browser's own: nothing here holds or moves the page. It wakes only while the bridge is near the screen. */
(function () {
  var br = document.getElementById('bridge');
  if (!br) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var stage = br.querySelector('.br-stage'), tc = br.querySelector('.tc');
  var near = false, raf = 0, last = '', done = false;
  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function r3(x) { return Math.round(x * 1000) / 1000; }
  function tick() {
    raf = 0;
    var h = stage.offsetHeight || innerHeight, y = -br.getBoundingClientRect().top;
    // a: the stage rising into view (0 to 1); b: the form sliding in underneath while the stage holds (0 to 1)
    var a = clamp((y + h) / h), b = clamp(y / h);
    var p = r3(clamp((a - 0.45 + b) / 0.9)),      // the playhead runs while the timeline is on screen, ending a third into the hold
        k = r3(clamp((b - 0.36) / 0.1)),          // then the razor line cuts across
        s = r3(clamp((b - 0.48) / 0.52));         // and the halves slide apart onto the form
    var key = p + ' ' + k + ' ' + s;
    if (key === last) return;
    last = key;
    var st = br.style;
    st.setProperty('--p', p); st.setProperty('--k', k); st.setProperty('--s', s);
    var d = s >= 0.99;
    if (d !== done) { done = d; br.classList.toggle('done', d); }
    if (tc) { var f = Math.round(p * 14 * 24), fr = f % 24, sec = (f / 24) | 0; tc.textContent = '00:00:' + String(sec).padStart(2, '0') + ':' + String(fr).padStart(2, '0'); }
  }
  function onScroll() { if (near && !raf) raf = requestAnimationFrame(tick); }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { near = es[0].isIntersecting; if (near) onScroll(); }, { rootMargin: '50% 0px' }).observe(br);
  } else near = true;
  tick();
})();
