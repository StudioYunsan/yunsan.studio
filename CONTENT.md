# Updating the site's content

Everything that changes often lives in **Supabase** (project `yunsan-studio`, region Mumbai), not in the code.
Open the Supabase dashboard → **Table Editor**.

## Add a project to Work

Table **`projects`**, one row per video:

| Column | What to put |
|---|---|
| `title` | Project name shown on the card |
| `category` | `gaming`, `documentary`, `animation`, `3d` or `shorts`; picks the carousel |
| `client`, `year`, `runtime` | Shown under the card and in the popup (`runtime` is free text: `18:40`, `60s × 12`) |
| `summary` | One or two sentences for the popup |
| `services` | List, e.g. `{Editing,Sound design,Thumbnails}` |
| `result` | Optional highlight in the accent colour, e.g. `+32% average view duration` |
| `youtube_id` | The part after `v=` in a YouTube link. Gives the thumbnail and the player |
| `video_url` | Instead of YouTube: a direct `.mp4` link (e.g. from the `media` bucket) |
| `thumbnail_url` | Optional custom thumbnail (otherwise YouTube's is used) |
| `sort` | Lower numbers come first within a category |
| `published` | Untick to hide without deleting |

The nine rows called **"Sample — …"** are placeholders (`is_sample = true`, shown with a SAMPLE badge). Delete or overwrite them with real projects.

## Put a project in the Playground (raw → final slider)

On the same row, fill `before_url` and `after_url` with two images or two `.mp4` clips of the same shot (raw and finished).
Optional `before_label` / `after_label` change the corner labels (default *Raw* / *Final*).
Upload files to **Storage → `media`** (public bucket) and paste their public URLs.

## Founders page

Table **`team_members`**: `name`, `role`, `bio`, `photo_url`, `skills` (list) and `links` (JSON, e.g.
`{"instagram": "https://instagram.com/…", "youtube": "https://youtube.com/@…", "email": "you@…"}`).
Set `is_sample` to false once the bio is real (removes the "Profile coming soon" note).

## Project briefs from the contact form

Table **`inquiries`**. Every brief is saved here and also emailed to studio.yunsan@gmail.com via Web3Forms.
Visitors can only add rows; nobody can read them through the website. Change `status` to track progress.

## The 3D cat

Export your Blender cat as **glTF 2.0 (.glb)** with the cat facing the Front view (Numpad 1) and save it as
`assets/cat.glb`. The site picks it up automatically and the model follows the cursor; embedded animations play too.

## Sound

`sound.js` runs the site's audio. First-time visitors choose "Enter with sound" or "Enter quietly" on the loading screen, and the choice is remembered.

* **Music:** `assets/audio/theme.mp3` (loops).
* **Tempo and tone per section:** edit `SCORE` at the top of `sound.js`. `rate` is speed (it also bends the pitch), `cutoff` is brightness in Hz, and `level` is loudness. Contact is slowed and softened on purpose.
* **Effects:** the logo sting, landing hit, tile whoosh, tick and chime are synthesised in the browser. To use real files, put them in `assets/audio/` and fill in `FILES` in `sound.js` (for example `sting: './assets/audio/sting.mp3'`).
* Other scripts can fire an effect with `document.dispatchEvent(new CustomEvent('ys:sfx', { detail: 'chime' }))`. Every tile move also fires `ys:tile` with `{ id, index, dir, changed }`.

## Floating logos

`flow.js` floats small Yunsan cats across the home page. To use your own versions, save them as transparent SVG or PNG files in `assets/logos/` and list them in `LOGO_FILES` at the top of `flow.js`, for example `'./assets/logos/cat-01.svg'`. Each cat on screen picks one of them in turn. If the list is empty, the built-in cat is drawn in the section's colours.
