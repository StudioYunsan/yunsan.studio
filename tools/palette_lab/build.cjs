/* Palette lab (2026-12-09): builds palette-lab.css, a test-only sheet that re-grades the whole site into another palette.
   It reads every stylesheet the site loads, finds each rule that uses a warm colour (the amber family, the browns, the
   cream neutrals) and writes the same rule again under :root[data-palette="name"] with the colour moved to the new
   palette: hue swapped, chroma muted, lightness kept. Reds (REC dots), greens (live dots) and the socials' brand
   colours are left alone. Nothing changes unless html carries data-palette (palette-lab.js sets it from ?palette=).
   Run: NODE_PATH=<dir with postcss> node tools/palette_lab/build.cjs */
const fs = require('fs'), path = require('path'), postcss = require('postcss');
const ROOT = path.resolve(__dirname, '../..');
const SHEETS = ['styles.css', 'perf.css', 'look.css', 'bridge.css', 'shorts.css', 'blog.css', 're-edit.css'];
const P = require('./palettes.cjs');

// ---- colour maths (sRGB <-> OKLCH) ----
const toLin = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGam = c => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
function rgb2oklch([r, g, b]) {
  r = toLin(r / 255); g = toLin(g / 255); b = toLin(b / 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  let h = Math.atan2(B, A) * 180 / Math.PI; if (h < 0) h += 360;
  return [L, Math.hypot(A, B), h];
}
function oklch2rgb([L, C, h]) {
  for (let i = 0; i < 30; i++) {          // pull chroma in until it fits sRGB
    const A = C * Math.cos(h * Math.PI / 180), B = C * Math.sin(h * Math.PI / 180);
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.2914855480 * B) ** 3;
    const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
    if (rgb.every(v => v >= -0.0005 && v <= 1.0005) || C < 0.001) return rgb.map(v => Math.round(Math.min(1, Math.max(0, toGam(Math.min(1, Math.max(0, v))))) * 255));
    C *= 0.93;
  }
}
const hex = ([r, g, b]) => '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');

// ---- what moves where ----
function regrade(rgb, pal) {
  const [L, C, h] = rgb2oklch(rgb);
  if (C < 0.02) {                                    // greys, graphite, cream: all take the palette's neutral tint
    if (L < 0.06 || L > 0.985) return null;
    return oklch2rgb([L, Math.min(pal.neutral.c * (L > 0.9 ? 0.9 : 1), Math.max(C, pal.neutral.c * 0.6)), pal.neutral.h]);
  }
  if (h < 38 || h > 110) return null;                 // reds, greens, blues, pinks: signals and brand colours stay
  if (C < 0.045) return oklch2rgb([L, Math.min(C, pal.neutral.c * 1.6), pal.neutral.h]);   // browns, creams, warm papers
  const a = pal.accent;                               // the amber / orange family
  const dl = (L - 0.79);                              // how far this one sits from the brand amber
  return oklch2rgb([Math.min(0.98, Math.max(0.05, a.l + dl * a.lk)), Math.min(a.cmax, C * a.ck), a.h + (h - 70) * 0.25]);
}
const RE = /#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b|rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+%?)\s*)?\)/g;
function swapAll(value, pal) {
  let changed = false;
  const out = value.replace(RE, (m, hx, r, g, b, a) => {
    let rgb, alpha = null;
    if (hx) {
      let h = hx.length === 3 ? hx.split('').map(c => c + c).join('') : hx;
      rgb = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); if (h.length === 8) alpha = (parseInt(h.slice(6, 8), 16) / 255).toFixed(3);
    } else { rgb = [+r, +g, +b]; alpha = a ?? null; }
    const n = regrade(rgb, pal); if (!n) return m;
    changed = true;
    return alpha == null ? hex(n) : `rgba(${n.join(', ')}, ${alpha})`;
  });
  return changed ? out : null;
}
const COLOURISH = /^(--|color$|background|border|box-shadow|text-shadow|fill$|stroke$|outline|caret-color|accent-color|-webkit-text-stroke|text-decoration-color|text-emphasis-color|column-rule-color)/;
const TOUCHED = { has: () => true };
const SKIP = /instagram|youtube|discord|linkedin|k-x\b|github|tiktok|\.soc\b|\.socials|\.hs\b|\.rail|paypal|wise|crypto|upi|card-brand/i;
function scope(sel, name) {
  return sel.split(',').map(s => {
    s = s.trim(); const tag = `[data-palette="${name}"]`;
    let m = s.match(/^(:root|html)((?:\[[^\]]*\]|\.[\w-]+|:not\([^)]*\))*)(.*)$/);
    if (m) return `:root${tag}${m[1] === 'html' ? '' : ''}${m[2]}${m[3]}`;
    return `:root${tag} ${s}`;
  }).join(', ');
}

