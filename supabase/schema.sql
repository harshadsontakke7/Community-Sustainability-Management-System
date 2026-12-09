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

-- ============================================================
-- VERDEXA — Feature 02: Resource Consumption Monitoring
-- ============================================================

create table if not exists public.resource_entities (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles (id) on delete cascade,
  display_name      text not null,
  entity_type       text not null check (entity_type in ('household', 'building')),
  state_code        text not null default 'KA',
  is_gated_society  boolean not null default false,
  created_at        timestamptz not null default now()
);

create index if not exists resource_entities_user_idx on public.resource_entities (user_id);

create table if not exists public.resource_bills (
  id                  uuid primary key default gen_random_uuid(),
  entity_id           uuid not null references public.resource_entities (id) on delete cascade,
  user_id             uuid not null references public.profiles (id) on delete cascade,
  resource_type       text not null check (resource_type in ('electricity', 'water')),
  billing_month       text not null,
  billed_value        double precision not null check (billed_value >= 0),
  bill_unit           text not null,
  billing_days        integer not null default 30,
  source_tag          text not null default 'primary',
  is_individual_meter boolean not null default true,
  created_at          timestamptz not null default now()
);

create index if not exists resource_bills_entity_res_idx
  on public.resource_bills (entity_id, resource_type, billing_month);

create table if not exists public.resource_limits (
  id                 uuid primary key default gen_random_uuid(),
  entity_id          uuid not null references public.resource_entities (id) on delete cascade,
  user_id            uuid not null references public.profiles (id) on delete cascade,
  resource_type      text not null check (resource_type in ('electricity', 'water')),
  monthly_limit_std  double precision not null check (monthly_limit_std > 0),
  warning_ratio      double precision not null default 0.80,
  updated_at         timestamptz not null default now(),
  unique (entity_id, resource_type)
);

alter table public.resource_entities enable row level security;
alter table public.resource_bills    enable row level security;
alter table public.resource_limits   enable row level security;

drop policy if exists "Users manage own entities" on public.resource_entities;
drop policy if exists "Admins read all entities"    on public.resource_entities;
create policy "Users manage own entities"
  on public.resource_entities for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
create policy "Admins read all entities"
  on public.resource_entities for select
  using (public.is_admin());

drop policy if exists "Users manage own bills" on public.resource_bills;
drop policy if exists "Admins read all bills"    on public.resource_bills;
create policy "Users manage own bills"
  on public.resource_bills for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
create policy "Admins read all bills"
  on public.resource_bills for select
  using (public.is_admin());

drop policy if exists "Users manage own limits" on public.resource_limits;
drop policy if exists "Admins read all limits"    on public.resource_limits;
create policy "Users manage own limits"
  on public.resource_limits for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
create policy "Admins read all limits"
  on public.resource_limits for select
  using (public.is_admin());

-- ============================================================
-- VERDEXA — Feature 03: Sustainability Challenges & Signups
-- ============================================================

create table if not exists public.challenge_signups (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references public.profiles (id) on delete cascade,
  event_key            text not null,
  signed_up            boolean not null default false,
  completed_activities jsonb not null default '[]'::jsonb,
  updated_at           timestamptz not null default now(),
  unique (user_id, event_key)
);

alter table public.challenge_signups enable row level security;

drop policy if exists "Users manage own signups" on public.challenge_signups;
drop policy if exists "Admins read all signups"  on public.challenge_signups;
create policy "Users manage own signups"
  on public.challenge_signups for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
create policy "Admins read all signups"
  on public.challenge_signups for select
  using (public.is_admin());
