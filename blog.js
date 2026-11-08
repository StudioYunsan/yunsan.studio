/* Yunsan Studio — blog pages: post cards, author cards and bylines (from blog-data.js), share links,
   clips that play while on screen, comments and the Subscribe box.
   Comments and subscribers live in Supabase (blog_comments: anyone can add and read visible ones;
   blog_subscribers: insert-only). If those tables can't be reached the boxes say so and nothing breaks. */
(function () {
  'use strict';
  var YS = window.YS = window.YS || {};
  var B = YS.blog;
  if (!B) return;
  var esc = YS.escape || function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var STUDIO_LINKS = { instagram: 'https://instagram.com/Yunsan_Studio', youtube: 'https://youtube.com/@Yunsan_Studio', x: 'https://x.com/Yunsan_Studio', discord: 'https://discord.gg/vTcVBp5ngj', linkedin: 'https://www.linkedin.com/company/yunsan', github: 'https://github.com/StudioYunsan' };
  var LABEL = { instagram: 'Instagram', youtube: 'YouTube', x: 'X', discord: 'Discord', linkedin: 'LinkedIn', github: 'GitHub', linktree: 'Linktree' };

  function day(iso) { var d = new Date(iso + (iso.length === 10 ? 'T12:00:00' : '')); return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear(); }
  function ago(iso) {
    var s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + ' min ago';
    if (s < 86400) return Math.floor(s / 3600) + ' h ago';
    if (s < 86400 * 7) return Math.floor(s / 86400) + ' d ago';
    return day(String(iso).slice(0, 10));
  }
  function author(p) { return B.authors[p.author] || B.authors.studio; }
  function find(slug) { return B.posts.filter(function (p) { return p.slug === slug; })[0]; }
  function face(a, cls) { return '<img class="' + (cls || 'by-face') + '" src="' + esc(a.photo) + '" alt="" loading="lazy" decoding="async">'; }
  function who(a) {   // a co-founder's name opens their profile pop-up (people.js)
    return a.profile ? '<button type="button" class="by-name" data-profile="' + esc(a.profile) + '">' + esc(a.name) + '</button>' : '<b class="by-name">' + esc(a.name) + '</b>';
  }
  function socials(links) {
    return Object.keys(links || {}).map(function (k) {
      return '<a class="b-soc" href="' + esc(links[k]) + '" target="_blank" rel="noopener noreferrer" title="' + esc(LABEL[k] || k) + '">' + (YS.socIcon ? YS.socIcon(k) : '') + '<span>' + esc(LABEL[k] || k) + '</span></a>';
    }).join('');
  }
  function api(path, init) {
    var c = YS.config;
    if (!c || !window.fetch) return Promise.reject(new Error('offline'));
    init = init || {};
    init.headers = Object.assign({ apikey: c.key, 'Content-Type': 'application/json' }, init.headers || {});
    return fetch(c.url + '/rest/v1/' + path, init);
  }

  /* ---------- post cards (blog index and "More from the Cutting Room") ---------- */
  var TOPICS = B.topics || {};
  function num(p) { var n = B.posts.length - B.posts.indexOf(p); return 'No. ' + (n < 10 ? '0' : '') + n; }   // oldest post is No. 01
  function card(p, big) {
    var a = author(p), t = TOPICS[p.topic];
    return '<a class="post-card' + (big ? ' featured' : '') + '" href="./blog/' + esc(p.slug) + '" data-topic="' + esc(p.topic || '') + '">' +
      // the featured card's picture is the page's biggest paint, so it loads first; the rest wait until scrolled to
      (p.thumb ? '<span class="pc-thumb"><img src="' + esc(p.thumb) + '" alt=""' + (big ? ' fetchpriority="high"' : ' loading="lazy"') + ' decoding="async"></span>' : '') +
      '<span class="pc-body">' +
        '<span class="mono post-meta"><b class="pc-no">' + num(p) + '</b>' + (t ? '<span>' + esc(t.name) + '</span>' : '') + (p.tags || []).filter(function (x) { return !t || x !== t.name; }).slice(0, 1).map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</span>' +
        '<h2>' + esc(p.title) + '</h2>' +
        '<p>' + esc(p.summary) + '</p>' +
        '<span class="pc-by mono">' + face(a) + '<span>' + esc(a.name) + ' · <time datetime="' + esc(p.date) + '">' + day(p.date) + '</time> · ' + p.minutes + ' min read</span></span>' +
      '</span></a>';
  }
  document.querySelectorAll('[data-post-list]').forEach(function (el) {
    function show(topic) {
      var list = B.posts.filter(function (p) { return !topic || p.topic === topic; });
      el.innerHTML = list.map(function (p, i) { return card(p, i === 0); }).join('');
    }
    // blog.html arrives with these cards already drawn (tools/blog-sync.mjs), so only draw them if they're missing:
    // redrawing on load made the list jump
    if (!el.querySelector('.post-meta')) show('');
    // topic filter: one chip per topic that has posts, with its count
    var bar = document.querySelector('[data-topics]');
    if (!bar) return;
    var keys = Object.keys(TOPICS).filter(function (k) { return B.posts.some(function (p) { return p.topic === k; }); });
    if (keys.length < 2) { bar.hidden = true; return; }
    var count = function (k) { return B.posts.filter(function (p) { return !k || p.topic === k; }).length; };
    if (!bar.querySelector('.cr-topic')) bar.innerHTML = [''].concat(keys).map(function (k) {
      return '<button type="button" class="cr-topic" data-t="' + k + '" aria-pressed="' + (k ? 'false' : 'true') + '"' + (k ? ' title="' + esc(TOPICS[k].line) + '"' : '') + '>' +
        esc(k ? TOPICS[k].name : 'All') + '<small>' + count(k) + '</small></button>';
    }).join('');
    var h = document.querySelector('.cr-h');
    function pick(b) {
      var k = b.getAttribute('data-t');
      bar.querySelectorAll('.cr-topic').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      if (h) h.textContent = k ? TOPICS[k].name : 'All posts';
      show(k);
    }
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('.cr-topic');
      if (!b) return;
      pick(b);
      if (YS.sfx) YS.sfx('tick');
    });
    var want = (location.search.match(/[?&]topic=([a-z-]+)/) || [])[1];
    var wanted = want && bar.querySelector('.cr-topic[data-t="' + want + '"]');
    if (wanted) pick(wanted);
  });
  // the hero's "3 posts · Updated 7 Nov 2026" line
  document.querySelectorAll('[data-cr-stats]').forEach(function (el) {
    var n = B.posts.length;
    el.innerHTML = '<span>' + n + (n === 1 ? ' post' : ' posts') + '</span>' + (n ? '<span>Updated ' + day(B.posts[0].date) + '</span>' : '');
  });
  document.querySelectorAll('[data-more]').forEach(function (el) {
    var here = el.getAttribute('data-more');
    var others = B.posts.filter(function (p) { return p.slug !== here; }).slice(0, 3);
    if (!others.length) { el.closest('.post-more').hidden = true; return; }
    el.innerHTML = others.map(function (p) { return card(p); }).join('');
  });

  /* ---------- the people behind it ---------- */
  document.querySelectorAll('[data-authors]').forEach(function (el) {
    el.innerHTML = ['insaan', 'valkyrie'].map(function (k) {
      var a = B.authors[k];
      return '<div class="author-card">' +
        '<button type="button" class="ac-face" data-profile="' + esc(a.profile) + '" aria-label="Open ' + esc(a.name) + '’s profile">' + face(a, 'ac-img') + '</button>' +
        '<div><p class="mono ac-role">' + esc(a.role) + '</p><h3>' + esc(a.name) + '</h3><p class="ac-line">' + esc(a.line) + '</p>' +
        '<div class="b-socs">' + (a.links ? socials(a.links) : '<span class="mono ac-soon">Socials soon</span>') + '</div></div></div>';
    }).join('');
  });
  document.querySelectorAll('[data-studio-socials]').forEach(function (el) { el.innerHTML = socials(STUDIO_LINKS); });

  /* ---------- on a post: byline, share, author box ---------- */
  var main = document.querySelector('main[data-post]');
  var post = main && find(main.getAttribute('data-post'));
  if (post) {
    var a = author(post);
    document.querySelectorAll('[data-byline]').forEach(function (el) {
      el.innerHTML = face(a) + '<span class="by-txt">' + who(a) + '<span class="mono">' + esc(a.role) + '</span></span>' +
        '<span class="by-meta mono"><time datetime="' + esc(post.date) + '">' + day(post.date) + '</time><span>' + post.minutes + ' min read</span></span>';
    });
    document.querySelectorAll('[data-author-box]').forEach(function (el) {
      el.innerHTML = face(a, 'ab-img') + '<div><p class="mono ac-role">Written by</p><h3>' + who(a) + '</h3><p class="ac-line">' + esc(a.line) + '</p>' +
        '<div class="b-socs">' + socials(a.links || STUDIO_LINKS) + '</div></div>';
    });
    var url = 'https://yunsan.studio/blog/' + post.slug, text = post.title + ' — Yunsan Studio';
    document.querySelectorAll('[data-share]').forEach(function (el) {
      el.innerHTML = '<span class="mono">Share</span>' +
        '<a href="https://x.com/intent/post?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(url) + '" target="_blank" rel="noopener noreferrer">X</a>' +
        '<a href="https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(url) + '" target="_blank" rel="noopener noreferrer">LinkedIn</a>' +
        '<a href="https://wa.me/?text=' + encodeURIComponent(text + ' ' + url) + '" target="_blank" rel="noopener noreferrer">WhatsApp</a>' +
        '<button type="button" data-copy>Copy link</button>';
      el.querySelector('[data-copy]').addEventListener('click', function (e) {
        var b = e.currentTarget;
        var done = function () { b.textContent = 'Copied ✓'; setTimeout(function () { b.textContent = 'Copy link'; }, 1800); };
        if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () { prompt('Copy this link', url); });
        else prompt('Copy this link', url);
      });
    });
  }

  /* ---------- on a post: a side rail (contents, topic, number) and a reading line under the header ---------- */
  if (post) {
    var art = document.querySelector('article.post');
    var heads = art ? art.querySelectorAll(':scope > h2') : [];
    var t = (B.topics || {})[post.topic];
    if (art && art.classList.contains('legal') && heads.length > 2) {
      var used = {};
      var items = Array.prototype.map.call(heads, function (h2) {
        if (!h2.id) {
          var id = h2.textContent.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'part';
          while (used[id]) id += '-2';
          h2.id = id;
        }
        used[h2.id] = 1;
        // posts set <base href="/">, so a bare "#part" link would open the home page; spell out the post's own path
        return '<li><a href="./blog/' + esc(post.slug) + '#' + esc(h2.id) + '" data-part="' + esc(h2.id) + '">' + esc(h2.textContent) + '</a></li>';
      }).join('');
      var wrap = document.createElement('div');
      wrap.className = 'cr-read';
      art.parentNode.insertBefore(wrap, art);
      wrap.appendChild(art);
      wrap.insertAdjacentHTML('beforeend', '<aside class="cr-rail mono" aria-label="In this post">' +
        '<p class="cr-rail-k"><b>' + num(post) + '</b>' + (t ? '<a href="./blog?topic=' + esc(post.topic) + '">' + esc(t.name) + '</a>' : '') + '</p>' +
        '<p class="cr-rail-h">In this post</p><ol class="cr-toc">' + items + '</ol>' +
        '<a class="cr-rail-cta" href="./#contact">Work with us <span aria-hidden="true">→</span></a></aside>');
      // the contents follow along: the part you're reading is marked
      if ('IntersectionObserver' in window) {
        var links = wrap.querySelectorAll('.cr-toc a');
        var on = new IntersectionObserver(function (es) {
          es.forEach(function (e) {
            if (!e.isIntersecting) return;
            links.forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-part') === e.target.id); });
          });
        }, { rootMargin: '-20% 0px -70% 0px' });
        heads.forEach(function (h2) { on.observe(h2); });
      }
    }
    // reading line: how far down the post you are (sizes cached, measured on resize only)
    var bar = document.createElement('i');
    bar.className = 'cr-progress';
    bar.setAttribute('aria-hidden', 'true');
    var hdr = document.querySelector('.site-header');
    if (hdr) {
      hdr.appendChild(bar);
      var room = 1;
      var measure = function () { room = Math.max(1, document.documentElement.scrollHeight - window.innerHeight); };
      var paint = function () { bar.style.transform = 'scaleX(' + Math.min(1, Math.max(0, window.scrollY / room)).toFixed(4) + ')'; };
      measure(); paint();
      window.addEventListener('resize', function () { measure(); paint(); }, { passive: true });
      window.addEventListener('load', function () { measure(); paint(); });
      window.addEventListener('scroll', paint, { passive: true });
      if ('ResizeObserver' in window) new ResizeObserver(function () { measure(); }).observe(document.body);
    }
  }

  /* ---------- clips from our work: play only while on screen ---------- */
  var clips = document.querySelectorAll('video[data-clip]');
  if (clips.length && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting) { if (v.preload === 'none') v.preload = 'auto'; if (!reduced) { var p = v.play(); if (p && p.catch) p.catch(function () { v.controls = true; }); } }   // autoplay blocked (e.g. iPhone low power mode): let people tap play
        else v.pause();
      });
    }, { threshold: 0.4 });
    clips.forEach(function (v) { v.muted = true; if (reduced) v.controls = true; io.observe(v); });
  }

  /* ---------- comments ---------- */
  var box = document.querySelector('[data-comments]');
  if (box && post) {
    var list = box.querySelector('.cm-list'), form = box.querySelector('form'), note = box.querySelector('.cm-note'), count = box.querySelector('.cm-count');
    var nameIn = form.querySelector('[name="name"]');
    try { nameIn.value = localStorage.getItem('ys-cm-name') || ''; } catch (e) {}
    function row(c) {
      return '<li class="cm"><span class="cm-av" aria-hidden="true">' + esc(String(c.name).trim().charAt(0).toUpperCase()) + '</span><div><p class="cm-head"><b>' + esc(c.name) + '</b><span class="mono">' + ago(c.created_at) + '</span></p><p class="cm-body">' + esc(c.body) + '</p></div></li>';
    }
    function show(rows) {
      count.textContent = rows.length ? rows.length + (rows.length === 1 ? ' comment' : ' comments') : 'No comments yet';
      list.innerHTML = rows.length ? rows.map(row).join('') : '<li class="cm-empty">Be the first to say something. Questions welcome too.</li>';
    }
    api('blog_comments?post=eq.' + encodeURIComponent(post.slug) + '&select=name,body,created_at&order=created_at.asc&limit=200')
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(show)
      .catch(function () { count.textContent = 'Comments'; list.innerHTML = '<li class="cm-empty">Comments are taking a nap. Say hi on <a href="https://instagram.com/Yunsan_Studio" target="_blank" rel="noopener noreferrer">Instagram</a> instead.</li>'; });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (form.querySelector('[name="website"]').value) return;   // a bot filled the hidden field
      var name = nameIn.value.trim(), body = form.querySelector('[name="body"]').value.trim();
      if (!name || body.length < 2) { note.textContent = 'Add your name and a comment first.'; return; }
      var btn = form.querySelector('button'); btn.disabled = true; note.textContent = 'Posting…';
      api('blog_comments', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ post: post.slug, name: name.slice(0, 60), body: body.slice(0, 2000) }) })
        .then(function (r) {
          if (!r.ok) throw new Error(r.status);
          try { localStorage.setItem('ys-cm-name', name); } catch (err) {}
          var c = { name: name, body: body, created_at: new Date().toISOString() };
          if (list.querySelector('.cm-empty')) list.innerHTML = '';
          list.insertAdjacentHTML('beforeend', row(c));
          var n = list.querySelectorAll('.cm').length;
          count.textContent = n + (n === 1 ? ' comment' : ' comments');
          form.querySelector('[name="body"]').value = '';
          note.textContent = 'Thanks! Your comment is up.';
          if (YS.sfx) YS.sfx('chime');
        })
        .catch(function () { note.textContent = 'That didn’t go through. Try again in a moment?'; })
        .then(function () { btn.disabled = false; });
    });
  }

  /* ---------- subscribe ---------- */
  document.querySelectorAll('[data-subscribe]').forEach(function (form) {
    var note = form.querySelector('.sub-note');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (form.querySelector('[name="website"]').value) return;
      var email = form.querySelector('[name="email"]').value.trim().toLowerCase();   // one row per address, whatever the capitals
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { note.textContent = 'That email doesn’t look right.'; return; }
      var btn = form.querySelector('button'); btn.disabled = true; note.textContent = 'Adding you…';
      api('blog_subscribers', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ email: email.slice(0, 200), source: location.pathname.slice(0, 80) }) })
        .then(function (r) {
          if (r.status === 409) { note.textContent = 'You’re already on the list. Thank you!'; return; }
          if (!r.ok) throw new Error(r.status);
          note.textContent = 'You’re in! We’ll let you know when a new post is out.';
          form.classList.add('done');
          if (YS.sfx) YS.sfx('chime');
        })
        .catch(function () { note.textContent = 'That didn’t go through. Try again in a moment?'; })
        .then(function () { btn.disabled = false; });
    });
  });
})();
