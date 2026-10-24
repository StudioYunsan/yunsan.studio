# Yunsan Studio

> Boutique post-production studio: gaming, documentaries, 2D animation and 3D.

## Overview
* **Architecture:** Static HTML5 / Vanilla JS — no build step
* **Styling:** Plain CSS (`styles.css`), palette sampled from the Yunsan cat (warm void `#0c0a09`, amber `#f0a53a`)
* **Background cat:** `bg3d.js` — the Yunsan cat, large and faint, fixed behind the site. Each `<section data-figure="cat x y scale yaw">` sets its pose. It watches the cursor, nods while you scroll, blinks, bristles on hover, ripples on clicks and typing
* **3D cat:** your Blender model `assets/src/yunsan_cat_head.blend`. Run `tools/blend_to_web.py` after editing it (`blender -b assets/src/yunsan_cat_head.blend --python tools/blend_to_web.py`): it writes `assets/cat.glb` (3D viewer in the Studio section, three.js via `cat-glb.js`) and `cat-mesh.js` (the same mesh for the lightweight canvas renderer `cat3d.js`, used by the background cat and as the fallback viewer). Facet colours are each material's Viewport Display colour; the cat faces Front view (-Y), Z up
* **Interactions:** `main.js` (shared), `portfolio.js` (carousels, lightbox, playground), `contact.js` (brief form), `people.js` (the face popups); `cat-glb.js` swaps in `assets/cat.glb` when present
* **Themes:** Dark and Corporate (toggle in the header, remembered per visitor); the accent shifts between the cat's tones as you scroll
* **Content:** Supabase (`data.js`) — portfolio, playground pairs, founders and contact briefs. See [`CONTENT.md`](CONTENT.md); schema in `supabase/schema.sql`
* **Pages:** `index.html` (home), `legal.html` (terms, privacy, cookies), `404.html`
* **Scrolling:** `stack.js` — full-screen sections stack like slides; a small scroll settles on the next one. The film-reel badge bottom-right jumps to the next section
* **Video:** the featured reel and Raw to Final read `projects` rows: `video_url` (self-hosted, plays everywhere), `youtube_id`, `preview_url` (silent loop), `raw_youtube_id` / `raw_runtime` (raw footage for Raw to Final)
* **Smooth Scrolling:** Lenis Momentum Scroll (optional; the page works without it)
* **Typography:** Borg (wordmark — add `Borg.ttf` at the repo root; falls back to JetBrains Mono), Archivo (display), Inter (body), JetBrains Mono (HUD)
* **SEO / sharing:** canonical + Open Graph tags, `assets/og-image.jpg`, favicons, `robots.txt`, `sitemap.xml`, Organization/ProfessionalService, WebSite and showreel VideoObject JSON-LD. Base URL is `https://yunsan.studio`; `vercel.json` 301-redirects `yunsanstudio.vercel.app` there. Add a sitemap `<url>` for any new page
* **Form:** saved to Supabase `inquiries` and emailed via Web3Forms
* **Deployment Target:** Vercel

## Design workflow
Design happens in Claude using the **Yunsan Studio** design system, then gets built into this repo.
See [`design/CLAUDE_DESIGN.md`](design/CLAUDE_DESIGN.md) and tokens in [`design/tokens.css`](design/tokens.css).

## Local Development
Start the local development server with live changes (live reload):
```bash
npm install
npm run dev
# or
npx live-server --port=5500
```
This serves the project at [http://127.0.0.1:5500](http://127.0.0.1:5500) and automatically reloads the browser whenever you save changes to your files.

## Deployment
This repository is configured for zero-config deployment on [Vercel](https://vercel.com).
* Entrypoint: `index.html`
* Header / Caching Rules: `vercel.json`
* The Vercel project `yunsan.studio` is linked to `github.com/StudioYunsan/yunsan.studio` → every push to `main` deploys to https://yunsanstudio.vercel.app; other branches get a preview URL (login-protected).

## Enquiry emails
* Every form submission is saved to Supabase `inquiries` with a reference like `YS-261024-K7Q2` (shown to the client after sending).
* A database trigger (`inquiries_email`, via pg_net) calls the Edge Function `inquiry-email` with the new row's id. The function reads the row itself, sends a designed email through **Resend**, and stamps `notified_at` so each enquiry is emailed once.
* Setup: create a free Resend account, make an API key, then add it in Supabase → Edge Functions → Secrets as `RESEND_API_KEY`. Optional secrets: `TO_EMAIL`, `FROM_EMAIL` (needs a verified domain), `AUTO_REPLY=on` (also sends the client a branded confirmation; needs a verified domain).
* Design: `assets/email/template.js` (preview with `node tools/preview-email.mjs > email.html`). The function bundles a copy at `supabase/functions/inquiry-email/template.js` — keep them identical and redeploy the function after changes.
* Web3Forms still sends a plain copy as a fallback; remove it in `contact.js` once the Resend email is arriving.
