// Yunsan Studio — fallbacks for older browsers, added to the stylesheets by tools/build.mjs.
// color-mix() (Chrome 111, Safari 16.2, Firefox 113) and svh/dvh units (Chrome 108, Safari 15.4) are
// everywhere in styles.css. In an older browser (an old Android WebView, an iPhone that stopped
// updating) a rule using them is thrown away, so backgrounds, borders and full-screen heights vanish.
// This copies each such declaration into a block only those browsers read
// (@supports not …), with color-mix(in srgb, A 70%, B) replaced by its bigger share (A) and 100svh by 100vh.
// Browsers that support them skip the blocks entirely, so the site is unchanged for them.

function balanced(s, open) {          // index just past the ")" that closes the "(" at s[open]
  let d = 0;
  for (let i = open; i < s.length; i++) {
    if (s[i] === '(') d++;
    else if (s[i] === ')' && --d === 0) return i + 1;
  }
  return -1;
}
function splitTop(s, ch) {            // split on ch outside parentheses
  const out = []; let d = 0, start = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '(') d++; else if (s[i] === ')') d--;
    else if (s[i] === ch && d === 0) { out.push(s.slice(start, i)); start = i + 1; }
  }
  out.push(s.slice(start));
  return out;
}
export function unmix(v) {
  let i;
  while ((i = v.indexOf('color-mix(')) > -1) {
    const end = balanced(v, i + 9);
    if (end < 0) return null;
    const args = splitTop(v.slice(i + 10, end - 1), ',');
    if (args.length < 2) return null;
    // keep whichever colour has the bigger share (color-mix(in srgb, A 30%, transparent) → transparent)
    const part = (x) => { const m = x.trim().match(/^(.*?)(?:\s+(\d+(?:\.\d+)?)%)?$/s); return { c: m[1].trim(), p: m[2] == null ? null : +m[2] }; };
    const A = part(args[1]), B = args[2] ? part(args[2]) : { c: A.c, p: null };
    const pa = A.p != null ? A.p : B.p != null ? 100 - B.p : 50;
    v = v.slice(0, i) + (pa >= 50 ? A.c : B.c) + v.slice(end);
  }
  return v;
}
const SMALL_VH = /(\d)[sdl]vh\b/g;

// returns the extra CSS to append to `css`
export function legacyFallbacks(css) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const mix = [], vh = [];
  function walk(src, wrap) {
    let i = 0;
    while (i < src.length) {
      const open = src.indexOf('{', i);
      if (open < 0) break;
      const head = src.slice(i, open).trim();
      let d = 0, j = open;
      for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) break; }
      const body = src.slice(open + 1, j);
      i = j + 1;
      if (head.startsWith('@')) {
        if (/^@(media|supports|container|layer)\b/.test(head) && !/^@layer\s+[\w.-]+\s*(,|$)/.test(head) || /^@layer\s*$/.test(head) || /^@layer\s+[\w.-]+$/.test(head)) walk(body, wrap.concat(head));
        continue;      // @keyframes, @font-face, @property … stay as they are
      }
      const m = [], h = [];
      for (const decl of splitTop(body, ';')) {
        const k = decl.indexOf(':');
        if (k < 0) continue;
        const prop = decl.slice(0, k).trim(), val = decl.slice(k + 1).trim();
        if (!prop || prop.startsWith('--') && !/color-mix\(/.test(val)) continue;
        if (/color-mix\(/.test(val)) { const f = unmix(val); if (f && !/color-mix\(/.test(f)) m.push(prop + ':' + f.replace(SMALL_VH, '$1vh')); }
        else if (SMALL_VH.test(val)) { SMALL_VH.lastIndex = 0; h.push(prop + ':' + val.replace(SMALL_VH, '$1vh')); }
        SMALL_VH.lastIndex = 0;
      }
      const rule = (decls) => wrap.reduceRight((inner, w) => w + '{' + inner + '}', head + '{' + decls.join(';') + '}');
      if (m.length) mix.push(rule(m));
      if (h.length) vh.push(rule(h));
    }
  }
  walk(css, []);
  let out = '';
  if (mix.length) out += '\n@supports not (color: color-mix(in srgb, red, red)){' + mix.join('') + '}';
  if (vh.length) out += '\n@supports not (height: 1svh){' + vh.join('') + '}';
  return out;
}
