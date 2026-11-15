/* Yunsan Studio — contact form, a quick hello (name, email, one line, an optional link).
   Budget, timeline and the rest of the brief are asked later, by email or on a call.
   1. Saves the enquiry to Supabase (table: inquiries; consent is required by the database too:
      sending the form under the privacy note next to the button is the consent).
   2. Also sends it through Web3Forms so it lands in contact@yunsan.studio.
   Succeeds if either one works.
   3. A drawing from the "Draw it" pad (contact-play.js) goes to Supabase Storage first (bucket: doodles), and its link
      rides along in the message and the email. If that upload fails, the message still goes. */
(function () {
  'use strict';
  var form = document.getElementById('brief');
  if (!form || !window.YS) return;
  var status = document.getElementById('form-status');
  var btn = form.querySelector('[type="submit"]');
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function say(msg, kind) {
    status.textContent = msg; status.className = 'form-status' + (kind ? ' ' + kind : '');
    if (kind === 'err' && window.YS.sfx) window.YS.sfx('oops');
  }
  function mark(id, bad) { var el = document.getElementById(id); if (el) el.setAttribute('aria-invalid', bad ? 'true' : 'false'); }

  form.addEventListener('submit', function (e) {

    e.preventDefault();
    var fd = new FormData(form);
    if (fd.get('botcheck')) return;

    var name = String(fd.get('name') || '').trim();
    var email = String(fd.get('email') || '').trim();
    var message = String(fd.get('message') || '').trim();
    var problems = [];
    mark('f-name', !name); if (!name) problems.push(['f-name', 'your name']);
    mark('f-email', !EMAIL.test(email)); if (!EMAIL.test(email)) problems.push(['f-email', 'a valid email address']);
    mark('f-message', !message); if (!message) problems.push(['f-message', 'a line about what you’re working on']);
    if (problems.length) {
      say('Almost there, just add ' + problems.map(function (p) { return p[1]; }).join(', ') + '.', 'err');
      document.getElementById(problems[0][0]).focus();
      return;
    }

    var type = String(fd.get('project_type') || '');
    var typeLabel = type ? ((form.querySelector('#f-type option:checked') || {}).textContent || type) : '';
    // a short reference for follow-ups and automations: YS-YYMMDD-XXXX
    var now = new Date();
    var ref = 'YS-' + String(now.getFullYear()).slice(2) + String(now.getMonth() + 1).padStart(2, '0') + String(now.getDate()).padStart(2, '0') + '-' +
      Array.from(crypto.getRandomValues(new Uint8Array(4)), function (n) { return 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[n % 31]; }).join('');
    var links = String(fd.get('footage_links') || '').trim() || null;
    var row = {
      ref: ref,
      name: name,
      contact: email,
      project_types: type ? [type] : [],
      footage_links: links,
      message: message,
      consent: true,
      source: 'website'
    };

    btn.disabled = true;
    say('Sending…');

    var hasDoodle = !!(window.YS.doodle && window.YS.doodle.has());
    var doodle = !hasDoodle ? Promise.resolve(null) : window.YS.doodle.blob()
      .then(function (b) { return b ? window.YS.uploadDoodle(ref + '.png', b) : null; })
      .catch(function () { return 'not uploaded (it didn’t go through)'; });
    doodle.then(function (doodleUrl) {
      if (doodleUrl) row.message = message + '\n\nDoodle: ' + doodleUrl;
      var toSupabase = window.YS.sendInquiry(row);
      var toEmail = fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          access_key: window.YS.config.web3formsKey,
          subject: 'New hello ' + ref + ' · ' + (typeLabel || 'Video') + ' — ' + name,
          from_name: 'Yunsan Studio website',
          replyto: email,
          'Reference': ref,
          'Name': name,
          'Email': email,
          'Working on': message,
          'Link': links || '—',
          'Doodle': doodleUrl || '—',
          'Came from': typeLabel ? 'A “' + typeLabel + '” button on the site' : 'The contact form',
          'Next step': 'Reply to say hi, then ask about budget, timeline and footage (or set up a quick call).',
          'Sent from': location.href,
          'Outreach data (JSON)': JSON.stringify({ ref: ref, name: name, email: email, project_type: type, links: links, doodle: doodleUrl, created_at: now.toISOString() })
        })
      }).then(function (r) { return r.json(); }).then(function (j) { if (!j.success) throw new Error(j.message || 'Email failed'); return true; });

      return Promise.allSettled([toSupabase, toEmail]);
    }).then(function (results) {
      var ok = results.some(function (r) { return r.status === 'fulfilled'; });
      if (!ok) {
        btn.disabled = false;
        say('Sorry, that didn’t go through. Could you email us at contact@yunsan.studio instead?', 'err');
        return;
      }
      say('');
      // the cut: the timeline's playhead runs to the end and the card flashes, then the thank-you
      if (window.YS.formFx) window.YS.formFx.wrap(thanks); else thanks();
    });

    function thanks() {
      btn.disabled = false;
      form.hidden = true;
      var done = document.createElement('div');
      done.className = 'cform sent';
      done.setAttribute('tabindex', '-1');
      done.innerHTML = '<p class="label mono" style="margin:0">Message sent' + (hasDoodle ? ' · sketch included' : '') + '</p>' +
        '<h3>Thank you, ' + window.YS.escape(name.split(' ')[0]) + '!</h3>' +
        '<span class="studio-av lg" aria-hidden="true"><canvas class="cat-av"></canvas></span>' +
        '<p>It’s with us now. We’ll write back to ' + window.YS.escape(email) + ' to say hi and set up a quick chat about the details. Can’t wait to see what you’re making.</p>' +
        '<p class="mono" style="margin:0;font-size:12px;opacity:.75">Your reference: ' + ref + '</p>' +
        '<button type="button" class="btn-sm" style="justify-self:start">Send another message</button>';
      form.parentNode.insertBefore(done, form);
      done.focus();
      if (window.YS.sfx) window.YS.sfx('send');
      document.dispatchEvent(new CustomEvent('ys:quest', { detail: 'hello' }));
      done.querySelector('button').addEventListener('click', function () {
        form.reset(); form.hidden = false; done.remove(); say('');
        if (window.YS.formFx) window.YS.formFx.reset();
        form.dispatchEvent(new Event('input'));
        document.getElementById('f-name').focus();
      });
    }
  });
})();
