// Yunsan Studio — enquiry email templates. Plain functions, no dependencies: used by the
// Supabase Edge Function (index.ts) and by tools/preview-email.mjs for a local preview.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TYPES = { irl: 'IRL / talking head', gaming: 'Gaming / Let’s Play', documentary: 'Documentary', animation: '2D animation', '3d': '3D', shorts: 'Short-form / Reels', other: 'Something else' };
const typeLabel = (r) => (r.project_types || []).map((t) => TYPES[t] || t).join(', ');
const nl2br = (s) => esc(s).replace(/\n/g, '<br>');
const C = { bg: '#0c0a09', panel: '#171311', line: '#2a2320', ink: '#f5efe6', muted: '#a89c90', accent: '#f0a53a', green: '#3fcf8e' };
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, Helvetica, Arial, sans-serif";
const MONO = "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

export function linksOf(text) {
  return String(text || '').split(/[\s,]+/).filter((u) => /^https?:\/\//i.test(u)).slice(0, 8);
}

export function replyMailto(r) {
  const first = String(r.name || '').trim().split(/\s+/)[0] || 'there';
  const subject = `Your project with Yunsan Studio (${r.ref || 'enquiry'})`;
  const body = [
    `Hi ${first},`,
    '',
    `Thanks for reaching out about your ${(typeLabel(r) || 'video').toLowerCase()} project — we have read your brief.`,
    '',
    'Could we set up a short intro call this week? Here are a few times that work for us:',
    '  - ',
    '  - ',
    '',
    'If you can, share a link to your footage or a recent video you liked, so we can come prepared.',
    '',
    'Talk soon,',
    'Valkyrie & Insaan',
    'Yunsan Studio',
  ].join('\n');
  return `mailto:${encodeURIComponent(r.contact || '')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function row(label, value, opts = {}) {
  if (!value) return '';
  return `<tr><td style="padding:10px 0;border-top:1px solid ${C.line};width:150px;vertical-align:top;font:600 11px/1.4 ${MONO};letter-spacing:.08em;text-transform:uppercase;color:${C.muted}">${esc(label)}</td>
<td style="padding:10px 0;border-top:1px solid ${C.line};vertical-align:top;font:400 15px/1.55 ${FONT};color:${C.ink}">${opts.raw ? value : esc(value)}</td></tr>`;
}
function chip(text, strong) {
  if (!text) return '';
  return `<span style="display:inline-block;margin:0 6px 6px 0;padding:6px 12px;border-radius:999px;border:1px solid ${strong ? C.accent : C.line};background:${strong ? C.accent : 'transparent'};color:${strong ? '#0c0a09' : C.ink};font:600 12px/1 ${FONT}">${esc(text)}</span>`;
}

export function studioEmail(r, opts = {}) {
  const type = typeLabel(r);
  const links = linksOf(r.footage_links);
  const when = r.created_at ? new Date(r.created_at) : new Date();
  const stamp = when.toUTCString().replace(' GMT', ' UTC');
  const json = JSON.stringify({ ref: r.ref, name: r.name, email: r.contact, company: r.company, alt_contact: r.alt_contact,
    project_type: type, budget: r.budget, budget_scope: r.budget_scope, timeline: r.timeline, links, source: r.source, created_at: when.toISOString() }, null, 2);
  const subject = `New brief ${r.ref || ''} · ${type || 'Video'} · ${r.budget || 'Budget not set'} — ${r.name || 'Unknown'}`.replace(/\s+/g, ' ');
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="dark light"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:${C.bg};">
<div style="display:none;max-height:0;overflow:hidden">${esc(r.name)} — ${esc(type)} · ${esc(r.budget)} · ${esc(r.timeline)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg}"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px">
  <tr><td style="padding:0 4px 18px">
    <table role="presentation" width="100%"><tr>
      <td style="font:700 20px/1 ${MONO};letter-spacing:.18em;color:${C.ink}">YUNSAN<span style="color:${C.accent}">.</span></td>
      <td align="right" style="font:600 11px/1 ${MONO};letter-spacing:.14em;color:${C.muted};text-transform:uppercase"><span style="color:#e5484d">●</span> New brief · ${esc(r.ref || '')}</td>
    </tr></table>
  </td></tr>
  <tr><td style="background:${C.panel};border:1px solid ${C.line};border-radius:18px;padding:28px">
    <div style="font:600 11px/1 ${MONO};letter-spacing:.14em;text-transform:uppercase;color:${C.accent}">${esc(type || 'Video project')}</div>
    <h1 style="margin:12px 0 8px;font:800 28px/1.15 ${FONT};color:${C.ink}">${esc(r.name || 'New enquiry')}${r.company ? ` <span style="color:${C.muted};font-weight:600">· ${esc(r.company)}</span>` : ''}</h1>
    <div style="margin:0 0 18px;font:400 14px/1.5 ${FONT};color:${C.muted}">${esc(stamp)} · via ${esc(r.source || 'website')}</div>
    <div style="margin:0 0 20px">${chip(r.budget || 'Budget not set', true)}${chip(r.budget_scope)}${chip(r.timeline)}</div>
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 22px"><tr>
      <td style="border-radius:999px;background:${C.accent}"><a href="${esc(replyMailto(r))}" style="display:inline-block;padding:13px 22px;font:700 14px/1 ${FONT};color:#0c0a09;text-decoration:none">Reply with a call invite →</a></td>
      <td style="width:10px"></td>
      <td style="border-radius:999px;border:1px solid ${C.line}"><a href="mailto:${esc(r.contact)}" style="display:inline-block;padding:12px 18px;font:600 14px/1 ${FONT};color:${C.ink};text-decoration:none">${esc(r.contact)}</a></td>
    </tr></table>
    <div style="padding:18px 20px;border-radius:12px;background:${C.bg};border-left:3px solid ${C.accent};font:400 15px/1.65 ${FONT};color:${C.ink}">${nl2br(r.message)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:22px">
      ${row('Email', `<a href="mailto:${esc(r.contact)}" style="color:${C.accent}">${esc(r.contact)}</a>`, { raw: true })}
      ${row('Phone / Discord', r.alt_contact)}
      ${row('Company / channel', r.company)}
      ${row('Project type', type)}
      ${row('Budget', [r.budget, r.budget_scope].filter(Boolean).join(' · '))}
      ${row('Timeline', r.timeline)}
      ${row('Footage / links', links.length ? links.map((u) => `<a href="${esc(u)}" style="color:${C.accent};word-break:break-all">${esc(u)}</a>`).join('<br>') : (r.footage_links ? esc(r.footage_links) : ''), { raw: true })}
      ${row('Reference', r.ref)}
    </table>
  </td></tr>
  <tr><td style="padding:18px 4px 0">
    <div style="font:600 11px/1 ${MONO};letter-spacing:.14em;text-transform:uppercase;color:${C.muted};margin-bottom:8px">Outreach data (for automations)</div>
    <pre style="margin:0;padding:14px 16px;border-radius:12px;background:${C.panel};border:1px solid ${C.line};font:400 12px/1.5 ${MONO};color:${C.muted};white-space:pre-wrap;word-break:break-word">${esc(json)}</pre>
    ${opts.dashboardUrl ? `<p style="margin:14px 0 0;font:400 13px/1.5 ${FONT};color:${C.muted}">All enquiries: <a href="${esc(opts.dashboardUrl)}" style="color:${C.accent}">open in Supabase</a></p>` : ''}
  </td></tr>
</table></td></tr></table></body></html>`;
  const text = [
    `New brief ${r.ref || ''}`, '',
    `Name: ${r.name}`, `Email: ${r.contact}`, r.alt_contact ? `Phone/Discord: ${r.alt_contact}` : '', r.company ? `Company/channel: ${r.company}` : '',
    `Type: ${type}`, `Budget: ${[r.budget, r.budget_scope].filter(Boolean).join(' · ')}`, `Timeline: ${r.timeline}`,
    links.length ? `Links: ${links.join(' ')}` : '', '', r.message || '', '', '---', json,
  ].filter((l) => l !== '').join('\n');
  return { subject, html, text };
}

// Optional: a short, branded confirmation for the client (only sent when AUTO_REPLY=on and a verified sender exists)
export function clientEmail(r) {
  const first = String(r.name || '').trim().split(/\s+/)[0] || 'there';
  const subject = `We got your brief — Yunsan Studio (${r.ref})`;
  const html = `<!doctype html><html><body style="margin:0;background:${C.bg}"><table role="presentation" width="100%"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" style="max-width:560px"><tr><td style="background:${C.panel};border:1px solid ${C.line};border-radius:18px;padding:28px;font:400 15px/1.65 ${FONT};color:${C.ink}">
<div style="font:700 18px/1 ${MONO};letter-spacing:.18em">YUNSAN<span style="color:${C.accent}">.</span></div>
<h1 style="margin:18px 0 10px;font:800 24px/1.2 ${FONT}">Thanks, ${esc(first)}.</h1>
<p style="margin:0 0 14px">We have your brief (reference <b>${esc(r.ref)}</b>) and one of us will reply personally to set up a short intro call.</p>
<p style="margin:0 0 14px;color:${C.muted}">What happens next: a short call → a written proposal with scope, review rounds, schedule and a fixed price → we start editing.</p>
<p style="margin:0">— Valkyrie &amp; Insaan, Yunsan Studio</p>
</td></tr></table></td></tr></table></body></html>`;
  return { subject, html, text: `Thanks, ${first}. We have your brief (${r.ref}) and will reply personally to set up a short intro call.\n\n— Valkyrie & Insaan, Yunsan Studio` };
}
