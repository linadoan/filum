-- Explicit table privileges (newer Supabase projects no longer grant these automatically).
-- Row Level Security policies still decide which rows each person can see or change.
grant usage on schema public to anon, authenticated;

grant select on public.allowed_domains to anon, authenticated;

grant select, insert on public.profiles to authenticated;
grant update (first_name, age, gender, interested_in, looking_for, long_answers, updated_at) on public.profiles to authenticated;

grant select on public.invites to authenticated;

-- Make sure the team domain exists (safe to run twice).
insert into public.allowed_domains (domain, label) values ('findfilum.com', 'Filum team')
on conflict (domain) do nothing;
