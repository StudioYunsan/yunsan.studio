// Supabase Edge Function: called by a database trigger whenever a new enquiry is saved.
// Sends the studio a designed email (and, optionally, the client a confirmation) through Resend.
// Secrets:  WEBHOOK_SECRET (set by the setup), RESEND_API_KEY (you add it), optional:
//           TO_EMAIL (default studio.yunsan@gmail.com), FROM_EMAIL (default Resend's onboarding sender),
//           AUTO_REPLY=on to also email the client (needs a verified sending domain in Resend).
// The template is served from the website itself, so the email design updates with each site deploy.
// Bump ?v= when it changes (Deno caches remote modules by URL).
import { studioEmail, clientEmail } from 'https://yunsanstudio.vercel.app/assets/email/template.js?v=1';

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'POST only' });
  const secret = Deno.env.get('WEBHOOK_SECRET');
  if (!secret || req.headers.get('x-ys-secret') !== secret) return json(401, { error: 'unauthorised' });
  let payload: any;
  try { payload = await req.json(); } catch { return json(400, { error: 'bad json' }); }
  const r = payload.record || payload;
  if (!r || !r.contact) return json(400, { error: 'no record' });

  const key = Deno.env.get('RESEND_API_KEY');
  if (!key) return json(202, { skipped: 'RESEND_API_KEY not set yet' });
  const from = Deno.env.get('FROM_EMAIL') || 'Yunsan Studio <onboarding@resend.dev>';
  const to = (Deno.env.get('TO_EMAIL') || 'studio.yunsan@gmail.com').split(',').map((s) => s.trim());
  const project = Deno.env.get('SUPABASE_URL')?.match(/https:\/\/([a-z0-9]+)\./)?.[1];
  const dashboardUrl = project ? `https://supabase.com/dashboard/project/${project}/editor` : '';

  const send = (msg: Record<string, unknown>) => fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(msg),
  }).then(async (res) => ({ ok: res.ok, status: res.status, body: await res.text() }));

  const s = studioEmail(r, { dashboardUrl });
  const results: Record<string, unknown> = { studio: await send({ from, to, reply_to: r.contact, subject: s.subject, html: s.html, text: s.text }) };
  if (Deno.env.get('AUTO_REPLY') === 'on') {
    const c = clientEmail(r);
    results.client = await send({ from, to: [r.contact], reply_to: to[0], subject: c.subject, html: c.html, text: c.text });
  }
  return json(200, results);
});
