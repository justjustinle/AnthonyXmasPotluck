-- =====================================================================
--  Migration 2026-11-30 "tidy" for an existing Phamily project.
--  Run once in the Supabase SQL editor after the earlier migrations
--  (it is also safe to re-run). schema.sql already contains all of this,
--  so a fresh project only needs schema.sql.
--
--  What it does:
--   * soft delete: deleted_at on dishes and rsvps, active_* views, a
--     trigger so only hosts can change or restore a removed row, and no
--     more hard deletes for guests
--   * one active guest per name (case-insensitive), existing duplicates
--     get a " (2)" suffix; join_as_guest no longer merges silently and
--     hosts get merge_guests()
--   * removes device recovery codes and dish requests
--   * ai_usage + take_ai_quota() for the AI rate limit and daily cap
--  event_details, realtime and the other RLS policies are unchanged.
-- =====================================================================

begin;

alter table public.dishes add column if not exists deleted_at timestamptz;
alter table public.rsvps  add column if not exists deleted_at timestamptz;

create table if not exists public.ai_usage (
  id          bigserial primary key,
  user_id     uuid not null,
  kind        text not null check (kind in ('recipe','idea')),
  created_at  timestamptz not null default now()
);

-- Device recovery codes and dish requests are gone.
drop function if exists public.create_recovery_code();
drop function if exists public.redeem_recovery_code(text);
drop table if exists public.recovery_codes;
alter table public.dishes drop column if exists suggestion_id;
drop table if exists public.dish_suggestions;

-- One active guest-list entry per guest (a removed entry no longer blocks
-- signing up again). Replaces the old table-wide unique (user_id).
alter table public.rsvps drop constraint if exists rsvps_one_per_guest;

