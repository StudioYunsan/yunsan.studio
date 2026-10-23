# Designing Yunsan Studio with Claude

This repo is set up so design work happens in Claude and lands here as code.

Design system: **Yunsan Studio** — https://claude.ai/artifact/CscSs3whswnPDBU1xijr2W
(private to Insaan's account; share it with Yuna from its Share menu).

## The loop

1. **Design in Claude.** Ask for a Design (e.g. "mock up a 3D showreel section for the Yunsan site").
   The **Yunsan Studio** Design System is set as the default, so every mockup uses
   the Void Black palette, Playfair/Inter/JetBrains Mono, gold accent and HUD details automatically.
2. **Iterate on the canvas.** Comment, compare versions, tweak copy yourselves.
3. **Ship it.** When a design is approved, ask Claude to "build this into the site repo".
   Claude edits `index.html` (Tailwind classes using the `brand-*` tokens) and pushes a branch / PR.
4. **Preview on Vercel**, merge to `main` → live at yunsan.studio.

## Rules the design system enforces

- Background is always `brand-bg` / `brand-surface` — no light mode.
- Gold (`#d4af37`) is an accent: focus states, HUD dots, 1px dividers. Never large fills.
- Headlines: Playfair Display, frequently italic with a muted second word ("Visual *Awe.*").
- Labels/nav: JetBrains Mono, 9–11px, uppercase, 0.2em+ tracking.
- Corners: `rounded-sm` (2px). Borders are 1px hairlines at low opacity.
- Motion: slow reveals (1.2s, `cubic-bezier(0.16,1,0.3,1)`), noise overlay, HUD scanlines.
- 3D / Blender: viewport-style frames with coordinate readouts (see About section placeholder).

## Where things live

| Thing | Path |
|---|---|
| Tokens | `design/tokens.css` (mirrored in the Tailwind config in `index.html`) |
| Page | `index.html` |
| Images / renders | `assets/` (put Blender renders, `.glb`, showreel clips here) |
| Fonts | `Borg.ttf` at repo root (not yet committed — add it) |
