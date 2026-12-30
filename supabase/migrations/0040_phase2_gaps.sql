-- ============================================================================
-- 0040: the Phase 2 gaps
--
--   * Privacy requests: a person asks for a copy of their data, a correction,
--     erasure, or to stop a use. Each request gets a due date (Sewa's own
--     target of 21 days) and waits in the console until it is answered.
--   * Retention: a nightly job erases what the privacy policy says Sewa does
--     not keep, and logs what it did.
--   * Breach log: what happened, who decided, when the Authority and the
--     people affected were told.
--
-- Safe to run more than once.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Privacy requests
-- ---------------------------------------------------------------------------
create table if not exists public.privacy_requests (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references public.profiles(id) on delete set null,
  kind        text not null check (kind in ('copy', 'correct', 'erase', 'object', 'withdraw', 'other')),
  details     text not null check (char_length(details) between 1 and 2000),
  status      text not null default 'open' check (status in ('open', 'done', 'refused')),
  due_at      timestamptz not null default (now() + interval '21 days'),
  reply       text check (reply is null or char_length(reply) <= 2000),
  created_at  timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles(id)
);
create index if not exists privacy_requests_open_idx on public.privacy_requests (due_at) where status = 'open';
create index if not exists privacy_requests_user_idx on public.privacy_requests (user_id, created_at desc);
alter table public.privacy_requests enable row level security;
drop policy if exists "owner reads own privacy requests" on public.privacy_requests;
create policy "owner reads own privacy requests" on public.privacy_requests
  for select using (user_id = auth.uid() or public.is_admin());

