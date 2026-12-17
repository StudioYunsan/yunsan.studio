// Yunsan Studio — makes the pictures search engines and social apps show for the site:
// the share cards (1200×630, one per page and per blog post) and the icon set (favicons, app icons, the logo
// Google shows next to results). Everything is drawn from the cute cat logo and the site's own fonts.
//
//   node tools/make-seo-images.mjs          (needs Playwright's Chromium; Python + Pillow for favicon.ico)
//
// Add a blog post: add a CARDS row with its slug, title and thumb, run this, then point the post's og:image
// at assets/og/blog-<slug>.jpg.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';

// (required, not imported: a globally installed Playwright is only found through require)
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = process.cwd();
const url = (p) => pathToFileURL(resolve(ROOT, p)).href;
const AMBER = '#f0a53a', INK = '#0c0a09', PAPER = '#f6efe4';

// the cute cat (ears + face with play-button eyes, heart nose and whiskers), drawn in a 64×64 box
const CAT = readFileSync(join(ROOT, 'assets/brand/yunsan-cat-cute.svg'), 'utf8')
  .replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
const cat = (fill, box = '-3 -1 70 70') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${CAT.replaceAll('#f0a53a', fill)}</svg>`;

const FONTS = `
  @font-face { font-family: Borg; src: url('${url('Borg.woff2')}') format('woff2'); }
  @font-face { font-family: Archivo; src: url('${url('fonts/archivo-latin-b92029.woff2')}') format('woff2'); font-weight: 100 900; font-stretch: 62% 125%; }
  @font-face { font-family: Mono; src: url('${url('fonts/jetbrains-mono-latin-480c06.woff2')}') format('woff2'); }
  @font-face { font-family: Serif; src: url('${url('fonts/instrument-serif-italic-latin-bc891b.woff2')}') format('woff2'); font-style: italic; }
  @font-face { font-family: Bric; src: url('${url('fonts/bricolage-grotesque-latin-a05df3.woff2')}') format('woff2'); font-weight: 200 800; }`;

// a share card ("camera monitor", 2026-12-17, replacing the amber look that read as AI-made): like the landing, the
// picture is a cinema camera's monitor. One real frame from our edits fills it, with black status bars (REC, timecode,
// camera settings) above and below, frame corners and a centre cross. The bottom bar holds the wordmark, and on inner
// pages a small amber kicker over the page title. `tall` swaps the frame for three vertical frames (Shorts).
// Frames live in assets/src/og/ (kept out of the deploy by .vercelignore).
function card({ kicker, title, frame, pos = 'center', tall, tc = '00:00:23:11' }) {
  const art = tall
    ? `<div class="img tall">${tall.map((f) => `<i style="background-image:url('${url(f)}')"></i>`).join('')}</div>`
    : `<div class="img" style="background-image:url('${url(frame)}');background-position:${pos}"></div>`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>${FONTS}
  * { margin: 0; box-sizing: border-box; }
  body { width: 1200px; height: 630px; overflow: hidden; position: relative; background: #000; color: #ebe7e1; font-family: Mono; }
  svg { display: block; width: 100%; height: 100%; }
  .img { position: absolute; left: 0; right: 0; top: 58px; bottom: 84px; background-size: cover; }
  .tall { display: flex; justify-content: center; gap: 18px; background: #111; padding: 0 0; }
  .tall i { width: 274px; height: 100%; background-size: cover; background-position: center; }
  .bar { position: absolute; left: 0; right: 0; background: #0a0a0a; display: flex; align-items: center; padding: 0 30px; gap: 34px; }
  .top { top: 0; height: 58px; font-size: 15px; letter-spacing: 1.5px; }
  .bot { bottom: 0; height: 84px; gap: 24px; }
  .rec { color: #ff3b30; } .rec i { display: inline-block; width: 11px; height: 11px; border-radius: 50%; background: #ff3b30; margin-right: 8px; }
  .sp { flex: 1; }
  .brand { display: flex; align-items: center; gap: 14px; flex: none; }
  .brand i { width: 44px; height: 44px; } .brand b { font-family: Borg; font-weight: 400; font-size: 30px; letter-spacing: 4px; }
  .what { text-align: right; min-width: 0; }
  .what small { display: block; font-size: 13px; letter-spacing: 3px; text-transform: uppercase; color: ${AMBER}; margin-bottom: 5px; }
  .what b { display: block; font-family: Archivo; font-weight: 700; font-stretch: 85%; letter-spacing: 2.5px; text-transform: uppercase; white-space: nowrap; }
  .c { position: absolute; width: 44px; height: 44px; border: 0 solid rgba(255,255,255,.9); }
  .c1 { left: 26px; top: 82px; border-left-width: 3px; border-top-width: 3px; } .c2 { right: 26px; top: 82px; border-right-width: 3px; border-top-width: 3px; }
  .c3 { left: 26px; bottom: 108px; border-left-width: 3px; border-bottom-width: 3px; } .c4 { right: 26px; bottom: 108px; border-right-width: 3px; border-bottom-width: 3px; }
  .cross { position: absolute; left: 585px; top: 279px; width: 30px; height: 30px; }
  .cross:before, .cross:after { content: ''; position: absolute; background: rgba(255,255,255,.8); }
  .cross:before { left: 14px; top: 0; width: 2px; height: 30px; } .cross:after { top: 14px; left: 0; height: 2px; width: 30px; }
  </style></head><body>
  ${art}
  <div class="bar top"><span class="rec"><i></i>REC</span><span>${tc}</span><span>23.98p</span><span>4K DCI</span><span class="sp"></span><span>ISO 800</span><span>180°</span><span>5600K</span><span>T2.8</span></div>
  <div class="c c1"></div><div class="c c2"></div><div class="c c3"></div><div class="c c4"></div>${tall ? '' : '<div class="cross"></div>'}
  <div class="bar bot"><div class="brand"><i>${cat(AMBER)}</i><b>YUNSAN.STUDIO</b></div><span class="sp"></span>
  <div class="what">${kicker ? `<small>${kicker}</small>` : ''}<b id="t">${title}</b></div></div>
  <script>
  // shrink the title until it fits beside the wordmark (long blog titles get smaller type)
  const t = document.getElementById('t'), box = t.parentNode;
  document.fonts.ready.then(() => { let s = ${kicker ? 26 : 24};
    t.style.fontSize = s + 'px';
    while (s > 14 && box.getBoundingClientRect().left < 360) t.style.fontSize = (s -= 1) + 'px';
    document.body.dataset.ready = 1; });
  </script></body></html>`;
}

