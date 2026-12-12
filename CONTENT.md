# Updating the site's content

Everything that changes often lives in **Supabase** (project `yunsan-studio`, region Mumbai), not in the code.
Open the Supabase dashboard → **Table Editor**.

## Add a project to Work

Table **`projects`**, one row per video:

| Column | What to put |
|---|---|
| `title` | Project name shown under the channel screen and in the popup |
| `category` | `irl` (IRL & talking head), `documentary`, `3d` or `shorts`; picks the channel |
| `client`, `year`, `runtime` | Shown under the card and in the popup (`runtime` is free text: `18:40`, `60s × 12`) |
| `summary` | One or two sentences for the popup |
| `services` | List, e.g. `{Editing,Sound design,Thumbnails}` |
| `result` | Optional highlight in the accent colour, e.g. `+32% average view duration` |
| `youtube_id` | The part after `v=` in a YouTube link. Gives the thumbnail and the player |
| `video_url` | Instead of YouTube: a direct `.mp4` link (e.g. from the `media` bucket) |
| `thumbnail_url` | Optional custom thumbnail (otherwise YouTube's is used) |
| `preview_url` | Optional short silent `.mp4` loop that plays on the channel screen |
| `sort` | Lower numbers come first within a channel |
| `published` | Untick to hide without deleting |

The rows called **"Sample — …"** are placeholders (`is_sample = true`). The site no longer shows them, so they can be deleted whenever you like.

**Channels.** Under the featured reel, the Channels screen lists every category as a TV channel. A channel with real projects plays the first one (add a `preview_url` loop for best results), with a strip of the others underneath once there are two or more. A channel with nothing public yet plays a short style demo built into the site, labelled "Style demo", with a button to brief that kind of video. As soon as a real project lands in a category, its demo steps aside on its own. The demo wording lives in `DEMO` and `DEMOS` in `portfolio.js`.

## Raw → Final (the slider, now a view inside Work)

On the same row, fill `before_url` and `after_url` with two images or two `.mp4` clips of the same shot (raw and finished).
Optional `before_label` / `after_label` change the corner labels (default *Raw* / *Final*).
Upload files to **Storage → `media`** (public bucket) and paste their public URLs.

## Bios (the Yuna and Insaan pop-ups in Studio)

The pop-ups are deliberately short: role, name, one line, three **Work** slots, a **Worked with** row,
tools and social icons. Empty slots shimmer and read "soon" until you fill them.

Fill them in `data.js` (`FALLBACK_TEAM`), or in Supabase table **`team_members`** if you add the columns:

- `line`: one short sentence (under ~70 characters).
- `work`: up to three `{ "title": "…", "url": "https://youtu.be/…", "thumb": "./assets/…" }`.
- `ties`: up to four client or collaborator names, e.g. `["Channel A", "Brand B"]`.
- Also `name`, `role`, `photo_url`, `skills` (list) and `links` (JSON, e.g.
  `{"instagram": "https://instagram.com/…", "youtube": "https://youtube.com/@…", "email": "you@…"}`).

A live row without `line`, `work` or `ties` borrows them from `data.js` by name. The long `bio` is no longer shown.

## Clients ("Worked with")

The Studio section shows a quiet **Worked with** row under the toolkit. The names come from `YS.clients` in `data.js`:
`{ name: 'Client name', href: 'https://their page', via: 'Instagram' }`. Real clients only, in the order to show them.
An Instagram link gets the Instagram icon. With the list empty, the row is hidden.

## Socials

Instagram, YouTube, X, LinkedIn, GitHub and Linktree cards get their brand colour and icon automatically from the link
(`people.js`, `decorate`). Any new `<a class="soc">` or link inside `.socials` is picked up the same way.

The first screen also has its own socials (`nav.hero-socials` in the hero of `index.html`): a slim rail on the left
edge on desktop and a row under the intro text on screens under 1000px. To add YTJobs later, copy one of the `<a class="hs ...">` lines, point it at the profile,
and give it the class `hs yj` (its tint is already in styles.css).

## Project briefs from the contact form

Table **`inquiries`**. Every brief is saved here and also emailed to contact@yunsan.studio via Web3Forms.
Visitors can only add rows; nobody can read them through the website. Change `status` to track progress.

The form is a quick hello on purpose: name, email, "What are you working on?" (one line) and an optional link.
Budget, timeline, footage and the rest of the brief are asked in the reply email or on a call, so the
`budget`, `timeline`, `company` and `alt_contact` columns stay empty for new rows. When a visitor arrives through a
"Brief one like it" / "Want one like this?" button, the hidden `#f-type` select keeps that video type and it is
saved in `project_types`. Sending the form is the consent (the privacy note sits next to the "Say hi" button).

## The 3D cat

Export your Blender cat as **glTF 2.0 (.glb)** with the cat facing the Front view (Numpad 1) and save it as
`assets/cat.glb`. The site picks it up automatically and the model follows the cursor; embedded animations play too.

## Sound

`sound.js` runs the site's audio. First-time visitors choose "Enter with sound" or "Enter quietly" on the loading screen, and the choice is remembered.

* **Music:** `assets/audio/music.mp3`, the only track (loops). It is "Daylight", an original 62-second seamless loop (F major, 124 BPM, electric piano, bouncy bass, plucky hook) made for the site with `tools/music` (`python3 tools/music/render.py daylight out.wav`), so there is no licence to worry about. Pitched sound effects follow `KEY_HZ` in sound.js, so set that to the new home note too. To swap it, save a loopable track over `music.mp3` and bump the `?v=` number on `MUSIC` in sound.js so browsers drop their cached copy.
* **Volume slider:** the slider in the dock's sound pill (the bars beside it turn sound on and off) sets the music volume, 0 to 100, remembered per browser (`ys-vol`). Moving it up also turns the sound on. 60 is the level the music was mixed at (`VOL_DEFAULT` in `sound.js`).
* **Music waves:** `waves.js` draws three ribbons of thin lines in time with the track itself: `tools/waves/analyse.py` maps `music.mp3` (bass, mids, highs 30 times a second, and every kick) into `TRACK` at the top of waves.js, and the page looks up where the track is playing (`YS.audioClock` in sound.js). If you change `music.mp3`, run `python3 tools/waves/analyse.py assets/audio/music.mp3` and paste the output into `TRACK`. The canvas sits inside the section on screen, behind all its content, so videos, the 3D studio and cards are never covered.
* **Tempo and tone per section:** edit `SCORE` at the top of `sound.js`. `rate` is speed (it also bends the pitch), `cutoff` is brightness in Hz, and `level` is loudness. Contact is a touch slower and softer on purpose.
* **Effects:** save real files in `assets/audio/` as `sting.mp3` (entering with sound), `land.mp3` (page lands), `whoosh.mp3` (tile moves), `tick.mp3` (small clicks) and `chime.mp3` (a tour quest is done). Any that are missing are synthesised in the browser instead. Each one's loudness is in `LEVEL` in `sound.js`.
* **Licences:** only ship music and effects your plan allows on a business website (for Epidemic Sound that means Pro, Business or Enterprise, not Creator).
* Other scripts can fire an effect with `document.dispatchEvent(new CustomEvent('ys:sfx', { detail: 'chime' }))`. Every tile move also fires `ys:tile` with `{ id, index, dir, changed }`.

## Entry screen (sound and look)

Shown once per visit (per browser tab), with last time's choices already selected. Reloading in the
same tab skips it. To see it again at any time, open the site with `?intro` (the footer's
"Sound & look" link does this). Scrolling no longer skips it: only Enter, or Escape for a quiet start.

## Floating logos

Removed (2026-11-13). The little crew that floated over every screen (`flow.js`) was the single heaviest thing on the page for slower computers: a full-screen layer redrawn 30 times a second over the videos. It's gone on purpose; please don't bring it back.

## One list of work for the whole page

`YS.work` (in `data.js`) holds the projects once. Work (channels), the Playground slider and the
video popup all read from it, and each tells the others which project it is showing, so picking a
project in one moves the other to the same project (the Playground only when that project has raw
footage).

## Work: the player and "Up next"

Work is one screen. On the left, the **player** shows the chosen video: while Work is on screen it loops the
project's `preview_url` without sound (slow phones, data saver and reduced motion keep the poster), and Watch,
a tap on the picture or a row in the list plays the whole `video_url` right there with sound, never in a pop-up
(tap to pause, speaker to mute, the thin bar to jump, ✕ to go back). It stops when the page moves off Work.
On the right, **Up next** lists every real project (in the order of `YS.categories`), then the vertical
showreels from `YS.showreels`, then one "Your video here" slot that opens the form. The filters on top are the
video types with honest counts (a type with nothing yet shows 0, and its filter says so above the slot). Phones
stack the player, its buttons and then the list. A new row in the `projects` table shows up in the list by itself.

Under the player: **Raw vs final** (projects with raw footage) swaps the player for the raw-vs-final slider (the
old Playground section; old `#playground` links open it), and "How we cut it" opens the measured breakdown for a
project with an `analysis`, or the short recipe in `RECIPE` (portfolio.js) otherwise.

## The player

The pop-up player is now only for "How we cut it" and YouTube-only projects (`watchProject` → `openLightbox` → `player()` in portfolio.js). It has its own controls: the seek bar is the
edit's pace from `analysis.pace_bins` (a plain bar without one), a live "beats" counter, ½× and ¼× slow-mo,
mute and full screen, an ambient glow sampled from the picture (off on slow phones), and an end card with
"Want one like this?", Replay and "See the raw footage". Keys: space or K, ← → or J L (5 s), M, F, 0–9.
YouTube-only projects still use YouTube's own player.

## Video volume

Every video on the page starts at 40% volume (`VIDEO_VOL` in `portfolio.js`), because the showcase
files are mastered loud. Visitors can still turn it up in the player.

## Raw to final

The raw side plays best from a file: set `raw_url` to an mp4 (put it in `assets/reel/`) and both
sides play in sync right on the page. With only `raw_youtube_id`, "Watch raw" opens the raw footage in the same popup as the final
(embedded YouTube player), and the slider tries to play YouTube silently beside the final; if the browser or YouTube blocks that, a "Play raw + final" button appears
and starts both on a tap.

## Bonus level: the playable "Brief to final cut"

The game now sits after the contact form as a "Bonus level" (footer link, `#process`), out of the main nav. It is a 10–20 second game (`process-game.js`): six one-tap levels (say hi, pick a
vibe, hold to sign, grab a slot, cut the dead air, mash to render) against a clock. The best time is
kept in the visitor's browser, finishing completes the "Speedrun brief to final cut" tour quest, and
the win card links to the brief form. Level wording lives in `LEVELS` at the top of the file.

## The crew: cat, panda, rabbit, fox

A Cat / Panda / Rabbit / Fox switch sits at the top of the Studio viewport. Picking one swaps the 3D model
(`assets/<name>.glb` through `cat-glb.js`, or the drawn version when WebGL is off) and makes it the lead:
every peek (over the Work screen, the Raw to final slider, the brief form, the Bonus level) ducks and pops
back up as that one, and the small studio avatars switch to it. Left alone, each peek starts as a different
member of the crew and swaps to the next one every time it ducks. The hero cat stays the cat.

The panda, rabbit and fox are Blender models like the cat, in `assets/src/yunsan_<name>.blend`. They are
built by `tools/build_mascots.py` (shapes, facet colours, ears and eyes are all in that file), then exported
by `tools/mascots_to_web.py` to `assets/<name>.glb` and `mascot-meshes.js`. You can also open a .blend,
edit it by hand and only run the export. The panda is also Coach Panda next to the Bonus level game (its
lines are in `CHEER` in `process-game.js`).

## Payments

The "We take it all" card beside the contact form (`#pay` in index.html) lists PayPal, Wise, card, bank
transfer, UPI and crypto, with a short welcome line under them (`.pb-foot`: a bold sentence, then a quieter one). Edit the `li.pm` items to add or drop a method; `--pm` sets each card's colour.

## Contact, mini games and the blog teaser

- **Let's talk** (`.cx` in index.html, CSS block "CONTACT, personable"): our two faces, "Let's talk." and one
  line on top; then the quick hello form, with the "We take it all" card and the email (tap to copy, plus an
  Instagram DM button) beside it; then the blog card with the three newest posts. Phones stack it in that order.
  Keep the text short here: the details come in the reply. Studio ("Built on one obsession") comes after
  Contact, just before the footer.
- **Idea machine** (`#spin`, logic in `quest.js`) is at the bottom of the Bonus level, hosted by the 3D fox.
  Each pull gets one to three stars; three stars is a jackpot. Lines are in `LINES`.
- **Blog**: the card at the end of Contact (`.blog-soon.blog-live`, `#home-posts`, filled by people.js from blog-data.js).
- **Background:** nothing floats over the page any more: the music-reactive wave lines and then the floating crew (`flow.js`) were removed, the first because it rendered badly, the second because it slowed weaker computers.

## Packages (no price list)

The service pages and the cost post show **Build your package** (`.pack` in the HTML, CSS block "Build your package" in
styles.css): "The core cut" every edit gets, then add-on cards (Entry hook, Captions, Motion graphics, Advanced animations,
Color grading, Sound design, Punch-ins and face effects, Shorts from your video). The same block is copied into
`youtube-video-editing.html` and `blog/youtube-editor-cost.html` (and the test page `lab-talking-head.html`); change them together.
No starting price is shown anywhere (Yunsan, 2026-11-17): the price comes in writing before we start.
