/* Yunsan Studio — people: profile previews for Valkyrie and Insaan.
   Clicking a face ([data-profile="Name"]) opens a preview like the video popup: portrait, one line,
   three work slots, a "worked with" row and the socials. Data comes from Supabase team_members
   (links JSON); line/work/ties fall back to data.js until those columns exist. */
(function () {
  'use strict';
  var YS = window.YS;
  if (!YS) return;
  var esc = YS.escape;

  var STUDIO = [
    { k: 'instagram', label: 'Instagram', sub: '@Yunsan_Studio', act: 'DM us', href: 'https://ig.me/m/Yunsan_Studio', hello: true },
    { k: 'youtube', label: 'YouTube', sub: '@Yunsan_Studio', act: 'Watch', href: 'https://youtube.com/@Yunsan_Studio' },
    { k: 'x', label: 'X', sub: '@Yunsan_Studio', act: 'Follow', href: 'https://x.com/Yunsan_Studio' },
    { k: 'linkedin', label: 'LinkedIn', sub: 'Yunsan Studio', act: 'Connect', href: 'https://www.linkedin.com/company/yunsan' },
    { k: 'github', label: 'GitHub', sub: 'StudioYunsan', act: 'Follow', href: 'https://github.com/StudioYunsan' },
    { k: 'email', label: 'Email', sub: 'studio.yunsan@gmail.com', act: 'Write', href: 'mailto:studio.yunsan@gmail.com?subject=Hello%20Yunsan', hello: true }
  ];
  var BLOG = { k: 'blog', label: 'Blog', sub: 'Notes and games', act: 'Read', href: './blog' };   // on every profile
  var LABELS = { linktree: 'Linktree', github: 'GitHub', youtube: 'YouTube', instagram: 'Instagram', x: 'X', twitter: 'X', linkedin: 'LinkedIn', website: 'Website', email: 'Email', tiktok: 'TikTok', behance: 'Behance' };
  YS.studioSocials = STUDIO;

  function personal(m) {
    return Object.keys(m.links || {}).map(function (k) {
      var href = String(m.links[k] || '');
      if (k === 'email' && href && href.indexOf('mailto:') !== 0) href = 'mailto:' + href;
      if (!/^(https?:|mailto:)/.test(href)) return null;
      var handle = href.replace(/^mailto:/, '').replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
      var at = handle.split('/').pop();
      return { k: k, label: LABELS[k] || k, sub: k === 'email' ? handle : (at ? '@' + at.replace(/^@/, '') : handle), act: k === 'email' ? 'Write' : 'Follow', href: href };
    }).filter(Boolean);
  }
  /* brand marks for the colourful social cards; any .soc or footer .socials link gets one */
  var ICONS = {
    instagram: '<rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.3" cy="6.7" r="1.2"/>',
    youtube: '<rect x="2" y="5" width="20" height="14" rx="4.5"/><path d="M10 9.2v5.6l5-2.8z" fill="#ff2a1f"/>',
    x: '<path d="M17.8 3h3.1l-6.8 7.8 8 10.2h-6.3l-4.9-6.4L5.3 21H2.2l7.3-8.3L1.8 3h6.4l4.4 5.9z"/>',
    linkedin: '<path d="M5 3.3a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4zM3.1 9.2h3.8V21H3.1zM9.3 9.2h3.6v1.6h.1c.5-.9 1.7-1.9 3.6-1.9 3.8 0 4.5 2.5 4.5 5.8V21h-3.8v-5.6c0-1.3 0-3-1.9-3s-2.2 1.5-2.2 3V21H9.3z"/>',
    github: '<path d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.4 1.1 2.9.8.1-.6.4-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5a3.9 3.9 0 0 1 1-2.7c-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.8 1a9.6 9.6 0 0 1 5 0c1.9-1.3 2.8-1 2.8-1 .5 1.4.2 2.4.1 2.7a3.9 3.9 0 0 1 1 2.7c0 3.9-2.3 4.7-4.6 5 .4.3.7.9.7 1.9V21c0 .3.2.6.7.5A10 10 0 0 0 12 2z"/>',
    linktree: '<path d="M10.5 2h3v5.2l3.7-3.7 2.1 2.1L15.6 9H21v3h-5.4l3.7 3.7-2.1 2.1L12 12.6l-5.2 5.2-2.1-2.1L8.4 12H3V9h5.4L4.7 5.6l2.1-2.1 3.7 3.7zM10.5 15h3v7h-3z"/>',
    blog: '<path d="M5 3h10l4 4v14H5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8.5 11h7M8.5 14.5h7M8.5 18h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    email: '<rect x="3" y="5" width="18" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 7l8 6 8-6" fill="none" stroke="currentColor" stroke-width="2"/>'
  };
  var ALIAS = { ig: 'instagram', yt: 'youtube', twitter: 'x', li: 'linkedin', gh: 'github', mail: 'email' };
  function icon(k) {
    k = ALIAS[k] || k;
    return ICONS[k] ? '<svg class="soc-i" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' + ICONS[k] + '</svg>' : '';
  }
  YS.socIcon = icon;
  function kindOf(a) {
    var c = (a.className || '') + ' ' + (a.getAttribute('href') || '');
    if (/\big\b|instagram|ig\.me/.test(c)) return 'instagram';
    if (/\byt\b|youtube/.test(c)) return 'youtube';
    if (/\bgh\b|github/.test(c)) return 'github';
    if (/\bli\b|linkedin/.test(c)) return 'linkedin';
    if (/\bx\b|x\.com|twitter/.test(c)) return 'x';
    if (/email|mailto:/.test(c)) return 'email';
    return '';
  }
  function decorate(root) {
    (root || document).querySelectorAll('.soc:not([data-i]), .socials a:not([data-i])').forEach(function (a) {
      var k = kindOf(a);
      a.setAttribute('data-i', k);
      if (!k) return;
      a.classList.add('k-' + k);
      a.insertAdjacentHTML('afterbegin', icon(k));
    });
  }
  YS.decorateSocials = decorate;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { decorate(); });
  else decorate();

  function linkHTML(l) {
    var ext = /^https?:/.test(l.href);
    return '<a class="soc k-' + esc(ALIAS[l.k] || l.k) + '" data-i="' + esc(l.k) + '" href="' + esc(l.href) + '"' + (ext ? ' target="_blank" rel="noopener noreferrer"' : '') + (l.hello ? ' data-hello' : '') + ' title="' + esc(l.label + ' · ' + l.sub) + '">' +
      icon(l.k) + '<b>' + esc(l.label) + '</b><small class="mono">' + esc(l.sub) + '</small><span aria-hidden="true">↗</span></a>';
  }
  /* one short line: the row's own `line`, or the bio cut down to its first clause */
  function shortLine(m) {
    if (m.line) return m.line;
    var t = String(m.bio || '').split(/[.!?;]/)[0];
    return t.length > 90 ? t.slice(0, 88).replace(/\s+\S*$/, '') + '…' : t;
  }
  /* work and "worked with" are slots: real entries when the row has them, open slots until then */
  function workHTML(m) {
    var w = (m.work || []).slice(0, 3);
    while (w.length < 3) w.push(null);
    return w.map(function (x, i) {
      if (!x) return '<span class="pf-slot" style="--i:' + i + '"><i aria-hidden="true"></i><small class="mono">Cut ' + (i + 1) + ' · soon</small></span>';
      var img = x.thumb ? '<img src="' + esc(x.thumb) + '" alt="" loading="lazy">' : '<i aria-hidden="true"></i>';
      return x.url && /^https?:/.test(x.url)
        ? '<a class="pf-slot on" style="--i:' + i + '" href="' + esc(x.url) + '" target="_blank" rel="noopener noreferrer">' + img + '<small class="mono">' + esc(x.title || 'Watch') + '</small></a>'
        : '<span class="pf-slot on" style="--i:' + i + '">' + img + '<small class="mono">' + esc(x.title || '') + '</small></span>';
    }).join('');
  }
  function tiesHTML(m) {
    var t = (m.ties || []).slice(0, 4);
    if (!t.length) t = [null, null, null];
    return t.map(function (x, i) {
      return x ? '<span class="pf-tie on" style="--i:' + i + '">' + esc(x) + '</span>' : '<span class="pf-tie" style="--i:' + i + '" aria-hidden="true"></span>';
    }).join('');
  }

  /* the popup card: portrait, name, one line, work, ties, tools, socials. No essays. */
  YS.profileHTML = function (m) {
    var mine = personal(m);
    var tools = (m.skills || []).slice(0, 6);
    var pic = /^\.\/assets\/(yuna|insaan)\.webp$/i.test(m.photo_url || '') ? m.photo_url.replace(/\.webp$/i, '-face.webp') : m.photo_url;
    return '<div class="pf">' +
      '<div class="pf-top">' +
        '<span class="pf-photo">' +
          (pic ? '<img src="' + esc(pic) + '" alt="Portrait of ' + esc(m.name) + '" loading="lazy" decoding="async">' : '<span class="monogram" aria-hidden="true">' + esc((m.name || '?').charAt(0)) + '</span>') +
          '<i class="pf-ring" aria-hidden="true"></i>' +
        '</span>' +
        '<div class="pf-id">' +
          '<p class="label mono">' + esc(m.role || 'Co-founder') + '</p>' +
          '<h3 id="pf-title">' + esc(m.name) + '</h3>' +
          '<p class="pf-line">' + esc(shortLine(m)) + '</p>' +
        '</div>' +
      '</div>' +
      '<div class="pf-body">' +
        '<p class="mono pf-k">Work</p><div class="pf-work">' + workHTML(m) + '</div>' +
        '<p class="mono pf-k">Worked with</p><div class="pf-ties">' + tiesHTML(m) + '</div>' +
        (tools.length ? '<div class="pf-tools mono">' + tools.map(function (s, i) { return '<span style="--i:' + i + '">' + esc(s) + '</span>'; }).join('') + '</div>' : '') +
        '<div class="pf-soc">' + (mine.length ? mine : STUDIO).concat(BLOG).map(linkHTML).join('') + '</div>' +   // their own socials only (the studio's, if they have none yet), plus the blog
      '</div>' +
    '</div>';
  };

  var team = null;
  var teamP = YS.getTeam().then(function (res) {
    /* live rows may not carry the short fields yet, so borrow them from the built-in copy by name */
    var base = YS.fallbackTeam || [];
    team = (res.rows || []).map(function (r) {
      var f = base.filter(function (b) { return String(b.name).toLowerCase() === String(r.name).toLowerCase(); })[0] || {};
      return Object.assign({}, r, { line: r.line || f.line, work: r.work || f.work, ties: r.ties || f.ties, links: Object.assign({}, f.links || {}, r.links || {}) });
    });
    return team;
  });
  YS.teamReady = teamP;

  var dlg = null;
  function ensure() {
    if (dlg) return dlg;
    dlg = document.createElement('dialog');
    dlg.className = 'lightbox profile';
    dlg.setAttribute('aria-labelledby', 'pf-title');
    document.body.appendChild(dlg);
    dlg.addEventListener('click', function (e) {
      if (e.target === dlg || e.target.closest('[data-close]')) dlg.close();
    });
    dlg.addEventListener('close', function () {
      dlg.innerHTML = '';
      document.documentElement.classList.remove('modal-open');
      if (YS.lenis) YS.lenis.start();
    });
    return dlg;
  }
  function open(name) {
    teamP.then(function (rows) {
      var m = rows.filter(function (r) { return String(r.name).toLowerCase() === String(name).toLowerCase(); })[0];
      if (!m) return;
      var d = ensure();
      if (typeof d.showModal !== 'function') return;
      d.innerHTML = YS.profileHTML(m) + '<div class="lb-bar mono"><span class="muted">Yunsan Studio</span><button class="lb-close" type="button" data-close>Close ✕</button></div>';
      if (!d.open) { d.showModal(); document.documentElement.classList.add('modal-open'); }
      var c = d.querySelector('.lb-close'); if (c) c.focus({ preventScroll: true });
      if (YS.lenis) YS.lenis.stop();
      document.dispatchEvent(new CustomEvent('ys:quest', { detail: 'team' }));
    });
  }
  YS.openProfile = open;
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-profile]');
    if (!b) return;
    e.preventDefault();
    open(b.getAttribute('data-profile'));
  });
})();
