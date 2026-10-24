/* Yunsan Studio — team page: each founder as a profile card (socials first, the longer story folded away).
   Cards come from people.js (YS.profileHTML); data from Supabase team_members. */
(function () {
  'use strict';
  var YS = window.YS;
  var host = document.getElementById('founder-list');
  if (!YS || !host || !YS.teamReady) return;

  YS.teamReady.then(function (people) {
    host.innerHTML = '';
    if (!people.length) { host.innerHTML = '<p class="work-empty mono">Coming soon.</p>'; return; }
    people.forEach(function (m, i) {
      var card = document.createElement('article');
      card.className = 'founder';
      card.id = String(m.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      card.setAttribute('data-reveal', '');
      card.style.setProperty('--d', (i * 120) + 'ms');
      card.innerHTML = YS.profileHTML(m, true);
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
