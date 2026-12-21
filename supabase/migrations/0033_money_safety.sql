-- Money safety.
--  * New bank details wait 48 hours before any payout goes to them, and the
--    seller is told by email and text the moment they change, so someone who
--    got into the account cannot quietly redirect the money.
--  * A payout that bounces tells the seller (email and text).
--  * Every night at 2 AM Sri Lanka time a money check looks for anything that
--    does not add up and tells the console team.

-- ---------------------------------------------------------------------------
-- Bank change: 48-hour wait and an alert
-- ---------------------------------------------------------------------------
alter table public.seller_payout_accounts add column if not exists hold_until timestamptz;

create or replace function public.reset_payout_account_check()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and (
    new.account_name is distinct from old.account_name
    or new.account_number is distinct from old.account_number
    or new.bank_name is distinct from old.bank_name
    or new.branch is distinct from old.branch
  ) then
    new.verified_at := null;
    new.verified_by := null;
    new.hold_until := now() + interval '48 hours';
    perform queue_notification(
      seller_user_id(new.seller_id), 'bank_changed',
      jsonb_build_object('bank', new.bank_name, 'last4', right(new.account_number, 4), 'until', new.hold_until),
      '/earnings/bank'
    );
  end if;
  return new;
end;
$$;
revoke execute on function public.reset_payout_account_check() from public, anon, authenticated;

-- The payout run skips accounts still inside the 48 hours.
create or replace function public.create_payout_run(p_admin uuid, p_min numeric default 1000)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_run uuid;
  v_count integer := 0;
  v_total numeric := 0;
  r record;
begin
  perform pg_advisory_xact_lock(hashtext('sewa_payout_run'));
  insert into payout_runs (created_by) values (p_admin) returning id into v_run;
  for r in
    select b.seller_id, b.available, a.account_name, a.account_number, a.bank_name, a.branch
    from seller_balances() b
    join seller_profiles sp on sp.id = b.seller_id
    join seller_payout_accounts a on a.seller_id = b.seller_id
    where b.available >= p_min
      and sp.nic_verified and not sp.suspended
      and a.verified_at is not null
      and (a.hold_until is null or a.hold_until <= now())
  loop
    insert into payouts (seller_id, amount, status, bank_account_name, bank_account_number,
                         bank_name, bank_branch, run_id, approved_by, approved_at)
    values (r.seller_id, round(r.available, 2), 'approved', r.account_name, r.account_number,
            r.bank_name, r.branch, v_run, p_admin, now());
    v_count := v_count + 1;
    v_total := v_total + round(r.available, 2);
  end loop;
  if v_count = 0 then
    delete from payout_runs where id = v_run;
    return null;
  end if;
  update payout_runs set payout_count = v_count, total_amount = v_total where id = v_run;
  return v_run;
end;
$$;
revoke execute on function public.create_payout_run(uuid, numeric) from public, anon, authenticated;
grant execute on function public.create_payout_run(uuid, numeric) to service_role;

-- Money alerts go by email and text; the money check by email.
create or replace function public.notification_channels(p_kind text)
returns text[] language sql immutable set search_path = public as $$
  select case
    when p_kind in ('booking_request', 'request_expiring', 'booking_accepted', 'booking_expired',
                    'booking_running_late', 'booking_no_show', 'booking_provider_late',
                    'booking_customer_absent', 'charge_time_requested', 'charge_extra_requested',
                    'bank_changed', 'payout_failed')
      then array['email', 'sms']
    when p_kind in ('seller_arrived')
      then array['sms']
    else array['email']
  end;
$$;

-- ---------------------------------------------------------------------------
-- Nightly money check
-- ---------------------------------------------------------------------------
create table if not exists public.money_checks (
  id       uuid primary key default gen_random_uuid(),
  ran_at   timestamptz not null default now(),
  -- One entry per kind of problem found: {check, count}. Empty when all is well.
  problems jsonb not null default '[]'::jsonb
);
alter table public.money_checks enable row level security;
drop policy if exists "admin reads money checks" on public.money_checks;
create policy "admin reads money checks" on public.money_checks for select using (public.is_admin());

create or replace function public.run_money_check()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_problems jsonb := '[]'::jsonb;
  n integer;
  v_total integer := 0;
begin
  -- 1. A seller paid more than they earned (after refunds taken back).
  select count(*) into n from (
    select p.seller_id
    from (select seller_id, sum(amount) as paid from payouts
          where status in ('approved', 'processing', 'completed') group by seller_id) p
    left join (select seller_id,
                      sum(case when type = 'earning' then amount
                               when type = 'refund_clawback' then -amount else 0 end) as earned
               from wallet_entries group by seller_id) w on w.seller_id = p.seller_id
    where p.paid > coalesce(w.earned, 0) + 0.01
  ) x;
  if n > 0 then v_problems := v_problems || jsonb_build_object('check', 'overpaid_sellers', 'count', n); v_total := v_total + n; end if;

  -- 2. A payment went through but its booking was never marked paid.
  select count(*) into n from payments py join bookings b on b.id = py.booking_id
  where py.status = 'succeeded' and b.paid_at is null and py.created_at < now() - interval '1 hour';
  if n > 0 then v_problems := v_problems || jsonb_build_object('check', 'payments_not_applied', 'count', n); v_total := v_total + n; end if;

  -- 3. Payouts approved more than 7 days ago and still not sent or marked failed.
  select count(*) into n from payouts
  where status in ('approved', 'processing') and coalesce(approved_at, created_at) < now() - interval '7 days';
  if n > 0 then v_problems := v_problems || jsonb_build_object('check', 'stuck_payouts', 'count', n); v_total := v_total + n; end if;

  -- 4. Refunds approved more than 3 days ago and still not finished.
  select count(*) into n from refunds
  where status in ('approved', 'processing') and coalesce(approved_at, created_at) < now() - interval '3 days';
  if n > 0 then v_problems := v_problems || jsonb_build_object('check', 'stuck_refunds', 'count', n); v_total := v_total + n; end if;

  -- 5. Payouts that bounced in the last day.
  select count(*) into n from payouts where status = 'failed' and updated_at > now() - interval '1 day';
  if n > 0 then v_problems := v_problems || jsonb_build_object('check', 'failed_payouts', 'count', n); v_total := v_total + n; end if;

  -- 6. Emails and texts that failed three times in the last day.
  select count(*) into n from notification_outbox
  where sent_at is null and skipped is null and attempts >= 3 and last_error is not null
    and created_at > now() - interval '1 day';
  if n > 0 then v_problems := v_problems || jsonb_build_object('check', 'failed_messages', 'count', n); v_total := v_total + n; end if;

  insert into money_checks (problems) values (v_problems);
  delete from money_checks where ran_at < now() - interval '180 days';
  if v_total > 0 then
    perform notify_admins('admin_money_check', jsonb_build_object('count', v_total), '/admin/money');
  end if;
  return v_problems;
end;
$$;
revoke execute on function public.run_money_check() from public, anon, authenticated;
grant execute on function public.run_money_check() to service_role;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'sewa-money-check';
    -- 20:30 UTC is 2:00 AM in Sri Lanka.
    perform cron.schedule('sewa-money-check', '30 20 * * *', 'select public.run_money_check()');
  end if;
end;
$$;
