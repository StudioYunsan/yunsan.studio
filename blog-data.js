/* Yunsan Studio — The Cutting Room, the studio's blog: its posts, topics and authors (read by blog.js, people.js
   and tools/blog-sync.mjs, which writes the Blog menu on every page and blog.html's post list and Blog data from it).
   To publish a post: copy blog/types-of-cuts.html to blog/<slug>.html, write it, then add a row to POSTS
   (newest first) and run `node tools/blog-sync.mjs`. `author` is a key of AUTHORS, `topic` a key of TOPICS.
   `short` is its name in the header's Blog menu. `thumb` is an image in assets/ (16:9 looks best). For search: see "Search and sharing" in README.md
   (share card, BlogPosting data, sitemap).
   Lessons come later: when there are some, a LESSONS list (ordered posts per topic) can live here too. */
(function () {
  'use strict';

  var AUTHORS = {
    studio: { name: 'Yunsan Studio', role: 'The whole studio', photo: './assets/apple-touch-icon.png',
      line: 'A small video editing studio for creators and brands.' },
    insaan: { name: 'Insaan', role: 'Co-founder', photo: './assets/insaan-face.webp', profile: 'Insaan',
      line: 'Edits, and keeps every project on plan from brief to delivery.',
      links: { instagram: 'https://www.instagram.com/insaanhd/', x: 'https://x.com/InsaanHD', linktree: 'https://linktr.ee/insaanHD' } },
    valkyrie: { name: 'Valkyrie', role: 'Co-founder', photo: './assets/valkyrie-face.webp', profile: 'Valkyrie',
      line: 'Lives in the timeline. Pacing, motion, the first three seconds.' }
  };

  // the shelves posts sit on; the blog's topic filter shows the ones with posts, in this order
  var TOPICS = {
    craft: { name: 'Craft', line: 'How editing works, with clips from our own videos.' },
    business: { name: 'Hiring an editor', line: 'Prices, briefs and getting the most from an edit.' },
    studio: { name: 'Studio', line: 'What we’re making and why.' }
  };

  var POSTS = [
    { slug: 'youtube-editor-cost', title: 'How much does a YouTube video editor cost?', short: 'What editing costs', date: '2026-11-07', author: 'valkyrie', minutes: 3, topic: 'business',
      tags: ['Pricing'], thumb: './assets/og/blog-youtube-editor-cost.jpg',
      summary: 'What moves the price of an edit, the ranges we work in, and how to stretch your budget.' },
    { slug: 'types-of-cuts', title: 'Types of cuts, explained simply', short: 'Types of cuts', date: '2026-10-29', author: 'valkyrie', minutes: 3, topic: 'craft',
      tags: ['Editing basics', 'With clips'], thumb: './assets/blog/montage.webp',
      summary: 'Ten cuts editors use every day, with clips from our work, a tip and our take on each.' },
    { slug: 'hello', title: 'Hello from Yunsan Studio', short: 'Hello from the studio', date: '2026-10-29', author: 'valkyrie', minutes: 1, topic: 'studio',
      tags: ['Studio'], thumb: './assets/reel/showreel-poster.webp',
      summary: 'Why we started a blog, and what you’ll find here.' }
  ];

  window.YS = window.YS || {};
  window.YS.blog = { name: 'The Cutting Room', authors: AUTHORS, topics: TOPICS, posts: POSTS };
})();
