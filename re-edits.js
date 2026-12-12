/* Yunsan Studio — before/after pairs for the re-edit page (re-edit.html).
   Served at /before-after (one shared page for outreach emails); #<slug> opens a given pair, e.g. /before-after#daisysue.

   HONESTY RULES (Yunsan's): real footage only. "before" is the footage exactly as we got it, "after" is our cut.
   Never fill a side with a stand-in clip, and never draw anything over either video (they stay fully opaque).

   Each side is either a YouTube id ({ yt: '…' }, with an optional poster: our own thumbnail, shown until the first play)
   or a self-hosted file ({ src: './assets/…mp4', poster: '…' }).

   pending: true   = no raw footage yet; the pair stays off the page until it's added.
   soon: true      = set back to "coming soon" on Work (YS.comingSoon); the pair stays off the page until it's removed.  */
(function () {
  var YS = window.YS = window.YS || {};
  YS.reEdits = {
    /* newest first: a bare /before-after opens this one. original = the creator's own published video (not shown on the page). */
    emilyroz: {
      title: 'I ate like TikTok mukbangers for 24 hours',
      creator: 'Emily Roz', creatorUrl: 'https://www.youtube.com/@myriadrecipes',
      work: './work/emily-roz-mukbang',
      original: { yt: 'FL6KIkMiW0Y' },
      before: { yt: 'OqCjlwckxs4' },
      after: { yt: 'Grkg9-1I-0E', poster: './assets/work/thumbs/emily-roz-mukbang.webp' },
      soon: true,   // Yunsan, 2026-12-12: coming soon for now
    },
    mindsquire: {
      title: '24 hours in a free candy van',
      creator: 'MindSquire', creatorUrl: 'https://www.youtube.com/@MindSquire',
      work: './work/mindsquire-candy-van',
      original: { yt: 'gqSy27VBlUU' },
      before: { yt: '9zZAoDGlw6E' },
      after: { yt: 'okbCxUhQ0u8', poster: './assets/work/thumbs/mindsquire-candy-van.webp' },
    },
    brenttv: {
      title: 'Minecraft plush unboxing',
      creator: 'BrentTV', creatorUrl: 'https://www.youtube.com/@brenttv',
      work: './work/minecraft-plush-unboxing',
      before: { yt: '5KiPxFdAcLQ' },
      after: { yt: '9CmDnpDmmQI', poster: './assets/work/thumbs/minecraft-plush-unboxing.webp' },
    },
    daisysue: {
      title: '24-hour food challenge intro',
      creator: 'Daisy Sue', creatorUrl: 'https://www.youtube.com/channel/UCjUzm4Zvgg4gGqWmszYIneg',
      work: './work/daisy-sue-intro',
      before: { yt: 'xL8GPcie9C0' },
      after: { yt: 'PGdjDl4ph8E', poster: './assets/work/thumbs/daisy-sue-intro.webp' },
    }
  };
})();
