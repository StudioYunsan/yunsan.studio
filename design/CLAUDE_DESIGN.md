# Designing Yunsan Studio with Claude

This repo is set up so design work happens in Claude and lands here as code.

Design system: **Yunsan Studio** — https://claude.ai/artifact/CscSs3whswnPDBU1xijr2W
(private to Insaan's account; share it with Valkyrie from its Share menu).

## The loop

1. **Design in Claude.** Ask for a Design (e.g. "mock up a showreel section for the Yunsan site").
   The **Yunsan Studio** Design System carries the palette, type and hover language, so mockups match the site.
2. **Iterate on the canvas.** Comment, compare versions, tweak copy yourselves.
3. **Ship it.** When a design is approved, ask Claude to "build this into the site repo".
   Claude edits `index.html` / `styles.css` / `main.js` and pushes a branch.
4. **Preview on Vercel**, merge to `main` → live at yunsan.studio.

## Rules

- **Palette from the cat.** Warm void background, cream text, `amber` as the single accent, `ember` for glows.
- **Say less, louder.** Headlines are one to three words ("Work.", "Let's create."); body copy is one or two sentences.
- **Exaggerated hover, calm rest.** Nothing moves until the visitor does:
  - hero letters magnify under the cursor (dock effect) and turn amber;
  - section titles hop letter-by-letter (`data-wave`);
  - work rows flood amber, the title slides and goes italic, a preview image chases the cursor;
  - nav and footer links roll to an amber copy;
  - the main CTA fills amber, its arrow springs and rotates, and the button is magnetic.
- **Type:** Playfair Display for headlines (italic + `muted` for the second beat), Inter Light for reading, JetBrains Mono uppercase for every label.
- **Shape:** 1px hairlines, 2px corners, no shadows except the floating work preview.
- **3D:** the low-poly cat (`cat3d.js`) lives in the About viewport and turns to watch the cursor. Colours and shape live in that file's `PAL` and `sculpt()`.
- **Accessibility:** everything respects `prefers-reduced-motion`; split letters keep a screen-reader label.

## Where things live

| Thing | Path |
|---|---|
| Tokens | `design/tokens.css` (mirrored at the top of `styles.css`) |
| Page | `index.html` |
| Styles | `styles.css` (plain CSS, no build step) |
| Interactions | `main.js` |
| 3D cat | `cat3d.js` (no dependencies) |
| Images / renders | `assets/` |
| Fonts | `Borg.ttf` at repo root (not yet committed — add it) |
