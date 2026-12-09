-- VERDEXA Feature 02: Waste Reporting & Collection Management
-- Run once in Supabase SQL Editor (after the Feature 01 schema).

-- If you ran the earlier "pickup request" version, remove it first (this deletes its test data):
-- drop table if exists public.waste_requests cascade;
-- drop function if exists public.waste_guard() cascade;

create or replace function public.waste_user_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid();
$$;

create table if not exists public.waste_reports (
  id            uuid primary key default gen_random_uuid(),
  reporter_id   uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  category      text not null check (category in ('organic','recyclable','general','hazardous','e_waste','construction')),
  description   text,
  location_text text,
  latitude      double precision,
  longitude     double precision,
  image_path    text,
  status        text not null default 'pending' check (status in ('pending','in_progress','completed')),
  handled_by    uuid references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  completed_at  timestamptz,
  -- a report needs a location (text or GPS) or an image
  constraint waste_reports_location_or_image check (
    nullif(trim(location_text), '') is not null
    or (latitude is not null and longitude is not null)
    or image_path is not null
  )
);

create index if not exists waste_reports_reporter_idx on public.waste_reports(reporter_id);
create index if not exists waste_reports_status_idx   on public.waste_reports(status);
create index if not exists waste_reports_created_idx  on public.waste_reports(created_at desc);

alter table public.waste_reports enable row level security;

drop policy if exists "reports select" on public.waste_reports;
create policy "reports select" on public.waste_reports for select using (
  reporter_id = auth.uid() or public.waste_user_role() in ('collector','admin')
);

drop policy if exists "reports insert" on public.waste_reports;
create policy "reports insert" on public.waste_reports for insert with check (
  reporter_id = auth.uid() and status = 'pending' and public.waste_user_role() = 'resident'
);

drop policy if exists "reports update" on public.waste_reports;
create policy "reports update" on public.waste_reports for update using (
  public.waste_user_role() in ('collector','admin')
);

drop policy if exists "reports delete" on public.waste_reports;
create policy "reports delete" on public.waste_reports for delete using (
  public.waste_user_role() = 'admin' or (reporter_id = auth.uid() and status = 'pending')
);

-- Guard: collectors can only change status; stamps handled_by / completed_at
create or replace function public.waste_report_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare r text := public.waste_user_role();
begin
  if r not in ('admin','collector') then raise exception 'Not allowed'; end if;
  new.updated_at := now();

  if r = 'collector' and (
       new.reporter_id <> old.reporter_id
    or new.category <> old.category
    or new.description is distinct from old.description
    or new.location_text is distinct from old.location_text
    or new.latitude is distinct from old.latitude
    or new.longitude is distinct from old.longitude
    or new.image_path is distinct from old.image_path
    or new.created_at <> old.created_at) then
    raise exception 'Collectors can only update the status';
  end if;

  if new.status is distinct from old.status then
    new.handled_by   := auth.uid();
    new.completed_at := case when new.status = 'completed' then now() else null end;
  end if;
  return new;
end $$;

drop trigger if exists waste_report_guard_trg on public.waste_reports;
create trigger waste_report_guard_trg before update on public.waste_reports
  for each row execute function public.waste_report_guard();

-- Image storage (public-read bucket; users can only upload into their own folder)
insert into storage.buckets (id, name, public)
values ('waste-images', 'waste-images', true)
on conflict (id) do nothing;

drop policy if exists "waste images read" on storage.objects;
create policy "waste images read" on storage.objects for select
  using (bucket_id = 'waste-images');

drop policy if exists "waste images upload" on storage.objects;
create policy "waste images upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'waste-images' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "waste images delete own" on storage.objects;
create policy "waste images delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'waste-images' and (storage.foldername(name))[1] = auth.uid()::text);
