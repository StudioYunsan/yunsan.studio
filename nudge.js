/* Yunsan Studio — gentle nudges.
   Two small cards above the dock, each shown at most once per visit:
     • Sound: when someone is browsing with the sound off and reaches Process (the reel has its own sound button), it invites them
       to turn it on (the site is scored like an edit).
     • Corporate: for visitors who look like they're here for a brand or a business (they came from
       LinkedIn, or a link with ?for=brand / utm_medium=b2b), or anyone who reaches the Studio tile,
       it offers the calmer Corporate view.
   A visitor who closes a card with × never sees that one again. Anyone who already picked a theme
   or turned the sound on never sees the matching card. */
(function () {
  'use strict';
  var YS = window.YS = window.YS || {};
  var root = document.documentElement;
  if (!document.querySelector('main[data-tiles]')) return;

  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function seen(k) { try { return sessionStorage.getItem(k) === '1'; } catch (e) { return false; } }
  function markSeen(k) { try { sessionStorage.setItem(k, '1'); } catch (e) {} }

  var q = location.search + ' ' + document.referrer;
  var business = /linkedin\.|[?&]for=(brand|business|corporate)|utm_medium=b2b/i.test(q);

  var NUDGES = {
    sound: {
      kicker: 'Sound off',
      text: 'This site is scored like an edit. The music moves with you from tile to tile.',
      action: 'Turn sound on',
      can: function () { return !root.classList.contains('sound-on'); },
      run: function () { var b = document.querySelector('.dock-snd[data-sound]') || document.querySelector('[data-sound]'); if (b) b.click(); }
    },
    corp: {
      kicker: 'For brands & teams',
      text: business ? 'Here for your company? The Corporate view shows the same work, calmer and easy to share with your team.'
                     : 'Here for a brand or a business? Try the Corporate view: same work, calmer and lighter.',
      action: 'Switch to Corporate',
      can: function () { return root.getAttribute('data-theme') !== 'corporate' && !get('ys-theme'); },
      run: function () { var b = document.querySelector('[data-theme-toggle]'); if (b) b.click(); }
    }
  };

  var card = null, current = null, hideT = 0, lastShown = -1e9;
  function build() {
    card = document.createElement('div');
    card.className = 'nudge';
    card.setAttribute('role', 'status');
    card.innerHTML = '<div class="ng-top mono"><span class="ng-kicker"></span><button class="ng-x" type="button" aria-label="Don’t show this again">×</button></div>' +
      '<p class="ng-text"></p><button class="ng-go mono" type="button"></button>';
    document.body.appendChild(card);
    card.querySelector('.ng-x').addEventListener('click', function () { if (current) set('ys-nudge-' + current, 'no'); hide(); });
    card.querySelector('.ng-go').addEventListener('click', function () {
      var n = NUDGES[current];
      if (current) set('ys-nudge-' + current, 'done');
      hide();
      if (n) n.run();
    });
    card.addEventListener('mouseenter', function () { clearTimeout(hideT); });
    card.addEventListener('mouseleave', function () { clearTimeout(hideT); hideT = setTimeout(hide, 6000); });
  }
  function hide() {
    clearTimeout(hideT);
    if (card) card.classList.remove('show');
    current = null;
  }
  function show(id) {
    var n = NUDGES[id];
    if (!n || current || get('ys-nudge-' + id) || seen('ys-nudge-' + id) || !n.can()) return false;
    if (root.classList.contains('modal-open') || !root.classList.contains('ready')) return false;
    if (performance.now() - lastShown < 20000) return false;     // never two in a row
    if (!card) build();
    current = id; lastShown = performance.now();
    markSeen('ys-nudge-' + id);
    card.querySelector('.ng-kicker').textContent = n.kicker;
    card.querySelector('.ng-text').textContent = n.text;
    card.querySelector('.ng-go').textContent = n.action;
    card.classList.add('show');
    hideT = setTimeout(hide, 14000);
    return true;
  }
  YS.nudge = show;

  var tiles = 0, timers = [];
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  document.addEventListener('ys:tile', function (e) {
    var d = e.detail || {};
    if (!d.changed) return;
    tiles++;
    if (d.id === 'process') later(function () { if (YS.sections && YS.currentIndex && YS.sections[YS.currentIndex()].id === 'process') show('sound'); }, 1800);
    if (d.id === 'about' || (business && tiles >= 2)) later(function () { show('corp'); }, 1500);
  });
  // a visitor who arrives with sound off and lingers on the hero gets the sound card there instead
  function start() {
    later(function () { if (tiles === 0) show('sound'); }, 16000);
    if (business) later(function () { show('corp'); }, 6000);
  }
  if (root.classList.contains('ready')) start(); else document.addEventListener('ys:ready', start, { once: true });
  // close it when they act on their own
  new MutationObserver(function () {
    if (current && !NUDGES[current].can()) hide();
    if (root.classList.contains('modal-open')) hide();
  }).observe(root, { attributes: true, attributeFilter: ['class', 'data-theme'] });
})();
