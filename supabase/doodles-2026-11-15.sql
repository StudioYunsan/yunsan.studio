-- Contact form "Draw it" pad (contact-play.js, 2026-11-15): where the drawings go.
-- A public bucket, so the link in the email opens the picture. Visitors (anon) may only ADD a PNG named like an
-- enquiry reference (YS-YYMMDD-XXXX.png, up to 512 KB); nobody but the studio can list, change or delete them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('doodles', 'doodles', true, 524288, array['image/png'])
on conflict (id) do nothing;

create policy "Anyone can add a contact doodle" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'doodles' and name ~ '^YS-[0-9]{6}-[A-Z0-9]{4}\.png$');
