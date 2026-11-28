-- Filum v1 schema: waitlist profiles, invites, allowed student domains.
-- Run once in Supabase → SQL Editor (or via the Supabase CLI).

-- ---------- Allowed student email domains ----------
create table if not exists public.allowed_domains (
  domain text primary key,
  label  text not null
);
alter table public.allowed_domains enable row level security;
create policy "domains are readable" on public.allowed_domains for select using (true);

insert into public.allowed_domains (domain, label) values
  ('campus.lmu.de', 'LMU'),
  ('tum.de', 'TUM'),
  ('mytum.de', 'TUM'),
  ('hm.edu', 'HM'),
  ('stud.mwn.de', 'Akademie der Bildenden Künste / Kunsthochschulen'),
  ('stud.hmtm.de', 'Hochschule für Musik und Theater'),
  ('campus.hff-muc.de', 'HFF München'),
  ('stud.lrz-muenchen.de', 'Kunsthochschulen (alt)'),
  ('unibw.de', 'Universität der Bundeswehr München'),
  ('findfilum.com', 'Filum team')
on conflict (domain) do nothing;

create or replace function public.is_student_email(addr text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.allowed_domains d
    where lower(split_part(addr, '@', 2)) = d.domain
       or lower(split_part(addr, '@', 2)) like '%.' || d.domain
  );
$$;

-- ---------- Profiles ----------
create table if not exists public.profiles (
  id                   uuid primary key references auth.users (id) on delete cascade,
  email                text not null,
  first_name           text not null check (char_length(first_name) between 1 and 60),
  age                  int  not null check (age between 18 and 35),
  gender               text not null check (gender in ('woman', 'man', 'non-binary')),
  interested_in        text[] not null check (cardinality(interested_in) > 0),
  looking_for          text not null check (looking_for in ('relationship', 'open', 'casual')),
  university           text,
  verified_via         text not null check (verified_via in ('student_email', 'invite')),
  long_answers         jsonb,
  sensitive_consent_at timestamptz not null,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- ---------- Invites ----------
create table if not exists public.invites (
  code        text primary key,
  owner       uuid not null references public.profiles (id) on delete cascade,
  redeemed_by uuid references auth.users (id) on delete set null,
  redeemed_at timestamptz,
  created_at  timestamptz not null default now()
);
alter table public.invites enable row level security;
create policy "owners see their invites" on public.invites for select using (owner = auth.uid());

-- ---------- Profile policies ----------
create policy "read own profile" on public.profiles for select using (id = auth.uid());

-- A profile can only be created by a verified person: student email, or a redeemed invite.
create policy "create own profile when verified" on public.profiles for insert with check (
  id = auth.uid()
  and email = auth.email()
  and (
    (verified_via = 'student_email' and public.is_student_email(auth.email()))
    or (verified_via = 'invite' and exists (select 1 from public.invites i where i.redeemed_by = auth.uid()))
  )
);

create policy "update own profile" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
-- Members may only change their answers, never email or verification.
revoke update on public.profiles from authenticated;
grant update (first_name, age, gender, interested_in, looking_for, long_answers, updated_at) on public.profiles to authenticated;

-- ---------- Invite functions ----------
create or replace function public.check_invite(p_code text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.invites where code = upper(trim(p_code)) and redeemed_by is null);
$$;

create or replace function public.redeem_invite(p_code text)
returns boolean language plpgsql security definer set search_path = public as $$
declare ok boolean;
begin
  if auth.uid() is null then return false; end if;
  -- Already redeemed by this user (e.g. retried form)?
  if exists (select 1 from public.invites where redeemed_by = auth.uid()) then return true; end if;
  update public.invites
     set redeemed_by = auth.uid(), redeemed_at = now()
   where code = upper(trim(p_code)) and redeemed_by is null and owner <> auth.uid()
  returning true into ok;
  return coalesce(ok, false);
end;
$$;

-- Gives the calling member up to 2 invite codes.
create or replace function public.ensure_my_invites()
returns setof public.invites language plpgsql security definer set search_path = public as $$
declare n int; c text;
begin
  if not exists (select 1 from public.profiles where id = auth.uid()) then
    raise exception 'no profile';
  end if;
  select count(*) into n from public.invites where owner = auth.uid();
  while n < 2 loop
    c := upper(substr(translate(md5(gen_random_uuid()::text), '01', 'XY'), 1, 6));
    begin
      insert into public.invites (code, owner) values (c, auth.uid());
      n := n + 1;
    exception when unique_violation then
      -- try another code
    end;
  end loop;
  return query select * from public.invites where owner = auth.uid() order by created_at;
end;
$$;

revoke all on function public.check_invite(text) from public;
revoke all on function public.redeem_invite(text) from public;
revoke all on function public.ensure_my_invites() from public;
grant execute on function public.check_invite(text) to anon, authenticated;
grant execute on function public.redeem_invite(text) to authenticated;
grant execute on function public.ensure_my_invites() to authenticated;