const HEAD = `/* GENERATED by tools/palette_lab/build.cjs: a test palette, only active with html[data-palette]. Do not edit by hand. */\n`;
let out = '';
for (const [name, pal] of Object.entries(P)) {
  out = HEAD + `\n/* ===== ${name}: ${pal.label} ===== */\n`;
  const sheets = SHEETS.map(f => [f, fs.readFileSync(path.join(ROOT, f), 'utf8')]);
  sheets.push(['index.html <style>', (fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').match(/<style>([\s\S]*?)<\/style>/) || [, ''])[1]]);
  for (const [, css] of sheets) {
    const root = postcss.parse(css);
    const res = postcss.root();
    root.walkRules(rule => {
      if (rule.parent && rule.parent.type === 'atrule' && /keyframes/.test(rule.parent.name)) return;
      if (SKIP.test(rule.selector)) return;
      const decls = [];
      // every colour declaration is copied (moved or not), so the cascade between rules stays as it was: all of them
      // gain the same specificity, and a later 'background: transparent' still beats an earlier amber fill
      let moved = false;
      rule.each(d => {
        if (d.type !== 'decl' || !COLOURISH.test(d.prop)) return;
        const v = swapAll(d.value, pal); if (v) moved = true;
        decls.push(postcss.decl({ prop: d.prop, value: v || d.value, important: d.important }));
      });
      if (!decls.length || !TOUCHED.has(rule)) return;
      const nr = postcss.rule({ selector: scope(rule.selector.replace(/:where\(([^()]*)\)/g, '$1'), name) }); decls.forEach(d => nr.append(d));
      // keep @media / @supports wrappers
      let node = nr, p = rule.parent;
      while (p && p.type === 'atrule') { const at = postcss.atRule({ name: p.name, params: p.params }); at.append(node); node = at; p = p.parent; }
      res.append(node);
    });
    out += res.toString() + '\n';
  }
  out += `:root[data-palette="${name}"] .logo-mark, :root[data-palette="${name}"] .ld-cat { fill: ${hex(regrade([240, 165, 58], pal))}; }\n`;
  out += pal.tokens.trim() + '\n';   // last, so they beat the copied :root tokens
  out += (pal.extra || '').trim() + '\n';
  fs.writeFileSync(path.join(ROOT, `palette-lab-${name}.css`), out);
  console.log(`palette-lab-${name}.css`, (out.length / 1024).toFixed(0) + ' KB');
}
out = HEAD;
out += `\n/* the test switcher: a few dots, bottom left, only while testing */
.pal-lab { position: fixed; z-index: 9999; left: 14px; bottom: 14px; display: flex; gap: 6px; padding: 6px; border-radius: 999px; background: rgba(10, 11, 13, .82); box-shadow: 0 0 0 1px rgba(255, 255, 255, .12); }
:root .pal-lab.pal-lab button, :root[data-palette] .pal-lab.pal-lab button { width: 18px; height: 18px; padding: 0; border: 0; border-radius: 50%; background: var(--d); cursor: pointer; box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .3); }
:root .pal-lab.pal-lab button[aria-pressed="true"], :root[data-palette] .pal-lab.pal-lab button[aria-pressed="true"] { box-shadow: 0 0 0 2px rgba(10, 11, 13, .9), 0 0 0 4px #fff; }
`;
fs.writeFileSync(path.join(ROOT, 'palette-lab.css'), out);
// handy for the bakes and the JS colours
for (const [name, pal] of Object.entries(P)) {
  const X = c => { const n = regrade(c, pal); return n ? hex(n) : 'same'; };
  console.log(name, 'amber', X([240, 165, 58]), 'corp-amber', X([227, 154, 51]), 'amber-ink', X([162, 87, 10]), 'brown', X([28, 20, 13]), 'graphite', X([14, 15, 17]), 'paper', X([247, 246, 243]), 'cream', X([236, 231, 223]), 'orange', X([255, 138, 61]));
}

// ---- palette-lab.js: picks the palette (?palette=name, remembered; ?palette=off clears), feeds the canvas waves, and
// shows a small dot switcher in the corner while a test palette is on ----
const WAVES = {
  dark: [['#f5b94e', '#ffd47a'], ['#f0a53a', '#ffbd52'], ['#e0703a', '#ff8d4f']],
  corporate: [['#c47a12', '#a2570a'], ['#a2570a', '#7f4206'], ['#b4521f', '#8a3a12']]
};
const data = {};
for (const [name, pal] of Object.entries(P)) {
  const X = c => { const h = c.slice(1); const n = regrade([0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)), pal); return n ? hex(n) : c; };
  data[name] = { waves: { dark: WAVES.dark.map(p => p.map(X)), corporate: WAVES.corporate.map(p => p.map(X)) }, dot: X('#f0a53a'), label: pal.label };
}
const js = `/* GENERATED by tools/palette_lab/build.cjs (test palettes). Loads in <head>, before paint. */
(function () {
  var PAL = ${JSON.stringify(data)};
  var d = document.documentElement, q = /[?&]palette=([\\w-]+)/.exec(location.search), p = null;
  try { p = localStorage.getItem('ys-palette'); } catch (e) {}
  if (q) { p = q[1] === 'off' ? null : q[1]; try { p ? localStorage.setItem('ys-palette', p) : localStorage.removeItem('ys-palette'); } catch (e) {} }
  if (p && !PAL[p]) p = null;
  if (p) d.setAttribute('data-palette', p);
  function sheet(k) { if (!k || document.getElementById('pal-' + k)) return; var href = './palette-lab-' + k + '.css?v=1';
    if (document.readyState === 'loading' && !document.body) { document.write('<link rel="stylesheet" id="pal-' + k + '" href="' + href + '">'); return; }   // blocking: no amber flash first
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.id = 'pal-' + k; l.href = href; document.head.appendChild(l); }
  sheet(p);
  window.YS_PALETTES = PAL;
  window.ysPaletteWaves = function () { var k = d.getAttribute('data-palette'); return k && PAL[k] ? PAL[k].waves : null; };
  function set(k) {
    sheet(k);
    if (k) d.setAttribute('data-palette', k); else d.removeAttribute('data-palette');
    try { k ? localStorage.setItem('ys-palette', k) : localStorage.removeItem('ys-palette'); } catch (e) {}
    document.dispatchEvent(new CustomEvent('ys:theme'));
    paint();
  }
  var bar;
  function paint() { if (!bar) return; [].forEach.call(bar.children, function (b) { b.setAttribute('aria-pressed', String((b.getAttribute('data-k') || null) === d.getAttribute('data-palette'))); }); }
  function mount() {
    if (!d.getAttribute('data-palette') && !q) return;     // only for people testing palettes
    bar = document.createElement('div'); bar.className = 'pal-lab'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Test palette');
    var keys = [''].concat(Object.keys(PAL));
    keys.forEach(function (k) {
      var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-k', k);
      b.title = k ? PAL[k].label : 'Current amber'; b.style.setProperty('--d', k ? PAL[k].dot : '#f0a53a');
      b.addEventListener('click', function () { set(k || null); });
      bar.appendChild(b);
    });
    document.body.appendChild(bar); paint();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
`;
fs.writeFileSync(path.join(ROOT, 'palette-lab.js'), js);
