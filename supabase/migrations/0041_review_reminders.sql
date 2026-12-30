-- ============================================================================
-- 0041: review reminders
--
-- After a job, the customer is reminded to review it and the provider to rate
-- the customer: 2 hours after, the next day, and on day 5. Each reminder goes
-- only once, stops as soon as they have rated, and waits for daytime in
-- Colombo (8 AM to 9 PM). The first two are in the app only; the day 5 one
-- for customers also goes by email, with the date the review closes.
--
-- Safe to run more than once.
-- ============================================================================

create table if not exists public.review_nudges (
  booking_id uuid not null references public.bookings(id) on delete cascade,
  who        text not null check (who in ('buyer', 'seller')),
  step       smallint not null check (step between 1 and 3),
  sent_at    timestamptz not null default now(),
  primary key (booking_id, who, step)
);
alter table public.review_nudges enable row level security;
-- No policies: only the database jobs read and write it.

-- Jobs finished before this feature are treated as already reminded.
insert into public.review_nudges (booking_id, who, step)
select b.id, w.who, 3
from public.bookings b
cross join (values ('buyer'), ('seller')) as w(who)
where b.status = 'completed'
on conflict do nothing;

-- The first two reminders stay in the app; everything else as before.
create or replace function public.notification_channels(p_kind text)
returns text[] language sql immutable set search_path = public as $$
  select case
    when p_kind in ('booking_request', 'request_expiring', 'booking_accepted', 'booking_expired',
                    'booking_running_late', 'booking_no_show', 'booking_provider_late',
                    'booking_customer_absent', 'charge_time_requested', 'charge_extra_requested',
                    'bank_changed', 'payout_failed')
      then array['email', 'sms']
    when p_kind in ('seller_arrived', 'seller_on_way')
      then array['sms']
    when p_kind in ('job_review_nudge', 'job_rate_customer')
      then array[]::text[]
    else array['email']
  end;
$$;

-- p_now is only for tests.
create or replace function public.send_review_nudges(p_now timestamptz default now())
returns integer language plpgsql security definer set search_path = public as $$
declare
  r      record;
  v_hour integer := extract(hour from p_now at time zone 'Asia/Colombo');
  v_sent integer := 0;
begin
  if v_hour < 8 or v_hour >= 21 then
    return 0;
  end if;

  for r in
    select b.id, b.buyer_id, seller_user_id(b.seller_id) as seller_user, b.completed_at, w.who,
           case when b.completed_at <= p_now - interval '5 days' then 3
                when b.completed_at <= p_now - interval '1 day' then 2
                else 1 end as step
    from bookings b
    cross join (values ('buyer'), ('seller')) as w(who)
    where b.status = 'completed'
      and b.completed_at is not null
      and b.completed_at <= p_now - interval '2 hours'
      and b.completed_at > p_now - interval '13 days'
      and (
        (w.who = 'buyer' and not exists (select 1 from reviews v where v.booking_id = b.id))
        or (w.who = 'seller' and not exists (select 1 from buyer_ratings v where v.booking_id = b.id))
      )
  loop
    -- Send only the latest reminder that is due, once; a missed earlier one is skipped.
    if exists (select 1 from review_nudges n where n.booking_id = r.id and n.who = r.who and n.step >= r.step) then
      continue;
    end if;
    insert into review_nudges (booking_id, who, step) values (r.id, r.who, r.step);
    if r.who = 'buyer' then
      perform notify_booking(r.buyer_id,
        case when r.step = 3 then 'job_review_last' else 'job_review_nudge' end, r.id,
        jsonb_build_object('step', r.step, 'until', r.completed_at + interval '14 days'));
    else
      perform notify_booking(r.seller_user, 'job_rate_customer', r.id, jsonb_build_object('step', r.step));
    end if;
    v_sent := v_sent + 1;
  end loop;
  return v_sent;
end;
$$;
revoke execute on function public.send_review_nudges(timestamptz) from public, anon, authenticated;
grant execute on function public.send_review_nudges(timestamptz) to service_role;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'sewa-review-nudges';
    perform cron.schedule('sewa-review-nudges', '*/15 * * * *', 'select public.send_review_nudges()');
  end if;
end;
$$;
