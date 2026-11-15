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

// a share card ("edit bay"): the wordmark, a small kicker, a big title (the <em> part in amber serif), one line
// about the page, and a monitor showing a real frame from our edits over an amber edit timeline, with the 3D cat
// (a Blender render) peeking over it. `tall` swaps the monitor for three phones (vertical frames, for Shorts).
// Frames and the cat render live in assets/src/og/ (kept out of the deploy by .vercelignore).
const CLIPS = [[0, 70, .95], [72, 46, .55], [120, 90, .8], [212, 38, .45], [252, 64, .95], [318, 30, .6], [350, 80, .75], [432, 48, .5]];
const timeline = () => `<div class="tl">${[[10, 1], [38, .85], [64, .6]].map(([top, a], r) =>
  `<div class="tr" style="top:${top}px">${CLIPS.map(([x, w, o]) =>
    `<i style="left:${x + r * 14 - 10}px;width:${w}px;background:rgba(240,165,58,${(o * a).toFixed(2)})"></i>`).join('')}</div>`).join('')}<span class="ph"></span></div>`;

function card({ kicker, title, line, url: link, frame, tc, tall }) {
  const art = tall
    ? `<div class="phones">${tall.map((f, i) => `<div class="ph${i}"><img src="${url(f)}"></div>`).join('')}</div>`
    : `<div class="mon"><div class="scr"><img src="${url(frame)}"><span class="tc">${tc}</span></div>${timeline()}</div>`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>${FONTS}
  * { margin: 0; box-sizing: border-box; }
  body { width: 1200px; height: 630px; overflow: hidden; position: relative; color: ${PAPER}; font-family: Archivo, sans-serif;
    background: radial-gradient(900px 620px at 18% 8%, #3a2512 0%, #1a120c 45%, #120e0b 75%); }
  svg { display: block; width: 100%; height: 100%; }
  .lamp { position: absolute; left: 640px; top: 40px; width: 640px; height: 600px; background: radial-gradient(closest-side, rgba(240,165,58,.28), transparent); }
  .col { position: absolute; left: 80px; top: 70px; bottom: 54px; width: 520px; display: flex; flex-direction: column; }
  .brand { display: flex; align-items: center; gap: 18px; }
  .brand i { width: 60px; height: 60px; }
  .brand b { font-family: Borg; font-size: 38px; letter-spacing: 4px; font-weight: 400; }
  .brand b span { color: ${AMBER}; }
  .k { font-family: Mono; color: ${AMBER}; letter-spacing: 4px; font-size: 18px; text-transform: uppercase; margin-top: 34px; }
  h1 { font-weight: 900; font-stretch: 110%; line-height: .92; letter-spacing: -1px; text-transform: uppercase; margin-top: 14px; }
  h1 em { display: block; font-family: Serif; font-style: italic; font-weight: 400; text-transform: none; color: ${AMBER}; letter-spacing: 0; font-size: 1.78em; line-height: .92; margin-top: 2px; }
  .line { font-family: Bric; font-size: 28px; font-weight: 500; color: rgba(246,239,228,.82); line-height: 1.25; margin-top: auto; padding-top: 22px; }
  .url { font-family: Mono; font-size: 21px; color: ${AMBER}; letter-spacing: 1px; margin-top: 22px; }
  .url:before { content: ''; display: inline-block; width: 11px; height: 11px; border-radius: 50%; background: #ff5a4e; margin-right: 12px; box-shadow: 0 0 12px #ff5a4e; vertical-align: 2px; }
  .mon { position: absolute; left: 626px; top: 132px; width: 512px; border-radius: 18px; background: #0b0908; border: 2px solid rgba(240,165,58,.35);
    box-shadow: 0 40px 90px rgba(0,0,0,.65), 0 0 0 10px rgba(255,255,255,.025); padding: 12px; transform: rotate(2.2deg); }
  .scr { position: relative; aspect-ratio: 16/9; border-radius: 10px; overflow: hidden; }
  .scr img, .phones img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .tc { position: absolute; left: 12px; top: 10px; font-family: Mono; font-size: 14px; color: #fff; background: rgba(0,0,0,.5); padding: 4px 9px; border-radius: 6px; }
  .tl { position: relative; height: 92px; margin-top: 12px; border-radius: 8px; background: #17120e; overflow: hidden; }
  .tr { position: absolute; left: 10px; right: 10px; height: 22px; }
  .tr i { position: absolute; top: 0; height: 22px; border-radius: 5px; }
  .ph { position: absolute; left: 232px; top: 0; bottom: 0; width: 3px; background: #ff5a4e; }
  .ph:before { content: ''; position: absolute; left: -6px; top: 0; border: 7.5px solid transparent; border-top: 9px solid #ff5a4e; }
  .phones > div { position: absolute; width: 196px; height: 380px; border-radius: 26px; overflow: hidden; border: 9px solid #0b0908;
    outline: 2px solid rgba(240,165,58,.35); box-shadow: 0 30px 70px rgba(0,0,0,.6); }
  .ph0 { left: 640px; top: 170px; transform: rotate(-7deg); } .ph2 { left: 920px; top: 170px; transform: rotate(7deg); }
  .ph1 { left: 780px; top: 125px; z-index: 1; }
  .c3d { position: absolute; right: 10px; top: 22px; width: 220px; transform: rotate(10deg); filter: drop-shadow(0 18px 24px rgba(0,0,0,.5)); z-index: 2; }
  .grain { position: absolute; inset: 0; opacity: .5; mix-blend-mode: overlay; z-index: 3;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='200' height='200' filter='url(%23n)' opacity='.55'/%3E%3C/svg%3E"); }
  </style></head><body><div class="lamp"></div>
  <div class="col"><div class="brand"><i>${cat(AMBER)}</i><b>YUNSAN<span>.</span>STUDIO</b></div>
  ${kicker ? `<p class="k">${kicker}</p>` : ''}<h1 id="t">${title}</h1><p class="line">${line}</p><p class="url">${link}</p></div>
  ${art}<img class="c3d" src="${url('assets/src/og/cat3d-chin-up.png')}"><div class="grain"></div>
  <script>
  // shrink the title until it fits the left column (long blog titles get smaller type)
  const t = document.getElementById('t'), col = t.parentNode;
  document.fonts.ready.then(() => { let s = 74;
    t.style.fontSize = s + 'px';
    while (s > 30 && (t.scrollWidth > 520 || col.scrollHeight > col.clientHeight)) t.style.fontSize = (s -= 2) + 'px';
    document.body.dataset.ready = 1; });
  </script></body></html>`;
}

// frames are real moments from our two videos (Daisy Sue intro, Minecraft plush unboxing); tc = where they sit
const F = (f) => `assets/src/og/${f}.jpg`;
const CARDS = [
  { out: 'og/home.jpg', title: 'Keep them <em>watching.</em>', line: 'Cozy, punchy video edits for creators &amp; brands.', url: 'yunsan.studio', frame: F('d-wassup'), tc: '00:00:00:14' },
  { out: 'og/blog.jpg', kicker: 'The Cutting Room · blog', title: 'Notes from the <em>edit bay.</em>', line: 'Editing tips with clips from real work.', url: 'yunsan.studio/blog', frame: F('r-axe'), tc: '00:00:13:00' },
  { out: 'og/shorts.jpg', kicker: 'Shorts &amp; Reels', title: 'Hooks in <em>three seconds.</em>', line: 'Vertical cuts with captions and punch-ins.', url: 'yunsan.studio/shorts', tall: ['assets/reel/tall/t1.webp', 'assets/reel/tall/t3.webp', 'assets/reel/tall/t8.webp'] },
  { out: 'og/legal.jpg', kicker: 'Terms &amp; privacy', title: 'The fine <em>print.</em>', line: 'How we work together, in plain words.', url: 'yunsan.studio/legal', frame: F('r-q'), tc: '00:00:02:19' },
  { out: 'og/blog-types-of-cuts.jpg', kicker: 'Editing basics · 3 min', title: 'Types of cuts, <em>explained simply.</em>', line: 'By Valkyrie, with clips from our edits.', url: 'yunsan.studio/blog', frame: 'assets/blog/montage.webp', tc: 'MONTAGE' },
  { out: 'og/youtube-video-editing.jpg', kicker: 'YouTube video editing', title: 'Edits that keep them <em>watching.</em>', line: 'IRL, talking head, docs, 2D, 3D and Shorts.', url: 'yunsan.studio', frame: F('d-24h'), tc: '00:00:07:05' },
  { out: 'og/talking-head-video-editing.jpg', kicker: 'IRL &amp; talking head', title: 'Talk to camera, <em>we keep them watching.</em>', line: 'Unboxings, challenges, captions and pop-ups.', url: 'yunsan.studio', frame: F('d-x'), tc: '00:00:13:07' },
  { out: 'og/work-minecraft-plush-unboxing.jpg', kicker: 'Work · IRL · 0:34', title: 'Minecraft plush <em>unboxing.</em>', line: 'See how it was cut.', url: 'yunsan.studio/work', frame: F('r-plush'), tc: '00:00:27:12' },
  { out: 'og/work-daisy-sue-intro.jpg', kicker: 'Work · Vlog intro · 0:16', title: 'Daisy Sue <em>intro.</em>', line: 'See how it was made.', url: 'yunsan.studio/work', frame: F('d-burger'), tc: '00:00:02:07' },
  { out: 'og/blog-youtube-editor-cost.jpg', kicker: 'Pricing · 3 min', title: 'YouTube editor <em>prices.</em>', line: 'By Valkyrie: what editors really cost.', url: 'yunsan.studio/blog', frame: F('r-box'), tc: '00:00:00:19' },
  { out: 'og/blog-hello.jpg', kicker: 'Studio · 1 min', title: 'Hello from <em>Yunsan Studio.</em>', line: 'By Valkyrie: who we are, what we cut.', url: 'yunsan.studio/blog', frame: F('d-sub'), tc: '00:00:09:14' },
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
