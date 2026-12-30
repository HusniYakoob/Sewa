-- ============================================================================
-- 0042: fraud flags
--
-- Patterns worth a look by staff, worked out from what Sewa already records:
--   * shared_device: two or more accounts signed in from one device in the
--     last 180 days; strong when those accounts booked or invited each other
--     (a provider booking themselves, or invite credit farmed).
--   * refund_pattern: a customer with 3 or more problem reports in 90 days,
--     or refunds on 2 or more jobs that are at least 40% of their jobs.
--   * pair_cancels: 3 or more cancelled bookings between the same customer
--     and provider in 90 days (paying outside Sewa, or credit games).
-- A flag is only a reason to look. Staff mark it checked with a note; the
-- flag comes back if its numbers grow, because its key includes them.
--
-- Safe to run more than once.
-- ============================================================================

create table if not exists public.fraud_flag_checks (
  flag_key   text primary key check (char_length(flag_key) <= 300),
  kind       text not null,
  note       text check (note is null or char_length(note) <= 1000),
  checked_by uuid references public.profiles(id),
  checked_at timestamptz not null default now()
);
alter table public.fraud_flag_checks enable row level security;
drop policy if exists "admins read fraud flag checks" on public.fraud_flag_checks;
create policy "admins read fraud flag checks" on public.fraud_flag_checks for select using (public.is_admin());

create or replace function public.fraud_flags()
returns table (kind text, flag_key text, people uuid[], strength text, detail jsonb, last_at timestamptz)
language sql stable security definer set search_path = public as $$
  -- Accounts sharing a device, one row per group of accounts.
  with dev as (
    select device_hash,
           array_agg(distinct user_id order by user_id) as users,
           max(last_seen_at) as last_at,
           min(coalesce(nullif(label, ''), concat_ws(' on ', browser, os))) as device
    from known_devices
    where last_seen_at > now() - interval '180 days'
    group by device_hash
    having count(distinct user_id) >= 2
  ),
  dev_groups as (
    select users, count(*) as devices, max(last_at) as last_at, min(device) as device
    from dev group by users
  ),
  shared as (
    select 'shared_device'::text as kind,
           'shared_device:' || md5(array_to_string(g.users, ',')) as flag_key,
           g.users as people,
           g.last_at,
           g.devices, g.device,
           exists (
             select 1 from bookings b
             where b.buyer_id = any (g.users) and seller_user_id(b.seller_id) = any (g.users)
               and b.buyer_id <> seller_user_id(b.seller_id)
           ) as booked,
           exists (
             select 1 from referrals r
             where r.referrer_id = any (g.users) and r.friend_id = any (g.users)
           ) as invited
    from dev_groups g
  ),
  -- Customers' problem reports and refunds.
  ref as (
    select r.requester_id as uid,
           count(*) filter (where r.kind = 'dispute' and r.created_at > now() - interval '90 days') as reports,
           count(distinct r.booking_id) filter (where r.status in ('approved', 'processing', 'completed')) as refunded_jobs,
           max(r.created_at) as last_at
    from refunds r
    where r.requester_id is not null
    group by r.requester_id
  ),
  ref_jobs as (
    select ref.*,
           (select count(*) from bookings b where b.buyer_id = ref.uid and b.paid_at is not null) as jobs
    from ref
  ),
  -- Cancelled bookings between one customer and one provider.
  canc as (
    select b.buyer_id, b.seller_id,
           count(*) as cancels,
           count(*) filter (where b.cancelled_by = 'buyer') as by_customer,
           count(*) filter (where b.cancelled_by = 'seller') as by_provider,
           max(b.cancelled_at) as last_at
    from bookings b
    where b.status = 'cancelled' and b.cancelled_at > now() - interval '90 days'
    group by b.buyer_id, b.seller_id
    having count(*) >= 3
  )
  select kind, flag_key, people,
         case when booked or invited then 'high' else 'medium' end,
         jsonb_build_object('devices', devices, 'device', device, 'booked_each_other', booked, 'invited_each_other', invited),
         last_at
  from shared
  union all
  select 'refund_pattern',
         'refund_pattern:' || uid || ':' || reports || ':' || refunded_jobs,
         array[uid],
         case when reports >= 5 or refunded_jobs >= 4 then 'high' else 'medium' end,
         jsonb_build_object('reports_90_days', reports, 'refunded_jobs', refunded_jobs, 'jobs', jobs),
         last_at
  from ref_jobs
  where reports >= 3 or (refunded_jobs >= 2 and refunded_jobs * 100 >= 40 * greatest(jobs, 1))
  union all
  select 'pair_cancels',
         'pair_cancels:' || buyer_id || ':' || seller_id || ':' || cancels,
         array[buyer_id, seller_user_id(seller_id)],
         case when cancels >= 5 then 'high' else 'medium' end,
         jsonb_build_object('cancels', cancels, 'by_customer', by_customer, 'by_provider', by_provider),
         last_at
  from canc;
$$;
revoke execute on function public.fraud_flags() from public, anon, authenticated;
grant execute on function public.fraud_flags() to service_role;

-- The flags nobody has checked yet, strongest and newest first.
create or replace function public.open_fraud_flags()
returns table (kind text, flag_key text, people uuid[], strength text, detail jsonb, last_at timestamptz)
language sql stable security definer set search_path = public as $$
  select f.* from fraud_flags() f
  where not exists (select 1 from fraud_flag_checks c where c.flag_key = f.flag_key)
  order by (f.strength = 'high') desc, f.last_at desc nulls last;
$$;
revoke execute on function public.open_fraud_flags() from public, anon, authenticated;
grant execute on function public.open_fraud_flags() to service_role;
