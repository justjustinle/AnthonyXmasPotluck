-- Dish suggestions ("Need an idea?") + signing up means coming.
-- Already included in schema.sql for new projects; run this once on a
-- project created before 30 Nov 2026.

alter table public.rsvps alter column status set default 'coming';

create table if not exists public.dish_suggestions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid(),
  suggested_by  text not null check (char_length(btrim(suggested_by)) between 1 and 40),
  dish_name     text not null check (char_length(btrim(dish_name)) between 1 and 60),
  category      text not null
                  check (category in ('starters','mains','sides','desserts','drinks')),
  tags          text[] not null default '{}'
                  check (tags <@ array['vegetarian','vegan','gluten_free','dairy_free',
                                       'contains_nuts','contains_alcohol']::text[]),
  note          text not null default '' check (char_length(note) <= 140),
  created_at    timestamptz not null default now()
);
create index if not exists dish_suggestions_created_at_idx on public.dish_suggestions (created_at);

-- A dish claimed from a suggestion points back at it; the suggestion then
-- shows as taken. Deleting the dish frees the suggestion again.
alter table public.dishes
  add column if not exists suggestion_id uuid references public.dish_suggestions(id) on delete set null;
create index if not exists dishes_suggestion_id_idx on public.dishes (suggestion_id);

alter table public.dish_suggestions enable row level security;
drop policy if exists "suggestions readable by all"    on public.dish_suggestions;
drop policy if exists "suggestions insert own"         on public.dish_suggestions;
drop policy if exists "suggestions update own or host" on public.dish_suggestions;
drop policy if exists "suggestions delete own or host" on public.dish_suggestions;
create policy "suggestions readable by all" on public.dish_suggestions
  for select to anon, authenticated using (true);
create policy "suggestions insert own" on public.dish_suggestions
  for insert to authenticated with check (user_id = auth.uid());
create policy "suggestions update own or host" on public.dish_suggestions
  for update to authenticated
  using (user_id = auth.uid() or public.is_host())
  with check (user_id = auth.uid() or public.is_host());
create policy "suggestions delete own or host" on public.dish_suggestions
  for delete to authenticated
  using (user_id = auth.uid() or public.is_host());

revoke all on public.dish_suggestions from anon, authenticated;
grant select on public.dish_suggestions to anon, authenticated;
grant insert, update, delete on public.dish_suggestions to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'dish_suggestions'
  ) then
    alter publication supabase_realtime add table public.dish_suggestions;
  end if;
end;
$$;
