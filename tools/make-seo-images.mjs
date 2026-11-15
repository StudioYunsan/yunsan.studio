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
  @font-face { font-family: Serif; src: url('${url('fonts/instrument-serif-latin-2d243d.woff2')}') format('woff2'); }`;

// a share card: kicker, a big title (the <em> part in amber serif), a footer line, and either the cat or a picture
function card({ kicker, title, foot, thumb }) {
  const art = thumb
    ? `<div class="thumb"><img src="${url(thumb)}"><i class="cat-badge">${cat(AMBER)}</i></div>`
    : `<div class="cat">${cat(AMBER)}</div>`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>${FONTS}
  * { margin: 0; box-sizing: border-box; }
  body { width: 1200px; height: 630px; overflow: hidden; background: ${INK}; color: ${PAPER}; font-family: Archivo, sans-serif; position: relative; }
  .grid { position: absolute; inset: 0; background-image: linear-gradient(rgba(255,255,255,.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.035) 1px, transparent 1px); background-size: 60px 60px; }
  .glow { position: absolute; right: -120px; top: 40px; width: 720px; height: 560px; background: radial-gradient(closest-side, rgba(240,165,58,.30), transparent); }
  .br { position: absolute; width: 38px; height: 38px; border: 3px solid ${AMBER}; }
  .tl { left: 40px; top: 36px; border-right: 0; border-bottom: 0; } .tr { right: 40px; top: 36px; border-left: 0; border-bottom: 0; }
  .bl { left: 40px; bottom: 36px; border-right: 0; border-top: 0; } .brr { right: 40px; bottom: 36px; border-left: 0; border-top: 0; }
  .txt { position: absolute; left: 86px; top: 92px; width: ${thumb ? 560 : 640}px; }
  .word { font-family: Borg; font-size: 46px; letter-spacing: 4px; } .word b { color: ${AMBER}; }
  .k { font-family: Mono; color: ${AMBER}; letter-spacing: 6px; font-size: 21px; text-transform: uppercase; margin-top: 30px; }
  .k:before { content: ''; display: inline-block; width: 13px; height: 13px; border-radius: 50%; background: ${AMBER}; margin-right: 16px; }
  h1 { font-weight: 900; font-stretch: 112%; font-size: ${thumb ? 64 : 92}px; line-height: .96; letter-spacing: -1px; margin-top: 22px; text-transform: uppercase; }
  h1 em { font-family: Serif; font-style: italic; font-weight: 400; text-transform: none; color: ${AMBER}; letter-spacing: 0; font-size: 1.12em; }
  .foot { position: absolute; left: 86px; bottom: 74px; font-family: Mono; font-size: 22px; color: rgba(246,239,228,.7); }
  .cat { position: absolute; right: 70px; top: 100px; width: 430px; height: 430px; }
  .thumb { position: absolute; right: 78px; top: 118px; width: 470px; height: 352px; border-radius: 18px; overflow: hidden; border: 3px solid rgba(240,165,58,.55); box-shadow: 0 30px 80px rgba(0,0,0,.6); }
  .thumb img { width: 100%; height: 100%; object-fit: cover; }
  .cat-badge { position: absolute; right: 14px; bottom: 12px; width: 92px; height: 92px; padding: 10px; border-radius: 22px; background: ${INK}; }
  svg { width: 100%; height: 100%; display: block; }
  </style></head><body><div class="grid"></div><div class="glow"></div>
  <i class="br tl"></i><i class="br tr"></i><i class="br bl"></i><i class="br brr"></i>
  <div class="txt"><div class="word">YUNSAN<b>.</b></div><p class="k">${kicker}</p><h1>${title}</h1></div>
  <p class="foot">${foot}</p>${art}</body></html>`;
}

const CARDS = [
  { out: 'og/home.jpg', kicker: 'Video editing agency', title: 'Keep them <em>watching.</em>', foot: 'IRL · Talking head · Docs · 2D · 3D · Shorts — yunsan.studio' },
  { out: 'og/blog.jpg', kicker: 'The Yunsan blog', title: 'Notes from the <em>edit bay.</em>', foot: 'Editing tips with clips from real work — yunsan.studio/blog' },
  { out: 'og/shorts.jpg', kicker: 'Shorts & Reels', title: 'Hooks in <em>three seconds.</em>', foot: 'Vertical cuts with captions and punch-ins — yunsan.studio/shorts' },
  { out: 'og/legal.jpg', kicker: 'Terms & privacy', title: 'The fine <em>print.</em>', foot: 'Yunsan Studio — yunsan.studio/legal' },
  { out: 'og/blog-types-of-cuts.jpg', kicker: 'Editing basics · 3 min', title: 'Types of cuts, <em>explained simply.</em>', foot: 'By Valkyrie — yunsan.studio/blog', thumb: 'assets/blog/montage.webp' },
  { out: 'og/youtube-video-editing.jpg', kicker: 'YouTube video editing', title: 'Edits that keep them <em>watching.</em>', foot: 'IRL · Talking head · Docs · 2D · 3D · Shorts — from under $100', thumb: 'assets/work/daisy-sue-poster.webp' },
  { out: 'og/talking-head-video-editing.jpg', kicker: 'IRL & talking head editing', title: 'Talk to camera, <em>keep them watching.</em>', foot: 'Unboxings · challenges · captions · pop-ups — yunsan.studio', thumb: 'assets/work/daisy-sue-poster.webp' },
  { out: 'og/work-minecraft-plush-unboxing.jpg', kicker: 'Work · IRL & talking head · 0:34', title: 'Minecraft plush <em>unboxing.</em>', foot: 'How it was cut — yunsan.studio/work', thumb: 'assets/reel/showreel-poster.webp' },
  { out: 'og/work-daisy-sue-intro.jpg', kicker: 'Work · Vlog intro · 0:16', title: 'Daisy Sue <em>intro.</em>', foot: 'How it was made — yunsan.studio/work', thumb: 'assets/work/daisy-sue-poster.webp' },
  { out: 'og/blog-youtube-editor-cost.jpg', kicker: 'Pricing · 3 min', title: 'YouTube editor <em>prices.</em>', foot: 'By Valkyrie — yunsan.studio/blog' },
  { out: 'og/blog-hello.jpg', kicker: 'Studio · 1 min', title: 'Hello from <em>Yunsan Studio.</em>', foot: 'By Valkyrie — yunsan.studio/blog', thumb: 'assets/reel/showreel-poster.webp' },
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
