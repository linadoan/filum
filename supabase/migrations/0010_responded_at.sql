alter table public.matches add column if not exists a_responded_at timestamptz, add column if not exists b_responded_at timestamptz;
