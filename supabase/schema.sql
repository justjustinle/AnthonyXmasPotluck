-- =====================================================================
--  Phamily Xmas Dinner 2026: Supabase schema
--  Run this whole file in the Supabase SQL editor. It is safe to re-run:
--  every statement is idempotent, and it also upgrades a project created
--  from an older version of this file.
--
--  Then set the host PIN (never put it in client code):
--    select vault.create_secret('your-pin-here', 'host_pin');
--  To change it later:
--    select vault.update_secret(
--      (select id from vault.secrets where name = 'host_pin'), 'new-pin');
-- =====================================================================

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------

create table if not exists public.event_details (
  id               smallint primary key default 1 check (id = 1),
  title            text not null default 'Phamily Xmas Dinner 2026'
                     check (char_length(title) between 1 and 80),
  event_date       date not null default date '2026-12-25',
  event_time       text not null default 'TBC' check (char_length(event_time) <= 60),
  venue            text not null default 'TBC' check (char_length(venue) <= 120),
  host_note        text not null default 'Bring your dish ready to serve, plus a serving spoon.'
                     check (char_length(host_note) <= 280),
  category_targets jsonb not null default
                     '{"mains":3,"sides":4,"desserts":3,"drinks":3}'::jsonb,
  updated_at       timestamptz not null default now()
);

create table if not exists public.dishes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid(),
  guest_name  text not null check (char_length(btrim(guest_name)) between 1 and 40),
  dish_name   text not null check (char_length(btrim(dish_name)) between 1 and 60),
  category    text not null
                check (category in ('starters','mains','sides','desserts','drinks')),
  tags        text[] not null default '{}'
                check (tags <@ array['vegetarian','vegan','gluten_free','dairy_free',
                                     'contains_nuts','contains_alcohol']::text[]),
  notes       text not null default '' check (char_length(notes) <= 140),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  -- Soft delete: set instead of deleting the row, so a host can restore it.
  deleted_at  timestamptz
);

-- The guest list. One active entry per guest (see the partial unique
-- indexes below). status, extra_people and dietary are older columns the
-- app no longer reads or writes; they keep their defaults.
create table if not exists public.rsvps (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid(),
  name          text not null check (char_length(btrim(name)) between 1 and 40),
  status        text not null default 'coming' check (status in ('coming','maybe','no')),
  extra_people  smallint not null default 0 check (extra_people between 0 and 6),
  dietary       text not null default '' check (char_length(dietary) <= 140),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz
);

-- Anonymous users who unlocked host mode with the PIN.
create table if not exists public.hosts (
  user_id     uuid primary key,
  created_at  timestamptz not null default now()
);

-- Failed PIN attempts, for rate limiting verify_host_pin.
create table if not exists public.host_pin_attempts (
  id            bigserial primary key,
  user_id       uuid,
  attempted_at  timestamptz not null default now()
);

-- Extra devices that act as an existing guest ("Yes, that's me").
create table if not exists public.guest_aliases (
  alias_uid   uuid primary key,
  owner_uid   uuid not null,
  created_at  timestamptz not null default now()
);

-- One row per AI call (/api/recipe and /api/idea), for the per-guest
-- rate limit and the daily cap. Written only by take_ai_quota().
create table if not exists public.ai_usage (
  id          bigserial primary key,
  user_id     uuid not null,
  kind        text not null check (kind in ('recipe','idea')),
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Upgrades for projects created from an older version of this file
-- ---------------------------------------------------------------------

alter table public.dishes add column if not exists deleted_at timestamptz;
alter table public.rsvps  add column if not exists deleted_at timestamptz;

-- Device recovery codes and dish requests are gone.
drop function if exists public.create_recovery_code();
drop function if exists public.redeem_recovery_code(text);
drop table if exists public.recovery_codes;
alter table public.dishes drop column if exists suggestion_id;
drop table if exists public.dish_suggestions;

-- One active guest-list entry per guest (a removed entry no longer blocks
-- signing up again). Replaces the old table-wide unique (user_id).
alter table public.rsvps drop constraint if exists rsvps_one_per_guest;

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------

create or replace function public.normalise_name(n text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(regexp_replace(btrim(coalesce(n, '')), '\s+', ' ', 'g'));
$$;

-- The guest this device acts as (its own uid unless linked).
create or replace function public.my_owner_uid()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select a.owner_uid from public.guest_aliases a where a.alias_uid = auth.uid()),
    auth.uid()
  );
$$;

-- Is the current user a host? security definer so RLS policies can consult
-- the hosts table.
create or replace function public.is_host()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.hosts h where h.user_id in (auth.uid(), public.my_owner_uid())
  );
$$;

