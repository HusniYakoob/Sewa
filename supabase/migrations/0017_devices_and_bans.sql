-- ============================================================================
-- 0017 Devices and bans
--
--   * Signed-in devices: people see where their account is signed in
--     (my_sessions) and can sign out one other device (revoke_my_session).
--     Both read Supabase's own auth.sessions, and only the caller's rows.
--   * known_devices: the kinds of device each person has signed in from, so
--     a sign-in from a new one can send a "New sign-in" alert. Written by the
--     server only.
--   * Bans: profiles.banned_at / banned_reason, written by the server only
--     (the console's Users page). The server also bans the account in
--     Supabase Auth, which stops sign-in and token refresh, and ends its
--     sessions with end_user_sessions().
-- Safe to run more than once.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Known devices (server-only writes; owners may read their own rows)
-- ---------------------------------------------------------------------------
create table if not exists public.known_devices (
  user_id         uuid not null references public.profiles(id) on delete cascade,
  -- SHA-256 of the device kind (browser, system, phone or computer), so a
  -- browser update does not count as a new device.
  device_hash     text not null check (device_hash ~ '^[0-9a-f]{64}$'),
  label           text not null check (length(label) <= 80),
  browser         text check (browser is null or length(browser) <= 40),
  os              text check (os is null or length(os) <= 40),
  -- Approximate place at the latest sign-in, from the host's network
  -- lookup (Vercel); empty when unknown.
  city            text check (city is null or length(city) <= 80),
  country         text check (country is null or country ~ '^[A-Z]{2}$'),
  last_session_id uuid,
  first_seen_at   timestamptz not null default now(),
  last_seen_at    timestamptz not null default now(),
  primary key (user_id, device_hash)
);
alter table public.known_devices enable row level security;
drop policy if exists "own devices readable" on public.known_devices;
create policy "own devices readable" on public.known_devices
  for select using (user_id = auth.uid());
revoke all on public.known_devices from anon, authenticated;
grant select on public.known_devices to authenticated;

-- ---------------------------------------------------------------------------
-- The caller's sessions, from auth.sessions.
-- Supabase has added columns to auth.sessions over time (refreshed_at,
-- user_agent, ip, not_after), so the function is built from the columns
-- this project actually has.
-- ---------------------------------------------------------------------------
do $$
declare
  v_type text;
  v_last text := 's.created_at::timestamptz';
  v_ua text := 'null::text';
  v_ip text := 'null::text';
  v_live text := '';
  col text;
  ts text[] := array[]::text[];
begin
  -- Last active: refreshed_at, then updated_at, then created_at.
  foreach col in array array['refreshed_at', 'updated_at', 'created_at'] loop
    select data_type into v_type from information_schema.columns
    where table_schema = 'auth' and table_name = 'sessions' and column_name = col;
    if v_type = 'timestamp without time zone' then
      ts := ts || format('(s.%I at time zone ''UTC'')', col);
    elsif v_type is not null then
      ts := ts || format('s.%I::timestamptz', col);
    end if;
  end loop;
  if array_length(ts, 1) > 0 then
    v_last := 'coalesce(' || array_to_string(ts, ', ') || ')';
  end if;

  if exists (select 1 from information_schema.columns
             where table_schema = 'auth' and table_name = 'sessions' and column_name = 'user_agent') then
    v_ua := 'left(s.user_agent::text, 512)';
  end if;
  if exists (select 1 from information_schema.columns
             where table_schema = 'auth' and table_name = 'sessions' and column_name = 'ip') then
    v_ip := 's.ip::text';
  end if;
  select data_type into v_type from information_schema.columns
  where table_schema = 'auth' and table_name = 'sessions' and column_name = 'not_after';
  if v_type = 'timestamp without time zone' then
    v_live := 'and (s.not_after is null or (s.not_after at time zone ''UTC'') > now())';
  elsif v_type is not null then
    v_live := 'and (s.not_after is null or s.not_after > now())';
  end if;

  execute format($f$
    create or replace function public.my_sessions()
    returns table (id uuid, created_at timestamptz, last_active_at timestamptz, user_agent text, ip text)
    language sql stable security definer set search_path = '' as $body$
      select s.id, s.created_at::timestamptz, %1$s, %2$s, %3$s
      from auth.sessions s
      where auth.uid() is not null and s.user_id = auth.uid() %4$s
      order by 3 desc nulls last
      limit 50
    $body$;
  $f$, v_last, v_ua, v_ip, v_live);
end;
$$;
revoke execute on function public.my_sessions() from public, anon;
grant execute on function public.my_sessions() to authenticated;

-- Sign out one of the caller's OTHER devices: deletes that session and its
-- refresh tokens, so it cannot refresh again. The current session (the
-- sign-in token's session_id) and other people's sessions are never touched.
create or replace function public.revoke_my_session(p_session uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_current text := auth.jwt() ->> 'session_id';
  v_found boolean;
begin
  if v_uid is null or p_session is null or v_current is null or p_session::text = v_current then
    return false;
  end if;
  select true into v_found from auth.sessions s where s.id = p_session and s.user_id = v_uid;
  if not coalesce(v_found, false) then
    return false;
  end if;
  delete from auth.refresh_tokens rt where rt.session_id = p_session;
  delete from auth.sessions s where s.id = p_session and s.user_id = v_uid;
  return true;
end;
$$;
revoke execute on function public.revoke_my_session(uuid) from public, anon;
grant execute on function public.revoke_my_session(uuid) to authenticated;

-- Server only (bans): end every session of one account.
create or replace function public.end_user_sessions(p_user uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  n integer;
begin
  if p_user is null then
    return 0;
  end if;
  delete from auth.refresh_tokens rt
  where rt.session_id in (select s.id from auth.sessions s where s.user_id = p_user);
  delete from auth.sessions s where s.user_id = p_user;
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke execute on function public.end_user_sessions(uuid) from public, anon, authenticated;
grant execute on function public.end_user_sessions(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- Bans (any account). Server-only columns: not granted to browsers for
-- reading or writing, and kept by the profile guard as well.
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists banned_at timestamptz;
alter table public.profiles add column if not exists banned_reason text;
-- Whether the reason may be shown to the person on their Suspended screen.
alter table public.profiles add column if not exists banned_reason_public boolean not null default false;
alter table public.profiles drop constraint if exists profiles_banned_reason_length;
alter table public.profiles add constraint profiles_banned_reason_length
  check (banned_reason is null or length(banned_reason) <= 300) not valid;
create index if not exists idx_profiles_banned on public.profiles(banned_at) where banned_at is not null;

-- The 0012 guard, unchanged, plus the ban columns.
create or replace function public.guard_profile_write()
returns trigger language plpgsql set search_path = public as $$
begin
  if public.is_trusted_writer() then
    return new;
  end if;
  new.id := old.id;
  new.created_at := old.created_at;
  new.phone_verified := old.phone_verified;
  -- Nobody becomes or stops being admin from the app.
  if new.role = 'admin' or old.role = 'admin' then
    new.role := old.role;
  end if;
  -- A phone number changed from the app is unverified until a code proves it.
  if new.phone is distinct from old.phone then
    new.phone_verified := false;
  end if;
  -- Only the server bans and lifts bans.
  new.banned_at := old.banned_at;
  new.banned_reason := old.banned_reason;
  new.banned_reason_public := old.banned_reason_public;
  return new;
end;
$$;
revoke execute on function public.guard_profile_write() from public, anon, authenticated;
