-- SubAtlas — search-history table.
-- Run once in your Supabase project: SQL Editor → paste → Run.

create table if not exists public.searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  service_key text not null,
  service_name text not null,
  home_iso2 text not null,
  cheapest_iso2 text not null,
  cheapest_country text not null,
  saving double precision,
  home_monthly double precision not null,
  home_currency text not null
);

-- Row-level security: users only ever see their own history.
alter table public.searches enable row level security;

create policy "select own searches" on public.searches
  for select using (auth.uid() = user_id);

create policy "insert own searches" on public.searches
  for insert with check (auth.uid() = user_id);

create policy "delete own searches" on public.searches
  for delete using (auth.uid() = user_id);

create index if not exists searches_user_created
  on public.searches (user_id, created_at desc);