-- A signed-in person makes a request. One open request of each kind, and at
-- most five in 30 days, so the queue cannot be flooded.
create or replace function public.submit_privacy_request(p_kind text, p_details text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  if p_kind is null or p_kind not in ('copy', 'correct', 'erase', 'object', 'withdraw', 'other') then
    raise exception 'bad_kind' using errcode = 'P0001';
  end if;
  if p_details is null or length(btrim(p_details)) < 5 or length(p_details) > 2000 then
    raise exception 'bad_details' using errcode = 'P0001';
  end if;
  if exists (select 1 from privacy_requests where user_id = auth.uid() and kind = p_kind and status = 'open') then
    raise exception 'already_open' using errcode = 'P0004';
  end if;
  if (select count(*) from privacy_requests where user_id = auth.uid() and created_at > now() - interval '30 days') >= 5 then
    raise exception 'too_many' using errcode = 'P0004';
  end if;
  insert into privacy_requests (user_id, kind, details)
  values (auth.uid(), p_kind, btrim(p_details))
  returning id into v_id;
  return v_id;
end;
$$;
revoke execute on function public.submit_privacy_request(text, text) from public, anon;
grant execute on function public.submit_privacy_request(text, text) to authenticated, service_role;

-- The console answers a request. The person is told; a refusal names the
-- right to appeal to the Data Protection Authority (in the message text).
create or replace function public.answer_privacy_request(p_id uuid, p_status text, p_reply text, p_admin uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r privacy_requests;
begin
  if p_status not in ('done', 'refused') then
    return jsonb_build_object('error', 'bad_status');
  end if;
  if p_reply is null or length(btrim(p_reply)) < 5 or length(p_reply) > 2000 then
    return jsonb_build_object('error', 'bad_reply');
  end if;
  select * into r from privacy_requests where id = p_id for update;
  if not found then
    return jsonb_build_object('error', 'not_found');
  end if;
  if r.status <> 'open' then
    return jsonb_build_object('error', 'already_answered');
  end if;
  update privacy_requests
  set status = p_status, reply = btrim(p_reply), resolved_at = now(), resolved_by = p_admin
  where id = p_id;
  if r.user_id is not null then
    perform queue_notification(r.user_id,
      case when p_status = 'done' then 'privacy_done' else 'privacy_refused' end,
      jsonb_build_object('kind', r.kind), '/settings/privacy/requests');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;
revoke execute on function public.answer_privacy_request(uuid, text, text, uuid) from public, anon, authenticated;
grant execute on function public.answer_privacy_request(uuid, text, text, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- Retention
-- ---------------------------------------------------------------------------
create table if not exists public.retention_runs (
  id      uuid primary key default gen_random_uuid(),
  ran_at  timestamptz not null default now(),
  counts  jsonb not null default '{}'::jsonb
);
alter table public.retention_runs enable row level security;
drop policy if exists "admins read retention runs" on public.retention_runs;
create policy "admins read retention runs" on public.retention_runs for select using (public.is_admin());

-- What the policy says Sewa does not keep:
--   * sign-in devices not seen for 90 days
--   * attempt counters older than 2 days
--   * where a job PIN was entered, after one year
-- Unsent messages (90 days) and solved help chats (one year) have their own
-- nightly jobs; their counts are recorded here too.
create or replace function public.run_retention()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_devices integer;
  v_limits integer;
  v_pins integer;
  v_unsent integer;
  v_support integer;
  v_counts jsonb;
begin
  delete from known_devices where last_seen_at < now() - interval '90 days';
  get diagnostics v_devices = row_count;
  delete from rate_limits where window_start < now() - interval '2 days';
  get diagnostics v_limits = row_count;
  update booking_pins
  set start_pin_lat = case when start_pin_verified_at < now() - interval '1 year' then null else start_pin_lat end,
      start_pin_lng = case when start_pin_verified_at < now() - interval '1 year' then null else start_pin_lng end,
      start_pin_accuracy = case when start_pin_verified_at < now() - interval '1 year' then null else start_pin_accuracy end,
      end_pin_lat = case when end_pin_verified_at < now() - interval '1 year' then null else end_pin_lat end,
      end_pin_lng = case when end_pin_verified_at < now() - interval '1 year' then null else end_pin_lng end,
      end_pin_accuracy = case when end_pin_verified_at < now() - interval '1 year' then null else end_pin_accuracy end
  where (start_pin_lat is not null and start_pin_verified_at < now() - interval '1 year')
     or (end_pin_lat is not null and end_pin_verified_at < now() - interval '1 year');
  get diagnostics v_pins = row_count;
  v_unsent := erase_old_unsent();
  v_support := erase_old_support();
  v_counts := jsonb_build_object('devices', v_devices, 'attempt_counters', v_limits, 'pin_places', v_pins,
                                 'unsent_messages', v_unsent, 'help_chats', v_support);
  insert into retention_runs (counts) values (v_counts);
  delete from retention_runs where ran_at < now() - interval '1 year';
  return v_counts;
end;
$$;
revoke execute on function public.run_retention() from public, anon, authenticated;
grant execute on function public.run_retention() to service_role;

-- One nightly job now does all of it (3 AM in Colombo).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname in ('sewa-erase-unsent', 'sewa-erase-support', 'sewa-retention');
    perform cron.schedule('sewa-retention', '30 21 * * *', 'select public.run_retention()');
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Breach log
-- ---------------------------------------------------------------------------
create table if not exists public.data_incidents (
  id                uuid primary key default gen_random_uuid(),
  title             text not null check (char_length(title) between 3 and 140),
  what_happened     text not null check (char_length(what_happened) between 5 and 4000),
  data_kinds        text check (data_kinds is null or char_length(data_kinds) <= 500),
  people_affected   integer check (people_affected is null or people_affected >= 0),
  serious           boolean,
  found_at          timestamptz not null,
  authority_told_at timestamptz,
  people_told_at    timestamptz,
  status            text not null default 'open' check (status in ('open', 'closed')),
  notes             text check (notes is null or char_length(notes) <= 4000),
  created_by        uuid references public.profiles(id),
  decided_by        uuid references public.profiles(id),
  created_at        timestamptz not null default now(),
  closed_at         timestamptz
);
alter table public.data_incidents enable row level security;
drop policy if exists "admins read data incidents" on public.data_incidents;
create policy "admins read data incidents" on public.data_incidents for select using (public.is_admin());
