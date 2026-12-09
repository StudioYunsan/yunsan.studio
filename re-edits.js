/* Yunsan Studio — before/after pairs for the re-edit page (re-edit.html).
   Served at /before-after (every public pair) and /for/<slug> (one pair, linked from an outreach email).

   HONESTY RULES (Yunsan's): real footage only. "before" is the footage exactly as we got it, "after" is our cut.
   Never fill a side with a stand-in clip, and never draw anything over either video (they stay fully opaque).

   Each side is either a YouTube id ({ yt: '…' }) or a self-hosted file ({ src: './assets/…mp4', poster: '…' }).
   When BOTH sides are self-hosted and the same length, the page also offers a drag-to-compare wipe.

   kind: 'example'  = one of our portfolio pieces, listed on /before-after.
         'prospect' = a re-edit made for someone we're emailing; only reachable by its /for/<slug> link
                      (never listed, never indexed). Give it `hi` (who it's for) and a short `note`.
   pending: true   = the "before" footage isn't on the site yet; the page shows the final cut and says so.  */
(function () {
  var YS = window.YS = window.YS || {};
  YS.reEdits = {
    brenttv: {
      kind: 'example',
      title: 'Minecraft plush unboxing',
      creator: 'BrentTV', creatorUrl: 'https://www.youtube.com/@brenttv',
      work: './work/minecraft-plush-unboxing',
      before: { yt: '5KiPxFdAcLQ', label: 'Raw footage', sub: 'As we got it · 0:36' },
      after: { yt: '9CmDnpDmmQI', label: 'Our cut', sub: 'Final edit · 0:35' },
      blurb: 'The footage exactly as we got it, next to our finished cut. Press play once and both run together; pick which one you hear at any moment.',
      changes: [
        ['Hook under 1 s', 'A 3D “TODAY” title and a mystery box before the first second is out.'],
        ['One plush per beat', 'All seven Series 2 plushies in a carousel, each named with captions and pop-ups.'],
        ['Talking parts that move', 'Face-tracked pixel shades, picture-in-picture, punch-ins and a colour-bar glitch.'],
        ['A payoff', 'The box opens on camera and the fox is revealed, with arrows and backpack pop-ups pointing at it.']
      ],
      facts: [['Visual beats', '32'], ['Hard cuts', '10'], ['First change', '0.97 s']]
    },
    daisysue: {
      kind: 'example', pending: true,
      title: '24-hour food challenge intro',
      creator: 'Daisy Sue', creatorUrl: 'https://www.youtube.com/channel/UCjUzm4Zvgg4gGqWmszYIneg',
      work: './work/daisy-sue-intro',
      before: { label: 'Raw footage', sub: 'Coming soon' },
      after: { yt: 'PGdjDl4ph8E', label: 'Our cut', sub: 'Final edit · 0:17' },
      blurb: 'A 17-second intro for a 24-hour challenge. The raw side is on its way.',
      changes: [
        ['Hook first', 'The wave and title land in the first frames, then straight into the challenge.'],
        ['Animated story beats', 'Illustrated scenes and a big “24 HOURS” title set the stakes.'],
        ['Captions and pop-ups', 'Word captions, a subscribe pop-up and quick reaction graphics.']
      ],
      facts: []
    }
  };
})();
