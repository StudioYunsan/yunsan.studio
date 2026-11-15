-- Reference copy of the schema applied to the Supabase project "yunsan-studio" (ukryqlafzmlmwmwiuazk).
create type public.video_type as enum ('gaming', 'documentary', 'animation', '3d', 'shorts', 'irl');
-- 'irl' = IRL & talking head (2026-11-15). 'gaming' and 'animation' stay in the enum for old sample rows only.

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  title text not null,
  category public.video_type not null,
  client text, year int, runtime text, summary text,
  services text[] not null default '{}',
  result text, youtube_id text, video_url text, preview_url text, thumbnail_url text,
  before_url text, after_url text,
  raw_youtube_id text, raw_runtime text, raw_thumbnail_url text, raw_url text,
  before_label text not null default 'Raw',
  after_label text not null default 'Final',
  sort int not null default 100,
  published boolean not null default true,
  is_sample boolean not null default false
);

create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null, role text, bio text, photo_url text,
  skills text[] not null default '{}',
  links jsonb not null default '{}'::jsonb,
  sort int not null default 100,
  published boolean not null default true,
  is_sample boolean not null default false
);

create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 120),
  contact text not null check (char_length(contact) between 3 and 200),
  channel_url text check (char_length(channel_url) <= 300),
  project_types text[] not null default '{}' check (cardinality(project_types) <= 8),
  budget text check (char_length(budget) <= 60),
  timeline text check (char_length(timeline) <= 60),
  frequency text check (char_length(frequency) <= 60),
  footage_links text check (char_length(footage_links) <= 1000),
  message text not null check (char_length(message) between 1 and 4000),
  source text not null default 'website' check (char_length(source) <= 40),
  status text not null default 'new'
);

alter table public.projects enable row level security;
alter table public.team_members enable row level security;
alter table public.inquiries enable row level security;
create policy "Published projects are public" on public.projects for select to anon, authenticated using (published);
create policy "Published team members are public" on public.team_members for select to anon, authenticated using (published);
create policy "Anyone can send an inquiry" on public.inquiries for insert to anon, authenticated with check (status = 'new');
grant select on public.projects, public.team_members to anon, authenticated;
grant insert on public.inquiries to anon, authenticated;
revoke select, update, delete on public.inquiries from anon, authenticated;
create index projects_listing_idx on public.projects (category, sort) where published;
insert into storage.buckets (id, name, public) values ('media', 'media', true) on conflict (id) do nothing;

-- Blog (yunsan.studio/blog): comments under posts and the Subscribe box
create table public.blog_comments (
  id uuid primary key default gen_random_uuid(),
  post text not null check (post ~ '^[a-z0-9-]{1,80}$'),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  body text not null check (char_length(btrim(body)) between 2 and 2000),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
comment on table public.blog_comments is 'Comments under blog posts on yunsan.studio/blog. Shown right away; set hidden=true to take one down.';
create index blog_comments_post_idx on public.blog_comments (post, created_at);
alter table public.blog_comments enable row level security;
create policy "Visible blog comments are public" on public.blog_comments for select to anon, authenticated using (not hidden);
create policy "Anyone can comment" on public.blog_comments for insert to anon, authenticated with check (not hidden);
grant select, insert on public.blog_comments to anon, authenticated;
revoke update, delete on public.blog_comments from anon, authenticated;

create table public.blog_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email ~* '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' and char_length(email) <= 200),
  source text check (source is null or char_length(source) <= 80),
  created_at timestamptz not null default now()
);
comment on table public.blog_subscribers is 'Emails from the blog''s Subscribe box (insert-only from the site). Nothing is sent automatically yet.';
alter table public.blog_subscribers enable row level security;
create policy "Anyone can subscribe" on public.blog_subscribers for insert to anon, authenticated with check (true);
grant insert on public.blog_subscribers to anon, authenticated;
revoke select, update, delete on public.blog_subscribers from anon, authenticated;
