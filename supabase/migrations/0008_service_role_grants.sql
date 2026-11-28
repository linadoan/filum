-- Newer Supabase projects don't grant table privileges to service_role automatically.
-- The admin page and server-side actions use service_role.
grant usage on schema public to service_role;
grant all on public.profiles, public.invites, public.allowed_domains, public.matches to service_role;
