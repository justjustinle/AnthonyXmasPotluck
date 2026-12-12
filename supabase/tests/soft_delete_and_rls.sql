-- =====================================================================
--  Tests for soft delete, RLS and the name rules.
--  Run after schema.sql (or the tidy migration), in the Supabase SQL
--  editor or with psql. Everything runs in one transaction that is rolled
--  back at the end, so it leaves no data behind. Each check raises
--  'FAIL: ...' on failure; a clean run ends with 'ALL TESTS PASSED'.
--
--  Locally:  psql -v ON_ERROR_STOP=1 -f 00_local_stub.sql -f ../schema.sql
--            -f soft_delete_and_rls.sql
-- =====================================================================

begin;

-- Fixtures, inserted as the table owner (RLS does not apply).
-- A = guest Anh, B = guest Bao, H = a host. Anh has two dishes, one already removed.
insert into public.hosts (user_id) values ('00000000-0000-0000-0000-0000000000a3');
insert into public.rsvps (id, user_id, name) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 'Anh'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a2', 'Bao'),
  ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000a3', 'Host');
insert into public.dishes (id, user_id, guest_name, dish_name, category, deleted_at) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 'Anh', 'Roast potatoes', 'sides', null),
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a1', 'Anh', 'Trifle', 'desserts', now());

-- Act as a signed-in guest: role authenticated + JWT sub.
create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;

-- 1. A non-host can't clear deleted_at (restore), even on their own dish.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a1');
do $$
begin
  begin
    update public.dishes set deleted_at = null where id = '20000000-0000-0000-0000-000000000002';
    raise exception 'FAIL: non-host cleared deleted_at';
  exception when insufficient_privilege then
    raise notice 'PASS 1: non-host cannot clear deleted_at';
  end;
end;
$$;

-- 2. A non-host can't update another guest's dish (RLS hides it: 0 rows).
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a2');
do $$
declare n int;
begin
  update public.dishes set dish_name = 'Hacked' where id = '20000000-0000-0000-0000-000000000001';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: Bao updated Anh''s dish (% rows)', n; end if;
  update public.dishes set deleted_at = now() where id = '20000000-0000-0000-0000-000000000001';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: Bao removed Anh''s dish'; end if;
  raise notice 'PASS 2: non-host cannot update or remove another guest''s dish';
end;
$$;

-- 3. Nobody can hard-delete a dish or a guest any more.
do $$
begin
  begin
    delete from public.dishes where id = '20000000-0000-0000-0000-000000000001';
    raise exception 'FAIL: hard delete was allowed';
  exception when insufficient_privilege then
    raise notice 'PASS 3: hard deletes are not allowed';
  end;
end;
$$;

-- 4. An owner can soft-delete their own entries (this is what Leave does).
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a1');
do $$
declare n int;
begin
  update public.dishes set deleted_at = now()
   where user_id = '00000000-0000-0000-0000-0000000000a1' and deleted_at is null;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAIL: owner could not remove own dish (% rows)', n; end if;
  update public.rsvps set deleted_at = now() where id = '10000000-0000-0000-0000-000000000001';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAIL: owner could not leave'; end if;
  raise notice 'PASS 4: owner can soft-delete own dish and guest entry';
end;
$$;

-- 5. Soft-deleted rows don't show up in the views the app reads.
do $$
begin
  if exists (select 1 from public.active_dishes where user_id = '00000000-0000-0000-0000-0000000000a1') then
    raise exception 'FAIL: removed dish visible in active_dishes';
  end if;
  if exists (select 1 from public.active_rsvps where name = 'Anh') then
    raise exception 'FAIL: removed guest visible in active_rsvps';
  end if;
  if (select count(*) from public.active_rsvps where name in ('Bao', 'Host')) <> 2 then
    raise exception 'FAIL: active_rsvps should still list Bao and Host';
  end if;
  raise notice 'PASS 5: soft-deleted rows are hidden from active_dishes and active_rsvps';
end;
$$;

-- 6. Only one active guest per name, case-insensitive; a removed name is free again.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b1');
do $$
begin
  begin
    insert into public.rsvps (user_id, name) values ('00000000-0000-0000-0000-0000000000b1', '  bao ');
    raise exception 'FAIL: duplicate name "bao" was allowed';
  exception when unique_violation then
    raise notice 'PASS 6a: a second "Bao" is blocked';
  end;
  insert into public.rsvps (user_id, name) values ('00000000-0000-0000-0000-0000000000b1', 'anh');
  raise notice 'PASS 6b: the name of a removed guest can be used again';
end;
$$;

-- 7. join_as_guest links this device to the named guest; it does not merge into someone else silently.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000c1');
do $$
begin
  if public.join_as_guest('BAO') <> '00000000-0000-0000-0000-0000000000a2' then
    raise exception 'FAIL: join_as_guest did not return Bao';
  end if;
  if public.my_owner_uid() <> '00000000-0000-0000-0000-0000000000a2' then
    raise exception 'FAIL: device not linked to Bao';
  end if;
  begin
    perform public.join_as_guest('Nobody');
    raise exception 'FAIL: join_as_guest accepted an unknown name';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
  end;
  raise notice 'PASS 7: join_as_guest links to the confirmed guest only';
end;
$$;

-- 8. Only hosts can merge guests.
do $$
begin
  begin
    perform public.merge_guests('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a2');
    raise exception 'FAIL: non-host merged guests';
  exception when insufficient_privilege then
    raise notice 'PASS 8: non-host cannot merge guests';
  end;
end;
$$;

-- 9. A host can restore, and can merge.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a3');
do $$
declare n int;
begin
  update public.dishes set deleted_at = null where id = '20000000-0000-0000-0000-000000000001';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAIL: host could not restore a dish'; end if;
  if not exists (select 1 from public.active_dishes where id = '20000000-0000-0000-0000-000000000001') then
    raise exception 'FAIL: restored dish not back in active_dishes';
  end if;
  perform public.merge_guests('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a2');
  if exists (select 1 from public.active_rsvps where user_id = '00000000-0000-0000-0000-0000000000b1') then
    raise exception 'FAIL: merged guest still on the list';
  end if;
  raise notice 'PASS 9: host can restore a dish and merge two guests';
end;
$$;

-- 10. The AI quota: per-guest limit, then the daily cap.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a2');
do $$
begin
  if public.take_ai_quota('recipe', 2, 10, 3) <> 'ok' then raise exception 'FAIL: first call refused'; end if;
  if public.take_ai_quota('recipe', 2, 10, 3) <> 'ok' then raise exception 'FAIL: second call refused'; end if;
  if public.take_ai_quota('recipe', 2, 10, 3) <> 'user_limit' then raise exception 'FAIL: per-guest limit not applied'; end if;
  if public.take_ai_quota('idea', 2, 10, 3) <> 'ok' then raise exception 'FAIL: idea call refused'; end if;
  if public.take_ai_quota('idea', 2, 10, 3) <> 'daily_cap' then raise exception 'FAIL: daily cap not applied'; end if;
  raise notice 'PASS 10: per-guest AI limit and daily cap';
end;
$$;

do $$ begin raise notice 'ALL TESTS PASSED'; end; $$;

rollback;
