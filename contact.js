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

  function say(msg, kind) {
    status.textContent = msg; status.className = 'form-status' + (kind ? ' ' + kind : '');
    if (kind === 'err' && window.YS.sfx) window.YS.sfx('oops');
  }
  function mark(id, bad) { var el = document.getElementById(id); if (el) el.setAttribute('aria-invalid', bad ? 'true' : 'false'); }

  /* ---------- pickers: the drop-downs become tap-to-pick chips, and the budget a slider ----------
     The <select>s stay in the form (hidden) and hold the answer, so sending and the brief meter read
     them as before; picking here sets one and fires its change event. */
  var ICON = { gaming: '🎮', documentary: '🎞️', animation: '✏️', '3d': '🧊', shorts: '📱', other: '✨' };
  var pickers = [];
  Array.prototype.forEach.call(form.querySelectorAll('select[data-pick]'), function (sel) {
    var kind = sel.getAttribute('data-pick');
    var opts = Array.prototype.filter.call(sel.options, function (o) { return !/^(select|choose)/i.test(o.textContent); });
    var lab = form.querySelector('label[for="' + sel.id + '"]');
    if (lab) { lab.id = sel.id + '-l'; lab.removeAttribute('for'); }
    sel.hidden = true;
    var box = document.createElement('div'), paint;
    if (kind === 'slider') {
      box.className = 'pick-range';
      box.innerHTML = '<output class="pr-val" aria-hidden="true"></output>' +
        '<input type="range" min="0" max="' + (opts.length - 1) + '" step="1" value="0"' + (lab ? ' aria-labelledby="' + lab.id + '"' : '') + '>' +
        '<div class="pr-ends mono" aria-hidden="true"><span>' + opts[0].textContent + '</span><span>' + opts[opts.length - 1].textContent + '</span></div>';
      var rng = box.querySelector('input'), out = box.querySelector('output');
      paint = function () {
        var i = Math.max(0, opts.map(function (o) { return o.value; }).indexOf(sel.value));
        rng.value = i; box.style.setProperty('--v', i / (opts.length - 1));
        rng.setAttribute('aria-valuetext', opts[i].textContent);
        if (out.textContent !== opts[i].textContent) { out.textContent = opts[i].textContent; out.classList.remove('pop'); void out.offsetWidth; out.classList.add('pop'); }
      };
      rng.addEventListener('input', function () { sel.value = opts[+rng.value].value; sel.dispatchEvent(new Event('change', { bubbles: true })); paint(); });
    } else {
      box.className = 'pick-chips';
      box.setAttribute('role', 'radiogroup');
      if (lab) box.setAttribute('aria-labelledby', lab.id);
      box.innerHTML = opts.map(function (o, i) {
        return '<button type="button" class="chip" role="radio" aria-checked="false" data-v="' + window.YS.escape(o.value) + '" style="--i:' + i + '">' +
          (ICON[o.value] ? '<i aria-hidden="true">' + ICON[o.value] + '</i>' : '') + window.YS.escape(o.textContent) + '</button>';
      }).join('');
      var chips = Array.prototype.slice.call(box.children);
      paint = function () { chips.forEach(function (c) { c.setAttribute('aria-checked', String(c.getAttribute('data-v') === sel.value)); }); };
      box.addEventListener('click', function (e) {
        var c = e.target.closest('.chip'); if (!c) return;
        var v = c.getAttribute('data-v');
        sel.value = c.getAttribute('aria-checked') === 'true' && v ? '' : v;   // tapping a picked one again unpicks it
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        paint();
        if (window.YS.sfx) window.YS.sfx('tick');
      });
    }
    sel.parentNode.insertBefore(box, sel.nextSibling);
    pickers.push(paint);
    paint();
  });
  form.addEventListener('reset', function () { setTimeout(function () { pickers.forEach(function (p) { p(); }); }, 0); });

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
      if (window.YS.sfx) window.YS.sfx('send');
      document.dispatchEvent(new CustomEvent('ys:quest', { detail: 'hello' }));
      done.querySelector('button').addEventListener('click', function () {
        form.reset(); form.hidden = false; done.remove(); say('');
        form.dispatchEvent(new Event('input'));
        document.getElementById('f-name').focus();
      });
    });
  });
})();