// frames are real moments from our edits (Minecraft plush unboxing with BrentTV, Daisy Sue intro)
const F = (f) => `assets/src/og/${f}.jpg`;
const CARDS = [
  { out: 'og/home.jpg', title: 'Video editing for YouTube creators', frame: F('m-plush'), pos: 'center 40%' },
  { out: 'og/blog.jpg', kicker: 'The Cutting Room · blog', title: 'Notes from the edit bay', frame: F('m-alex'), tc: '00:00:08:02' },
  { out: 'og/shorts.jpg', kicker: 'Shorts &amp; Reels', title: 'Hooks in three seconds', tall: ['assets/reel/tall/t1.webp', 'assets/reel/tall/t3.webp', 'assets/reel/tall/t8.webp'], tc: '00:00:03:00' },
  { out: 'og/legal.jpg', kicker: 'Terms &amp; privacy', title: 'The fine print', frame: F('m-daisy'), pos: 'center 35%', tc: '00:00:15:00' },
  { out: 'og/blog-types-of-cuts.jpg', kicker: 'Editing basics · 3 min', title: 'Types of cuts, explained', frame: F('m-boxes'), tc: '00:00:17:06' },
  { out: 'og/youtube-video-editing.jpg', kicker: 'YouTube video editing', title: 'Edits that keep them watching', frame: F('m-wassup'), pos: 'center 35%', tc: '00:00:01:04' },
  { out: 'og/talking-head-video-editing.jpg', kicker: 'IRL &amp; talking head', title: 'Talk to camera, we cut the rest', frame: F('m-brent'), pos: 'center 30%', tc: '00:00:29:10' },
  { out: 'og/work-minecraft-plush-unboxing.jpg', kicker: 'Work · ft. BrentTV · 0:34', title: 'Minecraft plush unboxing', frame: F('m-boxes'), tc: '00:00:17:06' },
  { out: 'og/work-daisy-sue-intro.jpg', kicker: 'Work · ft. Daisy Sue · 0:16', title: '24-hour challenge intro', frame: F('m-24h'), tc: '00:00:07:00' },
  { out: 'og/blog-youtube-editor-cost.jpg', kicker: 'Pricing · 3 min', title: 'YouTube editor prices', frame: F('m-burger'), tc: '00:00:03:12' },
  { out: 'og/blog-hello.jpg', kicker: 'Studio · 1 min', title: 'Hello from Yunsan', frame: F('m-sub'), pos: 'center 0%', tc: '00:00:09:00' },
];

