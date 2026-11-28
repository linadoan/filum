-- Scheduled reminder per member (cancelled when they answer) and "no match this week" notices.
alter table public.matches add column if not exists a_reminder_id text, add column if not exists b_reminder_id text;

create table if not exists public.drop_unmatched (
  week       date not null,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  emailed_at timestamptz,
  primary key (week, user_id)
);
alter table public.drop_unmatched enable row level security;
grant all on public.drop_unmatched to service_role;
