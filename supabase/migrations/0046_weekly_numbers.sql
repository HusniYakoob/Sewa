-- ============================================================================
-- 0046: weekly numbers for the console home
--
-- weekly_numbers(p_now): the last 7 Sri Lanka days (today and the 6 before)
-- and the 7 days before that, side by side. Read with the service key only;
-- the console checks the person's role before showing it.
--
-- Safe to run more than once.
-- ============================================================================

create or replace function public.weekly_numbers(p_now timestamptz default now())
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with b as (
    select ((p_now at time zone 'Asia/Colombo')::date - 6)::timestamp at time zone 'Asia/Colombo' as w1,
           ((p_now at time zone 'Asia/Colombo')::date - 13)::timestamp at time zone 'Asia/Colombo' as w0
  ), w as (
    select 'this'::text as k, w1 as s, p_now as e from b
    union all
    select 'last', w0, w1 from b
  )
  select jsonb_object_agg(w.k, jsonb_build_object(
    'from', w.s,
    'to', w.e,
    'bookings', (select count(*) from bookings x where x.created_at >= w.s and x.created_at < w.e),
    'paid', (select count(*) from bookings x where x.paid_at >= w.s and x.paid_at < w.e),
    'paid_in', (select coalesce(sum(x.total_charged), 0) from bookings x where x.paid_at >= w.s and x.paid_at < w.e),
    'done', (select count(*) from bookings x where x.completed_at >= w.s and x.completed_at < w.e),
    'cancelled', (select count(*) from bookings x where x.cancelled_at >= w.s and x.cancelled_at < w.e),
    'new_accounts', (select count(*) from profiles p where p.created_at >= w.s and p.created_at < w.e),
    'new_providers', (select count(*) from seller_profiles sp where sp.created_at >= w.s and sp.created_at < w.e),
    'reviews', (select count(*) from reviews r where r.created_at >= w.s and r.created_at < w.e),
    'avg_rating', (select round(avg(r.rating)::numeric, 2) from reviews r where r.created_at >= w.s and r.created_at < w.e),
    'customers', (select count(distinct x.buyer_id) from bookings x where x.paid_at >= w.s and x.paid_at < w.e),
    'repeat_customers', (
      select count(distinct x.buyer_id) from bookings x
       where x.paid_at >= w.s and x.paid_at < w.e
         and exists (select 1 from bookings y where y.buyer_id = x.buyer_id and y.completed_at < x.paid_at)
    )
  ))
  from w;
$$;

revoke all on function public.weekly_numbers(timestamptz) from public, anon, authenticated;
grant execute on function public.weekly_numbers(timestamptz) to service_role;