// the icon on its own: the amber cat on a dark rounded tile (pad = room around the cat, for maskable icons)
function icon(size, { round = true, pad = 0 } = {}) {
  const r = round ? size * 0.22 : 0, inner = size * (1 - pad * 2);
  return `<!doctype html><html><head><style>* { margin: 0 } html, body { width: ${size}px; height: ${size}px; background: transparent; }
  div { width: ${size}px; height: ${size}px; border-radius: ${r}px; background: ${INK}; display: grid; place-items: center; }
  svg { width: ${inner}px; height: ${inner}px; }</style></head><body><div>${cat(AMBER, '-6 -4 76 76')}</div></body></html>`;
}

const ICONS = [
  ['icons/icon-16.png', 16], ['icons/icon-32.png', 32], ['icons/icon-48.png', 48], ['icons/icon-96.png', 96],
  ['icons/icon-192.png', 192], ['icons/icon-512.png', 512],
  ['icons/apple-touch-icon.png', 180, { round: false }],
  ['icons/maskable-512.png', 512, { round: false, pad: 0.1 }],
  ['brand/yunsan-logo-512.png', 512, { round: false }],
];

mkdirSync(join(ROOT, 'assets/og'), { recursive: true });
mkdirSync(join(ROOT, 'assets/icons'), { recursive: true });
// pages are opened from a file (not setContent) so they may load the site's fonts and pictures from disk
const TMP = join(tmpdir(), 'ys-seo-card.html');
async function show(page, html) {
  writeFileSync(TMP, html);
  await page.goto(pathToFileURL(TMP).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => !document.getElementById('t') || document.body.dataset.ready);
}
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const c of CARDS) {
  await page.setViewportSize({ width: 1200, height: 630 });
  await show(page, card(c));
  await page.screenshot({ path: join(ROOT, 'assets', c.out), type: 'jpeg', quality: 86 });
  console.log('card', c.out);
}
for (const [out, size, opt] of ICONS) {
  await page.setViewportSize({ width: size, height: size });
  await show(page, icon(size, opt));
  await page.screenshot({ path: join(ROOT, 'assets', out), omitBackground: !!(opt?.round ?? true) });
  console.log('icon', out);
}
await browser.close();

// the vector favicon, and favicon.ico (16/32/48) at the site root, where browsers and Google look for it first
writeFileSync(join(ROOT, 'assets/favicon.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${INK}"/>` +
  `<svg x="0" y="0" width="64" height="64" viewBox="-6 -4 76 76">${CAT}</svg></svg>\n`);
execFileSync('python3', ['-c', `
from PIL import Image
ims=[Image.open('assets/icons/icon-%d.png'%s).convert('RGBA') for s in (16,32,48)]
ims[2].save('favicon.ico', sizes=[(16,16),(32,32),(48,48)], append_images=ims[:2])
`], { cwd: ROOT, stdio: 'inherit' });
console.log('favicon.svg + favicon.ico');
