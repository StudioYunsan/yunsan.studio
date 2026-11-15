/* The bridge from the videos into the form (see bridge.css). The scroll stays the browser's own: nothing here
   holds or moves the page. It reads where the bridge sits and writes --p (the playhead), --k (the razor line)
   and --s (the halves sliding apart), each 0 to 1.
   - It starts only once the stage fills the screen: rising into view it shows the timeline at its first frame,
     then the playhead, the cut and the split follow the scroll while the form slides in underneath.
   - It follows the scroll smoothly but never faster than about 1.3 s for the whole thing, so a fast flick
     still shows the cut instead of skipping it.
   - A quick warm flash marks the moment the stage lands.
   - It plays once: when it has opened onto the form (or the visitor is already past it), it folds away, and
     scrolling back up goes straight from the form to the videos. It wakes only while near the screen. */
(function () {
  var br = document.getElementById('bridge');
  if (!br) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var stage = br.querySelector('.br-stage'), tc = br.querySelector('.tc'), form = document.getElementById('contact');
  var near = false, raf = 0, last = '', shown = 0, target = 0, t0 = 0, played = false, gone = false, idle = 0, lastTop = null, up = false, flashed = false;
  var FULL = 1300;        // ms: the quickest the whole cut may play
  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function r3(x) { return Math.round(x * 1000) / 1000; }
  function measure() {
    var h = stage.offsetHeight || innerHeight, top = br.getBoundingClientRect().top, hold = Math.max(1, br.offsetHeight - h);
    if (lastTop !== null && Math.abs(top - lastTop) > 0.5) up = top > lastTop;
    lastTop = top;
    // b: how far the form has slid in under the held stage (0 when the stage first fills the screen, 1 when the form is in place)
    var b = clamp(-top / hold);
    target = clamp(b / 0.85);           // done a little before the form settles, so the stage never scrolls away half-cut
    return { b: b, onScreen: top < h && top > -(hold + h), landed: top <= 0 };
  }
  function paint(q) {
    var p = r3(clamp(q / 0.45)), k = r3(clamp((q - 0.45) / 0.1)), s = r3(clamp((q - 0.55) / 0.45));
    var key = p + ' ' + k + ' ' + s;
    if (key === last) return;
    last = key;
    var st = br.style;
    st.setProperty('--p', p); st.setProperty('--k', k); st.setProperty('--s', s);
    br.classList.toggle('done', s >= 0.99);
    if (tc) { var f = Math.round(p * 14 * 24), fr = f % 24, sec = (f / 24) | 0; tc.textContent = '00:00:' + String(sec).padStart(2, '0') + ':' + String(fr).padStart(2, '0'); }
  }
  // fold the bridge away once it has played, keeping the form exactly where it is on screen
  function fold() {
    if (gone) return;
    gone = true;
    var before = form ? form.getBoundingClientRect().top : 0;
    br.classList.add('gone');
    if (form) { var after = form.getBoundingClientRect().top; if (Math.abs(after - before) > 1) window.scrollBy(0, after - before); }
    if (window.YS && YS.relayout) YS.relayout();
    removeEventListener('scroll', onScroll);
    removeEventListener('resize', onScroll);
  }
  function frame(now) {
    raf = 0;
    if (gone) return;
    var m = measure();
    // off screen, our own glide to a link (the intro cut already covers that), or coming back up from the form:
    // nothing to catch up on, it counts as seen
    if (!m.onScreen || (window.YS && YS.gliding) || (up && m.b >= 1)) { shown = target; t0 = 0; }
    else {
      var dt = t0 ? Math.min(64, now - t0) : 16, step = dt / FULL;
      if (m.b >= 1 && !up) step *= 3;                  // the stage is already leaving: finish the cut quickly instead of trailing it off screen
      shown += Math.max(-step, Math.min(step, target - shown));
      t0 = now;
    }
    // a quick flash the first time the stage lands, on the way down, just before the cut runs
    if (!flashed && m.onScreen && m.landed && !up && shown < 0.2 && !(window.YS && YS.gliding)) { flashed = true; br.classList.add('flash'); }
    paint(shown);
    if (shown >= 1) played = true;
    if (played && m.b >= 1) { clearTimeout(idle); idle = setTimeout(fold, 180); return; }
    if (Math.abs(target - shown) > 0.001) raf = requestAnimationFrame(frame);
    else t0 = 0;
  }
  function onScroll() {
    if (gone || !near) return;
    clearTimeout(idle);
    if (!raf) raf = requestAnimationFrame(frame);
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { near = es[0].isIntersecting; if (near) onScroll(); }, { rootMargin: '50% 0px' }).observe(br);
  } else near = true;
  // opened straight onto the form or further down (a #contact link, a reload): it has nothing left to show
  var m0 = measure();
  if (m0.b >= 1) { played = true; shown = 1; paint(1); fold(); } else { shown = target; paint(shown); }
})();
