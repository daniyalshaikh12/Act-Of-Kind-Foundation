-- Act of Kind Foundation: run this whole file once in Supabase > SQL Editor.
-- Visitors never touch these tables directly: forms go through Edge Functions.

create or replace function public.is_admin() returns boolean
language sql stable as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin'
$$;

create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  bank text not null default '' check (char_length(bank) <= 300),
  title text not null default '' check (char_length(title) <= 300),
  acc text not null default '' check (char_length(acc) <= 300),
  note text not null default '' check (char_length(note) <= 300),
  contact text not null default '' check (char_length(contact) <= 300),
  currency text not null default '' check (char_length(currency) <= 10)
);
insert into public.settings (id) values (1) on conflict do nothing;

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 150),
  body text not null check (char_length(body) between 1 and 8000),
  cat text not null default 'Update' check (cat in ('Visit','Event','Update','Thank you')),
  image_path text check (image_path ~ '^[a-f0-9-]{36}\.(jpg|png|webp)$'),
  video_id text check (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  created_at timestamptz not null default now()
);

create table if not exists public.donations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  email text not null check (char_length(email) <= 160 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$'),
  amount numeric(14,2) not null check (amount > 0 and amount < 1000000000),
  ref text not null check (char_length(ref) between 1 and 100),
  proof_path text,
  proof_deleted_at timestamptz,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create table if not exists public.volunteers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  email text not null check (char_length(email) <= 160 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$'),
  phone text not null default '' check (char_length(phone) <= 30),
  role text not null check (role in ('Visit companion','Activity leader','Event helper')),
  msg text not null check (char_length(msg) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  email text not null check (char_length(email) <= 160 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$'),
  msg text not null check (char_length(msg) between 1 and 3000),
  created_at timestamptz not null default now()
);

create table if not exists public.rate_events (key text not null, created_at timestamptz not null default now());
create index if not exists rate_events_key_idx on public.rate_events (key, created_at);

-- Row Level Security: on everywhere, deny by default
alter table public.settings enable row level security;
alter table public.posts enable row level security;
alter table public.donations enable row level security;
alter table public.volunteers enable row level security;
alter table public.messages enable row level security;
alter table public.rate_events enable row level security;

-- Remove the broad default grants, then add back only what is needed
revoke all on public.settings, public.posts, public.donations, public.volunteers, public.messages, public.rate_events from anon, authenticated;
grant select on public.settings, public.posts to anon, authenticated;
grant update on public.settings to authenticated;
grant insert, update, delete on public.posts to authenticated;
grant select, update, delete on public.donations to authenticated;
grant select, delete on public.volunteers, public.messages to authenticated;

drop policy if exists "public read settings" on public.settings;
create policy "public read settings" on public.settings for select to anon, authenticated using (true);
drop policy if exists "admin update settings" on public.settings;
create policy "admin update settings" on public.settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public read posts" on public.posts;
create policy "public read posts" on public.posts for select to anon, authenticated using (true);
drop policy if exists "admin write posts" on public.posts;
create policy "admin insert posts" on public.posts for insert to authenticated with check (public.is_admin());
create policy "admin update posts" on public.posts for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin delete posts" on public.posts for delete to authenticated using (public.is_admin());

create policy "admin read donations" on public.donations for select to authenticated using (public.is_admin());
create policy "admin update donations" on public.donations for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin delete donations" on public.donations for delete to authenticated using (public.is_admin());
create policy "admin read volunteers" on public.volunteers for select to authenticated using (public.is_admin());
create policy "admin delete volunteers" on public.volunteers for delete to authenticated using (public.is_admin());
create policy "admin read messages" on public.messages for select to authenticated using (public.is_admin());
create policy "admin delete messages" on public.messages for delete to authenticated using (public.is_admin());

-- Storage: "media" is public (post photos), "proofs" is private (donation screenshots)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('media', 'media', true, 2097152, array['image/jpeg','image/png','image/webp']),
  ('proofs', 'proofs', false, 1572864, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "admin manage media" on storage.objects for all to authenticated
  using (bucket_id = 'media' and public.is_admin()) with check (bucket_id = 'media' and public.is_admin());
create policy "admin read proofs" on storage.objects for select to authenticated
  using (bucket_id = 'proofs' and public.is_admin());
create policy "admin delete proofs" on storage.objects for delete to authenticated
  using (bucket_id = 'proofs' and public.is_admin());
-- No insert policy on "proofs": only the submit-donation function (service role) can upload there.

-- AFTER creating your admin user in Authentication > Users, run (with your email):
-- update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb where email = 'you@example.com';
