/* TEST ONLY (2026-12-10): try another shape language on the live design. ?shape=cut or ?shape=print (remembered on
   this browser), ?shape=off goes back. Loads in <head> so the page never flashes the old shapes first. */
(function () {
  var SHAPES = { cut: 'Cut', print: 'Print' };
  var d = document.documentElement, q = /[?&]shape=([\w-]+)/.exec(location.search), s = null;
  try { s = localStorage.getItem('ys-shape'); } catch (e) {}
  if (q) { s = q[1] === 'off' ? null : q[1]; try { s ? localStorage.setItem('ys-shape', s) : localStorage.removeItem('ys-shape'); } catch (e) {} }
  if (s && !SHAPES[s]) s = null;
  function sheet(k) {
    if (!k || document.getElementById('shape-' + k)) return;
    var tags = (document.getElementById('shape-fonts') ? '' : '<link rel="stylesheet" id="shape-fonts" href="./fonts-lab.css">') + '<link rel="stylesheet" id="shape-' + k + '" href="./shape-lab-' + k + '.css?v=1">';
    if (document.readyState === 'loading' && !document.body) { document.write(tags); return; }
    var box = document.createElement('div'); box.innerHTML = tags; while (box.firstChild) document.head.appendChild(box.firstChild);
  }
  if (s) { d.setAttribute('data-shape', s); sheet(s); }
  function set(k) {
    sheet(k);
    if (k) d.setAttribute('data-shape', k); else d.removeAttribute('data-shape');
    try { k ? localStorage.setItem('ys-shape', k) : localStorage.removeItem('ys-shape'); } catch (e) {}
    paint();
  }
  var bar;
  function paint() { if (bar) [].forEach.call(bar.children, function (b) { b.setAttribute('aria-pressed', String((b.getAttribute('data-k') || null) === d.getAttribute('data-shape'))); }); }
  function mount() {
    if (!s && !q) return;                       // only for people testing
    bar = document.createElement('div'); bar.className = 'shape-lab';
    [['', 'Now']].concat(Object.keys(SHAPES).map(function (k) { return [k, SHAPES[k]]; })).forEach(function (o) {
      var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-k', o[0]); b.textContent = o[1];
      b.addEventListener('click', function () { set(o[0] || null); }); bar.appendChild(b);
    });
    var st = document.createElement('style');
    st.textContent = '.shape-lab{position:fixed;z-index:9999;left:12px;bottom:12px;display:flex;gap:2px;padding:3px;background:#0a0b0d;box-shadow:0 0 0 1px rgba(255,255,255,.15);font:500 11px/1 ui-monospace,monospace}' +
      '.shape-lab button{all:unset;cursor:pointer;padding:6px 9px;color:#bbb;letter-spacing:.06em;text-transform:uppercase}.shape-lab button[aria-pressed="true"]{background:#f0a53a;color:#111}';
    document.head.appendChild(st); document.body.appendChild(bar); paint();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
