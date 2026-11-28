-- Weekly drops: one row per pair per week. Only the service role (admin page) reads/writes for now.
create table if not exists public.matches (
  id         uuid primary key default gen_random_uuid(),
  week       date not null,                       -- Thursday of the drop
  user_a     uuid not null references public.profiles (id) on delete cascade,
  user_b     uuid not null references public.profiles (id) on delete cascade,
  score      int  not null,
  reasons    jsonb not null default '[]',
  starter    text,
  status     text not null default 'proposed' check (status in ('proposed', 'confirmed', 'declined', 'met', 'cancelled')),
  created_at timestamptz not null default now(),
  check (user_a < user_b)
);
create unique index if not exists matches_pair_once on public.matches (least(user_a, user_b), greatest(user_a, user_b));
create unique index if not exists matches_a_week on public.matches (week, user_a);
create unique index if not exists matches_b_week on public.matches (week, user_b);
alter table public.matches enable row level security;
grant all on public.matches to service_role;
