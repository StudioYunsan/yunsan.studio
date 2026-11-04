/* Yunsan Studio — the blog's list of posts and authors (read by blog.js).
   To publish a post: copy blog/types-of-cuts.html to blog/<slug>.html, write it, then add a row to POSTS
   (newest first). `author` is a key of AUTHORS. `thumb` is an image in assets/ (16:9 looks best).
   For search: see "Search and sharing" in README.md (share card, BlogPosting data, sitemap). */
(function () {
  'use strict';

  var AUTHORS = {
    studio: { name: 'Yunsan Studio', role: 'The whole studio', photo: './assets/apple-touch-icon.png',
      line: 'A small video editing studio for creators and brands.' },
    insaan: { name: 'Insaan', role: 'Co-founder · Studio & tech', photo: './assets/insaan-face.webp', profile: 'Insaan',
      line: 'Runs the studio, the tech and the plan from brief to delivery.',
      links: { instagram: 'https://www.instagram.com/insaanhd/', x: 'https://x.com/InsaanHD', linktree: 'https://linktr.ee/insaanHD' } },
    valkyrie: { name: 'Valkyrie', role: 'Co-founder · Lead editor', photo: './assets/valkyrie-face.webp', profile: 'Valkyrie',
      line: 'Lives in the timeline. Pacing, motion, the first three seconds.' }
  };

  var POSTS = [
    { slug: 'types-of-cuts', title: 'Types of cuts, explained simply', date: '2026-10-29', author: 'valkyrie', minutes: 7,
      tags: ['Editing basics', 'With clips'], thumb: './assets/blog/montage.webp',
      summary: 'Jump cuts, J-cuts, smash cuts and more, with clips from our own work and what we really think of each one.' },
    { slug: 'hello', title: 'Hello from Yunsan Studio', date: '2026-10-29', author: 'studio', minutes: 1,
      tags: ['Studio'], thumb: './assets/reel/showreel-poster.webp',
      summary: 'Why we started a blog, and what you’ll find here.' }
  ];

  window.YS = window.YS || {};
  window.YS.blog = { authors: AUTHORS, posts: POSTS };
})();
