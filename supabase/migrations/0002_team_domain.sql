-- Allow the Filum team domain (for testing and team members).
insert into public.allowed_domains (domain, label) values ('findfilum.com', 'Filum team')
on conflict (domain) do nothing;
