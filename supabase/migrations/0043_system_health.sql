-- ============================================================================
-- 0043: error log, system health and failure alerts
--
--   * app_errors: one row per error from the server, the browser, webhooks
--     or jobs; the same error is grouped by a fingerprint. Kept 30 days.
--   * system_health(): what the console's System Health page shows.
--   * check_system_health(): every 10 minutes, emails admins when there are
--     new errors, a scheduled job failed, or emails are stuck. Each problem
--     is sent at most once an hour.
--
-- Safe to run more than once.
-- ============================================================================

create table if not exists public.app_errors (
  id          bigint generated always as identity primary key,
  fingerprint text not null,
  source      text not null check (source in ('server', 'client', 'webhook', 'job', 'email')),
  path        text check (path is null or char_length(path) <= 300),
  message     text not null check (char_length(message) <= 1000),
  digest      text check (digest is null or char_length(digest) <= 100),
  stack       text check (stack is null or char_length(stack) <= 4000),
  user_id     uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists app_errors_time_idx on public.app_errors (created_at desc);
create index if not exists app_errors_fp_idx on public.app_errors (fingerprint, created_at desc);
alter table public.app_errors enable row level security;
drop policy if exists "admins read app errors" on public.app_errors;
create policy "admins read app errors" on public.app_errors for select using (public.is_admin());

-- Record one error. Called by the app with the service key only. Numbers and
-- ids in the message are blanked for the fingerprint, so "booking 123 failed"
-- and "booking 456 failed" count as one error. At most 200 rows of one error
-- an hour are kept, so a loop cannot fill the table.
create or replace function public.log_app_error(
  p_source text, p_message text, p_path text default null, p_stack text default null,
  p_digest text default null, p_user uuid default null
)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_msg text := left(coalesce(nullif(btrim(p_message), ''), 'Unknown error'), 1000);
  v_path text := left(regexp_replace(coalesce(p_path, ''), '\?.*$', ''), 300);
  v_fp text;
begin
  if p_source not in ('server', 'client', 'webhook', 'job', 'email') then
    return;
  end if;
  v_fp := md5(p_source || '|' || regexp_replace(v_path, '[0-9a-f]{8}-[0-9a-f-]{27,}|[0-9]+', '#', 'g') || '|' ||
              regexp_replace(left(v_msg, 300), '[0-9a-f]{8}-[0-9a-f-]{27,}|[0-9]+', '#', 'g'));
  if (select count(*) from app_errors where fingerprint = v_fp and created_at > now() - interval '1 hour') >= 200 then
    return;
  end if;
  insert into app_errors (fingerprint, source, path, message, digest, stack, user_id)
  values (v_fp, p_source, nullif(v_path, ''), v_msg, left(p_digest, 100), left(p_stack, 4000),
          case when exists (select 1 from profiles where id = p_user) then p_user end);
end;
$$;
revoke execute on function public.log_app_error(text, text, text, text, text, uuid) from public, anon, authenticated;
grant execute on function public.log_app_error(text, text, text, text, text, uuid) to service_role;

-- Errors grouped, newest first, for the console.
create or replace function public.error_groups(p_hours integer default 168)
returns table (fingerprint text, source text, path text, message text, times bigint, people bigint,
               first_at timestamptz, last_at timestamptz, stack text)
language sql stable security definer set search_path = public as $$
  select e.fingerprint,
         (array_agg(e.source order by e.created_at desc))[1],
         (array_agg(e.path order by e.created_at desc))[1],
         (array_agg(e.message order by e.created_at desc))[1],
         count(*), count(distinct e.user_id),
         min(e.created_at), max(e.created_at),
         (array_agg(e.stack order by e.created_at desc) filter (where e.stack is not null))[1]
  from app_errors e
  where e.created_at > now() - make_interval(hours => greatest(1, least(p_hours, 720)))
  group by e.fingerprint
  order by max(e.created_at) desc
  limit 100;
$$;
revoke execute on function public.error_groups(integer) from public, anon, authenticated;
grant execute on function public.error_groups(integer) to service_role;

create table if not exists public.system_alerts (
  alert_key    text primary key,
  reason       text not null,
  times        integer not null default 1,
  first_at     timestamptz not null default now(),
  last_sent_at timestamptz not null default now()
);
alter table public.system_alerts enable row level security;
drop policy if exists "admins read system alerts" on public.system_alerts;
create policy "admins read system alerts" on public.system_alerts for select using (public.is_admin());

-- Scheduled jobs that failed in the given window, when pg_cron keeps a log.
create or replace function public.failed_jobs(p_since timestamptz)
returns table (jobname text, failures bigint, last_message text, last_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if to_regclass('cron.job_run_details') is null then
    return;
  end if;
  return query execute
    'select j.jobname::text, count(*), (array_agg(left(d.return_message, 300) order by d.start_time desc))[1], max(d.start_time)
     from cron.job_run_details d join cron.job j on j.jobid = d.jobid
     where d.status = ''failed'' and d.start_time > $1
     group by j.jobname'
    using p_since;
end;
$$;
revoke execute on function public.failed_jobs(timestamptz) from public, anon, authenticated;
grant execute on function public.failed_jobs(timestamptz) to service_role;

-- Everything the System Health page shows, in one call.
create or replace function public.system_health()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'errors_24h', (select count(*) from app_errors where created_at > now() - interval '24 hours'),
    'error_kinds_24h', (select count(distinct fingerprint) from app_errors where created_at > now() - interval '24 hours'),
    'emails_waiting', (select count(*) from notification_outbox where sent_at is null and skipped is null and attempts < 5),
    'emails_stuck', (select count(*) from notification_outbox
                     where sent_at is null and skipped is null and attempts < 5 and send_after < now() - interval '30 minutes'),
    'emails_failed_24h', (select count(*) from notification_outbox
                          where sent_at is null and attempts >= 5 and send_after > now() - interval '24 hours'),
    'last_email_sent', (select max(sent_at) from notification_outbox),
    'failed_jobs_24h', coalesce((select jsonb_agg(to_jsonb(f)) from failed_jobs(now() - interval '24 hours') f), '[]'::jsonb),
    'last_cleanup', (select max(ran_at) from retention_runs),
    'last_money_check', (select max(ran_at) from money_checks),
    'alerts', coalesce((select jsonb_agg(to_jsonb(a) order by a.last_sent_at desc)
                        from (select * from system_alerts order by last_sent_at desc limit 10) a), '[]'::jsonb)
  );
$$;
revoke execute on function public.system_health() from public, anon, authenticated;
grant execute on function public.system_health() to service_role;

-- Every 10 minutes: tell the admins about anything that needs a look.
create or replace function public.check_system_health()
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_reasons text[] := '{}';
  v_keys text[] := '{}';
  v_new integer;
  v_first text;
  v_stuck integer;
  v_failed integer;
  j record;
  i integer;
  v_sent integer := 0;
  a record;
begin
  -- Errors seen for the first time in the last 10 minutes.
  select count(*), min(message) into v_new, v_first
  from (
    select fingerprint, (array_agg(message order by created_at))[1] as message
    from app_errors group by fingerprint
    having min(created_at) > now() - interval '10 minutes'
  ) n;
  if v_new > 0 then
    v_keys := array_append(v_keys, 'new_errors'::text);
    v_reasons := array_append(v_reasons, (format('%s new kind%s of error in the last 10 minutes, for example: %s',
      v_new, case when v_new = 1 then '' else 's' end, left(v_first, 160)))::text);
  end if;

  -- Many errors at once.
  if (select count(*) from app_errors where created_at > now() - interval '10 minutes') >= 50 then
    v_keys := array_append(v_keys, 'error_burst'::text);
    v_reasons := array_append(v_reasons, ('More than 50 errors in the last 10 minutes.')::text);
  end if;

  -- Scheduled jobs that failed.
  for j in select * from failed_jobs(now() - interval '10 minutes') loop
    v_keys := array_append(v_keys, ('job:' || j.jobname)::text);
    v_reasons := array_append(v_reasons, (format('The scheduled job %s failed %s time%s: %s', j.jobname, j.failures,
      case when j.failures = 1 then '' else 's' end, coalesce(left(j.last_message, 160), 'no message')))::text);
  end loop;

  -- Emails and texts not going out.
  select count(*) into v_stuck from notification_outbox
  where sent_at is null and skipped is null and send_after < now() - interval '30 minutes' and attempts < 5;
  if v_stuck > 0 then
    v_keys := array_append(v_keys, 'emails_stuck'::text);
    v_reasons := array_append(v_reasons, (format('%s email%s or text%s waiting more than 30 minutes to send.', v_stuck,
      case when v_stuck = 1 then '' else 's' end, case when v_stuck = 1 then '' else 's' end))::text);
  end if;
  select count(*) into v_failed from notification_outbox
  where sent_at is null and attempts >= 5 and send_after > now() - interval '1 hour';
  if v_failed > 0 then
    v_keys := array_append(v_keys, 'emails_failed'::text);
    v_reasons := array_append(v_reasons, (format('%s email%s or text%s failed 5 times in the last hour.', v_failed,
      case when v_failed = 1 then '' else 's' end, case when v_failed = 1 then '' else 's' end))::text);
  end if;

  -- Send each problem at most once an hour.
  for i in 1 .. coalesce(array_length(v_keys, 1), 0) loop
    if exists (select 1 from system_alerts where alert_key = v_keys[i] and last_sent_at > now() - interval '1 hour') then
      continue;
    end if;
    insert into system_alerts (alert_key, reason) values (v_keys[i], v_reasons[i])
    on conflict (alert_key) do update set reason = excluded.reason, times = system_alerts.times + 1, last_sent_at = now();
    for a in select id from profiles where role = 'admin' loop
      perform queue_notification(a.id, 'system_alert', jsonb_build_object('reason', v_reasons[i]), '/admin/health');
    end loop;
    v_sent := v_sent + 1;
  end loop;

  delete from app_errors where created_at < now() - interval '30 days';
  return v_sent;
end;
$$;
revoke execute on function public.check_system_health() from public, anon, authenticated;
grant execute on function public.check_system_health() to service_role;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'sewa-health';
    perform cron.schedule('sewa-health', '*/10 * * * *', 'select public.check_system_health()');
  end if;
end;
$$;
