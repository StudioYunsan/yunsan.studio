// Supabase Edge Function: a database trigger calls it with { id } whenever a new enquiry is saved.
// It reads that enquiry itself (service role), emails it once through Resend, and marks it notified,
// so calls can't be spoofed or repeated. Secrets: RESEND_API_KEY (you add it in the dashboard);
// optional TO_EMAIL (default studio.yunsan@gmail.com), FROM_EMAIL (default Resend's onboarding sender),
// AUTO_REPLY=on to also email the client (needs a verified sending domain in Resend).
// template.js is a copy of assets/email/template.js (keep them in sync; the site copy is used for previews).
import { studioEmail, clientEmail } from './template.js';

const out = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return out(405, { error: 'POST only' });
  let id = '';
  try { id = String((await req.json()).id || ''); } catch { return out(400, { error: 'bad json' }); }
  if (!/^[0-9a-f-]{36}$/i.test(id)) return out(400, { error: 'bad id' });

  const url = Deno.env.get('SUPABASE_URL')!, service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const db = (path: string, init: RequestInit = {}) => fetch(`${url}/rest/v1/${path}`, {
    ...init, headers: { apikey: service, Authorization: `Bearer ${service}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  const rows = await (await db(`inquiries?id=eq.${id}&notified_at=is.null&select=*`)).json();
  const r = Array.isArray(rows) ? rows[0] : null;
  if (!r) return out(200, { skipped: 'already notified or not found' });

  const key = Deno.env.get('RESEND_API_KEY');
  if (!key) return out(202, { skipped: 'RESEND_API_KEY not set yet' });
  const from = Deno.env.get('FROM_EMAIL') || 'Yunsan Studio <onboarding@resend.dev>';
  const to = (Deno.env.get('TO_EMAIL') || 'studio.yunsan@gmail.com').split(',').map((s) => s.trim());
  const project = url.match(/https:\/\/([a-z0-9]+)\./)?.[1];
  const send = (msg: Record<string, unknown>) => fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(msg),
  }).then(async (res) => ({ ok: res.ok, status: res.status, body: await res.text() }));

  const s = studioEmail(r, { dashboardUrl: project ? `https://supabase.com/dashboard/project/${project}/editor` : '' });
  const results: Record<string, unknown> = { studio: await send({ from, to, reply_to: r.contact, subject: s.subject, html: s.html, text: s.text }) };
  if (Deno.env.get('AUTO_REPLY') === 'on') {
    const c = clientEmail(r);
    results.client = await send({ from, to: [r.contact], reply_to: to[0], subject: c.subject, html: c.html, text: c.text });
  }
  if ((results.studio as { ok: boolean }).ok) await db(`inquiries?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify({ notified_at: new Date().toISOString() }) });
  return out(200, results);
});
