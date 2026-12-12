-- Shared guest profiles across devices ("same name = same guest").
-- Each browser still signs in anonymously, but a device can be linked to an
-- existing guest: guest_aliases maps the device's auth uid to the guest's
-- owner uid, and every ownership check uses public.my_owner_uid().
-- Already included in schema.sql; run this once on projects created earlier.

create table if not exists public.guest_aliases (
  alias_uid   uuid primary key,
  owner_uid   uuid not null,
  created_at  timestamptz not null default now()
);
create index if not exists guest_aliases_owner_idx on public.guest_aliases (owner_uid);
alter table public.guest_aliases enable row level security;
revoke all on public.guest_aliases from anon, authenticated;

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

create or replace function public.normalise_name(n text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(regexp_replace(btrim(coalesce(n, '')), '\s+', ' ', 'g'));
$$;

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
    -- The target's guest-list entry wins over the current one.
    if exists (select 1 from public.rsvps r where r.user_id = target) then
      delete from public.rsvps r where r.user_id = cur;
    else
      update public.rsvps set user_id = target where user_id = cur;
    end if;
    update public.dishes           set user_id = target where user_id = cur;
    update public.dish_suggestions set user_id = target where user_id = cur;
    update public.recovery_codes   set user_id = target where user_id = cur;
    update public.guest_aliases    set owner_uid = target where owner_uid = cur;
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

-- "I'm Justin": if a guest called that is already on the list, this device
-- becomes them. The earliest entry with that name is the canonical guest,
-- so duplicates collapse into it and two devices never swap back and forth.
create or replace function public.join_as_guest(guest_name text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  n        text := public.normalise_name(guest_name);
  cur      uuid := public.my_owner_uid();
  target   uuid;
  cur_name text;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if n = '' then
    return cur;
  end if;

  select r.user_id into target
    from public.rsvps r
   where public.normalise_name(r.name) = n
   order by r.created_at, r.id
   limit 1;

  if target is null or target = cur then
    return cur;
  end if;

  select r.name into cur_name from public.rsvps r where r.user_id = cur;
  -- Same person (no entry yet, or an entry with the same name): merge.
  -- Different person on this phone: just switch, leave their entries alone.
  perform public._link_device(target, cur_name is null or public.normalise_name(cur_name) = n);
  return target;
end;
$$;

-- Recovery links now link the device instead of moving rows.
create or replace function public.redeem_recovery_code(code text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  target uuid;
  hashed text := encode(sha256(convert_to(coalesce(btrim(code), ''), 'UTF8')), 'hex');
  guest  text;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  select rc.user_id into target from public.recovery_codes rc where rc.code_hash = hashed;
  if target is null then
    raise exception 'That edit link is not valid.' using errcode = 'P0001';
  end if;
  perform public._link_device(target, true);
  update public.recovery_codes set last_used_at = now() where code_hash = hashed;
  select r.name into guest from public.rsvps r where r.user_id = target;
  return jsonb_build_object('ok', true, 'name', guest);
end;
$$;

create or replace function public.create_recovery_code()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  code text;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  code := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into public.recovery_codes (code_hash, user_id)
  values (encode(sha256(convert_to(code, 'UTF8')), 'hex'), public.my_owner_uid());
  return code;
end;
$$;

-- Ownership policies now use the linked guest.
alter table public.dishes           alter column user_id set default public.my_owner_uid();
alter table public.rsvps            alter column user_id set default public.my_owner_uid();
alter table public.dish_suggestions alter column user_id set default public.my_owner_uid();

drop policy if exists "dishes insert own"          on public.dishes;
drop policy if exists "dishes update own or host"  on public.dishes;
drop policy if exists "dishes delete own or host"  on public.dishes;
create policy "dishes insert own" on public.dishes
  for insert to authenticated with check (user_id = public.my_owner_uid());
create policy "dishes update own or host" on public.dishes
  for update to authenticated
  using (user_id = public.my_owner_uid() or public.is_host())
  with check (user_id = public.my_owner_uid() or public.is_host());
create policy "dishes delete own or host" on public.dishes
  for delete to authenticated
  using (user_id = public.my_owner_uid() or public.is_host());

drop policy if exists "rsvps insert own"          on public.rsvps;
drop policy if exists "rsvps update own or host"  on public.rsvps;
drop policy if exists "rsvps delete own or host"  on public.rsvps;
create policy "rsvps insert own" on public.rsvps
  for insert to authenticated with check (user_id = public.my_owner_uid());
create policy "rsvps update own or host" on public.rsvps
  for update to authenticated
  using (user_id = public.my_owner_uid() or public.is_host())
  with check (user_id = public.my_owner_uid() or public.is_host());
create policy "rsvps delete own or host" on public.rsvps
  for delete to authenticated
  using (user_id = public.my_owner_uid() or public.is_host());

drop policy if exists "suggestions insert own"         on public.dish_suggestions;
drop policy if exists "suggestions update own or host" on public.dish_suggestions;
drop policy if exists "suggestions delete own or host" on public.dish_suggestions;
create policy "suggestions insert own" on public.dish_suggestions
  for insert to authenticated with check (user_id = public.my_owner_uid());
create policy "suggestions update own or host" on public.dish_suggestions
  for update to authenticated
  using (user_id = public.my_owner_uid() or public.is_host())
  with check (user_id = public.my_owner_uid() or public.is_host());
create policy "suggestions delete own or host" on public.dish_suggestions
  for delete to authenticated
  using (user_id = public.my_owner_uid() or public.is_host());

revoke all on function public.my_owner_uid()              from public, anon;
revoke all on function public._link_device(uuid, boolean) from public, anon, authenticated;
revoke all on function public.join_as_guest(text)         from public, anon;
revoke all on function public.redeem_recovery_code(text)  from public, anon;
revoke all on function public.create_recovery_code()      from public, anon;
grant execute on function public.my_owner_uid()         to authenticated;
grant execute on function public.join_as_guest(text)    to authenticated;
grant execute on function public.redeem_recovery_code(text) to authenticated;
grant execute on function public.create_recovery_code() to authenticated;
grant execute on function public.normalise_name(text)   to anon, authenticated;

drop policy if exists "hosts see self"   on public.hosts;
drop policy if exists "hosts leave self" on public.hosts;
create policy "hosts see self" on public.hosts
  for select to authenticated using (user_id in (auth.uid(), public.my_owner_uid()));
create policy "hosts leave self" on public.hosts
  for delete to authenticated using (user_id in (auth.uid(), public.my_owner_uid()));
