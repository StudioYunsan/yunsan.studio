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
    /* Gaming & let's play: added with our first gaming edit, snubzirl's Rocket League challenge (Yunsan, 2026-12-25).
       It comes first so Tommy Winkler's "coming soon" tile, at the end of the IRL row, still follows it. */
    { id: 'gaming', label: 'Gaming & Let’s Play', noun: 'gaming', tone: 'amber', desc: 'Let’s plays and gaming challenges.' },
    /* IRL & talking head: real-life and talk-to-camera videos (unboxings, challenges, vlogs). */
    { id: 'irl', label: 'IRL & Talking Head', noun: 'talking-head', tone: 'amber', desc: 'Unboxings, challenges and talk-to-camera videos, with a hook, captions and pop-ups.' },
    { id: 'documentary', label: 'Documentary', tone: 'ember', desc: 'Long-form stories with research, pacing and voiceover.' },
    { id: '3d', label: '3D', tone: 'coral', desc: 'Blender renders, product turntables and scenes.' },
    { id: 'shorts', label: 'Shorts', tone: 'sand', desc: 'Vertical cuts with hooks and captions.' }
  ];
  // old types that were folded into IRL ('gaming' is a real type of its own since 2026-12-25)
  var OLD_TYPE = { animation: 'irl', entertainment: 'irl' };

  // Shown only if Supabase can't be reached. Real work only, the same rows the database publishes.
  var FALLBACK_PROJECTS = [
    { title: 'Opening Minecraft Mystery Plushies!', category: 'irl', client: '', year: 2026, runtime: '00:34', summary: 'A 34-second Minecraft blind-box unboxing reel, made for our portfolio: a mystery-box intro, a slide-by-slide look at all seven Series 2 clip-on plushies, then one opened on camera to reveal the fox.', services: ['Editing', 'Motion graphics', 'Captions'], video_url: './assets/reel/showreel-1080.mp4', youtube_id: '9CmDnpDmmQI', raw_youtube_id: '5KiPxFdAcLQ', preview_url: './assets/reel/showreel-loop-720a.mp4', thumbnail_url: './assets/work/thumbs/minecraft-plush-unboxing.webp', is_sample: false,
      analysis: { runtime: '00:34', fps: 30, resolution: '1920×1080', aspect: '16:9', beats: 32, beat_every_s: 1.1, hard_cuts: 10, first_change_s: 0.97,
        loudness_lufs: -15.8, lra_lu: 1.7, true_peak_db: -3.9, bin_seconds: 2, pace_bins: [3, 2, 3, 2, 3, 2, 2, 3, 1, 2, 2, 1, 1, 1, 1, 1, 2],
        palette: ['#574c3f', '#1c1912', '#9d7b6a', '#d4c3b3', '#258b0e', '#62b99d'],
        techniques: ['Hook under 1 s', '3D title', 'Mystery-box reveal', 'Product carousel', 'Face-tracked pixel shades', 'Captions', 'Picture-in-picture', 'Punch-in zooms', 'Glitch transitions', 'Meme inserts', 'Pop-up arrows and props'],
        method: 'Measured from the final export: scene detection plus a frame-by-frame check for visual beats and cuts, EBU R128 for loudness.' } },
    { title: "Eating Fast Food Items I've NEVER TRIED BEFORE For 24 HOURS!!", category: 'irl', client: '', year: 2026, runtime: '00:16', summary: 'A 16-second vlog intro: a hand-drawn burger shack that comes alive, a paint-stroke wipe into the car, a pink 3D “24 HOURS” title, an animated subscribe pop-up and punchy pop-up captions.', services: ['Editing', 'Motion graphics', 'Captions'], video_url: null, youtube_id: 'PGdjDl4ph8E', preview_url: null,   /* our loop + file were cut from the old edit with the error (Yunsan, 2026-12-11): the still shows until there's an export of the fixed one */ thumbnail_url: './assets/work/thumbs/daisy-sue-intro.webp', is_sample: false,
      analysis: { runtime: '00:16', fps: 30, resolution: '1920×1080', aspect: '16:9', beats: 24, beat_every_s: 0.7, hard_cuts: 2, first_change_s: 0.07,
        loudness_lufs: -9.5, lra_lu: 3.2, true_peak_db: 0.3, bin_seconds: 2, pace_bins: [5, 3, 3, 3, 3, 2, 4, 1],
        palette: ['#221b1f', '#6c4641', '#fbfaf8', '#b8898d', '#738694', '#d3c6c0'],
        techniques: ['Hook under 1 s', 'Neon title pop-in', 'Illustrated 2D scene', 'Food props popping in', 'Kinetic type', 'Paint-stroke wipe', 'Colour flashes', 'Pop-up stickers', '3D title', 'Animated subscribe button', 'Pop-up captions'],
        method: 'Measured from the final export: scene detection plus a frame-by-frame check for visual beats and cuts, EBU R128 for loudness.' } },
    { title: '24 Hours in a Free Candy Van', category: 'irl', client: '', year: 2026, runtime: '00:29', summary: 'A 29-second re-edit of MindSquire’s “24 Hours in a Free Candy Van”, cut from the same raw footage. Watch the raw upload next to our cut on the before/after page.', services: ['Editing', 'Captions'], youtube_id: 'okbCxUhQ0u8', thumbnail_url: './assets/work/thumbs/mindsquire-candy-van.webp', raw_youtube_id: '9zZAoDGlw6E', is_sample: false },
    { title: 'I Ate Like TikTok Mukbangers For 24 Hours pls help', category: 'irl', client: '', year: 2026, summary: 'A re-edit of Emily Roz’s “I Ate Like TikTok Mukbangers For 24 Hours pls help”, cut from the same raw footage. Watch the raw upload next to our cut on the before/after page.', services: ['Editing', 'Captions'], youtube_id: 'bqIbJEcDR68', thumbnail_url: './assets/work/thumbs/emily-roz-mukbang.webp', raw_youtube_id: 'OqCjlwckxs4', is_sample: false },
    { title: 'Every Goal Has to Be FASTER Than the Last... (Rocket League Challenge)', category: 'gaming', client: '', year: 2026, summary: 'Our edit of snubzirl’s Rocket League challenge, “Every Goal Has to Be FASTER Than the Last”.', services: ['Editing'], youtube_id: 'j4TM68i_x90', thumbnail_url: 'https://i.ytimg.com/vi/j4TM68i_x90/maxresdefault.jpg', is_sample: false }
  ];

  var TOOLS = ['Premiere Pro', 'After Effects', 'Photoshop', 'Illustrator', 'Clip Studio Paint', 'Blender'];
  /* Bios stay short on purpose: one line, then cards. Fill `work` with { title, url, thumb } and
     `ties` with client or collaborator names. Until a person has their own, the card shows the
     studio's real projects and posts instead (people.js), never empty frames. */
  var FALLBACK_TEAM = [
    { name: 'Yuna', role: 'Co-founder', photo_url: './assets/yuna.webp', skills: TOOLS, links: {},
      line: 'Lives in the timeline. Pacing, motion, the first three seconds.', work: [], ties: [] },
    { name: 'Insaan', role: 'Co-founder', photo_url: './assets/insaan.webp', skills: TOOLS, links: { instagram: 'https://www.instagram.com/insaanhd/', x: 'https://x.com/InsaanHD', linktree: 'https://linktr.ee/insaanHD' },
      line: 'Edits, and keeps every project on plan from brief to delivery.', work: [], ties: [] }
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
  /* The clips cut tall from our videos: seven moments from each, every one a 360x640, 30 fps, silent loop with a
     still from the same frame. The Work wall's Shorts row, the Shorts page and the opener all read these.
     Each moment is [start in the source (s), length (s), what it shows, file number]; clip = clip + N + '.mp4',
     still = still + N + '.webp'. A moment's own video plays on from its start in the Shorts player, so keep
     each set in time order. */
  window.YS.clipSets = [
    { from: 'Minecraft unboxing', yt: '9CmDnpDmmQI', video: './assets/reel/showreel-1080.mp4', clip: './assets/shorts/s', still: './assets/reel/tall/t',
      moments: [[0.3, 1.9, 'Hook in 1 s', 1], [2.2, 3, 'Mystery box', 2], [6.2, 3, 'Product carousel', 3], [10.3, 1.9, 'Pixel shades', 4],
        [12.2, 2, 'Pop-up count', 5], [27.2, 2, 'Punch-in zoom', 8], [29.2, 3, 'Arrows and props', 9]] },
    { from: 'Daisy Sue', yt: 'PGdjDl4ph8E', video: './assets/work/daisy-sue-1080.mp4', clip: './assets/shorts/d', still: './assets/shorts/tall/d',
      moments: [[0, 1.3, 'Neon hello', 1], [1.5, 1.9, 'Type-on title', 2], [3.4, 1, 'Food props pop', 3], [4.4, 1.6, 'Paint-stroke wipe', 4],
        [7.8, 3.2, 'Subscribe pop-up', 5], [12.3, 1.5, 'Pop-up captions', 6], [13.8, 1, 'Colour flash', 7]] }
  ];
  /* Our vertical portfolio showreels, in the order to show them (Yunsan, 2026-12-11: Daisy Sue first, the new one second, the third one third). The first screen stands them up as its tiles (the middle one
     first), and a tile with no showreel yet runs the shorts above. Add a reel here and it takes the next slot.
     src is the small loop for tiles (a reel without one yet shows its poster still); full (optional) is the sharper file the player opens; line is one honest sentence;
     yt (optional) is the reel's own YouTube Short, linked from the player. */
  window.YS.showreels = [
    { title: 'Daisy Sue showreel', src: './assets/hero/daisy-showreel-540.mp4', poster: './assets/hero/daisy-showreel-thumb.webp', len: '0:18',
      full: './assets/hero/daisy-showreel-1080.mp4', yt: 'sGYkuRkoD5c', line: 'A vertical showreel cut from our Daisy Sue video.' },
    /* 2026-12-11 new showreel (Yunsan calls it the Brent showreel). The site uses the 4K upload (YouTube picks the quality per screen); the 1080p one,
       wg7hWTt42nI, is for Instagram and other socials. No self-hosted loop yet: until Yunsan's export is cut into
       src/full, the tiles show YouTube's own thumbnail of it (still), and it plays in YouTube's player. */
    { title: 'BrentTV showreel', poster: './assets/hero/brenttv-showreel-thumb.webp', yt: 'HungFYNeRHQ',
      line: 'Our newest vertical showreel.' },
    /* 2026-12-11 third showreel: the site uses the 4K upload; the other one, mvcpGUbKuZk, goes public on 2026-12-12
       for socials. Same as the one above: a YouTube thumbnail still until there's an export to cut a loop from. */
    { title: 'MindSquire showreel', poster: './assets/hero/mindsquire-showreel-thumb.webp', yt: 'zBoZMI20wlQ',
      line: 'Our third vertical showreel.' },
    /* 2026-12-13 fourth showreel, cut from our Emily Roz edit (slot 04). Yunsan's own vertical thumbnail. */
    { title: 'Emily Roz showreel', poster: './assets/work/thumbs/emily-roz-showreel.webp', yt: '3iCecJykBSA',
      line: 'A vertical showreel cut from our Emily Roz edit.' }
  ];
  /* The video the Work screen opens on, and the first one in its lists (by its YouTube id). Yunsan, 2026-11-16:
     Daisy Sue first. Change it here; the rest keep their usual order. */
  window.YS.workFirst = 'PGdjDl4ph8E';
  /* Who is on camera in each video (by YouTube id), shown as "ft. Name ↗" in the Work player and linked to their channel.
     Featured, not clients: BrentTV, Daisy Sue, MindSquire, Emily Roz and snubzirl are the creators in our edits (Yunsan, 2026-11-16, 2026-12-11 and 2026-12-25). */
  window.YS.featuring = {
    '9CmDnpDmmQI': { name: 'BrentTV', href: 'https://www.youtube.com/@brenttv' },
    'PGdjDl4ph8E': { name: 'Daisy Sue', href: 'https://www.youtube.com/channel/UCjUzm4Zvgg4gGqWmszYIneg' },
    'sGYkuRkoD5c': { name: 'Daisy Sue', href: 'https://www.youtube.com/channel/UCjUzm4Zvgg4gGqWmszYIneg' },
    'okbCxUhQ0u8': { name: 'MindSquire', href: 'https://www.youtube.com/@MindSquire' },
    'bqIbJEcDR68': { name: 'Emily Roz', href: 'https://www.youtube.com/@myriadrecipes' },
    'j4TM68i_x90': { name: 'snubzirl', href: 'https://www.youtube.com/@snubzirl' }
  };
  /* Edits we're working on now, shown on Work as plainly labelled "Coming soon" tiles: not playable, not counted as
     videos, never in the player. The picture is the YouTube thumbnail of the raw footage upload (raw_yt), and
     the tile says so, until our edit is done. When it is, move it to a real projects row (and YS.featuring) and
     delete it here. Yunsan, 2026-12-12: Tommy Winkler (4.91M subs). */
  window.YS.comingSoon = [
    /* Entry options: hides = a published projects row (by its YouTube id) shown as coming soon instead, not counted and
       not playable, until the entry is deleted. thumb = our own picture. category 'shorts' + tall = a 9:16 card in the
       Shorts row, which also takes the next free slot in the first screen's showreel fan.
       Emily Roz's final edit and showreel came out of here on 2026-12-13. */
    { title: 'I Ate The SPICIEST Fast Food In America!', category: 'irl', raw_yt: 'roTlL4WMqXQ',
      creator: 'Tommy Winkler', href: 'https://www.youtube.com/@tommywinkler' }
  ];
  /* Clients and creators we've actually worked with. The Studio section lists them under the toolkit ("Worked with").
     Real ones only, in the order to show them. href (optional) is their own page; via names where it goes. */
  window.YS.clients = [];
  /* YouTube thumbnails for the showreels that have no poster of our own yet. YouTube doesn't make the tall one
     (oardefault) for every upload, and a missing thumbnail often comes back as a small grey placeholder (120x90) with
     no error at all, so a picture that fails OR loads that small steps down: oardefault, then hqdefault (always made
     once the video is processed; a tall video sits in its middle, so object-fit: cover shows just the frame), then
     the same two for the other upload of the same reel (ytTwin: the 1080p copies for socials). */
  window.YS.ytTwin = { 'HungFYNeRHQ': 'wg7hWTt42nI', 'zBoZMI20wlQ': 'mvcpGUbKuZk' };
  function ytStep(t) {
    // the sharp 1280px thumbnail isn't made for every upload either: step down to hqdefault
    var big = t && t.tagName === 'IMG' && /i\.ytimg\.com\/vi\/([^/]+)\/maxresdefault\.jpg/.exec(t.currentSrc || t.src);
    if (big) { t.src = 'https://i.ytimg.com/vi/' + big[1] + '/hqdefault.jpg'; return; }
    var m = t && t.tagName === 'IMG' && /i\.ytimg\.com\/vi\/([^/]+)\/(oardefault|hqdefault)\.jpg/.exec(t.currentSrc || t.src);
    if (!m) return;
    var orig = t.getAttribute('data-yt0') || m[1];
    t.setAttribute('data-yt0', orig);
    var twin = window.YS.ytTwin[orig];
    var next = m[2] === 'oardefault' ? 'https://i.ytimg.com/vi/' + m[1] + '/hqdefault.jpg'
      : (twin && m[1] !== twin ? 'https://i.ytimg.com/vi/' + twin + '/oardefault.jpg' : '');
    if (next) t.src = next;
  }
  document.addEventListener('error', function (e) { ytStep(e.target); }, true);
  document.addEventListener('load', function (e) { var t = e.target; if (t && t.tagName === 'IMG' && t.naturalWidth && t.naturalWidth <= 120) ytStep(t); }, true);
  // the showreel's moments on their own (the opener cuts between their stills)
  window.YS.reelMoments = window.YS.clipSets[0].moments;
  window.YS.fallbackTeam = FALLBACK_TEAM;
  window.YS.getProjects = function () {
    // placeholder "Sample" rows never reach the page, so they aren't downloaded either
    // Animation is a skill, not a kind of video (Yunsan, 2026-11-14): rows still typed 'animation' show as Entertainment
    return getJSON('projects?select=*&published=eq.true&is_sample=not.is.true&order=sort.asc,created_at.desc', FALLBACK_PROJECTS)
      .then(function (res) { (res.rows || []).forEach(function (p) { if (p && !p.is_sample && OLD_TYPE[p.category]) p.category = OLD_TYPE[p.category]; }); return res; });
  };
  /* One shared list of work for every part of the page. Work (the channels), the Playground
     slider and the video popup all read the same projects from here, and when one of them shows
     a project it says so with select(), so the others can follow along instead of drifting. */
  function WorkStore() { this.all = []; this.real = []; this.feat = null; this.current = null; this.subs = []; }
  /* Portfolio pieces aren't client work: a name listed here never shows as a client (the database rows still
     carry it), and the summary drops the "for …" that names it */
  var NOT_CLIENTS = /^(your client here|brenttv)$/i;
  function portfolioOnly(p) {
    if (!p || !p.client || !NOT_CLIENTS.test(p.client)) return p;
    var name = p.client;
    return Object.assign({}, p, { client: '', summary: String(p.summary || '').replace(new RegExp(' for ' + name + ', one of his regular reels', 'i'), ' reel, made for our portfolio').replace(new RegExp(' for ' + name, 'gi'), '') });
  }
  WorkStore.prototype.load = function (rows) {
    this.all = (rows || []).map(portfolioOnly);
    // samples never reach the page, nor a video set back to "coming soon" (YS.comingSoon[].hides)
    var hidden = (window.YS.comingSoon || []).map(function (u) { return u.hides; }).filter(Boolean);
    this.real = this.all.filter(function (p) { return !p.is_sample && hidden.indexOf(p.youtube_id) < 0; });
    this.feat = this.real.filter(function (p) { return p.video_url || p.youtube_id; })[0] || null;
    return this;
  };
  WorkStore.prototype.inCategory = function (id) { return this.real.filter(function (p) { return p.category === id; }); };
  /* Every short, in one list for the Work wall and the Shorts page alike: the clips cut tall from our videos
     (YS.clipSets), then any real project in the Shorts category (a new row in the data shows up in both places). */
  WorkStore.prototype.shorts = function () {
    var real = this.real, out = [], used = [];
    // every clip set, in order, each tied to the project whose video it was cut from
    window.YS.clipSets.forEach(function (set, si) {
      var src = real.filter(function (p) { return p.video_url === set.video; })[0] || (si === 0 ? this.feat : null);
      if (src) used.push(src);
      set.moments.forEach(function (m) {
        out.push({ p: src, video: set.video, at: m[0], len: m[1], label: m[2], from: set.from, moment: true, clip: set.clip + m[3] + '.mp4', poster: set.still + m[3] + '.webp' });
      });
    }, this);
    real.forEach(function (p) {
      if (p.category !== 'shorts' || used.indexOf(p) > -1 || !(p.video_url || p.preview_url)) return;
      out.push({ p: p, video: p.video_url || p.preview_url, at: 0, len: 0, label: String(p.title || ''), clip: p.preview_url || '', poster: p.thumbnail_url || '' });
    });
    out.source = used[0] || null;
    out.sources = used;
    return out;
  };
  WorkStore.prototype.on = function (fn) { this.subs.push(fn); };
  WorkStore.prototype.select = function (p, from) {
    if (!p || p === this.current) return;
    this.current = p;
    this.subs.forEach(function (fn) { fn(p, from); });
  };
  window.YS.work = new WorkStore();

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
  // a drawing from the contact form's "Draw it" pad: public bucket "doodles", anyone may add (never read back, change
  // or delete) a PNG named like the enquiry's reference. Resolves to the picture's public link.
  window.YS.uploadDoodle = function (name, blob) {
    return fetch(CONFIG.url + '/storage/v1/object/doodles/' + encodeURIComponent(name), {
      method: 'POST', headers: { apikey: CONFIG.key, 'Content-Type': 'image/png', 'x-upsert': 'false' }, body: blob
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return CONFIG.url + '/storage/v1/object/public/doodles/' + encodeURIComponent(name);
    });
  };
  window.YS.escape = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
})();
