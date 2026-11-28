-- Source tracking, pause, and members can see their own matches.
alter table public.profiles add column if not exists source text;      -- from ?src= link (first visit)
alter table public.profiles add column if not exists heard_from text;  -- self-reported at sign-up
alter table public.profiles add column if not exists paused boolean not null default false;
grant update (paused) on public.profiles to authenticated;

drop policy if exists "see own matches" on public.matches;
create policy "see own matches" on public.matches for select to authenticated using (auth.uid() in (user_a, user_b));
grant select on public.matches to authenticated;
