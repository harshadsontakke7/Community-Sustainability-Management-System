-- ============================================================
-- VERDEXA — Feature 01: profiles, roles, RLS
-- Run this once in Supabase Dashboard > SQL Editor.
-- ============================================================

-- 1. Roles ---------------------------------------------------
do $$ begin
  create type public.user_role as enum ('resident', 'collector', 'admin');
exception when duplicate_object then null; end $$;

-- 2. Profiles ------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text not null,
  full_name   text not null default '',
  role        public.user_role not null default 'resident',
  phone       text,
  community   text,
  address     text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists profiles_role_idx on public.profiles (role);

-- 3. Helper functions (security definer avoids RLS recursion) --
create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select role = 'admin' and is_active from public.profiles where id = auth.uid()),
    false
  );
$$;

-- 4. Auto-create a profile when a user signs up ----------------
-- Self-signup may only choose 'resident' or 'collector'.
-- 'admin' can never be self-assigned; promote via the admin UI or SQL.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested text := coalesce(new.raw_user_meta_data ->> 'role', 'resident');
  safe_role public.user_role;
begin
  safe_role := case when requested = 'collector' then 'collector' else 'resident' end;

  insert into public.profiles (id, email, full_name, role, phone, community)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    safe_role,
    nullif(new.raw_user_meta_data ->> 'phone', ''),
    nullif(new.raw_user_meta_data ->> 'community', '')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 5. updated_at + role/status protection -----------------------
create or replace function public.profiles_before_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at := now();

  -- Only admins may change role, active status, or email.
  -- (auth.uid() is null for SQL-editor / service-role sessions, which are allowed.)
  if auth.uid() is not null and not public.is_admin() then
    new.role := old.role;
    new.is_active := old.is_active;
    new.email := old.email;
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_before_update on public.profiles;
create trigger profiles_before_update
  before update on public.profiles
  for each row execute function public.profiles_before_update();

-- 6. Row Level Security ----------------------------------------
alter table public.profiles enable row level security;

drop policy if exists "Users read own profile"   on public.profiles;
drop policy if exists "Admins read all profiles" on public.profiles;
drop policy if exists "Users update own profile" on public.profiles;
drop policy if exists "Admins update any profile" on public.profiles;

create policy "Users read own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Admins read all profiles"
  on public.profiles for select
  using (public.is_admin());

create policy "Users update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Admins update any profile"
  on public.profiles for update
  using (public.is_admin())
  with check (public.is_admin());

-- No insert/delete policies: inserts happen via the trigger,
-- deletes cascade from auth.users.

-- 7. Make yourself the first admin -----------------------------
-- After registering through the app, run (replace the email):
--   update public.profiles set role = 'admin' where email = 'you@example.com';
