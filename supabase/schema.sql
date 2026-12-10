-- Reflex Arena — Supabase Postgres + Realtime Schema
-- Paste and run this in your Supabase SQL Editor

create extension if not exists "pgcrypto";

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  title text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.scores (
  id uuid primary key default gen_random_uuid(),
  room_code text not null default 'TORONTO-MAIN',
  handle text not null,
  input_mode text not null default 'tap', -- 'tap' | 'camera'
  score integer not null check (score >= 0),
  avg_reaction_ms integer not null check (avg_reaction_ms >= 0),
  best_reaction_ms integer not null check (best_reaction_ms >= 0),
  accuracy_pct integer not null check (accuracy_pct >= 0 and accuracy_pct <= 100),
  created_at timestamptz not null default now()
);

create index if not exists scores_room_score_idx
  on public.scores (room_code, score desc, avg_reaction_ms asc);

-- Enable Row Level Security with public Builder Day access
alter table public.rooms enable row level security;
alter table public.scores enable row level security;

drop policy if exists "Public read rooms" on public.rooms;
create policy "Public read rooms"
  on public.rooms for select
  using (true);

drop policy if exists "Public insert rooms" on public.rooms;
create policy "Public insert rooms"
  on public.rooms for insert
  with check (true);

drop policy if exists "Public read scores" on public.scores;
create policy "Public read scores"
  on public.scores for select
  using (true);

drop policy if exists "Public insert scores" on public.scores;
create policy "Public insert scores"
  on public.scores for insert
  with check (true);

-- Seed default city room
insert into public.rooms (code, title)
values ('TORONTO-MAIN', 'Builder Day Toronto Arena')
on conflict (code) do nothing;

-- Enable Supabase Realtime for live leaderboard updates
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'scores'
  ) then
    alter publication supabase_realtime add table public.scores;
  end if;
end $$;