-- ---------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------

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

create index if not exists dishes_user_id_idx        on public.dishes (user_id);
create index if not exists dishes_category_idx       on public.dishes (category);
create index if not exists dishes_created_at_idx     on public.dishes (created_at);
create index if not exists dishes_deleted_at_idx     on public.dishes (deleted_at) where deleted_at is not null;
create index if not exists rsvps_created_at_idx      on public.rsvps (created_at);
create index if not exists rsvps_deleted_at_idx      on public.rsvps (deleted_at) where deleted_at is not null;
create index if not exists host_pin_attempts_at_idx  on public.host_pin_attempts (attempted_at);
create index if not exists guest_aliases_owner_idx   on public.guest_aliases (owner_uid);
create index if not exists ai_usage_created_at_idx   on public.ai_usage (created_at);
create index if not exists ai_usage_user_idx         on public.ai_usage (user_id, kind, created_at);

-- ---------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists dishes_touch on public.dishes;
create trigger dishes_touch before update on public.dishes
  for each row execute function public.touch_updated_at();

drop trigger if exists rsvps_touch on public.rsvps;
create trigger rsvps_touch before update on public.rsvps
  for each row execute function public.touch_updated_at();

drop trigger if exists event_details_touch on public.event_details;
create trigger event_details_touch before update on public.event_details
  for each row execute function public.touch_updated_at();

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

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------

alter table public.event_details     enable row level security;
alter table public.dishes            enable row level security;
alter table public.rsvps             enable row level security;
alter table public.hosts             enable row level security;
alter table public.host_pin_attempts enable row level security;
alter table public.guest_aliases     enable row level security;
alter table public.ai_usage          enable row level security;

-- event_details: everyone reads, only hosts update.
drop policy if exists "event readable by all"   on public.event_details;
drop policy if exists "event editable by hosts" on public.event_details;
create policy "event readable by all" on public.event_details
  for select to anon, authenticated using (true);
create policy "event editable by hosts" on public.event_details
  for update to authenticated
  using (public.is_host()) with check (public.is_host());

-- dishes: everyone reads (removed rows too, so realtime can tell every open
-- page that a dish was removed); you add your own; owners and hosts update,
-- which is also how a dish is removed. Nobody hard-deletes.
drop policy if exists "dishes readable by all"     on public.dishes;
drop policy if exists "dishes insert own"          on public.dishes;
drop policy if exists "dishes update own or host"  on public.dishes;
drop policy if exists "dishes delete own or host"  on public.dishes;
create policy "dishes readable by all" on public.dishes
  for select to anon, authenticated using (true);
create policy "dishes insert own" on public.dishes
  for insert to authenticated
  with check (user_id = public.my_owner_uid() and deleted_at is null);
create policy "dishes update own or host" on public.dishes
  for update to authenticated
  using (user_id = public.my_owner_uid() or public.is_host())
  with check (user_id = public.my_owner_uid() or public.is_host());

-- rsvps: same rules as dishes.
drop policy if exists "rsvps readable by all"     on public.rsvps;
drop policy if exists "rsvps insert own"          on public.rsvps;
drop policy if exists "rsvps update own or host"  on public.rsvps;
drop policy if exists "rsvps delete own or host"  on public.rsvps;
create policy "rsvps readable by all" on public.rsvps
  for select to anon, authenticated using (true);
create policy "rsvps insert own" on public.rsvps
  for insert to authenticated
  with check (user_id = public.my_owner_uid() and deleted_at is null);
create policy "rsvps update own or host" on public.rsvps
  for update to authenticated
  using (user_id = public.my_owner_uid() or public.is_host())
  with check (user_id = public.my_owner_uid() or public.is_host());

-- hosts: you can see (and drop) only your own host row. Rows are only
-- ever created by verify_host_pin().
drop policy if exists "hosts see self"   on public.hosts;
drop policy if exists "hosts leave self" on public.hosts;
create policy "hosts see self" on public.hosts
  for select to authenticated using (user_id in (auth.uid(), public.my_owner_uid()));
create policy "hosts leave self" on public.hosts
  for delete to authenticated using (user_id in (auth.uid(), public.my_owner_uid()));

-- host_pin_attempts, guest_aliases and ai_usage: no policies = no direct
-- access. Only the security-definer functions below touch them.

-- ---------------------------------------------------------------------
-- Grants (explicit, so the schema works even if default grants change)
-- ---------------------------------------------------------------------

revoke all on public.event_details, public.dishes, public.rsvps, public.hosts,
              public.host_pin_attempts, public.guest_aliases, public.ai_usage,
              public.active_dishes, public.active_rsvps
  from anon, authenticated;

