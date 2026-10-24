// node tools/preview-email.mjs > /tmp/email.html  — renders the studio email with sample data
import { studioEmail } from '../assets/email/template.js';
const sample = { ref: 'YS-261024-K7Q2', name: 'Jordan Lee', contact: 'jordan@example.com', company: 'Jordan Plays (480K subs)', alt_contact: 'Discord: jordanplays',
  project_types: ['gaming'], budget: '$100 – $250', budget_scope: 'Per video', timeline: 'Within 2 weeks', footage_links: 'https://drive.google.com/drive/folders/example https://youtu.be/example',
  message: 'Hey! I upload two long Minecraft videos a week and need an editor who can keep the pace up.\nFootage is about 2 hours per video. Captions and SFX are a must.', source: 'website', created_at: new Date().toISOString() };
process.stdout.write(process.argv.includes('--subject') ? studioEmail(sample).subject : studioEmail(sample, { dashboardUrl: 'https://supabase.com/dashboard' }).html);
