-- ============================================================================
-- 0020 Booking endings, late rules and timers
--
-- Every way a job can end now lives in the database, in one transaction each,
-- so the app, the console and the 10-minute job all follow the same rules:
--   * cancel_booking         a buyer or seller cancels (the late seller bug is
--                            fixed: a buyer never pays a fee when the seller is
--                            late or has said they are running late)
--   * report_running_late    the seller warns the buyer, once, up to 60 minutes
--   * provider_no_show       Provider Did Not Come: full refund and a strike
--   * customer_not_available the seller waited 30 minutes: the 50% late fee
--   * answer_time_change     the other person accepts or declines a new time
--   * complete_booking       End PIN, buyer confirmation, timer or console
--   * admin_cancel_booking   the console cancels with any refund amount
-- Timers added to expire_stale_requests (every 10 minutes):
--   30 min after the time with no Arrived: the buyer is told and can tap
--   Provider Did Not Come. 6 hours: closed as a no-show by itself.
--   Arrived but not started in 3 hours: both people and the admins told.
--   Working 12 hours past the planned end: the buyer is asked to confirm;
--   48 hours later the job completes by itself.
--   A dispute open 5 days: the admins told.
--   Pro or Business paid until a date: told 3 days before, back to Starter
--   when it passes.
-- Also: a timeline of every booking (booking_events), late marks (3 in 90
-- days count as one strike), ads of unverified sellers paused, and a fixed
-- search_path on the functions the database advisor named.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Booking columns
-- ---------------------------------------------------------------------------
alter table public.bookings add column if not exists late_reported_at timestamptz;
alter table public.bookings add column if not exists late_eta_at timestamptz;
alter table public.bookings add column if not exists no_show_alerted_at timestamptz;
alter table public.bookings add column if not exists stuck_alerted_at timestamptz;
alter table public.bookings add column if not exists end_asked_at timestamptz;
alter table public.bookings add column if not exists completed_by actor;
alter table public.bookings add column if not exists status_before_dispute booking_status;
-- How the booking ended, in words the console can filter on.
alter table public.bookings add column if not exists outcome text;
alter table public.bookings drop constraint if exists bookings_outcome_check;
alter table public.bookings add constraint bookings_outcome_check check (outcome in (
  'done',               -- End PIN
  'confirmed',          -- the buyer confirmed the job was done
  'auto_completed',     -- no End PIN; completed by the timer after asking
  'admin_completed',    -- marked done in the console
  'withdrawn',          -- the buyer withdrew a request before it was accepted
  'declined',           -- the seller declined the request
  'expired',            -- the seller did not answer in time
  'unpaid',             -- payment was never completed
  'buyer_cancelled',    -- the buyer cancelled (fee by the usual rules)
  'seller_late',        -- the buyer cancelled free because the seller was late
  'seller_cancelled',   -- the seller cancelled after accepting (strike)
  'provider_no_show',   -- the seller never came (strike)
  'customer_absent',    -- the seller waited and the buyer was not there
  'admin_cancelled'     -- cancelled in the console
));

create index if not exists idx_bookings_watch on public.bookings(status, scheduled_at)
  where status in ('accepted', 'arrived', 'in_progress');

-- Refunds: the new kinds, and a mark for disputes the admins were told about.
alter table public.refunds drop constraint if exists refunds_kind_check;
alter table public.refunds add constraint refunds_kind_check check (kind in (
  'dispute', 'cancellation', 'decline', 'expiry', 'late_payment',
  'no_show', 'customer_absent', 'admin'
));
alter table public.refunds add column if not exists alerted_at timestamptz;

-- Plans: a reminder 3 days before a paid plan ends.
alter table public.seller_profiles add column if not exists plan_reminded_at timestamptz;

