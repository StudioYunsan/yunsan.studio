# Yunsan Studio

> Boutique post-production studio: gaming, documentaries, 2D animation and 3D.

## Overview
* **Architecture:** Static HTML5 / Vanilla JS — no build step
* **Styling:** Plain CSS (`styles.css`), palette sampled from the Yunsan cat (warm void `#0c0a09`, amber `#f0a53a`)
* **Background cat:** `bg3d.js` — the Yunsan cat, large and faint, fixed behind the site. Each `<section data-figure="cat x y scale yaw">` sets its pose. It watches the cursor, nods while you scroll, blinks, bristles on hover, ripples on clicks and typing
* **3D cat:** `cat-mesh.js` is generated from the two illustrations by `tools/build_cat_mesh.py` (front view → width, side view → depth, facet colours snapped to the art's palette). `cat3d.js` renders it (About viewport + background). Re-run the script after changing `assets/src/cat-front.png` / `cat-side.png`
* **Interactions:** `main.js` (shared), `portfolio.js` (carousels, lightbox, playground), `contact.js` (brief form), `founders.js`; `cat-glb.js` swaps in `assets/cat.glb` when present
* **Themes:** Dark and Corporate (toggle in the header, remembered per visitor); the accent shifts between the cat's tones as you scroll
* **Content:** Supabase (`data.js`) — portfolio, playground pairs, founders and contact briefs. See [`CONTENT.md`](CONTENT.md); schema in `supabase/schema.sql`
* **Pages:** `index.html` (home) and `founders.html`
* **Smooth Scrolling:** Lenis Momentum Scroll (optional; the page works without it)
* **Typography:** Borg (Logo / Wordmark), Playfair Display (Editorial Display), Inter (Body), JetBrains Mono (HUD)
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
* Import this private repo in Vercel → every push to `main` deploys; every branch gets a preview URL.
