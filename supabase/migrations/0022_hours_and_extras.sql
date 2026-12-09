-- ============================================================================
-- 0022 Hourly ads, more time and extras paid in the app
--
-- An ad is priced by the job or by the hour. For an hourly ad the buyer pays
-- for a number of hours up front (at least the seller's minimum). Time counts
-- from the Start PIN to the End PIN, rounded to the nearest 30 minutes:
--   * less time than paid: the difference comes back automatically;
--   * more time: the seller asks, the buyer approves and pays in the app, and
--     the End PIN waits while a request is open. Never more than the buyer
--     paid for.
-- During a job the seller may also ask for an extra (parts, an added task),
-- which the buyer approves and pays the same way. Each payment is its own
-- PayHere payment, so a refund always names the payment it comes from.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Ads
-- ---------------------------------------------------------------------------
-- The packages decide how an ad is priced; old ads said "hour" by default
-- while their packages were priced by the job.
update public.services s set price_unit = 'job'
where price_unit <> 'job'
  and not exists (select 1 from public.service_packages p where p.service_id = s.id and p.price_unit = 'hour');

alter table public.services add column if not exists min_hours numeric(3,1);
alter table public.services alter column price_unit set default 'job';
alter table public.services drop constraint if exists services_price_unit_check;
alter table public.services add constraint services_price_unit_check check (price_unit in ('job', 'hour'));
alter table public.services drop constraint if exists services_min_hours_check;
alter table public.services add constraint services_min_hours_check check (case price_unit
  when 'job' then min_hours is null
  when 'hour' then coalesce(min_hours in (1, 2, 3, 4), false)
  else false end);
alter table public.service_packages drop constraint if exists service_packages_price_unit_check;
alter table public.service_packages add constraint service_packages_price_unit_check check (price_unit in ('job', 'hour'));

-- ---------------------------------------------------------------------------
-- Bookings
-- ---------------------------------------------------------------------------
alter table public.bookings add column if not exists price_unit text not null default 'job';
alter table public.bookings add column if not exists hourly_rate numeric(12,2);
alter table public.bookings add column if not exists min_hours numeric(3,1);
alter table public.bookings add column if not exists paid_hours numeric(4,1);
alter table public.bookings add column if not exists billed_hours numeric(4,1);
alter table public.bookings add column if not exists worked_minutes integer;
alter table public.bookings add column if not exists commission_rate numeric(4,3);
alter table public.bookings add column if not exists final_service_amount numeric(12,2);
alter table public.bookings add column if not exists final_seller_net numeric(12,2);
alter table public.bookings add column if not exists unused_refund numeric(12,2) not null default 0;

update public.bookings set commission_rate = round(seller_commission / service_amount, 3)
where commission_rate is null and service_amount > 0;
update public.bookings set commission_rate = 0.1 where commission_rate is null;
alter table public.bookings alter column commission_rate set not null;
alter table public.bookings alter column commission_rate set default 0.1;

alter table public.bookings drop constraint if exists bookings_price_unit_check;
-- (A check passes on null, so every case says false when a value is missing.)
alter table public.bookings add constraint bookings_price_unit_check check (case price_unit
  when 'job' then hourly_rate is null and paid_hours is null
  when 'hour' then coalesce(hourly_rate > 0 and paid_hours > 0 and paid_hours <= 24
                            and paid_hours * 2 = floor(paid_hours * 2), false)
  else false end);

-- ---------------------------------------------------------------------------
-- More time and extras
-- ---------------------------------------------------------------------------
create table if not exists public.booking_charges (
  id                uuid primary key default gen_random_uuid(),
  booking_id        uuid not null references public.bookings(id) on delete cascade,
  kind              text not null check (kind in ('time', 'extra')),
  title             text,
  hours             numeric(3,1),
  service_amount    numeric(12,2) not null check (service_amount > 0),
  buyer_fee         numeric(12,2) not null default 0,
  total             numeric(12,2) not null,
  seller_commission numeric(12,2) not null default 0,
  seller_net        numeric(12,2) not null,
  status            text not null default 'requested'
                    check (status in ('requested', 'paid', 'declined', 'withdrawn', 'expired')),
  requested_at      timestamptz not null default now(),
  answered_at       timestamptz,
  paid_at           timestamptz,
  created_at        timestamptz not null default now(),
  check (case kind
    when 'time' then coalesce(hours > 0, false) and title is null
    when 'extra' then hours is null and title is not null
    else false end)
);
create index if not exists idx_booking_charges on public.booking_charges(booking_id, created_at);
-- One open request at a time on a booking.
create unique index if not exists uniq_booking_charge_open on public.booking_charges(booking_id)
  where status = 'requested';
alter table public.booking_charges enable row level security;
drop policy if exists "parties and admins read charges" on public.booking_charges;
create policy "parties and admins read charges" on public.booking_charges
  for select using (
    public.is_admin() or exists (
      select 1 from public.bookings b
      where b.id = booking_charges.booking_id
        and (b.buyer_id = auth.uid() or b.seller_id = public.current_seller_id())
    )
  );
revoke insert, update, delete on public.booking_charges from anon, authenticated;

-- A payment is the booking's own (charge_id empty) or pays one charge.
alter table public.payments add column if not exists charge_id uuid references public.booking_charges(id);
create unique index if not exists uniq_payment_main on public.payments(booking_id)
  where charge_id is null and status = 'succeeded';
create unique index if not exists uniq_payment_charge on public.payments(charge_id)
  where charge_id is not null;

-- Refunds: one per payment and kind (a booking can now have several payments).
create unique index if not exists uniq_refund_payment_kind on public.refunds(payment_id, kind);
drop index if exists public.uniq_refund_booking_kind;
alter table public.refunds drop constraint if exists refunds_kind_check;
alter table public.refunds add constraint refunds_kind_check check (kind in (
  'dispute', 'cancellation', 'decline', 'expiry', 'late_payment',
  'no_show', 'customer_absent', 'admin', 'unused_time', 'charge'
));

-- ---------------------------------------------------------------------------
-- Money helpers
-- ---------------------------------------------------------------------------
-- Everything the buyer has paid on a booking: the booking and paid charges.
create or replace function public.booking_paid_total(p_booking uuid)
returns numeric language sql stable security definer set search_path = public as $$
  select coalesce(sum(amount), 0) from payments where booking_id = p_booking and status = 'succeeded';
$$;

-- The buyer's fee rate on a booking (5% today), so charges match the booking.
create or replace function public.booking_fee_rate(b public.bookings)
returns numeric language sql immutable set search_path = public as $$
  select case when b.service_amount > 0 then round(b.buyer_fee / b.service_amount, 4) else 0.05 end;
$$;

-- Refund an amount, taking it from the booking's payments: charges first,
-- newest first, then the booking's own payment. Each payment gives back at
-- most what is left of it. One refund per payment and kind.
create or replace function public.refund_across_payments(
  p_booking uuid, p_amount numeric, p_kind text, p_reason refund_reason, p_explanation text
)
returns numeric language plpgsql security definer set search_path = public as $$
declare
  r record;
  v_left numeric := round(coalesce(p_amount, 0), 2);
  v_take numeric;
  v_buyer uuid;
  v_done numeric := 0;
begin
  if v_left <= 0 then
    return 0;
  end if;
  select buyer_id into v_buyer from bookings where id = p_booking;
  for r in
    select p.id, p.amount - coalesce((select sum(rf.amount) from refunds rf
                                      where rf.payment_id = p.id and rf.status <> 'rejected'), 0) as room
    from payments p
    where p.booking_id = p_booking and p.status = 'succeeded'
    order by (p.charge_id is null), p.created_at desc
  loop
    exit when v_left <= 0;
    v_take := least(v_left, greatest(r.room, 0));
    if v_take > 0 then
      insert into refunds (payment_id, booking_id, requester_id, amount, reason, explanation,
                           status, refund_method, kind, approved_at)
      values (r.id, p_booking, v_buyer, v_take, p_reason, p_explanation, 'approved', 'original', p_kind, now())
      on conflict do nothing;
      if found then
        v_left := v_left - v_take;
        v_done := v_done + v_take;
      end if;
    end if;
  end loop;
  return v_done;
end;
$$;

-- Ending a booking early (cancel, no-show, console): the refund now comes
-- from every payment on the booking, and the seller's share of a fee kept is
-- worked out from everything paid.
create or replace function public.settle_ended_booking(
  p_booking uuid, p_fee numeric, p_kind text, p_reason refund_reason, p_explanation text, p_note text
)
returns numeric language plpgsql security definer set search_path = public as $$
declare
  b record;
  v_paid numeric;
  v_net numeric;
  v_refund numeric;
  v_share numeric;
begin
  select * into b from bookings where id = p_booking;
  v_paid := booking_paid_total(p_booking);
  if b.paid_at is null or v_paid <= 0 then
    return 0;
  end if;

  v_refund := refund_across_payments(p_booking, round(v_paid - coalesce(p_fee, 0), 2), p_kind, p_reason, p_explanation);
  update payments set escrow_status = 'refunded' where booking_id = p_booking and status = 'succeeded';

  if coalesce(p_fee, 0) > 0 then
    v_net := b.seller_net + coalesce((select sum(seller_net) from booking_charges
                                      where booking_id = p_booking and status = 'paid'), 0);
    v_share := round(p_fee * (v_net / v_paid), 2);
    if v_share > 0 then
      insert into wallet_entries (seller_id, booking_id, type, amount, status, available_at, note)
      values (b.seller_id, p_booking, 'earning', v_share, 'pending', now() + interval '72 hours', p_note);
    end if;
  end if;
  return greatest(v_refund, 0);
end;
$$;

-- The console may keep any part of everything paid, not only the booking's
-- own payment.
create or replace function public.admin_cancel_booking(
  p_booking uuid, p_admin uuid, p_refund numeric, p_reason text, p_strike boolean default false
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  b bookings;
  v_paid numeric;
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
  v_paid := case when b.paid_at is null then 0 else booking_paid_total(p_booking) end;
  v_refund := least(greatest(round(coalesce(p_refund, v_paid), 2), 0), v_paid);
  v_fee := v_paid - v_refund;
  v_seller_user := seller_user_id(b.seller_id);

  update booking_charges set status = 'expired', answered_at = now()
  where booking_id = p_booking and status = 'requested';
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
-- The seller asks for more time or an extra
-- ---------------------------------------------------------------------------
create or replace function public.request_charge(
  p_booking uuid, p_user uuid, p_kind text, p_hours numeric default null,
  p_title text default null, p_amount numeric default null
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  b bookings;
  v_service numeric;
  v_fee numeric;
  v_commission numeric;
  v_title text := nullif(left(trim(coalesce(p_title, '')), 80), '');
  v_id uuid;
begin
  select * into b from bookings where id = p_booking for update;
  if not found or seller_user_id(b.seller_id) is distinct from p_user then
    return jsonb_build_object('error', 'not_yours');
  end if;
  if b.status <> 'in_progress' or b.paid_at is null then
    return jsonb_build_object('error', 'not_started');
  end if;
  if exists (select 1 from booking_charges where booking_id = p_booking and status = 'requested') then
    return jsonb_build_object('error', 'charge_open');
  end if;

  if p_kind = 'time' then
    if b.price_unit <> 'hour' then
      return jsonb_build_object('error', 'not_hourly');
    end if;
    if p_hours is null or p_hours < 0.5 or p_hours > 8 or p_hours * 2 <> floor(p_hours * 2) then
      return jsonb_build_object('error', 'bad_hours');
    end if;
    if b.paid_hours + p_hours > 24 then
      return jsonb_build_object('error', 'too_many_hours');
    end if;
    v_service := round(b.hourly_rate * p_hours, 2);
    v_title := null;
  elsif p_kind = 'extra' then
    if v_title is null or length(v_title) < 3 then
      return jsonb_build_object('error', 'title_needed');
    end if;
    if p_amount is null or p_amount < 100 or p_amount > 1000000 or round(p_amount, 2) <> p_amount then
      return jsonb_build_object('error', 'bad_amount');
    end if;
    if (select count(*) from booking_charges where booking_id = p_booking and kind = 'extra') >= 10 then
      return jsonb_build_object('error', 'too_many_extras');
    end if;
    v_service := p_amount;
  else
    return jsonb_build_object('error', 'bad_kind');
  end if;

  v_fee := round(v_service * booking_fee_rate(b), 2);
  v_commission := round(v_service * b.commission_rate, 2);
  insert into booking_charges (booking_id, kind, title, hours, service_amount, buyer_fee, total,
                               seller_commission, seller_net)
  values (p_booking, p_kind, v_title, case when p_kind = 'time' then p_hours end, v_service, v_fee,
          v_service + v_fee, v_commission, v_service - v_commission)
  returning id into v_id;

  perform add_booking_event(p_booking, 'seller', p_user, 'charge_requested', jsonb_strip_nulls(jsonb_build_object(
    'kind', p_kind, 'hours', case when p_kind = 'time' then p_hours end, 'title', v_title,
    'total', v_service + v_fee)));
  perform notify_booking(b.buyer_id, case when p_kind = 'time' then 'charge_time_requested' else 'charge_extra_requested' end,
    p_booking, jsonb_strip_nulls(jsonb_build_object('amount', v_service + v_fee, 'hours', p_hours, 'title', v_title)));
  return jsonb_build_object('ok', true, 'id', v_id, 'total', v_service + v_fee);
end;
$$;

-- The seller takes back a request the buyer has not paid.
create or replace function public.withdraw_charge(p_charge uuid, p_user uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  c booking_charges;
  b bookings;
begin
  select * into c from booking_charges where id = p_charge for update;
  if not found then
    return jsonb_build_object('error', 'not_found');
  end if;
  select * into b from bookings where id = c.booking_id;
  if seller_user_id(b.seller_id) is distinct from p_user then
    return jsonb_build_object('error', 'not_yours');
  end if;
  if c.status <> 'requested' then
    return jsonb_build_object('error', 'charge_closed');
  end if;
  update booking_charges set status = 'withdrawn', answered_at = now() where id = p_charge;
  perform add_booking_event(c.booking_id, 'seller', p_user, 'charge_withdrawn',
    jsonb_build_object('kind', c.kind, 'total', c.total));
  return jsonb_build_object('ok', true);
end;
$$;

-- The buyer says no.
create or replace function public.decline_charge(p_charge uuid, p_user uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  c booking_charges;
  b bookings;
begin
  select * into c from booking_charges where id = p_charge for update;
  if not found then
    return jsonb_build_object('error', 'not_found');
  end if;
  select * into b from bookings where id = c.booking_id;
  if b.buyer_id is distinct from p_user then
    return jsonb_build_object('error', 'not_yours');
  end if;
  if c.status <> 'requested' then
    return jsonb_build_object('error', 'charge_closed');
  end if;
  update booking_charges set status = 'declined', answered_at = now() where id = p_charge;
  perform add_booking_event(c.booking_id, 'buyer', p_user, 'charge_declined',
    jsonb_build_object('kind', c.kind, 'total', c.total));
  perform notify_booking(seller_user_id(b.seller_id), 'charge_declined', c.booking_id,
    jsonb_strip_nulls(jsonb_build_object('amount', c.total, 'title', c.title, 'hours', c.hours)));
  return jsonb_build_object('ok', true);
end;
$$;

-- PayHere says a charge was paid (called by the server's webhook after it has
-- checked the signature and the amount). A payment that arrives after the
-- request closed, or after the job ended, is refunded in full.
create or replace function public.charge_paid(
  p_charge uuid, p_amount numeric, p_payhere_id text, p_method text
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  c booking_charges;
  b bookings;
  v_payment uuid;
begin
  select * into c from booking_charges where id = p_charge for update;
  if not found then
    return jsonb_build_object('error', 'not_found');
  end if;
  if exists (select 1 from payments where charge_id = p_charge) then
    return jsonb_build_object('ok', true, 'already', true);
  end if;
  if round(p_amount, 2) <> c.total then
    return jsonb_build_object('error', 'amount_mismatch');
  end if;
  select * into b from bookings where id = c.booking_id for update;

  insert into payments (booking_id, buyer_id, seller_id, amount, currency, status, escrow_status,
                        payhere_order_id, payhere_payment_id, payment_method, charge_id)
  values (b.id, b.buyer_id, b.seller_id, c.total, 'LKR', 'succeeded', 'held',
          'charge_' || c.id, p_payhere_id, p_method, c.id)
  returning id into v_payment;

  if c.status <> 'requested' or b.status <> 'in_progress' then
    insert into refunds (payment_id, booking_id, requester_id, amount, reason, explanation,
                         status, refund_method, kind, approved_at)
    values (v_payment, b.id, b.buyer_id, c.total, 'other',
            'Automatic full refund: the payment arrived after the request had closed.',
            'approved', 'original', 'charge', now())
    on conflict do nothing;
    update payments set escrow_status = 'refunded' where id = v_payment;
    return jsonb_build_object('ok', true, 'refunded', true);
  end if;

  update booking_charges set status = 'paid', paid_at = now(), answered_at = now() where id = p_charge;
  if c.kind = 'time' then
    perform set_booking_actor('buyer', b.buyer_id);
    update bookings set paid_hours = paid_hours + c.hours where id = b.id;
  end if;
  perform add_booking_event(b.id, 'buyer', b.buyer_id, 'charge_paid', jsonb_strip_nulls(jsonb_build_object(
    'kind', c.kind, 'hours', c.hours, 'title', c.title, 'total', c.total)));
  perform notify_booking(seller_user_id(b.seller_id), 'charge_paid', b.id,
    jsonb_strip_nulls(jsonb_build_object('amount', c.total, 'title', c.title, 'hours', c.hours)));
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------------
-- Complete: hourly jobs are billed for the time worked
-- ---------------------------------------------------------------------------
create or replace function public.complete_booking(p_booking uuid, p_by actor, p_user uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  b bookings;
  v_outcome text;
  v_minutes integer;
  v_billed numeric;
  v_time_paid numeric;
  v_time_billed numeric;
  v_time_service numeric;
  v_unused numeric := 0;
  v_extra_service numeric;
  v_extra_net numeric;
  v_service numeric;
  v_net numeric;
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
  -- More time or an extra waiting for the buyer: the End PIN waits too.
  if p_by in ('seller', 'buyer')
     and exists (select 1 from booking_charges where booking_id = p_booking and status = 'requested') then
    return jsonb_build_object('error', 'charge_open');
  end if;
  update booking_charges set status = 'expired', answered_at = now()
  where booking_id = p_booking and status = 'requested';

  select coalesce(sum(service_amount), 0), coalesce(sum(seller_net), 0)
    into v_extra_service, v_extra_net
  from booking_charges where booking_id = p_booking and kind = 'extra' and status = 'paid';

  if b.price_unit = 'hour' then
    -- Time from the Start PIN to now, rounded to the nearest 30 minutes, at
    -- least the seller's minimum and never more than the buyer paid for.
    -- The timer and the console have no End PIN time: the hours paid stand.
    if p_by in ('seller', 'buyer') and b.started_at is not null then
      v_minutes := floor(extract(epoch from (now() - b.started_at)) / 60);
      v_billed := least(b.paid_hours, greatest(coalesce(b.min_hours, 1), round(v_minutes / 30.0) * 0.5));
    else
      v_billed := b.paid_hours;
    end if;
    v_time_service := round(b.hourly_rate * v_billed, 2);
    v_time_billed := v_time_service + round(v_time_service * booking_fee_rate(b), 2);
    v_time_paid := b.total_charged + coalesce((select sum(total) from booking_charges
                                               where booking_id = p_booking and kind = 'time' and status = 'paid'), 0);
    v_unused := greatest(round(v_time_paid - v_time_billed, 2), 0);
    v_service := v_time_service + v_extra_service;
    v_net := round(v_time_service - round(v_time_service * b.commission_rate, 2), 2) + v_extra_net;
  else
    v_service := b.service_amount + v_extra_service;
    v_net := b.seller_net + v_extra_net;
  end if;

  v_outcome := case p_by when 'seller' then 'done' when 'buyer' then 'confirmed'
                         when 'admin' then 'admin_completed' else 'auto_completed' end;
  perform set_booking_actor(p_by, p_user);
  update bookings set status = 'completed', completed_at = now(), completed_by = p_by,
    started_at = coalesce(started_at, now()), outcome = v_outcome,
    worked_minutes = v_minutes, billed_hours = v_billed,
    final_service_amount = v_service, final_seller_net = v_net, unused_refund = v_unused
  where id = p_booking;

  if v_unused > 0 then
    perform refund_across_payments(p_booking, v_unused, 'unused_time', 'other',
      'Automatic refund for time paid for but not used: ' || trim(to_char(b.paid_hours - v_billed, 'FM990.0'))
      || ' hours.');
  end if;
  update payments set escrow_status = 'released', released_at = now()
  where booking_id = p_booking and status = 'succeeded' and escrow_status = 'held';
  insert into wallet_entries (seller_id, booking_id, type, amount, status, available_at, note)
  values (b.seller_id, p_booking, 'earning', v_net, 'pending', now() + interval '72 hours',
          case v_outcome when 'done' then 'Job completed' when 'confirmed' then 'Job confirmed by the customer'
                         when 'admin_completed' then 'Job marked done by Sewa' else 'Job completed automatically' end);
  update seller_profiles set total_bookings = total_bookings + 1 where id = b.seller_id;
  update services set total_bookings = total_bookings + 1 where id = b.service_id;

  perform notify_booking(b.buyer_id, 'job_completed', p_booking,
    case when v_unused > 0 then jsonb_build_object('refund', v_unused) else '{}'::jsonb end);
  perform notify_booking(seller_user_id(b.seller_id), 'job_completed_seller', p_booking,
    jsonb_build_object('amount', v_net), '/earnings');
  if b.price_unit = 'hour' then
    perform add_booking_event(p_booking, 'system', null, 'billed', jsonb_strip_nulls(jsonb_build_object(
      'minutes', v_minutes, 'hours', v_billed, 'paid_hours', b.paid_hours, 'refund', nullif(v_unused, 0))));
  end if;
  return jsonb_build_object('ok', true, 'outcome', v_outcome, 'billed_hours', v_billed, 'refund', v_unused);
end;
$$;

-- A request nobody answered in 12 hours closes by itself (the timer).
create or replace function public.expire_charges()
returns integer language plpgsql security definer set search_path = public as $$
declare
  r record;
  n integer := 0;
begin
  for r in
    select id, booking_id, kind, total from booking_charges
    where status = 'requested' and requested_at <= now() - interval '12 hours'
    for update skip locked
  loop
    update booking_charges set status = 'expired', answered_at = now() where id = r.id;
    perform add_booking_event(r.booking_id, 'system', null, 'charge_expired',
      jsonb_build_object('kind', r.kind, 'total', r.total));
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- The 10-minute job, now also closing old requests.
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
  perform expire_charges();

  delete from notifications where read_at is not null and created_at < now() - interval '90 days';
  delete from notification_outbox where (sent_at is not null or skipped is not null)
    and created_at < now() - interval '30 days';
  return v_expired;
end;
$$;

-- Urgent during a job: the buyer is told by text as well.
create or replace function public.notification_channels(p_kind text)
returns text[] language sql immutable set search_path = public as $$
  select case
    when p_kind in ('booking_request', 'request_expiring', 'booking_accepted', 'booking_expired',
                    'booking_running_late', 'booking_no_show', 'booking_provider_late',
                    'booking_customer_absent', 'charge_time_requested', 'charge_extra_requested')
      then array['email', 'sms']
    when p_kind in ('seller_arrived')
      then array['sms']
    when p_kind in ('new_message')
      then array['email']
    else array['email']
  end;
$$;

-- ---------------------------------------------------------------------------
-- Only the server and the scheduled job call these
-- ---------------------------------------------------------------------------
do $$
declare
  f text;
begin
  foreach f in array array[
    'public.booking_paid_total(uuid)',
    'public.booking_fee_rate(public.bookings)',
    'public.refund_across_payments(uuid, numeric, text, refund_reason, text)',
    'public.settle_ended_booking(uuid, numeric, text, refund_reason, text, text)',
    'public.admin_cancel_booking(uuid, uuid, numeric, text, boolean)',
    'public.request_charge(uuid, uuid, text, numeric, text, numeric)',
    'public.withdraw_charge(uuid, uuid)',
    'public.decline_charge(uuid, uuid)',
    'public.charge_paid(uuid, numeric, text, text)',
    'public.complete_booking(uuid, actor, uuid)',
    'public.expire_charges()',
    'public.expire_stale_requests()'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end;
$$;