create or replace function public.normalise_name(n text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(regexp_replace(btrim(coalesce(n, '')), '\s+', ' ', 'g'));
$$;

-- Before the unique-name index: give any existing duplicate active names a
-- suffix, so the index can be created ("Linh", "Linh (2)").
do $$
declare
  r record;
begin
  for r in
    select id, name, row_number() over (
             partition by public.normalise_name(name) order by created_at, id) as n
      from public.rsvps
     where deleted_at is null
  loop
    if r.n > 1 then
      update public.rsvps
         set name = left(btrim(r.name), 34) || ' (' || r.n || ')'
       where id = r.id;
    end if;
  end loop;
end;
$$;

create unique index if not exists rsvps_active_user_uidx
  on public.rsvps (user_id) where deleted_at is null;
create unique index if not exists rsvps_active_name_uidx
  on public.rsvps (public.normalise_name(name)) where deleted_at is null;

create index if not exists dishes_deleted_at_idx     on public.dishes (deleted_at) where deleted_at is not null;
create index if not exists rsvps_deleted_at_idx      on public.rsvps (deleted_at) where deleted_at is not null;
create index if not exists ai_usage_created_at_idx   on public.ai_usage (created_at);
create index if not exists ai_usage_user_idx         on public.ai_usage (user_id, kind, created_at);

-- Owners and hosts may set deleted_at (RLS decides who can update at all),
-- but once a row is removed only a host may change it, which includes
-- clearing deleted_at to restore it. Statements with no signed-in user
-- (the SQL editor) are allowed.
create or replace function public.guard_soft_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.deleted_at is not null and auth.uid() is not null and not public.is_host() then
    raise exception 'Only the host can restore removed entries.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists dishes_guard_soft_delete on public.dishes;
create trigger dishes_guard_soft_delete before update on public.dishes
  for each row execute function public.guard_soft_delete();

drop trigger if exists rsvps_guard_soft_delete on public.rsvps;
create trigger rsvps_guard_soft_delete before update on public.rsvps
  for each row execute function public.guard_soft_delete();

-- ---------------------------------------------------------------------
-- Views the app reads: active (not soft-deleted) rows only.
-- security_invoker so the caller's RLS applies.
-- ---------------------------------------------------------------------

drop view if exists public.active_dishes;
create view public.active_dishes with (security_invoker = true) as
  select * from public.dishes where deleted_at is null;

drop view if exists public.active_rsvps;
create view public.active_rsvps with (security_invoker = true) as
  select * from public.rsvps where deleted_at is null;

alter table public.ai_usage enable row level security;

-- No more hard deletes for dishes and guests: removing sets deleted_at.
drop policy if exists "dishes delete own or host"  on public.dishes;
drop policy if exists "rsvps delete own or host"   on public.rsvps;
drop policy if exists "dishes insert own"          on public.dishes;
drop policy if exists "rsvps insert own"           on public.rsvps;
create policy "dishes insert own" on public.dishes
  for insert to authenticated
  with check (user_id = public.my_owner_uid() and deleted_at is null);
create policy "rsvps insert own" on public.rsvps
  for insert to authenticated
  with check (user_id = public.my_owner_uid() and deleted_at is null);
revoke delete on public.dishes, public.rsvps from authenticated;

revoke all on public.ai_usage, public.active_dishes, public.active_rsvps from anon, authenticated;
grant select on public.active_dishes, public.active_rsvps to anon, authenticated;

create or replace function public._link_device(target uuid, do_merge boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me  uuid := auth.uid();
  cur uuid := public.my_owner_uid();
begin
  if me is null or target is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if cur = target then
    return;
  end if;

  if do_merge then
    -- The target's guest-list entry wins; the current one is removed.
    update public.rsvps set deleted_at = now()
     where user_id = cur and deleted_at is null;
    update public.dishes set user_id = target
     where user_id = cur and deleted_at is null;
    update public.guest_aliases set owner_uid = target where owner_uid = cur;
    if cur <> me then
      insert into public.guest_aliases (alias_uid, owner_uid) values (cur, target)
      on conflict (alias_uid) do update set owner_uid = excluded.owner_uid;
    end if;
    if exists (select 1 from public.hosts h where h.user_id = cur) then
      insert into public.hosts (user_id) values (target) on conflict do nothing;
    end if;
  end if;

  if target = me then
    delete from public.guest_aliases where alias_uid = me;
  else
    insert into public.guest_aliases (alias_uid, owner_uid) values (me, target)
    on conflict (alias_uid) do update set owner_uid = excluded.owner_uid;
  end if;
end;
$$;

create or replace function public.join_as_guest(guest_name text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  n      text := public.normalise_name(guest_name);
  cur    uuid := public.my_owner_uid();
  target uuid;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  select r.user_id into target
    from public.rsvps r
   where r.deleted_at is null and public.normalise_name(r.name) = n;

  if target is null then
    raise exception 'Nobody called that is on the guest list.' using errcode = 'P0001';
  end if;
  if target = cur then
    return cur;
  end if;

  perform public._link_device(
    target,
    not exists (select 1 from public.rsvps r where r.user_id = cur and r.deleted_at is null)
  );
  return target;
end;
$$;

create or replace function public.merge_guests(from_guest uuid, into_guest uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not public.is_host() then
    raise exception 'Only the host can merge guests.' using errcode = '42501';
  end if;
  if from_guest is null or into_guest is null or from_guest = into_guest then
    raise exception 'Pick two different guests.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.rsvps r where r.user_id = into_guest and r.deleted_at is null) then
    raise exception 'That guest is not on the list.' using errcode = 'P0001';
  end if;

  update public.dishes set user_id = into_guest where user_id = from_guest;
  update public.rsvps set deleted_at = now()
   where user_id = from_guest and deleted_at is null;
  update public.guest_aliases set owner_uid = into_guest where owner_uid = from_guest;
  insert into public.guest_aliases (alias_uid, owner_uid) values (from_guest, into_guest)
  on conflict (alias_uid) do update set owner_uid = excluded.owner_uid;
  if exists (select 1 from public.hosts h where h.user_id = from_guest) then
    insert into public.hosts (user_id) values (into_guest) on conflict do nothing;
  end if;
end;
$$;

create or replace function public.take_ai_quota(
  kind text, per_user_limit int, window_minutes int, daily_cap int)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := public.my_owner_uid();
  day_start timestamptz := date_trunc('day', now() at time zone 'utc') at time zone 'utc';
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if kind not in ('recipe', 'idea') then
    raise exception 'Unknown AI call' using errcode = 'P0001';
  end if;
  per_user_limit := least(greatest(coalesce(per_user_limit, 0), 0), 50);
  window_minutes := least(greatest(coalesce(window_minutes, 1), 1), 1440);
  daily_cap      := least(greatest(coalesce(daily_cap, 0), 0), 1000);

  -- One caller at a time, so two requests can't both take the last slot.
  perform pg_advisory_xact_lock(hashtext('public.ai_usage'));

  if (select count(*) from public.ai_usage u where u.created_at >= day_start) >= daily_cap then
    return 'daily_cap';
  end if;
  if (select count(*) from public.ai_usage u
       where u.user_id = uid and u.kind = take_ai_quota.kind
         and u.created_at > now() - make_interval(mins => window_minutes)) >= per_user_limit then
    return 'user_limit';
  end if;

  insert into public.ai_usage (user_id, kind) values (uid, take_ai_quota.kind);
  delete from public.ai_usage u where u.created_at < now() - interval '3 days';
  return 'ok';
end;
$$;

revoke all on function public._link_device(uuid, boolean)         from public, anon, authenticated;
revoke all on function public.join_as_guest(text)                 from public, anon;
revoke all on function public.merge_guests(uuid, uuid)            from public, anon;
revoke all on function public.take_ai_quota(text, int, int, int)  from public, anon;
grant execute on function public.join_as_guest(text)                to authenticated;
grant execute on function public.merge_guests(uuid, uuid)           to authenticated;
grant execute on function public.take_ai_quota(text, int, int, int) to authenticated;

-- The event is now called "Phamily Xmas Dinner" (only if the host hasn't renamed it).
alter table public.event_details alter column title set default 'Phamily Xmas Dinner 2026';
update public.event_details set title = 'Phamily Xmas Dinner 2026'
 where id = 1 and title = 'Phamily Christmas Dinner 2026';

commit;
