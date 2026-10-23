# Yunsan Studio

> Boutique post-production studio specializing in high-retention gaming, faceless documentaries, and bespoke 2D animation.

## Overview
* **Architecture:** Static HTML5 / Vanilla JS
* **Styling:** Tailwind CSS (Void Black `#050507` theme)
* **Smooth Scrolling:** Lenis Momentum Scroll
* **Typography:** Borg (Logo / Wordmark), Playfair Display (Editorial Display), Inter (Body), JetBrains Mono (HUD)
* **Form Handler:** Web3Forms integration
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
