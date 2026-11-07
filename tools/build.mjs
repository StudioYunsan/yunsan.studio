// Yunsan Studio — the deploy build (Vercel runs this; see vercel.json).
// Copies the site into dist/ with every .js and .css file minified: the same code, about a quarter
// fewer bytes for phones to download and parse. The stylesheets also get fallbacks for older
// browsers (tools/legacy-css.mjs). The source files stay as they are, so keep editing
// those; nothing in dist/ is ever committed.
//
//   node tools/build.mjs        (needs esbuild: vercel.json's installCommand)
//
// Anything .vercelignore leaves out never reaches the build, so dist/ is exactly what was served before.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { buildSync, transformSync } from 'esbuild';
import { legacyFallbacks } from './legacy-css.mjs';
import { loadBlog, syncHtml } from './blog-sync.mjs';

const ROOT = process.cwd(), OUT = join(ROOT, 'dist');
const SKIP = new Set(['dist', 'node_modules', '.git', 'tools', 'package.json', 'package-lock.json', 'vercel.json', '.vercelignore', '.vercel']);
// module scripts (import/export, top-level await) are minified as modules; the rest stay classic scripts
const MODULES = new Set(['cat-glb.js', 'room3d.js']);
// bundled with the parts of the three package they name (npm: three@0.160.0, see vercel.json's installCommand), so the
// live site never asks a CDN for three.js and needs no import map
const BUNDLES = new Set(['room3d-three.js']);

// every page's blog links (header menu, blog.html's list and Blog data) come from blog-data.js, so they can't drift
const BLOG = loadBlog(ROOT);
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT);
let before = 0, after = 0, n = 0;
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const src = join(dir, name), rel = relative(ROOT, src);
    if (dir === ROOT && SKIP.has(name)) continue;
    const dst = join(OUT, rel);
    if (statSync(src).isDirectory()) { mkdirSync(dst, { recursive: true }); walk(src); continue; }
    if (dir === ROOT && BUNDLES.has(name)) {
      const out = buildSync({ entryPoints: [src], bundle: true, minify: true, format: 'esm', target: 'es2020', legalComments: 'none', write: false }).outputFiles[0].text;
      writeFileSync(dst, out);
      console.log(`bundled ${name}: ${(out.length / 1024).toFixed(0)} KB`);
      continue;
    }
    if (name.endsWith('.html')) {
      let html = syncHtml(readFileSync(src, 'utf8'), BLOG);
      // the built pages load three.js from this site (BUNDLES), so their import map, which points at the CDN, goes
      if (dir === ROOT) html = html.replace(/\s*<script type="importmap">[^<]*<\/script>/, '');
      writeFileSync(dst, html);
      continue;
    }
    if (/\.(js|mjs|css)$/.test(name)) {
      const code = readFileSync(src, 'utf8');
      let out;
      // (no browser target for CSS: esbuild then only strips space and comments, it never drops a -webkit- copy)
      // older browsers also get fallbacks for color-mix() and svh units (tools/legacy-css.mjs)
      if (name.endsWith('.css')) out = transformSync(code + legacyFallbacks(code), { loader: 'css', minify: true, legalComments: 'none' }).code;
      else out = transformSync(code, { loader: 'js', minify: true, format: MODULES.has(name) ? 'esm' : undefined, target: MODULES.has(name) ? 'es2022' : 'es2017', legalComments: 'none' }).code;
      writeFileSync(dst, out);
      before += code.length; after += out.length; n++;
    } else cpSync(src, dst);
  }
}
walk(ROOT);
console.log(`minified ${n} files: ${(before / 1024).toFixed(0)} KB → ${(after / 1024).toFixed(0)} KB`);
