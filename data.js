/* Yunsan Studio — data layer (Supabase REST, no SDK)
   Content lives in the Supabase project "yunsan-studio":
     projects      → Work carousels, lightbox, Playground (rows with before_url + after_url)
     team_members  → face popups (people.js)
     inquiries     → contact form submissions (insert-only from the site)
   The publishable key below is safe in the browser; row-level security decides what it can do. */
(function () {
  'use strict';

  var CONFIG = {
    url: 'https://ukryqlafzmlmwmwiuazk.supabase.co',
    key: 'sb_publishable__9zAVG_kkRG5xmgAVq4whw_DfgMXVWU',
    web3formsKey: 'd3b2dbcf-cc36-47f5-90b9-3e870700be75'
  };

  var CATEGORIES = [
    { id: 'gaming', label: 'Gaming', tone: 'amber', desc: 'Let’s Plays, highlights and esports, cut for retention.' },
    { id: 'documentary', label: 'Documentary', tone: 'ember', desc: 'Long-form stories with research, pacing and voiceover.' },
    { id: 'animation', label: 'Animation', tone: 'gold', desc: '2D characters, explainers and motion graphics.' },
    { id: '3d', label: '3D', tone: 'coral', desc: 'Blender renders, product turntables and scenes.' },
    { id: 'shorts', label: 'Shorts', tone: 'sand', desc: 'Vertical cuts with hooks and captions.' }
  ];

  // Shown only if Supabase can't be reached. Mirrors the sample rows seeded in the database.
  var FALLBACK_PROJECTS = [
    { title: 'Gaming creator showreel', category: 'gaming', year: 2026, runtime: '00:34', summary: 'A fast, high-energy cut for a gaming and collectibles creator: punch-in reactions, pop-up graphics and on-screen captions timed to every beat.', services: ['Editing', 'Motion graphics', 'Captions'], video_url: './assets/reel/showreel-1080.mp4', youtube_id: 'SB5terJo-0M', raw_youtube_id: '5KiPxFdAcLQ', preview_url: './assets/reel/showreel-loop-720a.mp4', thumbnail_url: './assets/reel/showreel-poster.webp', is_sample: false,
      analysis: { runtime: '00:34', fps: 60, resolution: '1920×1080', aspect: '16:9', beats: 31, beat_every_s: 1.1, hard_cuts: 12, first_change_s: 0.97,
        loudness_lufs: -15.8, lra_lu: 1.7, true_peak_db: -3.9, bin_seconds: 2, pace_bins: [2, 1, 1, 0, 0, 2, 2, 3, 3, 3, 1, 2, 2, 2, 3, 2, 2],
        palette: ['#977361', '#d0b8a4', '#456b3b', '#393428', '#654334', '#58b064'],
        techniques: ['Hook under 1 s', 'Captions', 'Pop-up graphics', 'Face-tracked overlay', 'Punch-in zooms', 'Picture-in-picture', 'Meme inserts', 'Glitch transition', 'Animated product showcase'],
        method: 'Measured from the final export: scene detection for visual beats and cuts, EBU R128 for loudness.' } },
    { title: 'Sample — Let’s Play series', category: 'gaming', client: 'Your client here', year: 2026, runtime: '18:40', summary: 'Long-form gameplay cut for retention: dead air removed, punch-ins on reactions, meme SFX on beats.', services: ['Editing', 'Sound design', 'Thumbnails'], result: 'e.g. +32% average view duration', is_sample: true },
    { title: 'Sample — Speedrun highlights', category: 'gaming', client: 'Your client here', year: 2025, runtime: '12:05', summary: 'Fast-paced highlight reel with on-screen timers and splits.', services: ['Editing', 'Motion graphics'], is_sample: true },
    { title: 'Sample — Esports recap', category: 'gaming', client: 'Your client here', year: 2025, runtime: '09:30', summary: 'Tournament recap with commentary sync and stat overlays.', services: ['Editing', 'Graphics'], is_sample: true },
    { title: 'Sample — Faceless history doc', category: 'documentary', client: 'Your client here', year: 2026, runtime: '24:10', summary: 'Scripted documentary with archival footage, map animations and a paced voiceover edit.', services: ['Editing', 'Research', 'Colour'], result: 'e.g. 1.2M views in 30 days', is_sample: true },
    { title: 'Sample — True story explainer', category: 'documentary', client: 'Your client here', year: 2025, runtime: '16:55', summary: 'Narrative explainer built around one interview.', services: ['Editing', 'Sound design'], is_sample: true },
    { title: 'Sample — Animated intro', category: 'animation', client: 'Your client here', year: 2026, runtime: '00:45', summary: 'Hand-built 2D character intro for a channel rebrand.', services: ['2D animation', 'Illustration'], is_sample: true },
    { title: 'Sample — Explainer short', category: 'animation', client: 'Your client here', year: 2025, runtime: '01:30', summary: 'Motion-graphic explainer with kinetic type.', services: ['Motion design', 'Voice sync'], is_sample: true },
    { title: 'Sample — Product turntable', category: '3d', client: 'Your client here', year: 2026, runtime: '00:20', summary: 'Blender product render and turntable loop.', services: ['Blender', 'Lighting', 'Render'], is_sample: true },
    { title: 'Sample — Shorts pack', category: 'shorts', client: 'Your client here', year: 2026, runtime: '60s × 12', summary: 'Twelve vertical cuts from one long-form video, captioned and hooked in the first second.', services: ['Shorts', 'Captions'], is_sample: true }
  ];

  var TOOLS = ['Premiere Pro', 'After Effects', 'Photoshop', 'Illustrator', 'Clip Studio Paint', 'Blender'];
  var FALLBACK_TEAM = [
    { name: 'Yuna', role: 'Co-founder · Lead Editor', photo_url: './assets/yuna.webp', skills: TOOLS, links: {},
      bio: 'Yuna leads the edit at Yunsan Studio. She has worked professionally with multiple clients over the past year and has been editing for three to four years across desktop and mobile platforms. Her work covers long-form YouTube, short-form vertical video, motion graphics and illustration, with a focus on pacing, clarity and keeping audiences engaged.',
      highlights: ['Professional client work since 2025', '3–4 years of editing', 'Desktop and mobile workflows'] },
    { name: 'Insaan', role: 'Co-founder · Strategy & Technology', photo_url: './assets/insaan.webp', skills: TOOLS, links: { x: 'https://x.com/InsaanHD' },
      bio: 'Insaan brings more than ten years of experience in information technology, including helping to build and grow several startups. At Yunsan Studio he leads client partnerships, production workflow and technology, so every project runs on a clear plan from brief to delivery. He also works hands-on across the studio\'s creative toolkit.',
      highlights: ['10+ years in information technology', 'Startup building and growth', 'Client partnerships and delivery'] }
  ];

  function rest(path, init) {
    init = init || {};
    var headers = Object.assign({ apikey: CONFIG.key, 'Content-Type': 'application/json' }, init.headers || {});
    var ctrl = 'AbortController' in window ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 8000) : null;
    return fetch(CONFIG.url + '/rest/v1/' + path, Object.assign({}, init, { headers: headers, signal: ctrl && ctrl.signal }))
      .finally(function () { if (timer) clearTimeout(timer); });
  }

  function getJSON(path, fallback) {
    return rest(path)
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (rows) { return { rows: rows, live: true }; })
      .catch(function () { return { rows: fallback, live: false }; });
  }

  window.YS = window.YS || {};
  window.YS.config = CONFIG;
  window.YS.categories = CATEGORIES;
  window.YS.getProjects = function () {
    return getJSON('projects?select=*&published=eq.true&order=sort.asc,created_at.desc', FALLBACK_PROJECTS);
  };
  window.YS.getTeam = function () {
    return getJSON('team_members?select=*&published=eq.true&order=sort.asc', FALLBACK_TEAM);
  };
  window.YS.sendInquiry = function (row) {
    return rest('inquiries', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(row) })
      .then(function (r) {
        if (!r.ok) return r.text().then(function (t) { throw new Error(t || ('HTTP ' + r.status)); });
        return true;
      });
  };
  window.YS.escape = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
})();
