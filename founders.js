/* Yunsan Studio — team page, filled from Supabase (table: team_members) */
(function () {
  'use strict';
  var YS = window.YS;
  var host = document.getElementById('founder-list');
  if (!YS || !host) return;
  var esc = YS.escape;
  var LINK_LABELS = { youtube: 'YouTube', instagram: 'Instagram', x: 'X', twitter: 'X', linkedin: 'LinkedIn', website: 'Website', email: 'Email' };

  YS.getTeam().then(function (res) {
    var people = res.rows || [];
    host.innerHTML = '';
    if (!people.length) { host.innerHTML = '<p class="work-empty mono">Coming soon.</p>'; return; }

    people.forEach(function (m, i) {
      var links = Object.keys(m.links || {}).filter(function (k) { return m.links[k]; }).map(function (k) {
        var href = String(m.links[k]);
        if (k === 'email' && href.indexOf('mailto:') !== 0) href = 'mailto:' + href;
        if (!/^(https?:|mailto:)/.test(href)) return '';
        var label = LINK_LABELS[k] || k;
        return '<a class="roll mono" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer"><span data-text="' + esc(label) + '">' + esc(label) + '</span></a>';
      }).join('');

      var card = document.createElement('article');
      card.className = 'founder';
      card.id = String(m.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      card.setAttribute('data-reveal', '');
      card.style.setProperty('--d', (i * 120) + 'ms');
      card.innerHTML =
        '<div class="photo">' + (m.photo_url
          ? '<img src="' + esc(m.photo_url) + '" alt="Portrait of ' + esc(m.name) + '" loading="lazy">'
          : '<span class="monogram" aria-hidden="true">' + esc((m.name || '?').charAt(0)) + '</span>') +
        '</div>' +
        '<p class="label mono" style="margin:0">' + esc(m.role || 'Co-founder') + '</p>' +
        '<h2 data-wave>' + esc(m.name) + '</h2>' +
        (m.bio ? '<p>' + esc(m.bio) + '</p>' : '') +
        (m.highlights && m.highlights.length ? '<ul class="highlights">' + m.highlights.map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('') + '</ul>' : '') +
        (m.skills && m.skills.length ? '<div class="tags mono">' + m.skills.map(function (s) { return '<span class="tag">' + esc(s) + '</span>'; }).join('') + '</div>' : '') +
        (links ? '<div class="links">' + links + '</div>' : '');
      host.appendChild(card);
      YS.split(card.querySelector('[data-wave]'));
      YS.reveal(card);
    });
    if (location.hash.length > 1) {
      var t = document.getElementById(location.hash.slice(1));
      if (t && YS.goto) setTimeout(function () { YS.goto(t, 0.01); }, 120);
    }
  });
})();
