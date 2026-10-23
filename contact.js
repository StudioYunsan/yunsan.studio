/* Yunsan Studio — project brief form
   1. Saves the brief to Supabase (table: inquiries).
   2. Also sends it through Web3Forms so it lands in studio.yunsan@gmail.com.
   Succeeds if either one works. */
(function () {
  'use strict';
  var form = document.getElementById('brief');
  if (!form || !window.YS) return;
  var status = document.getElementById('form-status');
  var btn = form.querySelector('[type="submit"]');

  function say(msg, kind) { status.textContent = msg; status.className = 'form-status' + (kind ? ' ' + kind : ''); }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var fd = new FormData(form);
    if (fd.get('botcheck')) return;                          // bots fill the hidden field

    var name = String(fd.get('name') || '').trim();
    var contact = String(fd.get('contact') || '').trim();
    var message = String(fd.get('message') || '').trim();
    var missing = [];
    if (!name) missing.push(['f-name', 'your name']);
    if (contact.length < 3) missing.push(['f-contact', 'an email or Discord']);
    if (!message) missing.push(['f-message', 'a few words about the project']);
    if (missing.length) {
      say('Please add ' + missing.map(function (m) { return m[1]; }).join(', ') + '.', 'err');
      document.getElementById(missing[0][0]).focus();
      return;
    }

    var row = {
      name: name,
      contact: contact,
      channel_url: String(fd.get('channel_url') || '').trim() || null,
      project_types: fd.getAll('project_types').map(String),
      budget: String(fd.get('budget') || '') || 'Not sure yet',
      timeline: String(fd.get('timeline') || '') || 'Flexible',
      frequency: String(fd.get('frequency') || '') || null,
      footage_links: String(fd.get('footage_links') || '').trim() || null,
      message: message,
      source: location.pathname.indexOf('founders') > -1 ? 'founders page' : 'website'
    };

    btn.disabled = true;
    say('Sending…');

    var toSupabase = window.YS.sendInquiry(row);
    var toEmail = fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        access_key: window.YS.config.web3formsKey,
        subject: 'New project brief — ' + name,
        from_name: 'yunsan.studio',
        name: name,
        contact: contact,
        channel: row.channel_url || '—',
        types: row.project_types.join(', ') || '—',
        budget: row.budget,
        timeline: row.timeline,
        frequency: row.frequency || '—',
        footage: row.footage_links || '—',
        message: message
      })
    }).then(function (r) { return r.json(); }).then(function (j) { if (!j.success) throw new Error(j.message || 'Email failed'); return true; });

    Promise.allSettled([toSupabase, toEmail]).then(function (results) {
      var ok = results.some(function (r) { return r.status === 'fulfilled'; });
      btn.disabled = false;
      if (!ok) {
        say('That didn’t go through. Email us at studio.yunsan@gmail.com and we’ll pick it up there.', 'err');
        return;
      }
      var panel = form.parentNode;
      form.hidden = true;
      var done = document.createElement('div');
      done.className = 'sent';
      done.setAttribute('tabindex', '-1');
      done.innerHTML = '<p class="label mono" style="margin:0">Brief received</p>' +
        '<h3>Thanks, ' + window.YS.escape(name.split(' ')[0]) + '.</h3>' +
        '<p>We read every brief ourselves and will reply on ' + window.YS.escape(contact) + '.</p>' +
        '<button type="button" class="more-link mono">Send another <span class="arrow" aria-hidden="true">→</span></button>';
      panel.appendChild(done);
      done.focus();
      done.querySelector('button').addEventListener('click', function () {
        form.reset(); form.hidden = false; done.remove(); say('');
        document.getElementById('f-name').focus();
      });
    });
  });
})();
