-- Brings the live Supabase rows in line with what the site shows (2026-11-07).
-- Run once in Supabase → SQL editor. Every statement is safe to run again.
-- (The site already corrects these on the fly in people.js / data.js; this makes the database itself match.)

-- 1. Founders: Yuna's row still says "Valkyrie", and both rows still carry role titles.
--    The site shows both as "Co-founder" only (PR #123) and Yuna by name (PR #118).
update public.team_members set name = 'Yuna', role = 'Co-founder'
 where id = '4b8da7ed-f56e-4644-95dd-7167d8d16eb0';
update public.team_members set role = 'Co-founder',
       links = links || '{"instagram": "https://www.instagram.com/insaanhd/", "linktree": "https://linktr.ee/insaanHD"}'::jsonb
 where id = '8df13264-7aad-4780-b9ac-7b513c63e5f2';

-- 2. The Minecraft plush reel is a portfolio piece, not client work: no client name, and the same summary
--    as the site's built-in copy (data.js).
update public.projects
   set client = null,
       summary = 'A 34-second Minecraft blind-box unboxing reel, made for our portfolio: a mystery-box intro, a slide-by-slide look at all seven Series 2 clip-on plushies, then one opened on camera to reveal the fox.'
 where id = '8dc94796-996b-404b-9af6-9a5c11a4159a';

-- 3. Optional tidy-up: the nine "Sample —" placeholder rows are never shown (is_sample), and the site stopped
--    downloading them (data.js asks for is_sample=not.is.true). Set published = true to bring any back.
update public.projects set published = false where is_sample and published;
