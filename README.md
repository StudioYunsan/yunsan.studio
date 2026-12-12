<p align="center">
  <img src="assets/brand/yunsan-cat-cute-amber-1024.png" alt="Yunsan Studio cat" width="160">
</p>

<h1 align="center">Yunsan Studio</h1>

<p align="center">
  Video editing and post-production for creators and brands.<br>
  IRL and talking-head videos, documentaries, 2D animation and 3D.
</p>

<p align="center">
  <a href="https://yunsan.studio"><b>Visit the site →</b></a>
</p>

---

## What's inside

- **3D mascots.** A Blender-made cat watches the cursor behind every page, and a little crew of cats, pandas, rabbits and foxes floats across the site.
- **Sound.** An original upbeat theme ("Daylight", future-funk) with small sound effects in its key, all mixed live in Web Audio. Visitors choose sound or silence when they arrive.
- **Work.** One screen: a big player that plays every video in place, an "Up next" list with filters by video type, "How we cut it" breakdowns and a Raw to final slider.
- **Contact game.** "Brief to final cut" turns our process into six tiny levels.
- **Two looks.** Dark and Corporate (warm paper) themes, remembered per visitor.

## Search and sharing

- Every page has a canonical URL on `https://yunsan.studio`, a share card in `assets/og/`, and JSON-LD (studio, founders, videos, blog posts, breadcrumbs). `yunsanstudio.vercel.app` 301-redirects to the domain (vercel.json).
- Icons: `favicon.ico` at the root, `assets/favicon.svg`, `assets/icons/` (PNG sizes, Apple touch icon, maskable) and `manifest.webmanifest`. The logo Google shows is `assets/brand/yunsan-logo-512.png`.
- `node tools/make-seo-images.mjs` redraws all of these from the cute cat (`assets/brand/yunsan-cat-cute.svg`). The share cards use the "amber" look (2026-11-16): the studio amber all over, a big ink title and two real frames from our videos as tilted player cards (three phones for Shorts). Their frames live in `assets/src/og/` (not deployed). Chat apps (WhatsApp, LinkedIn, Facebook) remember a page's old picture for days; their debuggers re-fetch it: developers.facebook.com/tools/debug and linkedin.com/post-inspector. When a card changes, bump the `?v=` on that page's `og:image` and `twitter:image` so chat apps fetch the new picture.
- Landing pages for search: `youtube-video-editing.html` (services, FAQ) and `work/<slug>.html` (one page per real video, with VideoObject data). A new real project gets its own `work/` page: copy one, swap the video, facts and JSON-LD, add a `CARDS` row and a sitemap entry. Copy only states facts that are on the site (no invented clients, counts or turnaround times).
- New blog post: add a row to `blog-data.js` (with its `topic`), then run `node tools/blog-sync.mjs`, which writes the Blog menu on every page plus `blog.html`'s post list and Blog block (the deploy build runs it too). Add its share card to `CARDS` in that script and run it, give the post a BlogPosting block like the other posts, and add it to `sitemap.xml` and `llms.txt`.
- The blog is **The Cutting Room**: its own look in `blog.css` (Night and Paper, Instrument Serif headlines, a red grease-pencil accent next to the amber), loaded only on `blog.html` and `blog/*.html`, which carry `class="cr-site"` on `<html>` and their own header. URLs stay `/blog` and `/blog/<slug>`.

## Built with

Plain HTML, CSS and JavaScript with no build step · [three.js](https://threejs.org) · Blender · Web Audio · [Supabase](https://supabase.com) for content and briefs · [Vercel](https://vercel.com) for hosting

## Run it locally

```bash
npm install
npm run dev   # http://127.0.0.1:5500
```

Every push to `main` deploys to the live site. Other branches get a preview link.

## Structure

```
index.html        home page (legal.html, 404.html)
styles.css        all styling (perf.css for speed tweaks)
main.js           shared behaviour · stack.js full-screen tiles
bg3d.js, cat*.js  the 3D cat
sound.js          music and sound effects
portfolio.js      Work channels and players
contact.js        brief form · process-game.js the game · quest.js brief helpers + idea machine
data.js           Supabase content (see CONTENT.md)
assets/           models, video, audio, images (Blender sources in assets/src)
tools/            Blender export scripts
supabase/         schema and the enquiry-email function
```

More detail, including the Blender pipeline and email setup, is in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## Find us

[GitHub](https://github.com/StudioYunsan) · [Instagram](https://instagram.com/Yunsan_Studio) · [YouTube](https://youtube.com/@Yunsan_Studio) · [X](https://x.com/Yunsan_Studio) · [Discord](https://discord.gg/gkJB4z4kXd) · [LinkedIn](https://www.linkedin.com/company/yunsan)

Have a project in mind? Send a brief on the [site](https://yunsan.studio) or email **contact@yunsan.studio**.

## Credits

Made by the Yunsan Studio team: Yuna and Insaan. Mascots modelled in Blender, music composed in-house, fonts by Google Fonts (Archivo, Inter, JetBrains Mono) and Borg for the wordmark.

© Yunsan Studio. All rights reserved.

## Test projects (not live)
- `lab-talking-head.html` (2026-12-12): the IRL and talking head service page, taken off the site until there are more talking-head edits. Not linked, `noindex`, not in the sitemap; `/talking-head-video-editing` redirects (temporary) to `/youtube-video-editing`. To bring it back: rename it to `talking-head-video-editing.html`, remove the redirect, and add it back to the footers, sitemap.xml, llms.txt and the home JSON-LD.
- `lab-shorts.html` (2026-12-12): the Shorts page, parked until there are more shorts. Not linked, `noindex`, not in the sitemap; `/shorts` redirects (temporary) to `/#work`. It already has the less-text redesign (packages under the hero as stacks of real frames, big Pick buttons, a floating "Shorts packages" button). The Work screen's Shorts row stays. To bring it back: rename it to `shorts.html`, remove the redirect, and add the links back (nav, phone menus, footers, sitemap.xml, llms.txt, home JSON-LD, the Work row's "Watch shorts").
