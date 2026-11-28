-- Both confirm before a date, contact shared only after two yeses, post-date feedback, reports.
alter table public.matches
  add column if not exists a_response text check (a_response in ('yes', 'no')),
  add column if not exists b_response text check (b_response in ('yes', 'no')),
  add column if not exists a_contact text,
  add column if not exists b_contact text,
  add column if not exists a_feedback jsonb,
  add column if not exists b_feedback jsonb,
  add column if not exists confirmed_emailed_at timestamptz,
  add column if not exists feedback_emailed_at timestamptz;

-- Members may read only the harmless columns of their own matches (contacts stay server-side).
revoke select on public.matches from authenticated;
grant select (id, week, user_a, user_b, score, reasons, starter, status, created_at) on public.matches to authenticated;

create table if not exists public.reports (
  id         uuid primary key default gen_random_uuid(),
  match_id   uuid references public.matches (id) on delete set null,
  reporter   uuid references public.profiles (id) on delete set null,
  reported   uuid references public.profiles (id) on delete set null,
  message    text not null,
  handled    boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.reports enable row level security;
grant all on public.reports to service_role;
