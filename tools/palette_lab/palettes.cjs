/* The test palettes. accent: where the brand amber goes (oklch lightness l, hue h; ck scales the chroma, cmax caps it,
   lk scales how far the lighter / darker ambers sit from it). neutral: the tint every grey, brown and cream takes.
   tokens: the cool glows behind Work (--cool-*), which are not warm and so aren't moved by the re-grade. */
module.exports = {
  signal: {
    label: 'Slate & Signal: cool charcoal, bone, a muted signal red',
    accent: { l: 0.625, h: 31, ck: 1.15, cmax: 0.165, lk: 0.9 },
    neutral: { h: 255, c: 0.011 },
    tokens: `
:root[data-palette="signal"] { --cool-0: #c9d2dc; --cool-1: #8fa1b5; --cool-2: #6d8197; --cool-3: #56697f; --cool-4: #43546a; --cool-ink: #0d1116; }
:root[data-palette="signal"][data-theme="corporate"] { --cool-0: #9fb0c2; --cool-1: #7f93a8; --cool-2: #62778e; --cool-3: #4c6178; --cool-4: #3b4d62; }`
  },
  darkroom: {
    label: 'Darkroom: green-black, sage paper, a soft lime',
    accent: { l: 0.84, h: 116, ck: 0.62, cmax: 0.115, lk: 1 },
    neutral: { h: 150, c: 0.012 },
    tokens: `
:root[data-palette="darkroom"] { --slate: #86a08f; --cool-0: #d6e3cf; --cool-1: #9db896; --cool-2: #7a9a78; --cool-3: #5e7f62; --cool-4: #48654d; --cool-ink: #0c120e; }
:root[data-palette="darkroom"][data-theme="corporate"] { --slate: #4d6a58; --cool-0: #a9c0a3; --cool-1: #86a383; --cool-2: #6a8a6a; --cool-3: #557558; --cool-4: #435e47; }`
  },
  grade: {
    label: 'Cold grade: blue-steel ink, fog grey, an ice blue',
    accent: { l: 0.78, h: 238, ck: 0.5, cmax: 0.085, lk: 1 },
    neutral: { h: 248, c: 0.014 },
    tokens: `
:root[data-palette="grade"] { --cool-0: #cfdbe8; --cool-1: #9cb4cc; --cool-2: #7d97b3; --cool-3: #627c99; --cool-4: #4d6480; --cool-ink: #0b1018; }
:root[data-palette="grade"][data-theme="corporate"] { --cool-0: #a6b9cd; --cool-1: #849db7; --cool-2: #66809d; --cool-3: #506985; --cool-4: #3e546d; }`
  }
};
