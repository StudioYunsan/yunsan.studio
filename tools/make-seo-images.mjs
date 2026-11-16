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

// a share card ("amber", 2026-11-16, replacing the dark edit-bay look): the studio's amber all over, the wordmark,
// a small kicker, a big ink title (the <em> part in serif italic), one line, the address, and two real frames from our
// edits as tilted player cards with progress bars and a play button. `tall` swaps the cards for three phones
// (vertical frames, for Shorts). Frames live in assets/src/og/ (kept out of the deploy by .vercelignore).
const PLAY = `<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>`;
function card({ kicker, title, line, url: link, frames, tall }) {
  const art = tall
    ? `<div class="phones">${tall.map((f, i) => `<div class="ph${i}"><img src="${url(f)}"></div>`).join('')}</div>`
    : `<div class="card c1"><img src="${url(frames[0])}"><div class="bar"><i style="width:38%"></i></div></div>` +
      `<div class="card c2"><img src="${url(frames[1])}"><div class="bar"><i style="width:64%"></i></div></div><span class="pb">${PLAY}</span>`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>${FONTS}
  * { margin: 0; box-sizing: border-box; }
  body { width: 1200px; height: 630px; overflow: hidden; position: relative; color: ${INK}; font-family: Archivo, sans-serif;
    background: radial-gradient(900px 700px at 85% 30%, #ffc56a 0%, ${AMBER} 45%, #e08f22 100%); }
  svg { display: block; width: 100%; height: 100%; }
  .col { position: absolute; left: 72px; top: 62px; bottom: 58px; width: 515px; display: flex; flex-direction: column; }
  .brand { display: flex; align-items: center; gap: 16px; }
  .brand i { width: 58px; height: 58px; }
  .brand b { font-family: Borg; font-size: 36px; letter-spacing: 4px; font-weight: 400; }
  .k { font-family: Mono; letter-spacing: 3px; font-size: 18px; text-transform: uppercase; margin-top: 36px; opacity: .8; }
  h1 { font-weight: 900; font-stretch: 112%; line-height: .88; letter-spacing: -2px; text-transform: uppercase; margin-top: 14px; }
  h1 em { display: block; font-family: Serif; font-style: italic; font-weight: 400; text-transform: none; letter-spacing: -1px; font-size: 1.62em; line-height: .86; margin-top: 4px; }
  .line { font-family: Bric; font-size: 27px; font-weight: 600; line-height: 1.2; margin-top: auto; padding-top: 18px; }
  .url { font-family: Mono; font-size: 20px; letter-spacing: 1px; margin-top: 10px; opacity: .75; }
  .card { position: absolute; border-radius: 22px; overflow: hidden; background: ${INK}; box-shadow: 0 30px 60px rgba(70,30,0,.45), 0 0 0 6px rgba(255,255,255,.35); }
  .card img, .phones img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .bar { position: absolute; left: 18px; right: 18px; bottom: 16px; height: 6px; border-radius: 3px; background: rgba(255,255,255,.35); }
  .bar i { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 3px; background: #ff4b3e; }
  .c1 { left: 604px; top: 52px; width: 520px; height: 292px; transform: rotate(-3deg); }
  .c2 { left: 744px; top: 336px; width: 400px; height: 225px; transform: rotate(4deg); }
  .pb { position: absolute; left: 640px; top: 300px; width: 92px; height: 92px; z-index: 3; border-radius: 50%; background: ${AMBER}; color: ${INK};
    padding: 20px 18px 20px 24px; box-shadow: 0 10px 30px rgba(0,0,0,.4); }
  .phones > div { position: absolute; width: 196px; height: 380px; border-radius: 26px; overflow: hidden; border: 8px solid ${INK};
    box-shadow: 0 30px 60px rgba(70,30,0,.45), 0 0 0 5px rgba(255,255,255,.35); }
  .ph0 { left: 650px; top: 160px; transform: rotate(-7deg); } .ph2 { left: 930px; top: 160px; transform: rotate(7deg); }
  .ph1 { left: 790px; top: 110px; z-index: 1; }
  .grain { position: absolute; inset: 0; opacity: .35; mix-blend-mode: overlay; z-index: 4;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='200' height='200' filter='url(%23n)' opacity='.55'/%3E%3C/svg%3E"); }
  </style></head><body>
  <div class="col"><div class="brand"><i>${cat(INK)}</i><b>YUNSAN.STUDIO</b></div>
  ${kicker ? `<p class="k">${kicker}</p>` : ''}<h1 id="t">${title}</h1><p class="line">${line}</p><p class="url">${link}</p></div>
  ${art}<div class="grain"></div>
  <script>
  // shrink the title until it fits the left column (long blog titles get smaller type)
  const t = document.getElementById('t'), col = t.parentNode;
  document.fonts.ready.then(() => { let s = ${kicker ? 76 : 92};
    t.style.fontSize = s + 'px';
    while (s > 30 && (t.scrollWidth > t.clientWidth || col.scrollHeight > col.clientHeight)) t.style.fontSize = (s -= 2) + 'px';
    document.body.dataset.ready = 1; });
  </script></body></html>`;
}

// frames are real moments from our two videos (Daisy Sue intro, Minecraft plush unboxing with BrentTV)
const F = (f) => `assets/src/og/${f}.jpg`;
const CARDS = [
  { out: 'og/home.jpg', title: 'Keep them <em>watching.</em>', line: 'Video editing for YouTube creators', url: 'yunsan.studio', frames: [F('b-today'), F('d-24')] },
  { out: 'og/blog.jpg', kicker: 'The Cutting Room · blog', title: 'Notes from the <em>edit bay.</em>', line: 'Editing tips with clips from real work', url: 'yunsan.studio/blog', frames: [F('r-axe'), F('d-burger')] },
  { out: 'og/shorts.jpg', kicker: 'Shorts &amp; Reels', title: 'Hooks in <em>three seconds.</em>', line: 'Vertical cuts, captions, punch-ins', url: 'yunsan.studio/shorts', tall: ['assets/reel/tall/t1.webp', 'assets/reel/tall/t3.webp', 'assets/reel/tall/t8.webp'] },
  { out: 'og/legal.jpg', kicker: 'Terms &amp; privacy', title: 'The fine <em>print.</em>', line: 'How we work together, in plain words', url: 'yunsan.studio/legal', frames: [F('r-q'), F('d-sub')] },
  { out: 'og/blog-types-of-cuts.jpg', kicker: 'Editing basics · 3 min', title: 'Types of cuts, <em>explained.</em>', line: 'By Valkyrie, with clips from our edits', url: 'yunsan.studio/blog', frames: ['assets/blog/montage.webp', F('r-box')] },
  { out: 'og/youtube-video-editing.jpg', kicker: 'YouTube video editing', title: 'Edits that keep them <em>watching.</em>', line: 'IRL, talking head, docs, 2D, 3D and Shorts', url: 'yunsan.studio', frames: [F('d-wassup'), F('b-fox')] },
  { out: 'og/talking-head-video-editing.jpg', kicker: 'IRL &amp; talking head', title: 'Talk to camera, <em>we cut the rest.</em>', line: 'Unboxings, challenges and pop-ups', url: 'yunsan.studio', frames: [F('b-shades'), F('d-x')] },
  { out: 'og/work-minecraft-plush-unboxing.jpg', kicker: 'Work · ft. BrentTV · 0:34', title: 'Minecraft plush <em>unboxing.</em>', line: 'See how it was cut', url: 'yunsan.studio/work', frames: [F('b-fox'), F('b-today')] },
  { out: 'og/work-daisy-sue-intro.jpg', kicker: 'Work · ft. Daisy Sue · 0:16', title: '24-hour challenge <em>intro.</em>', line: 'See how it was made', url: 'yunsan.studio/work', frames: [F('d-burger'), F('d-24')] },
  { out: 'og/blog-youtube-editor-cost.jpg', kicker: 'Pricing · 3 min', title: 'YouTube editor <em>prices.</em>', line: 'By Valkyrie: what editors really cost', url: 'yunsan.studio/blog', frames: [F('r-box'), F('d-24h')] },
  { out: 'og/blog-hello.jpg', kicker: 'Studio · 1 min', title: 'Hello from <em>Yunsan.</em>', line: 'By Valkyrie: who we are, what we cut', url: 'yunsan.studio/blog', frames: [F('d-sub'), F('b-today')] },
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