-- ---------------------------------------------------------------------------
-- Timeline: one line for everything that happens to a booking
-- ---------------------------------------------------------------------------
create table if not exists public.booking_events (
  id          bigint generated always as identity primary key,
  booking_id  uuid not null references public.bookings(id) on delete cascade,
  actor       actor not null,
  actor_id    uuid references public.profiles(id),
  kind        text not null,
  data        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists idx_booking_events on public.booking_events(booking_id, created_at);
alter table public.booking_events enable row level security;
drop policy if exists "parties and admins read booking events" on public.booking_events;
create policy "parties and admins read booking events" on public.booking_events
  for select using (
    public.is_admin() or exists (
      select 1 from public.bookings b
      where b.id = booking_events.booking_id
        and (b.buyer_id = auth.uid() or b.seller_id = public.current_seller_id())
    )
  );

-- Functions below say who acted before they change a booking; the trigger
-- that writes the timeline reads it. Unset, it is worked out from the change.
create or replace function public.set_booking_actor(p_actor actor, p_actor_id uuid)
returns void language sql set search_path = public as $$
  select set_config('sewa.actor', p_actor::text, true),
         set_config('sewa.actor_id', coalesce(p_actor_id::text, ''), true);
$$;

create or replace function public.log_booking_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_actor actor;
  v_actor_id uuid;
  v_set text := nullif(current_setting('sewa.actor', true), '');
begin
  v_actor_id := nullif(current_setting('sewa.actor_id', true), '')::uuid;
  if tg_op = 'INSERT' then
    insert into booking_events (booking_id, actor, actor_id, kind, data)
    values (new.id, 'buyer', new.buyer_id, 'requested',
            jsonb_build_object('scheduled_at', new.scheduled_at, 'total', new.total_charged));
    if new.paid_at is not null then
      insert into booking_events (booking_id, actor, actor_id, kind, data)
      values (new.id, 'buyer', new.buyer_id, 'paid', jsonb_build_object('total', new.total_charged));
    end if;
    return new;
  end if;

  if new.paid_at is not null and old.paid_at is null then
    insert into booking_events (booking_id, actor, actor_id, kind, data)
    values (new.id, 'buyer', new.buyer_id, 'paid', jsonb_build_object('total', new.total_charged));
  end if;

  if new.status is distinct from old.status then
    v_actor := coalesce(v_set::actor, case
      when new.status = 'cancelled' then coalesce(new.cancelled_by, 'system')
      when new.status in ('accepted', 'declined', 'arrived', 'in_progress') then 'seller'::actor
      when new.status = 'completed' then coalesce(new.completed_by, 'seller')
      when new.status = 'disputed' then 'buyer'::actor
      else 'system'::actor end);
    insert into booking_events (booking_id, actor, actor_id, kind, data)
    values (new.id, v_actor, v_actor_id, new.status::text, jsonb_strip_nulls(jsonb_build_object(
      'from', old.status,
      'outcome', new.outcome,
      'reason', case when new.status = 'cancelled' then new.cancel_reason end,
      'fee', case when new.status = 'cancelled' and new.cancellation_fee > 0 then new.cancellation_fee end
    )));
  end if;

  if new.late_reported_at is not null and old.late_reported_at is null then
    insert into booking_events (booking_id, actor, actor_id, kind, data)
    values (new.id, 'seller', v_actor_id, 'running_late', jsonb_build_object('eta', new.late_eta_at));
  end if;

  if new.reschedule_proposed_at is not null
     and new.reschedule_proposed_at is distinct from old.reschedule_proposed_at then
    insert into booking_events (booking_id, actor, actor_id, kind, data)
    values (new.id, coalesce(new.reschedule_requested_by, 'buyer'), v_actor_id, 'time_change_proposed',
            jsonb_strip_nulls(jsonb_build_object('to', new.reschedule_proposed_at, 'note', new.reschedule_note)));
  end if;

  if new.scheduled_at is distinct from old.scheduled_at then
    insert into booking_events (booking_id, actor, actor_id, kind, data)
    values (new.id, coalesce(v_set::actor, 'system'), v_actor_id, 'time_changed',
            jsonb_build_object('from', old.scheduled_at, 'to', new.scheduled_at));
  end if;
  return new;
end;
$$;
drop trigger if exists trg_log_booking_change on public.bookings;
create trigger trg_log_booking_change
  after insert or update on public.bookings
  for each row execute function public.log_booking_change();

-- Remember what a disputed booking was, so a decision can put it back.
create or replace function public.keep_status_before_dispute()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'disputed' and old.status is distinct from 'disputed' then
    new.status_before_dispute := old.status;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_keep_status_before_dispute on public.bookings;
create trigger trg_keep_status_before_dispute
  before update of status on public.bookings
  for each row execute function public.keep_status_before_dispute();

-- A free-form line on the timeline (notes, alerts, admin actions).
create or replace function public.add_booking_event(
  p_booking uuid, p_actor actor, p_actor_id uuid, p_kind text, p_data jsonb default '{}'::jsonb
)
returns void language sql security definer set search_path = public as $$
  insert into booking_events (booking_id, actor, actor_id, kind, data)
  values (p_booking, p_actor, p_actor_id, p_kind, coalesce(p_data, '{}'::jsonb));
$$;

-- The timeline of bookings made before this migration, from their dates.
insert into public.booking_events (booking_id, actor, actor_id, kind, data, created_at)
select b.id, x.actor, x.actor_id, x.kind, '{}'::jsonb, x.at
from public.bookings b
cross join lateral (values
  ('buyer'::actor, b.buyer_id, 'requested', b.created_at),
  ('buyer'::actor, b.buyer_id, 'paid', b.paid_at),
  ('seller'::actor, null::uuid, 'accepted', coalesce(b.seller_approved_at, b.accepted_at)),
  ('seller'::actor, null::uuid, 'arrived', b.arrived_at),
  ('seller'::actor, null::uuid, 'in_progress', b.started_at),
  ('seller'::actor, null::uuid, 'completed', b.completed_at),
  ('seller'::actor, null::uuid, 'declined', case when b.status = 'declined' then b.updated_at end),
  (coalesce(b.cancelled_by, 'system'), null::uuid, 'cancelled', b.cancelled_at)
) as x(actor, actor_id, kind, at)
where x.at is not null
  and not exists (select 1 from public.booking_events e where e.booking_id = b.id);

-- How bookings made before this migration ended, as far as their fields tell.
update public.bookings set outcome = case
    when status = 'completed' then 'done'
    when status = 'declined' then 'declined'
    when status = 'cancelled' and cancelled_by = 'seller' then 'seller_cancelled'
    when status = 'cancelled' and cancelled_by = 'buyer' and accepted_at is null then 'withdrawn'
    when status = 'cancelled' and cancelled_by = 'buyer' then 'buyer_cancelled'
    when status = 'cancelled' and cancelled_by = 'admin' then 'admin_cancelled'
    when status = 'cancelled' and paid_at is null then 'unpaid'
    when status = 'cancelled' then 'expired'
  end
where outcome is null and status in ('completed', 'declined', 'cancelled');

-- ---------------------------------------------------------------------------
-- Telling people, and the admins
-- ---------------------------------------------------------------------------
-- Fixed search_path (advisor), and the new urgent kinds also go by text.
create or replace function public.notification_channels(p_kind text)
returns text[] language sql immutable set search_path = public as $$
  select case
    when p_kind in ('booking_request', 'request_expiring', 'booking_accepted', 'booking_expired',
                    'booking_running_late', 'booking_no_show', 'booking_provider_late',
                    'booking_customer_absent')
      then array['email', 'sms']
    when p_kind in ('seller_arrived')
      then array['sms']
    when p_kind in ('new_message')
      then array['email']
    else array['email']
  end;
$$;

-- A booking notice: the usual booking details plus anything extra.
create or replace function public.notify_booking(
  p_user uuid, p_kind text, p_booking uuid, p_extra jsonb default '{}'::jsonb, p_link text default null
)
returns void language sql security definer set search_path = public as $$
  select queue_notification(p_user, p_kind,
    coalesce(booking_notice_data(p_booking), '{}'::jsonb) || coalesce(p_extra, '{}'::jsonb),
    coalesce(p_link, '/booking/' || p_booking));
$$;

-- Every admin gets the alert in the console bell and by email.
create or replace function public.notify_admins(p_kind text, p_data jsonb, p_link text)
returns void language sql security definer set search_path = public as $$
  select queue_notification(p.id, p_kind, p_data, p_link) from profiles p where p.role = 'admin';
$$;

create or replace function public.seller_user_id(p_seller uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select user_id from seller_profiles where id = p_seller;
$$;

-- ---------------------------------------------------------------------------
-- Late marks: 3 in 90 days count as one strike
-- ---------------------------------------------------------------------------
create table if not exists public.seller_late_marks (
  id          uuid primary key default gen_random_uuid(),
  seller_id   uuid not null references public.seller_profiles(id) on delete cascade,
  booking_id  uuid not null unique references public.bookings(id) on delete cascade,
  reason      text not null,
  strike_id   uuid references public.seller_strikes(id),
  created_at  timestamptz not null default now(),
  removed_at  timestamptz,
  removed_by  uuid references public.profiles(id)
);
create index if not exists idx_late_marks_seller on public.seller_late_marks(seller_id, created_at);
alter table public.seller_late_marks enable row level security;
drop policy if exists "seller or admin reads late marks" on public.seller_late_marks;
create policy "seller or admin reads late marks" on public.seller_late_marks
  for select using (seller_id = public.current_seller_id() or public.is_admin());

create or replace function public.add_late_mark(p_seller uuid, p_booking uuid, p_reason text)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_open integer;
  v_strike uuid;
  v_user uuid := seller_user_id(p_seller);
begin
  insert into seller_late_marks (seller_id, booking_id, reason)
  values (p_seller, p_booking, p_reason)
  on conflict (booking_id) do nothing;
  if not found then
    return 0;
  end if;
  perform add_booking_event(p_booking, 'system', null, 'late_mark', jsonb_build_object('reason', p_reason));

  select count(*) into v_open from seller_late_marks
  where seller_id = p_seller and strike_id is null and removed_at is null
    and created_at > now() - interval '90 days';

  if v_open >= 3 then
    insert into seller_strikes (seller_id, booking_id, reason)
    values (p_seller, null, 'Late 3 times in 90 days')
    returning id into v_strike;
    update seller_late_marks set strike_id = v_strike
    where id in (
      select id from seller_late_marks
      where seller_id = p_seller and strike_id is null and removed_at is null
        and created_at > now() - interval '90 days'
      order by created_at limit 3
    );
    perform queue_notification(v_user, 'strike_added', jsonb_build_object('reason', 'late'), '/help');
    if recount_seller_strikes(p_seller) >= 3 then
      perform queue_notification(v_user, 'seller_paused', '{}'::jsonb, '/help');
    end if;
    return 0;
  end if;
  perform queue_notification(v_user, 'late_mark', jsonb_build_object('count', v_open), '/help');
  return v_open;
end;
$$;

-- A strike for a booking, with the notices that go with it.
create or replace function public.strike_for_booking(p_booking uuid, p_reason text)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_seller uuid;
  v_user uuid;
  v_count integer;
begin
  select seller_id into v_seller from bookings where id = p_booking;
  v_user := seller_user_id(v_seller);
  v_count := add_seller_strike(v_seller, p_booking, p_reason);
  perform notify_booking(v_user, 'strike_added', p_booking, '{}'::jsonb, '/help');
  if v_count >= 3 then
    perform queue_notification(v_user, 'seller_paused', '{}'::jsonb, '/help');
  end if;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- Money when a booking ends early
-- ---------------------------------------------------------------------------
-- Refund what the buyer is owed (one refund per booking and kind; it waits on
-- the console's Refunds to Send list), and pay the seller their usual share
-- of any fee kept, after the usual 72-hour hold.
create or replace function public.settle_ended_booking(
  p_booking uuid, p_fee numeric, p_kind text, p_reason refund_reason, p_explanation text, p_note text
)
returns numeric language plpgsql security definer set search_path = public as $$
declare
  b record;
  v_payment uuid;
  v_refund numeric;
  v_share numeric;
begin
  select * into b from bookings where id = p_booking;
  select id into v_payment from payments
  where booking_id = p_booking and status = 'succeeded'
  order by created_at desc limit 1;
  if b.paid_at is null or v_payment is null then
    return 0;
  end if;

  v_refund := round(b.total_charged - coalesce(p_fee, 0), 2);
  if v_refund > 0 then
    insert into refunds (payment_id, booking_id, requester_id, amount, reason, explanation,
                         status, refund_method, kind, approved_at)
    values (v_payment, p_booking, b.buyer_id, v_refund, p_reason, p_explanation,
            'approved', 'original', p_kind, now())
    on conflict (booking_id, kind) do nothing;
  end if;
  update payments set escrow_status = 'refunded' where id = v_payment;

  if coalesce(p_fee, 0) > 0 and b.total_charged > 0 then
    v_share := round(p_fee * (b.seller_net / b.total_charged), 2);
    if v_share > 0 then
      insert into wallet_entries (seller_id, booking_id, type, amount, status, available_at, note)
      values (b.seller_id, p_booking, 'earning', v_share, 'pending', now() + interval '72 hours', p_note);
    end if;
  end if;
  return greatest(v_refund, 0);
end;
$$;

-- Is the seller late? They warned the buyer, or it is more than 15 minutes
-- past the time (or past the new time they gave) and they have not arrived.
create or replace function public.seller_is_late(b public.bookings)
returns boolean language sql stable set search_path = public as $$
  select b.status = 'accepted' and (
    b.late_reported_at is not null
    or now() > coalesce(b.late_eta_at, b.scheduled_at) + interval '15 minutes'
  );
$$;

-- The buyer's cancellation fee. Free more than 24 hours before, 25% within
-- 24 hours, 50% under 2 hours or after the seller arrived. Never a fee when
-- the seller is late: this was the bug.
create or replace function public.buyer_cancel_fee(b public.bookings)
returns numeric language sql stable set search_path = public as $$
  select case
    when b.paid_at is null or b.status = 'pending' then 0
    when seller_is_late(b) then 0
    when b.status = 'arrived' then round(b.total_charged * 0.5, 2)
    when b.scheduled_at - now() >= interval '24 hours' then 0
    when b.scheduled_at - now() >= interval '2 hours' then round(b.total_charged * 0.25, 2)
    else round(b.total_charged * 0.5, 2)
  end;
$$;

-- ---------------------------------------------------------------------------
-- Cancel (buyer or seller)
-- ---------------------------------------------------------------------------
create or replace function public.cancel_booking(p_booking uuid, p_user uuid, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  b bookings;
  v_seller_user uuid;
  v_is_buyer boolean;
  v_fee numeric := 0;
  v_outcome text;
  v_refund numeric := 0;
  v_strikes integer;
  v_reason text := nullif(left(trim(coalesce(p_reason, '')), 500), '');
  v_late boolean;
begin
  select * into b from bookings where id = p_booking for update;
  if not found then
    return jsonb_build_object('error', 'not_found');
  end if;
  v_seller_user := seller_user_id(b.seller_id);
  if p_user = b.buyer_id then
    v_is_buyer := true;
  elsif p_user = v_seller_user then
    v_is_buyer := false;
  else
    return jsonb_build_object('error', 'not_yours');
  end if;
  if b.status not in ('pending', 'accepted', 'arrived') then
    return jsonb_build_object('error', 'cannot_cancel');
  end if;
  if not v_is_buyer and b.status = 'pending' then
    return jsonb_build_object('error', 'use_decline');
  end if;

  v_late := v_is_buyer and seller_is_late(b);
  if v_is_buyer then
    v_fee := buyer_cancel_fee(b);
    v_outcome := case
      when b.status = 'pending' then case when b.paid_at is null then 'unpaid' else 'withdrawn' end
      when v_late then 'seller_late'
      else 'buyer_cancelled' end;
  else
    v_outcome := 'seller_cancelled';
  end if;

  perform set_booking_actor(case when v_is_buyer then 'buyer' else 'seller' end::actor, p_user);
  update bookings set status = 'cancelled', cancelled_at = now(),
    cancelled_by = case when v_is_buyer then 'buyer' else 'seller' end::actor,
    cancel_reason = v_reason, cancellation_fee = v_fee, outcome = v_outcome
  where id = p_booking;

  v_refund := settle_ended_booking(p_booking, v_fee, 'cancellation',
    case when v_late then 'no_show' else 'other' end::refund_reason,
    case
      when b.status = 'pending' then 'Full refund: the customer withdrew the request before it was accepted.'
      when not v_is_buyer then 'Full refund: the provider cancelled' || coalesce(': ' || v_reason, '.')
      when v_late then 'Full refund: the provider was late.'
      when v_fee > 0 then 'Refund less the cancellation fee of LKR ' || to_char(v_fee, 'FM999,999,990.00') || '.'
      else 'Full refund: cancelled more than 24 hours before the job.'
    end,
    'Late cancellation by the customer');

  if v_late and b.late_reported_at is null then
    perform add_late_mark(b.seller_id, p_booking, 'More than 15 minutes late; the customer cancelled');
  end if;

  if not v_is_buyer then
    v_strikes := strike_for_booking(p_booking,
      coalesce('Cancelled an accepted booking: ' || v_reason, 'Cancelled an accepted booking'));
    perform notify_booking(b.buyer_id, 'cancelled_by_seller', p_booking,
      jsonb_build_object('amount', b.total_charged), '/bookings');
  elsif b.status <> 'pending' then
    perform notify_booking(v_seller_user,
      case when v_late then 'booking_cancelled_late' else 'cancelled_by_buyer' end,
      p_booking, '{}'::jsonb, '/bookings');
  end if;

  return jsonb_build_object('ok', true, 'fee', v_fee, 'refund', v_refund, 'outcome', v_outcome,
                            'strikes', v_strikes);
end;
$$;

-- ---------------------------------------------------------------------------
-- Running Late: once, before the time (or within the 15 free minutes)
-- ---------------------------------------------------------------------------
create or replace function public.report_running_late(p_booking uuid, p_user uuid, p_minutes integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  b bookings;
  v_eta timestamptz;
begin
  select * into b from bookings where id = p_booking for update;
  if not found or seller_user_id(b.seller_id) is distinct from p_user then
    return jsonb_build_object('error', 'not_yours');
  end if;
  if b.status <> 'accepted' then
    return jsonb_build_object('error', 'not_accepted');
  end if;
  if b.late_reported_at is not null then
    return jsonb_build_object('error', 'already_reported');
  end if;
  if p_minutes not in (15, 30, 45, 60) then
    return jsonb_build_object('error', 'bad_minutes');
  end if;
  if now() > b.scheduled_at + interval '15 minutes' or now() < b.scheduled_at - interval '3 hours' then
    return jsonb_build_object('error', 'not_now');
  end if;

  v_eta := greatest(b.scheduled_at, now()) + make_interval(mins => p_minutes);
  perform set_booking_actor('seller', p_user);
  update bookings set late_reported_at = now(), late_eta_at = v_eta where id = p_booking;
  perform add_late_mark(b.seller_id, p_booking, 'Running late by ' || p_minutes || ' minutes');
  perform notify_booking(b.buyer_id, 'booking_running_late', p_booking,
    jsonb_build_object('eta', v_eta, 'minutes', p_minutes));
  return jsonb_build_object('ok', true, 'eta', v_eta);
end;
$$;

-- ---------------------------------------------------------------------------
-- Provider Did Not Come
-- ---------------------------------------------------------------------------
-- The buyer may tap it 30 minutes after the time (or the new time the seller
-- gave); the timer closes it at 6 hours; an admin may close it at any time.
create or replace function public.provider_no_show(p_booking uuid, p_by actor, p_user uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  b bookings;
  v_due timestamptz;
  v_strikes integer;
begin
  select * into b from bookings where id = p_booking for update;
  if not found then
    return jsonb_build_object('error', 'not_found');
  end if;
  if b.status <> 'accepted' or b.arrived_at is not null then
    return jsonb_build_object('error', 'not_now');
  end if;
  v_due := coalesce(b.late_eta_at, b.scheduled_at);
  if p_by = 'buyer' and (p_user is distinct from b.buyer_id) then
    return jsonb_build_object('error', 'not_yours');
  end if;
  if p_by = 'buyer' and now() < v_due + interval '30 minutes' then
    return jsonb_build_object('error', 'too_early', 'from', v_due + interval '30 minutes');
  end if;
  if p_by = 'system' and now() < v_due + interval '6 hours' then
    return jsonb_build_object('error', 'too_early');
  end if;
  if p_by = 'seller' then
    return jsonb_build_object('error', 'not_yours');
  end if;

  perform set_booking_actor(p_by, p_user);
  update bookings set status = 'cancelled', cancelled_at = now(), cancelled_by = p_by,
    cancel_reason = 'The provider did not come.', cancellation_fee = 0, outcome = 'provider_no_show'
  where id = p_booking;
  perform settle_ended_booking(p_booking, 0, 'no_show', 'no_show',
    'Full refund: the provider did not come.', null);
  v_strikes := strike_for_booking(p_booking, 'Did not come to a booked job');
  perform notify_booking(b.buyer_id, 'booking_no_show', p_booking,
    jsonb_build_object('amount', b.total_charged), '/bookings');
  return jsonb_build_object('ok', true, 'refund', b.total_charged, 'strikes', v_strikes);
end;
$$;

-- ---------------------------------------------------------------------------
-- Customer Not Available: the seller arrived and waited 30 minutes
-- ---------------------------------------------------------------------------
create or replace function public.customer_not_available(p_booking uuid, p_user uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  b bookings;
  v_from timestamptz;
  v_fee numeric;
  v_refund numeric;
begin
  select * into b from bookings where id = p_booking for update;
  if not found or seller_user_id(b.seller_id) is distinct from p_user then
    return jsonb_build_object('error', 'not_yours');
  end if;
  if b.status <> 'arrived' then
    return jsonb_build_object('error', 'not_arrived');
  end if;
  -- Waiting counts from the arrival or the booked time, whichever is later,
  -- so arriving early does not start the clock.
  v_from := greatest(b.arrived_at, b.scheduled_at) + interval '30 minutes';
  if now() < v_from then
    return jsonb_build_object('error', 'too_early', 'from', v_from);
  end if;

  v_fee := round(b.total_charged * 0.5, 2);
  perform set_booking_actor('seller', p_user);
  update bookings set status = 'cancelled', cancelled_at = now(), cancelled_by = 'seller',
    cancel_reason = 'The customer was not there.', cancellation_fee = v_fee, outcome = 'customer_absent'
  where id = p_booking;
  v_refund := settle_ended_booking(p_booking, v_fee, 'customer_absent', 'other',
    'Refund less the 50% late fee: the customer was not there after 30 minutes.',
    'Customer not available');
  perform notify_booking(b.buyer_id, 'booking_customer_absent', p_booking,
    jsonb_build_object('amount', v_refund, 'fee', v_fee), '/bookings');
  return jsonb_build_object('ok', true, 'fee', v_fee, 'refund', v_refund);
end;
$$;

-- ---------------------------------------------------------------------------
-- Answer a time change
-- ---------------------------------------------------------------------------
create or replace function public.answer_time_change(p_booking uuid, p_user uuid, p_accept boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  b bookings;
  v_seller_user uuid;
  v_answerer actor;
  v_asker uuid;
begin
  select * into b from bookings where id = p_booking for update;
  if not found then
    return jsonb_build_object('error', 'not_found');
  end if;
  v_seller_user := seller_user_id(b.seller_id);
  if b.reschedule_proposed_at is null then
    return jsonb_build_object('error', 'no_proposal');
  end if;
  if b.status not in ('pending', 'accepted') then
    return jsonb_build_object('error', 'not_now');
  end if;
  -- Only the other person answers.
  if coalesce(b.reschedule_requested_by, 'buyer') = 'buyer' and p_user = v_seller_user then
    v_answerer := 'seller';
    v_asker := b.buyer_id;
  elsif b.reschedule_requested_by = 'seller' and p_user = b.buyer_id then
    v_answerer := 'buyer';
    v_asker := v_seller_user;
  else
    return jsonb_build_object('error', 'not_yours');
  end if;
  if p_accept and b.reschedule_proposed_at < now() + interval '1 hour' then
    return jsonb_build_object('error', 'too_late');
  end if;

  perform set_booking_actor(v_answerer, p_user);
  if p_accept then
    update bookings set scheduled_at = reschedule_proposed_at,
      reschedule_proposed_at = null, reschedule_requested_by = null, reschedule_note = null,
      late_reported_at = null, late_eta_at = null, no_show_alerted_at = null,
      job_reminded_at = null
    where id = p_booking;
    perform add_booking_event(p_booking, v_answerer, p_user, 'time_change_accepted',
      jsonb_build_object('to', b.reschedule_proposed_at));
  else
    update bookings set reschedule_proposed_at = null, reschedule_requested_by = null, reschedule_note = null
    where id = p_booking;
    perform add_booking_event(p_booking, v_answerer, p_user, 'time_change_declined',
      jsonb_build_object('to', b.reschedule_proposed_at));
  end if;
  perform notify_booking(v_asker,
    case when p_accept then 'booking_time_accepted' else 'booking_time_declined' end,
    p_booking, jsonb_build_object('proposed_at', b.reschedule_proposed_at,
                                  'name', (select full_name from profiles where id = p_user)));
  return jsonb_build_object('ok', true, 'accepted', p_accept);
end;
$$;

-- ---------------------------------------------------------------------------
-- Complete: End PIN, the buyer confirming, the timer, or the console
-- ---------------------------------------------------------------------------
create or replace function public.complete_booking(p_booking uuid, p_by actor, p_user uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  b bookings;
  v_outcome text;
begin
  select * into b from bookings where id = p_booking for update;
  if not found then
    return jsonb_build_object('error', 'not_found');
  end if;
  if b.status = 'completed' then
    return jsonb_build_object('ok', true, 'already', true);
  end if;
  if p_by = 'seller' and seller_user_id(b.seller_id) is distinct from p_user then
    return jsonb_build_object('error', 'not_yours');
  end if;
  if p_by = 'buyer' and p_user is distinct from b.buyer_id then
    return jsonb_build_object('error', 'not_yours');
  end if;
  -- The console may close a job that was going on; everyone else only a
  -- started one.
  if not (b.status = 'in_progress' or (p_by = 'admin' and b.status in ('accepted', 'arrived'))) then
    return jsonb_build_object('error', 'not_started');
  end if;
  if b.paid_at is null then
    return jsonb_build_object('error', 'not_paid');
  end if;

  v_outcome := case p_by when 'seller' then 'done' when 'buyer' then 'confirmed'
                         when 'admin' then 'admin_completed' else 'auto_completed' end;
  perform set_booking_actor(p_by, p_user);
  update bookings set status = 'completed', completed_at = now(), completed_by = p_by,
    started_at = coalesce(started_at, now()), outcome = v_outcome
  where id = p_booking;
  update payments set escrow_status = 'released', released_at = now()
  where booking_id = p_booking and status = 'succeeded';
  insert into wallet_entries (seller_id, booking_id, type, amount, status, available_at, note)
  values (b.seller_id, p_booking, 'earning', b.seller_net, 'pending', now() + interval '72 hours',
          case v_outcome when 'done' then 'Job completed' when 'confirmed' then 'Job confirmed by the customer'
                         when 'admin_completed' then 'Job marked done by Sewa' else 'Job completed automatically' end);
  update seller_profiles set total_bookings = total_bookings + 1 where id = b.seller_id;
  update services set total_bookings = total_bookings + 1 where id = b.service_id;

  perform notify_booking(b.buyer_id, 'job_completed', p_booking);
  perform notify_booking(seller_user_id(b.seller_id), 'job_completed_seller', p_booking,
    jsonb_build_object('amount', b.seller_net), '/earnings');
  return jsonb_build_object('ok', true, 'outcome', v_outcome);
end;
$$;

-- ---------------------------------------------------------------------------
-- Console: cancel with any refund
-- ---------------------------------------------------------------------------
-- p_refund is what goes back to the buyer (0 to the total). Anything kept is
-- shared as a normal job would be. A strike is optional.
create or replace function public.admin_cancel_booking(
  p_booking uuid, p_admin uuid, p_refund numeric, p_reason text, p_strike boolean default false
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  b bookings;
  v_fee numeric;
  v_refund numeric;
  v_seller_user uuid;
begin
  if not exists (select 1 from profiles where id = p_admin and role = 'admin') then
    return jsonb_build_object('error', 'not_admin');
  end if;
  select * into b from bookings where id = p_booking for update;
  if not found then
    return jsonb_build_object('error', 'not_found');
  end if;
  if b.status not in ('pending', 'accepted', 'arrived', 'in_progress') then
    return jsonb_build_object('error', 'cannot_cancel');
  end if;
  if coalesce(trim(p_reason), '') = '' then
    return jsonb_build_object('error', 'reason_needed');
  end if;
  v_refund := case when b.paid_at is null then 0
                   else least(greatest(round(coalesce(p_refund, b.total_charged), 2), 0), b.total_charged) end;
  v_fee := case when b.paid_at is null then 0 else b.total_charged - v_refund end;
  v_seller_user := seller_user_id(b.seller_id);

  perform set_booking_actor('admin', p_admin);
  update bookings set status = 'cancelled', cancelled_at = now(), cancelled_by = 'admin',
    cancel_reason = left(trim(p_reason), 500), cancellation_fee = v_fee, outcome = 'admin_cancelled'
  where id = p_booking;
  perform settle_ended_booking(p_booking, v_fee, 'admin', 'other',
    'Sewa cancelled the booking: ' || left(trim(p_reason), 300), 'Share of the amount kept when Sewa cancelled');
  if p_strike then
    perform strike_for_booking(p_booking, 'Sewa: ' || left(trim(p_reason), 200));
  end if;
  perform notify_booking(b.buyer_id, 'booking_cancelled_admin', p_booking,
    jsonb_build_object('amount', v_refund), '/bookings');
  if b.status <> 'pending' then
    perform notify_booking(v_seller_user, 'booking_cancelled_admin_seller', p_booking, '{}'::jsonb, '/bookings');
  end if;
  return jsonb_build_object('ok', true, 'refund', v_refund, 'fee', v_fee);
end;
$$;

-- ---------------------------------------------------------------------------
-- Plans: back to Starter when a paid plan's time runs out
-- ---------------------------------------------------------------------------
create or replace function public.reset_plan_reminder()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.plan_renews_at is distinct from old.plan_renews_at then
    new.plan_reminded_at := null;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_reset_plan_reminder on public.seller_profiles;
create trigger trg_reset_plan_reminder
  before update of plan_renews_at on public.seller_profiles
  for each row execute function public.reset_plan_reminder();

create or replace function public.expire_paid_plans()
returns integer language plpgsql security definer set search_path = public as $$
declare
  r record;
  v_starter record;
  n integer := 0;
begin
  select id, commission_rate into v_starter from plans where key = 'starter';
  if v_starter.id is null then
    return 0;
  end if;

  for r in
    select sp.id, sp.user_id, sp.plan_renews_at, pl.name
    from seller_profiles sp join plans pl on pl.id = sp.plan_id
    where pl.key <> 'starter' and sp.plan_renews_at is not null and sp.plan_reminded_at is null
      and sp.plan_renews_at > now() and sp.plan_renews_at <= now() + interval '3 days'
    for update of sp skip locked
  loop
    update seller_profiles set plan_reminded_at = now() where id = r.id;
    perform queue_notification(r.user_id, 'plan_expiring',
      jsonb_build_object('plan', r.name, 'at', r.plan_renews_at), '/plans');
  end loop;

  for r in
    select sp.id, sp.user_id, pl.name
    from seller_profiles sp join plans pl on pl.id = sp.plan_id
    where pl.key <> 'starter' and sp.plan_renews_at is not null and sp.plan_renews_at <= now()
    for update of sp skip locked
  loop
    update seller_profiles set plan_id = v_starter.id, commission_rate = v_starter.commission_rate,
      is_pro = false, plan_renews_at = null
    where id = r.id;
    perform queue_notification(r.user_id, 'plan_expired', jsonb_build_object('plan', r.name), '/plans');
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- ---------------------------------------------------------------------------
-- Watch jobs that are stuck
-- ---------------------------------------------------------------------------
create or replace function public.watch_jobs()
returns integer language plpgsql security definer set search_path = public as $$
declare
  r record;
  n integer := 0;
begin
  -- 30 minutes after the time and no Arrived: the buyer can now tap
  -- Provider Did Not Come.
  for r in
    select b.id, b.buyer_id from bookings b
    where b.status = 'accepted' and b.arrived_at is null and b.no_show_alerted_at is null
      and now() >= coalesce(b.late_eta_at, b.scheduled_at) + interval '30 minutes'
    for update of b skip locked
  loop
    update bookings set no_show_alerted_at = now() where id = r.id;
    perform notify_booking(r.buyer_id, 'booking_provider_late', r.id);
    perform notify_booking(seller_user_id((select seller_id from bookings where id = r.id)),
      'job_seller_overdue', r.id);
    n := n + 1;
  end loop;

  -- 6 hours and still nothing: closed as a no-show.
  for r in
    select b.id from bookings b
    where b.status = 'accepted' and b.arrived_at is null
      and now() >= coalesce(b.late_eta_at, b.scheduled_at) + interval '6 hours'
    for update of b skip locked
  loop
    perform provider_no_show(r.id, 'system');
    n := n + 1;
  end loop;

  -- Arrived but no Start PIN in 3 hours: both asked, admins told.
  for r in
    select b.id, b.buyer_id, b.seller_id from bookings b
    where b.status = 'arrived' and b.stuck_alerted_at is null
      and now() >= greatest(b.arrived_at, b.scheduled_at) + interval '3 hours'
    for update of b skip locked
  loop
    update bookings set stuck_alerted_at = now() where id = r.id;
    perform notify_booking(r.buyer_id, 'job_not_started', r.id);
    perform notify_booking(seller_user_id(r.seller_id), 'job_not_started', r.id);
    perform notify_admins('admin_job_stuck', booking_notice_data(r.id), '/admin/bookings/' || r.id);
    perform add_booking_event(r.id, 'system', null, 'alert', jsonb_build_object('reason', 'not_started'));
    n := n + 1;
  end loop;

  -- Working 12 hours past the planned end with no End PIN: ask the buyer.
  for r in
    select b.id, b.buyer_id from bookings b
    where b.status = 'in_progress' and b.end_asked_at is null and b.started_at is not null
      and now() >= b.started_at + make_interval(secs => (b.duration_hours * 3600)::double precision)
                   + interval '12 hours'
    for update of b skip locked
  loop
    update bookings set end_asked_at = now() where id = r.id;
    perform notify_booking(r.buyer_id, 'job_confirm_done', r.id);
    perform add_booking_event(r.id, 'system', null, 'alert', jsonb_build_object('reason', 'no_end_pin'));
    n := n + 1;
  end loop;

  -- 48 hours after asking, with no problem reported: complete it.
  for r in
    select b.id from bookings b
    where b.status = 'in_progress' and b.end_asked_at is not null
      and now() >= b.end_asked_at + interval '48 hours'
    for update of b skip locked
  loop
    perform complete_booking(r.id, 'system');
    n := n + 1;
  end loop;

  -- A dispute open 5 days: the admins are told once.
  for r in
    select rf.id, rf.booking_id from refunds rf
    where rf.kind = 'dispute' and rf.status = 'pending' and rf.alerted_at is null
      and rf.created_at <= now() - interval '5 days'
    for update of rf skip locked
  loop
    update refunds set alerted_at = now() where id = r.id;
    perform notify_admins('admin_dispute_overdue', booking_notice_data(r.booking_id), '/admin/refunds');
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- The 10-minute job: everything it did before, plus the watches and plans.
create or replace function public.expire_stale_requests()
returns integer language plpgsql security definer set search_path = public as $$
declare
  r record;
  v_expired integer := 0;
begin
  perform set_booking_actor('system', null);
  for r in
    select b.id, b.buyer_id, sp.user_id as seller_user
    from bookings b
    join seller_profiles sp on sp.id = b.seller_id
    where b.status = 'pending' and b.paid_at is not null and b.request_expires_at <= now()
    for update of b skip locked
  loop
    update bookings set status = 'cancelled', cancelled_at = now(), cancelled_by = 'system',
      cancel_reason = 'The provider did not answer in time.', cancellation_fee = 0, outcome = 'expired'
    where id = r.id;
    perform settle_ended_booking(r.id, 0, 'expiry', 'no_show',
      'Automatic full refund: the provider did not answer in time.', null);
    perform queue_notification(r.buyer_id, 'booking_expired', booking_notice_data(r.id), '/bookings');
    perform queue_notification(r.seller_user, 'request_missed', booking_notice_data(r.id), '/bookings');
    v_expired := v_expired + 1;
  end loop;

  update bookings set status = 'cancelled', cancelled_at = now(), cancelled_by = 'system',
    cancel_reason = 'Payment was not completed.', outcome = 'unpaid'
  where status = 'pending' and paid_at is null
    and (created_at < now() - interval '24 hours' or scheduled_at < now());

  update seller_strikes set removed_at = now(), removed_note = 'Expired after 90 days'
  where removed_at is null and created_at <= now() - interval '90 days';
  perform recount_seller_strikes(sp.id)
  from seller_profiles sp where sp.strikes > 0;

  update boosts set status = 'expired' where status = 'active' and ends_at <= now();

  perform queue_reminders();
  perform watch_jobs();
  perform expire_paid_plans();

  -- Tidy: read in-app lines older than 90 days, sent queue items older than 30.
  delete from notifications where read_at is not null and created_at < now() - interval '90 days';
  delete from notification_outbox where (sent_at is not null or skipped is not null)
    and created_at < now() - interval '30 days';
  return v_expired;
end;
$$;

-- ---------------------------------------------------------------------------
-- Ads of sellers who are not verified are not shown
-- ---------------------------------------------------------------------------
-- 0019 stops an unverified seller publishing. Ads already live from before
-- are paused here, and losing verification later pauses them too.
update public.services s set status = 'paused'
from public.seller_profiles sp
where sp.id = s.seller_id and s.status = 'active' and not sp.nic_verified;

create or replace function public.pause_ads_when_unverified()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.nic_verified and not new.nic_verified then
    update services set status = 'paused' where seller_id = new.id and status = 'active';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_pause_ads_when_unverified on public.seller_profiles;
create trigger trg_pause_ads_when_unverified
  after update of nic_verified on public.seller_profiles
  for each row execute function public.pause_ads_when_unverified();

-- ---------------------------------------------------------------------------
-- search_path on the functions the database advisor named
-- ---------------------------------------------------------------------------
alter function public.set_updated_at() set search_path = public;
alter function public.set_seller_commission_on_insert() set search_path = public;
-- No trigger has used these two since 0012.
drop function if exists public.guard_seller_plan();
drop function if exists public.guard_seller_is_pro();

-- ---------------------------------------------------------------------------
-- Only the server and the scheduled job call these
-- ---------------------------------------------------------------------------
-- ---------------------------------------------------------------------------
-- Console: find bookings by their SW reference (the start of the id)
-- ---------------------------------------------------------------------------
create or replace function public.bookings_by_ref(p_prefix text)
returns setof uuid language sql stable security definer set search_path = public as $$
  select id from bookings
  where length(p_prefix) between 4 and 36 and p_prefix ~ '^[0-9a-f-]+$'
    and id::text like p_prefix || '%'
  order by created_at desc
  limit 50;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.set_booking_actor(actor, uuid)',
    'public.log_booking_change()',
    'public.add_booking_event(uuid, actor, uuid, text, jsonb)',
    'public.notify_booking(uuid, text, uuid, jsonb, text)',
    'public.notify_admins(text, jsonb, text)',
    'public.seller_user_id(uuid)',
    'public.add_late_mark(uuid, uuid, text)',
    'public.strike_for_booking(uuid, text)',
    'public.settle_ended_booking(uuid, numeric, text, refund_reason, text, text)',
    'public.cancel_booking(uuid, uuid, text)',
    'public.report_running_late(uuid, uuid, integer)',
    'public.provider_no_show(uuid, actor, uuid)',
    'public.customer_not_available(uuid, uuid)',
    'public.answer_time_change(uuid, uuid, boolean)',
    'public.complete_booking(uuid, actor, uuid)',
    'public.admin_cancel_booking(uuid, uuid, numeric, text, boolean)',
    'public.expire_paid_plans()',
    'public.watch_jobs()',
    'public.expire_stale_requests()',
    'public.pause_ads_when_unverified()',
    'public.bookings_by_ref(text)'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end;
$$;
