/* Yunsan Studio — people: profile previews for Yuna and Insaan.
   Clicking a face ([data-profile="Name"]) opens a preview like the video popup: portrait, one line,
   and the ways to reach them up front (their own socials, then the studio's). The Team page renders the
   same card inline with YS.profileHTML. Data comes from Supabase team_members (links JSON). */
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
    { k: 'email', label: 'Email', sub: 'studio.yunsan@gmail.com', act: 'Write', href: 'mailto:studio.yunsan@gmail.com?subject=Hello%20Yunsan', hello: true }
  ];
  var LABELS = { youtube: 'YouTube', instagram: 'Instagram', x: 'X', twitter: 'X', linkedin: 'LinkedIn', website: 'Website', email: 'Email', tiktok: 'TikTok', behance: 'Behance' };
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
  function linkHTML(l) {
    var ext = /^https?:/.test(l.href);
    return '<a class="soc ' + esc(l.k) + '" href="' + esc(l.href) + '"' + (ext ? ' target="_blank" rel="noopener noreferrer"' : '') + (l.hello ? ' data-hello' : '') + '>' +
      '<b>' + esc(l.label) + '</b><small class="mono">' + esc(l.sub) + ' · ' + esc(l.act) + '</small><span aria-hidden="true">↗</span></a>';
  }
  function firstSentence(t) { var m = String(t || '').match(/^.*?[.!?](\s|$)/); return m ? m[0].trim() : String(t || ''); }
  function slug(name) { return String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-'); }

  /* one card, used in the popup and inline on the Team page (inline adds the longer story) */
  YS.profileHTML = function (m, inline) {
    var mine = personal(m);
    return '<div class="pf' + (inline ? ' inline' : '') + '">' +
      '<button type="button" class="pf-photo"' + (inline ? ' data-profile="' + esc(m.name) + '" aria-label="Open ' + esc(m.name) + '’s preview"' : ' tabindex="-1"') + '>' +
        (m.photo_url ? '<img src="' + esc(m.photo_url) + '" alt="Portrait of ' + esc(m.name) + '">' : '<span class="monogram" aria-hidden="true">' + esc((m.name || '?').charAt(0)) + '</span>') +
        '<i class="pf-ring" aria-hidden="true"></i><span class="pf-live mono"><i></i>Active on socials</span>' +
      '</button>' +
      '<div class="pf-body">' +
        '<p class="label mono">' + esc(m.role || 'Co-founder') + '</p>' +
        (inline ? '<h2 data-wave>' + esc(m.name) + '</h2>' : '<h3 id="pf-title">' + esc(m.name) + '</h3>') +
        (m.bio ? '<p class="pf-line">' + esc(firstSentence(m.bio)) + '</p>' : '') +
        (mine.length ? '<p class="mono pf-k">Find ' + esc(m.name) + '</p><div class="sb-grid mine">' + mine.map(linkHTML).join('') + '</div>' : '') +
        '<p class="mono pf-k">Message the studio</p><div class="sb-grid">' + STUDIO.map(linkHTML).join('') + '</div>' +
        (inline ? '<details class="pf-story"><summary class="mono">The longer story</summary>' +
            (m.bio ? '<p>' + esc(m.bio) + '</p>' : '') +
            (m.highlights && m.highlights.length ? '<ul class="highlights">' + m.highlights.map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('') + '</ul>' : '') +
            (m.skills && m.skills.length ? '<div class="tags mono">' + m.skills.map(function (s) { return '<span class="tag">' + esc(s) + '</span>'; }).join('') + '</div>' : '') +
          '</details>'
          : '<a class="more-link mono" href="founders.html#' + slug(m.name) + '">The longer story <span class="arrow" aria-hidden="true">→</span></a>') +
      '</div>' +
    '</div>';
  };

  var team = null;
  var teamP = YS.getTeam().then(function (res) { team = res.rows || []; return team; });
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
      if (!m) { location.href = 'founders.html#' + slug(name); return; }
      var d = ensure();
      if (typeof d.showModal !== 'function') { location.href = 'founders.html#' + slug(name); return; }
      d.innerHTML = YS.profileHTML(m, false) + '<div class="lb-bar mono"><span class="muted">Yunsan Studio</span><button class="lb-close" type="button" data-close>Close ✕</button></div>';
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
