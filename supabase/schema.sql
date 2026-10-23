-- Reference copy of the schema applied to the Supabase project "yunsan-studio" (ukryqlafzmlmwmwiuazk).
create type public.video_type as enum ('gaming', 'documentary', 'animation', '3d', 'shorts');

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
