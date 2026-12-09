-- 0021: change the email on an account only with a code sent to the new address.
--
-- Until now Edit Profile saved any typed address straight to profiles.email,
-- so notices and receipts could go to an address nobody had confirmed. Now:
--   1. Settings, Email Address sends a 6-digit code to the new address.
--   2. The code is checked on the server (15 minutes, 5 tries).
--   3. Only then the server changes the sign-in email and profiles.email, and
--      tells the old address.
-- The codes live here as hashes; only the server (service role) reads them.

create table if not exists public.email_change_codes (
  user_id     uuid primary key references public.profiles(id) on delete cascade,
  email       text not null,
  code_hash   text not null,
  expires_at  timestamptz not null,
  attempts    integer not null default 0,
  created_at  timestamptz not null default now()
);
alter table public.email_change_codes enable row level security;
revoke all on public.email_change_codes from public, anon, authenticated;
grant all on public.email_change_codes to service_role;

-- Browsers can no longer write the email; the server does after the code.
revoke update (email) on public.profiles from authenticated, anon;

-- Is this address already on another account? (Sign-in email or profile.)
create or replace function public.email_in_use(p_email text, p_except uuid)
returns boolean language sql stable security definer set search_path = public, auth as $$
  select exists (select 1 from auth.users u where lower(u.email) = lower(trim(p_email)) and u.id <> p_except)
      or exists (select 1 from public.profiles p where lower(p.email) = lower(trim(p_email)) and p.id <> p_except);
$$;
revoke execute on function public.email_in_use(text, uuid) from public, anon, authenticated;
grant execute on function public.email_in_use(text, uuid) to service_role;
