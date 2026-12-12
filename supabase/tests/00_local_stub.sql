-- Only for running the tests on a plain local Postgres (not needed on
-- Supabase, where all of this already exists). Creates the bits of
-- Supabase that schema.sql relies on: the anon/authenticated roles,
-- auth.uid() and the vault.decrypted_secrets view. Safe to re-run.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end;
$$;

create schema if not exists auth;
create schema if not exists vault;

-- Same definition Supabase uses: the "sub" claim of the request's JWT.
create or replace function auth.uid() returns uuid language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid;
$$;

do $$
begin
  if not exists (select 1 from pg_tables where schemaname = 'vault' and tablename = 'secrets') then
    create table vault.secrets (id uuid primary key default gen_random_uuid(), name text unique, secret text);
    create view vault.decrypted_secrets as select id, name, secret as decrypted_secret from vault.secrets;
  end if;
end;
$$;

grant usage on schema public, auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