grant select on public.event_details, public.dishes, public.rsvps,
                public.active_dishes, public.active_rsvps
  to anon, authenticated;
grant insert, update on public.dishes, public.rsvps to authenticated;
grant update on public.event_details to authenticated;
grant select, delete on public.hosts to authenticated;

alter table public.dishes alter column user_id set default public.my_owner_uid();
alter table public.rsvps  alter column user_id set default public.my_owner_uid();

-- ---------------------------------------------------------------------
-- RPC: verify_host_pin(pin)
-- Compares against the 'host_pin' secret in Supabase Vault. On success
-- the caller's (anonymous) user id is added to public.hosts.
-- Rate limited: 5 failures per user and 30 failures overall per 15 min.
-- ---------------------------------------------------------------------

create or replace function public.verify_host_pin(pin text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid        uuid := auth.uid();
  stored_pin text;
begin
  if uid is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if (select count(*) from public.host_pin_attempts a
        where a.user_id = uid and a.attempted_at > now() - interval '15 minutes') >= 5
     or (select count(*) from public.host_pin_attempts a
        where a.attempted_at > now() - interval '15 minutes') >= 30 then
    raise exception 'Too many attempts. Try again in 15 minutes.' using errcode = 'P0001';
  end if;

  select ds.decrypted_secret into stored_pin
    from vault.decrypted_secrets ds
   where ds.name = 'host_pin'
   limit 1;

  if stored_pin is null or stored_pin = '' then
    raise exception 'Host PIN has not been set up yet.' using errcode = 'P0001';
  end if;

  if pin is null or btrim(pin) <> btrim(stored_pin) then
    insert into public.host_pin_attempts (user_id) values (uid);
    return false;
  end if;

  insert into public.hosts (user_id) values (uid) on conflict do nothing;
  return true;
end;
$$;

-- ---------------------------------------------------------------------
-- Guests on more than one device
-- ---------------------------------------------------------------------

-- Point this device at `target`. With do_merge, everything the device's
-- current guest owns moves to `target` first (same person, second device).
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

-- Called only after the person confirms "Yes, that's me" for the guest
-- with this name. This device then acts as that guest. If the device had
-- no guest-list entry of its own, its dishes come along (same person);
-- otherwise it just switches. Returns the guest id this device now uses.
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

-- Host only: two guest-list entries are the same person. Moves the
-- dishes of `from_guest` to `into_guest`, points its devices at
-- `into_guest` and removes the `from_guest` entry (restorable).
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

-- ---------------------------------------------------------------------
-- RPC: take_ai_quota(kind, per_user_limit, window_minutes, daily_cap)
-- Called by /api/recipe and /api/idea with the guest's session before each
-- AI call. Returns 'ok' (and records the call), 'user_limit' or
-- 'daily_cap'. The limits come from the server code; they are clamped
-- here so a caller can't raise them.
-- ---------------------------------------------------------------------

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

-- ---------------------------------------------------------------------
-- Function grants
-- ---------------------------------------------------------------------

revoke all on function public.verify_host_pin(text)               from public, anon;
revoke all on function public.is_host()                           from public, anon;
revoke all on function public.my_owner_uid()                      from public, anon;
revoke all on function public._link_device(uuid, boolean)         from public, anon, authenticated;
revoke all on function public.join_as_guest(text)                 from public, anon;
revoke all on function public.merge_guests(uuid, uuid)            from public, anon;
revoke all on function public.take_ai_quota(text, int, int, int)  from public, anon;
grant execute on function public.verify_host_pin(text)              to authenticated;
grant execute on function public.is_host()                          to authenticated;
grant execute on function public.my_owner_uid()                     to authenticated;
grant execute on function public.join_as_guest(text)                to authenticated;
grant execute on function public.merge_guests(uuid, uuid)           to authenticated;
grant execute on function public.take_ai_quota(text, int, int, int) to authenticated;
grant execute on function public.normalise_name(text)               to anon, authenticated;

-- ---------------------------------------------------------------------
-- Realtime: broadcast row changes on these tables. A soft delete arrives
-- as an UPDATE with deleted_at set.
-- ---------------------------------------------------------------------

do $$
declare
  t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array['event_details', 'dishes', 'rsvps'] loop
    if not exists (
      select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- Seed the single event row
-- ---------------------------------------------------------------------

insert into public.event_details (id) values (1) on conflict (id) do nothing;

-- The event is now called "Phamily Xmas Dinner" (only if the host hasn't renamed it).
alter table public.event_details alter column title set default 'Phamily Xmas Dinner 2026';
update public.event_details set title = 'Phamily Xmas Dinner 2026'
 where id = 1 and title = 'Phamily Christmas Dinner 2026';
