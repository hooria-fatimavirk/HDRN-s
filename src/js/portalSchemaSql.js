export const SUPABASE_SCHEMA_SQL = `-- HDRN's — Supabase PostgreSQL Schema, Auth Trigger, Realtime & RLS Policies
-- Run this script in your Supabase project's SQL Editor.

-- 1. Roles enum
do $$
begin
  if not exists (select 1 from pg_type where typname = 'app_role') then
    create type public.app_role as enum ('admin', 'user');
  end if;
end $$;

-- 2. Reader & Admin profiles table linked 1:1 to auth.users
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text unique not null,
  display_name text not null default 'HDRN Reader',
  role public.app_role not null default 'user',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Live HDRN's novels & releases table (Admin CRUD -> Real-time sync to User Panel)
create table if not exists public.novels (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  author text not null check (char_length(author) between 1 and 80),
  summary text not null check (char_length(summary) between 1 and 1000),
  category text not null check (category in ('Dark Romance', 'Mafia', 'Dark Academia', 'Sports Romance', 'Gothic', 'Announcement')),
  tropes text default 'Forbidden · Obsession',
  status text not null default 'active' check (status in ('active', 'pending', 'archived')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  cover_image text default '',
  chapter_text text default '',
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_by_name text not null check (char_length(created_by_name) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists novels_status_updated_idx
  on public.novels (status, updated_at desc);

create index if not exists novels_category_idx
  on public.novels (category);

-- 4. Saved Reading List per user
create table if not exists public.saved_novels (
  user_id uuid not null references public.profiles (id) on delete cascade,
  novel_id text not null,
  title text not null,
  author text not null,
  added_at timestamptz not null default now(),
  primary key (user_id, novel_id)
);

-- 5. Updated-at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists novels_set_updated_at on public.novels;
create trigger novels_set_updated_at
  before update on public.novels
  for each row execute function public.set_updated_at();

-- 6. Automatically assign default role = 'user' when a new reader signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, 'Reader'), '@', 1)),
    'user'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 7. SECURITY DEFINER helper to check admin role without RLS recursion
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

-- 8. Enable Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.novels enable row level security;
alter table public.saved_novels enable row level security;

-- 9. Profiles RLS policies
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
  on public.profiles
  for select
  to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles_update_own_non_role" on public.profiles;
create policy "profiles_update_own_non_role"
  on public.profiles
  for update
  to authenticated
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = (select p.role from public.profiles p where p.id = auth.uid())
  );

drop policy if exists "profiles_update_admin" on public.profiles;
create policy "profiles_update_admin"
  on public.profiles
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 10. Novels & Releases RLS policies (Read for all readers; Write/Delete for admins ONLY)
drop policy if exists "novels_select_public_or_auth" on public.novels;
create policy "novels_select_public_or_auth"
  on public.novels
  for select
  to authenticated
  using (true);

drop policy if exists "novels_insert_admin_only" on public.novels;
create policy "novels_insert_admin_only"
  on public.novels
  for insert
  to authenticated
  with check (public.is_admin() and created_by = auth.uid());

drop policy if exists "novels_update_admin_only" on public.novels;
create policy "novels_update_admin_only"
  on public.novels
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "novels_delete_admin_only" on public.novels;
create policy "novels_delete_admin_only"
  on public.novels
  for delete
  to authenticated
  using (public.is_admin());

-- 11. Saved Reading List RLS policies (owner-only)
drop policy if exists "saved_novels_owner_all" on public.saved_novels;
create policy "saved_novels_owner_all"
  on public.saved_novels
  for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 12. Enable Supabase Realtime publication for live Admin -> User sync
alter publication supabase_realtime add table public.novels;

-- 13. Promote your HDRN's admin account after signing in once:
-- update public.profiles
-- set role = 'admin'
-- where email = 'su92-bscbm-f26-017@superior.edu.pk';`;
