/* Yunsan Studio — contact form
   1. Saves the enquiry to Supabase (table: inquiries; consent is required by the database too).
   2. Also sends it through Web3Forms so it lands in studio.yunsan@gmail.com.
   Succeeds if either one works. */
(function () {
  'use strict';
  var form = document.getElementById('brief');
  if (!form || !window.YS) return;
  var status = document.getElementById('form-status');
  var btn = form.querySelector('[type="submit"]');
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function say(msg, kind) { status.textContent = msg; status.className = 'form-status' + (kind ? ' ' + kind : ''); }
  function mark(id, bad) { var el = document.getElementById(id); if (el) el.setAttribute('aria-invalid', bad ? 'true' : 'false'); }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var fd = new FormData(form);
    if (fd.get('botcheck')) return;

    var name = String(fd.get('name') || '').trim();
    var email = String(fd.get('email') || '').trim();
    var message = String(fd.get('message') || '').trim();
    var consent = !!fd.get('consent');
    var problems = [];
    mark('f-name', !name); if (!name) problems.push(['f-name', 'your name']);
    mark('f-email', !EMAIL.test(email)); if (!EMAIL.test(email)) problems.push(['f-email', 'a valid email address']);
    mark('f-message', !message); if (!message) problems.push(['f-message', 'a short description of the project']);
    if (!consent) problems.push(['f-consent', 'your agreement to the Privacy Policy']);
    if (problems.length) {
      say('Almost there, just add ' + problems.map(function (p) { return p[1]; }).join(', ') + '.', 'err');
      document.getElementById(problems[0][0]).focus();
      return;
    }

    var type = String(fd.get('project_type') || '');
    var typeLabel = (form.querySelector('#f-type option:checked') || {}).textContent || type;
    // a short reference for follow-ups and automations: YS-YYMMDD-XXXX
    var now = new Date();
    var ref = 'YS-' + String(now.getFullYear()).slice(2) + String(now.getMonth() + 1).padStart(2, '0') + String(now.getDate()).padStart(2, '0') + '-' +
      Array.from(crypto.getRandomValues(new Uint8Array(4)), function (n) { return 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[n % 31]; }).join('');
    var row = {
      ref: ref,
      budget_scope: String(fd.get('budget_scope') || '') || null,
      name: name,
      contact: email,
      alt_contact: String(fd.get('alt_contact') || '').trim() || null,
      company: String(fd.get('company') || '').trim() || null,
      project_types: type ? [type] : [],
      budget: String(fd.get('budget') || '') || 'Not sure yet',
      timeline: String(fd.get('timeline') || '') || 'Flexible',
      footage_links: String(fd.get('footage_links') || '').trim() || null,
      message: message,
      consent: true,
      source: 'website'
    };

    btn.disabled = true;
    say('Sending…');

    var toSupabase = window.YS.sendInquiry(row);
    var toEmail = fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        access_key: window.YS.config.web3formsKey,
        subject: 'New brief ' + ref + ' · ' + (typeLabel || 'Video') + ' · ' + row.budget + ' — ' + name,
        from_name: 'Yunsan Studio website',
        replyto: email,
        'Reference': ref,
        'Name': name,
        'Email': email,
        'Company / channel': row.company || '—',
        'Phone / Discord': row.alt_contact || '—',
        'Project type': typeLabel || '—',
        'Budget': row.budget + (row.budget_scope ? ' · ' + row.budget_scope : ''),
        'Timeline': row.timeline,
        'Footage / links': row.footage_links || '—',
        'Message': message,
        'Sent from': location.href,
        'Outreach data (JSON)': JSON.stringify({ ref: ref, name: name, email: email, company: row.company, alt_contact: row.alt_contact, project_type: type, budget: row.budget, budget_scope: row.budget_scope, timeline: row.timeline, links: row.footage_links, created_at: now.toISOString() })
      })
    }).then(function (r) { return r.json(); }).then(function (j) { if (!j.success) throw new Error(j.message || 'Email failed'); return true; });

    Promise.allSettled([toSupabase, toEmail]).then(function (results) {
      var ok = results.some(function (r) { return r.status === 'fulfilled'; });
      btn.disabled = false;
      if (!ok) {
        say('Sorry, that didn’t go through. Could you email us at studio.yunsan@gmail.com instead?', 'err');
        return;
      }
      form.hidden = true;
      var done = document.createElement('div');
      done.className = 'cform sent';
      done.setAttribute('tabindex', '-1');
      done.innerHTML = '<p class="label mono" style="margin:0">Message sent · quest complete</p>' +
        '<h3>Thank you, ' + window.YS.escape(name.split(' ')[0]) + '!</h3>' +
        '<span class="studio-av lg" aria-hidden="true"><canvas class="cat-av"></canvas></span>' +
        '<p>It’s with us now. We’ll write back to ' + window.YS.escape(email) + ' to set up a quick chat. Can’t wait to see what you’re making.</p>' +
        '<p class="mono" style="margin:0;font-size:12px;opacity:.75">Your reference: ' + ref + '</p>' +
        '<button type="button" class="btn-sm" style="justify-self:start">Send another message</button>';
      form.parentNode.insertBefore(done, form);
      done.focus();
      document.dispatchEvent(new CustomEvent('ys:quest', { detail: 'hello' }));
      done.querySelector('button').addEventListener('click', function () {
        form.reset(); form.hidden = false; done.remove(); say('');
        form.dispatchEvent(new Event('input'));
        document.getElementById('f-name').focus();
      });
    });
  });
})();
