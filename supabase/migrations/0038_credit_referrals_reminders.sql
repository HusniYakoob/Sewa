-- ============================================================================
-- 0038 Sewa Credit, referrals and Remind Me
--
--   * Sewa Credit: a ledger per person (credit_entries). The balance is the
--     sum of the entries. Credit comes from referrals, from refunds and from
--     the console; it is spent only at checkout and is never paid out as cash.
--   * Checkout: a customer can use their credit on a booking. The booking's
--     payment row still holds the full price, with the credit part in
--     payments.credit_amount, so every refund rule that reads the payment
--     keeps working. The credit is taken when the payment is recorded
--     (apply_booking_payment), in the same transaction, never before.
--   * Refunds go back the way the money came: the credit part of a refund
--     returns to the person's credit at once (refunds.credit_amount), and
--     only the rest waits on the console's Refunds to Send list. A refund
--     that is waiting can be taken as credit now instead.
--   * Referrals: each person has a code. A friend who joins with it and
--     finishes a first paid job (72 hours on, with no refund) earns credit
--     for both. One reward per phone number, never for a job with the
--     person who invited them, and a yearly limit per person.
--   * Remind Me: after a finished job the customer can ask to be reminded
--     to book again; the console sets a suggested interval per category or
--     service type. A daily job sends the reminders that are due.
-- Safe to run more than once.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Credit ledger
-- ---------------------------------------------------------------------------
create table if not exists public.credit_entries (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  amount      numeric(12,2) not null check (amount <> 0),
  kind        text not null check (kind in ('referral', 'refund', 'spend', 'admin')),
  booking_id  uuid references public.bookings(id) on delete set null,
  refund_id   uuid references public.refunds(id) on delete set null,
  referral_id uuid,
  note        text check (note is null or length(note) <= 300),
  created_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  -- Spending takes credit away; referrals and refunds only add it; the
  -- console can do either.
  constraint credit_entries_sign check (
    case kind when 'spend' then amount < 0 when 'admin' then true else amount > 0 end)
);
create index if not exists idx_credit_user on public.credit_entries(user_id, created_at desc);
-- A booking takes credit once.
create unique index if not exists uniq_credit_spend_booking on public.credit_entries(booking_id)
  where kind = 'spend';
alter table public.credit_entries enable row level security;
drop policy if exists "own credit readable" on public.credit_entries;
create policy "own credit readable" on public.credit_entries
  for select using (user_id = auth.uid() or public.is_admin());
revoke all on public.credit_entries from anon, authenticated;
grant select on public.credit_entries to authenticated;

create or replace function public.credit_balance_of(p_user uuid)
returns numeric language sql stable security definer set search_path = public as $$
  select coalesce(sum(amount), 0)::numeric(12,2) from credit_entries where user_id = p_user;
$$;

-- One person's credit changes one at a time (spending, rewards, the console).
create or replace function public.lock_credit(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('sewa_credit:' || p_user::text, 0));
end;
$$;

-- The caller's balance.
create or replace function public.my_credit()
returns numeric language sql stable security definer set search_path = public as $$
  select case when auth.uid() is null then 0 else credit_balance_of(auth.uid()) end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Credit on bookings and payments
-- ---------------------------------------------------------------------------
alter table public.bookings add column if not exists credit_used numeric(12,2) not null default 0;
alter table public.bookings drop constraint if exists bookings_credit_used_check;
alter table public.bookings add constraint bookings_credit_used_check
  check (credit_used >= 0 and credit_used <= total_charged);

alter table public.payments add column if not exists credit_amount numeric(12,2) not null default 0;
alter table public.payments drop constraint if exists payments_credit_amount_check;
alter table public.payments add constraint payments_credit_amount_check
  check (credit_amount >= 0 and credit_amount <= amount);

-- The customer turns credit on or off for a booking they have not paid yet.
-- Nothing is taken here: the credit is taken when the payment is recorded.
create or replace function public.booking_set_credit(p_booking uuid, p_use boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  b bookings%rowtype;
  v_balance numeric;
  v_use numeric := 0;
begin
  select * into b from bookings where id = p_booking for update;
  if b.id is null or b.buyer_id is distinct from auth.uid() then
    return jsonb_build_object('error', 'not_found');
  end if;
  if b.status <> 'pending' or b.paid_at is not null then
    return jsonb_build_object('error', 'not_open');
  end if;
  v_balance := credit_balance_of(b.buyer_id);
  if p_use then
    v_use := least(greatest(v_balance, 0), b.total_charged);
  end if;
  update bookings set credit_used = v_use where id = b.id;
  return jsonb_build_object('ok', true, 'credit_used', v_use, 'to_pay', b.total_charged - v_use,
                            'balance', v_balance);
end;
$$;

-- Record a booking's payment: p_cash came by card (0 when credit covers it
-- all). The credit is the rest of the price. Run by our server only, from
-- the PayHere message or from Pay With Sewa Credit. If the credit is no
-- longer there (spent on another booking meanwhile), the card part is
-- recorded and refunded in full, and the booking closes.
create or replace function public.apply_booking_payment(
  p_booking uuid, p_cash numeric, p_payhere_id text, p_method text
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  b bookings%rowtype;
  v_cash numeric := round(coalesce(p_cash, -1), 2);
  v_credit numeric;
  v_pay uuid;
begin
  select * into b from bookings where id = p_booking for update;
  if b.id is null then
    return jsonb_build_object('error', 'not_found');
  end if;
  if b.paid_at is not null or exists (
    select 1 from payments where booking_id = b.id and charge_id is null and status = 'succeeded') then
    return jsonb_build_object('ok', true, 'already', true);
  end if;
  if v_cash < 0 or v_cash > b.total_charged then
    return jsonb_build_object('error', 'amount_mismatch');
  end if;
  v_credit := b.total_charged - v_cash;

  if v_credit > 0 then
    perform lock_credit(b.buyer_id);
    if credit_balance_of(b.buyer_id) < v_credit then
      -- Nothing was paid (Pay With Sewa Credit from a stale page): leave the
      -- booking open and clear the choice, so the customer can pay again.
      if v_cash = 0 then
        update bookings set credit_used = 0 where id = b.id;
        return jsonb_build_object('error', 'credit_short', 'unpaid', true);
      end if;
      if v_cash > 0 then
        insert into payments (booking_id, buyer_id, seller_id, amount, credit_amount, currency, status,
                              escrow_status, payhere_order_id, payhere_payment_id, payment_method)
        values (b.id, b.buyer_id, b.seller_id, v_cash, 0, 'LKR', 'succeeded', 'refunded',
                b.id::text, p_payhere_id, p_method)
        returning id into v_pay;
        insert into refunds (payment_id, booking_id, requester_id, amount, reason, explanation,
                             status, refund_method, kind, approved_at)
        values (v_pay, b.id, b.buyer_id, v_cash, 'other',
                'Automatic full refund: the Sewa Credit for this booking was no longer there.',
                'approved', 'original', 'late_payment', now())
        on conflict do nothing;
      end if;
      update bookings
      set status = 'cancelled', cancelled_at = now(), cancelled_by = 'system',
          cancel_reason = 'The Sewa Credit for this booking was no longer there.',
          cancellation_fee = 0, outcome = 'withdrawn', paid_at = now(), credit_used = 0
      where id = b.id and status = 'pending';
      return jsonb_build_object('error', 'credit_short', 'payment_id', v_pay, 'refund', v_cash);
    end if;
    insert into credit_entries (user_id, amount, kind, booking_id)
    values (b.buyer_id, -v_credit, 'spend', b.id);
  end if;

  update bookings set credit_used = v_credit where id = b.id;
  insert into payments (booking_id, buyer_id, seller_id, amount, credit_amount, currency, status,
                        escrow_status, payhere_order_id, payhere_payment_id, payment_method)
  values (b.id, b.buyer_id, b.seller_id, b.total_charged, v_credit, 'LKR', 'succeeded', 'held',
          b.id::text, p_payhere_id,
          coalesce(p_method, case when v_cash = 0 then 'sewa_credit' end))
  returning id into v_pay;
  return jsonb_build_object('ok', true, 'payment_id', v_pay, 'credit', v_credit, 'cash', v_cash);
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Refunds return credit the way it was paid
-- ---------------------------------------------------------------------------
-- credit_amount: the part of the refund returned as Sewa Credit.
-- credit_from_card: of that, the part that was paid by card and taken as
-- credit by choice (so the card part of later refunds stays right).
alter table public.refunds add column if not exists credit_amount numeric(12,2) not null default 0;
alter table public.refunds add column if not exists credit_from_card numeric(12,2) not null default 0;
alter table public.refunds drop constraint if exists refunds_credit_amount_check;
alter table public.refunds add constraint refunds_credit_amount_check
  check (credit_amount >= 0 and credit_from_card >= 0 and credit_from_card <= credit_amount
         and credit_amount <= amount);

-- When a refund is approved, split it in proportion to how the payment was
-- made. The last refund on a payment takes whatever credit is left, so the
-- parts always add up. A refund that is all credit is finished at once.
create or replace function public.trg_refund_credit_split()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  p record;
  v_credit_back numeric;
  v_card_used numeric;
  v_credit_left numeric;
  v_card_left numeric;
  v_part numeric;
begin
  if new.status <> 'approved' or (tg_op = 'UPDATE' and old.status = 'approved') then
    return new;
  end if;
  select amount, credit_amount into p from payments where id = new.payment_id;
  if p.credit_amount is null or p.credit_amount <= 0 then
    return new;
  end if;
  select coalesce(sum(credit_amount - credit_from_card), 0),
         coalesce(sum(amount - credit_amount + credit_from_card), 0)
  into v_credit_back, v_card_used
  from refunds
  where payment_id = new.payment_id and id <> new.id
    and status in ('approved', 'processing', 'completed');
  v_credit_left := greatest(p.credit_amount - v_credit_back, 0);
  v_card_left := greatest((p.amount - p.credit_amount) - v_card_used, 0);
  v_part := least(v_credit_left,
                  greatest(round(new.amount * p.credit_amount / p.amount, 2), new.amount - v_card_left));
  v_part := greatest(0, least(v_part, new.amount));
  new.credit_amount := v_part;
  new.credit_from_card := 0;
  if new.amount - v_part <= 0 then
    new.status := 'completed';
    new.refund_method := 'credit';
    new.processed_at := now();
    new.sent_at := now();
    new.sent_reference := 'Sewa Credit';
  end if;
  return new;
end;
$$;
drop trigger if exists refund_credit_split on public.refunds;
create trigger refund_credit_split before insert or update of status on public.refunds
  for each row execute function public.trg_refund_credit_split();

-- After a refund changes, add whatever credit it now returns that is not in
-- the ledger yet, and tell the customer. The refund row is locked while this
-- runs, so the same credit is never added twice.
create or replace function public.trg_refund_credit_entry()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_have numeric;
  v_delta numeric;
  v_refunded numeric;
  v_pay_amount numeric;
begin
  if new.credit_amount > 0 and new.status in ('approved', 'processing', 'completed') then
    select coalesce(sum(amount), 0) into v_have from credit_entries
    where refund_id = new.id and kind = 'refund';
    v_delta := new.credit_amount - v_have;
    if v_delta > 0 then
      perform lock_credit(new.requester_id);
      insert into credit_entries (user_id, amount, kind, booking_id, refund_id)
      values (new.requester_id, v_delta, 'refund', new.booking_id, new.id);
      perform queue_notification(new.requester_id, 'refund_credit',
        coalesce(booking_notice_data(new.booking_id), '{}'::jsonb) || jsonb_build_object('amount', v_delta), '/credit');
    end if;
  end if;
  -- A refund finished as credit marks its payment as refunded, as sending
  -- one by card does in the console.
  if new.status = 'completed' and (tg_op = 'INSERT' or old.status <> 'completed')
     and new.refund_method = 'credit' then
    select amount into v_pay_amount from payments where id = new.payment_id;
    select coalesce(sum(amount), 0) into v_refunded from refunds
    where payment_id = new.payment_id and status = 'completed';
    update payments
    set status = case when v_refunded >= v_pay_amount then 'refunded'::payment_status
                      else 'partially_refunded'::payment_status end,
        escrow_status = 'refunded'
    where id = new.payment_id;
  end if;
  return new;
end;
$$;
drop trigger if exists refund_credit_entry on public.refunds;
create trigger refund_credit_entry after insert or update on public.refunds
  for each row execute function public.trg_refund_credit_entry();

-- ---------------------------------------------------------------------------
-- 4. Take a waiting refund as credit now
-- ---------------------------------------------------------------------------
create or replace function public.take_refund_as_credit(p_refund uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r refunds%rowtype;
  v_card numeric;
begin
  select * into r from refunds where id = p_refund for update;
  if r.id is null or r.requester_id is distinct from auth.uid() then
    return jsonb_build_object('error', 'not_found');
  end if;
  v_card := r.amount - r.credit_amount;
  if r.status <> 'approved' or v_card <= 0 then
    return jsonb_build_object('error', 'not_waiting');
  end if;
  update refunds
  set credit_amount = amount,
      credit_from_card = credit_from_card + v_card,
      refund_method = 'credit',
      status = 'completed',
      processed_at = now(),
      sent_at = now(),
      sent_reference = 'Sewa Credit'
  where id = r.id;
  return jsonb_build_object('ok', true, 'amount', v_card);
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Console: add or take away credit, with a reason
-- ---------------------------------------------------------------------------
create or replace function public.admin_adjust_credit(
  p_user uuid, p_amount numeric, p_note text, p_admin uuid
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_amount numeric := round(coalesce(p_amount, 0), 2);
  v_balance numeric;
begin
  if v_amount = 0 or abs(v_amount) > 100000 then
    return jsonb_build_object('error', 'bad_amount');
  end if;
  if coalesce(length(trim(p_note)), 0) < 3 then
    return jsonb_build_object('error', 'note_required');
  end if;
  if not exists (select 1 from profiles where id = p_user) then
    return jsonb_build_object('error', 'not_found');
  end if;
  perform lock_credit(p_user);
  v_balance := credit_balance_of(p_user);
  if v_balance + v_amount < 0 then
    return jsonb_build_object('error', 'not_enough', 'balance', v_balance);
  end if;
  insert into credit_entries (user_id, amount, kind, note, created_by)
  values (p_user, v_amount, 'admin', left(trim(p_note), 300), p_admin);
  if v_amount > 0 then
    perform queue_notification(p_user, 'credit_added', jsonb_build_object('amount', v_amount), '/credit');
  end if;
  return jsonb_build_object('ok', true, 'balance', v_balance + v_amount);
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Referrals
-- ---------------------------------------------------------------------------
-- The amounts and limits, set in the console. The amounts here are only a
-- starting point for the owner to change.
create table if not exists public.referral_rules (
  id              smallint primary key default 1 check (id = 1),
  enabled         boolean not null default true,
  referrer_amount numeric(12,2) not null default 500 check (referrer_amount >= 0 and referrer_amount <= 10000),
  friend_amount   numeric(12,2) not null default 500 check (friend_amount >= 0 and friend_amount <= 10000),
  -- The friend's first job must be at least this much, paid by card.
  min_cash        numeric(12,2) not null default 2000 check (min_cash >= 0),
  -- Rewards one person can earn in 12 months.
  yearly_cap      integer not null default 10 check (yearly_cap between 0 and 100),
  -- Days the friend has to finish a first job after joining.
  window_days     integer not null default 90 check (window_days between 7 and 365),
  updated_at      timestamptz not null default now(),
  updated_by      uuid references public.profiles(id) on delete set null
);
insert into public.referral_rules (id) values (1) on conflict (id) do nothing;
alter table public.referral_rules enable row level security;
drop policy if exists "referral rules readable" on public.referral_rules;
create policy "referral rules readable" on public.referral_rules for select using (true);
revoke insert, update, delete on public.referral_rules from anon, authenticated;

create table if not exists public.referral_codes (
  user_id    uuid primary key references public.profiles(id) on delete cascade,
  code       text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  created_at timestamptz not null default now()
);
alter table public.referral_codes enable row level security;
drop policy if exists "own code readable" on public.referral_codes;
create policy "own code readable" on public.referral_codes
  for select using (user_id = auth.uid() or public.is_admin());
revoke all on public.referral_codes from anon, authenticated;
grant select on public.referral_codes to authenticated;

create table if not exists public.referrals (
  id                uuid primary key default gen_random_uuid(),
  referrer_id       uuid references public.profiles(id) on delete set null,
  friend_id         uuid unique references public.profiles(id) on delete set null,
  code              text not null,
  status            text not null default 'waiting'
                    check (status in ('waiting', 'rewarded', 'blocked', 'expired')),
  -- Why it did not pay out, for the console: small_job, own_job, no_phone,
  -- same_phone, phone_used, banned, cap, console.
  blocked_reason    text check (blocked_reason is null or length(blocked_reason) <= 300),
  booking_id        uuid references public.bookings(id) on delete set null,
  friend_phone_hash text check (friend_phone_hash is null or friend_phone_hash ~ '^[0-9a-f]{64}$'),
  referrer_amount   numeric(12,2),
  friend_amount     numeric(12,2),
  created_at        timestamptz not null default now(),
  expires_at        timestamptz not null,
  decided_at        timestamptz,
  decided_by        uuid references public.profiles(id) on delete set null
);
create index if not exists idx_referrals_referrer on public.referrals(referrer_id, created_at desc);
create index if not exists idx_referrals_waiting on public.referrals(status) where status = 'waiting';
-- One reward per phone number, ever.
create unique index if not exists uniq_referral_phone on public.referrals(friend_phone_hash)
  where status = 'rewarded';
alter table public.referrals enable row level security;
drop policy if exists "admin reads referrals" on public.referrals;
create policy "admin reads referrals" on public.referrals for select using (public.is_admin());
revoke all on public.referrals from anon, authenticated;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'credit_entries_referral_fk') then
    alter table public.credit_entries add constraint credit_entries_referral_fk
      foreign key (referral_id) references public.referrals(id) on delete set null;
  end if;
end;
$$;
create unique index if not exists uniq_credit_referral on public.credit_entries(referral_id, user_id)
  where kind = 'referral';

-- The caller's code, made the first time they ask.
create or replace function public.my_referral_code()
returns text language plpgsql security definer set search_path = public as $$
declare
  v_code text;
  i integer;
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if auth.uid() is null then
    return null;
  end if;
  select code into v_code from referral_codes where user_id = auth.uid();
  if v_code is not null then
    return v_code;
  end if;
  for attempt in 1..20 loop
    v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * 32)::int, 1);
    end loop;
    begin
      insert into referral_codes (user_id, code) values (auth.uid(), v_code);
      return v_code;
    exception when unique_violation then
      select code into v_code from referral_codes where user_id = auth.uid();
      if v_code is not null then
        return v_code;
      end if;
    end;
  end loop;
  return null;
end;
$$;

-- A new customer joins with a friend's code: within 30 days of joining and
-- before their first paid booking.
create or replace function public.claim_referral(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_referrer uuid;
  v_rules referral_rules%rowtype;
  me profiles%rowtype;
begin
  if v_user is null then
    return jsonb_build_object('error', 'not_signed_in');
  end if;
  select * into v_rules from referral_rules where id = 1;
  if not coalesce(v_rules.enabled, false) then
    return jsonb_build_object('error', 'off');
  end if;
  if v_code !~ '^[A-HJ-NP-Z2-9]{6}$' then
    return jsonb_build_object('error', 'bad_code');
  end if;
  select user_id into v_referrer from referral_codes where code = v_code;
  if v_referrer is null then
    return jsonb_build_object('error', 'bad_code');
  end if;
  if v_referrer = v_user then
    return jsonb_build_object('error', 'own_code');
  end if;
  if exists (select 1 from referrals where friend_id = v_user) then
    return jsonb_build_object('error', 'already');
  end if;
  select * into me from profiles where id = v_user;
  if me.created_at < now() - interval '30 days'
     or exists (select 1 from bookings where buyer_id = v_user and paid_at is not null) then
    return jsonb_build_object('error', 'too_late');
  end if;
  insert into referrals (referrer_id, friend_id, code, expires_at)
  values (v_referrer, v_user, v_code, now() + make_interval(days => v_rules.window_days))
  on conflict (friend_id) do nothing;
  return jsonb_build_object('ok', true);
end;
$$;

-- What the caller sees about the people they invited: first names only.
create or replace function public.my_referrals()
returns table (id uuid, friend_name text, status text, created_at timestamptz,
               decided_at timestamptz, amount numeric)
language sql stable security definer set search_path = public as $$
  select r.id, split_part(coalesce(p.full_name, ''), ' ', 1),
         case when r.status = 'blocked' then 'not_eligible' else r.status end,
         r.created_at, r.decided_at, r.referrer_amount
  from referrals r left join profiles p on p.id = r.friend_id
  where r.referrer_id = auth.uid()
  order by r.created_at desc
  limit 50;
$$;

-- Whether the caller joined with a code, and how it stands.
create or replace function public.my_invite()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('status', case when r.status = 'blocked' then 'not_eligible' else r.status end,
                            'expires_at', r.expires_at, 'amount', r.friend_amount,
                            'referrer', split_part(coalesce(p.full_name, ''), ' ', 1))
  from referrals r left join profiles p on p.id = r.referrer_id
  where r.friend_id = auth.uid();
$$;

create or replace function public.phone_hash(p_phone text)
returns text language sql immutable set search_path = public as $$
  select case when coalesce(regexp_replace(p_phone, '\D', '', 'g'), '') = '' then null
              else encode(sha256(convert_to(right(regexp_replace(p_phone, '\D', '', 'g'), 9), 'UTF8')), 'hex') end;
$$;

-- Pay out the referrals whose friend has finished a first paid job, 72
-- hours on and with no refund. Hourly, from cron.
create or replace function public.process_referrals()
returns integer language plpgsql security definer set search_path = public as $$
declare
  r record;
  v_rules referral_rules%rowtype;
  v_job record;
  v_friend profiles%rowtype;
  v_referrer profiles%rowtype;
  v_hash text;
  v_reason text;
  v_paid integer := 0;
begin
  select * into v_rules from referral_rules where id = 1;
  update referrals set status = 'expired', decided_at = now()
  where status = 'waiting' and expires_at < now();

  for r in select * from referrals where status = 'waiting' order by created_at for update skip locked loop
    select b.id, sp.user_id as seller_user, (p.amount - p.credit_amount) as cash
    into v_job
    from bookings b
    join payments p on p.booking_id = b.id and p.charge_id is null and p.status = 'succeeded'
    join seller_profiles sp on sp.id = b.seller_id
    where b.buyer_id = r.friend_id and b.status = 'completed'
      and b.completed_at <= now() - interval '72 hours'
      and not exists (select 1 from refunds rf where rf.booking_id = b.id and rf.status <> 'rejected')
    order by b.completed_at
    limit 1;
    if v_job.id is null then
      continue;
    end if;

    select * into v_friend from profiles where id = r.friend_id;
    select * into v_referrer from profiles where id = r.referrer_id;
    v_hash := phone_hash(v_friend.phone);
    v_reason := case
      when v_referrer.id is null or v_friend.id is null then 'banned'
      when v_friend.banned_at is not null or v_referrer.banned_at is not null then 'banned'
      when v_job.seller_user = r.referrer_id then 'own_job'
      when v_job.cash < v_rules.min_cash then 'small_job'
      when v_hash is null or not coalesce(v_friend.phone_verified, false) then 'no_phone'
      when v_hash = phone_hash(v_referrer.phone) then 'same_phone'
      when exists (select 1 from referrals x where x.friend_phone_hash = v_hash and x.status = 'rewarded') then 'phone_used'
      when (select count(*) from referrals x where x.referrer_id = r.referrer_id and x.status = 'rewarded'
            and x.decided_at > now() - interval '365 days') >= v_rules.yearly_cap then 'cap'
      else null end;

    if v_reason is not null then
      update referrals set status = 'blocked', blocked_reason = v_reason, booking_id = v_job.id,
                           friend_phone_hash = v_hash, decided_at = now()
      where id = r.id;
      continue;
    end if;

    update referrals
    set status = 'rewarded', booking_id = v_job.id, friend_phone_hash = v_hash, decided_at = now(),
        referrer_amount = v_rules.referrer_amount, friend_amount = v_rules.friend_amount
    where id = r.id;
    if v_rules.referrer_amount > 0 then
      perform lock_credit(r.referrer_id);
      insert into credit_entries (user_id, amount, kind, referral_id, note)
      values (r.referrer_id, v_rules.referrer_amount, 'referral', r.id, 'Friend joined')
      on conflict do nothing;
      perform queue_notification(r.referrer_id, 'referral_rewarded',
        jsonb_build_object('amount', v_rules.referrer_amount,
                           'name', split_part(coalesce(v_friend.full_name, ''), ' ', 1)), '/credit');
    end if;
    if v_rules.friend_amount > 0 then
      perform lock_credit(r.friend_id);
      insert into credit_entries (user_id, amount, kind, referral_id, note)
      values (r.friend_id, v_rules.friend_amount, 'referral', r.id, 'Joined with a code')
      on conflict do nothing;
      perform queue_notification(r.friend_id, 'referral_welcome',
        jsonb_build_object('amount', v_rules.friend_amount,
                           'name', split_part(coalesce(v_referrer.full_name, ''), ' ', 1)), '/credit');
    end if;
    v_paid := v_paid + 1;
  end loop;
  return v_paid;
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Remind Me
-- ---------------------------------------------------------------------------
alter table public.categories add column if not exists remind_months smallint;
alter table public.subcategories add column if not exists remind_months smallint;
alter table public.categories drop constraint if exists categories_remind_months_check;
alter table public.categories add constraint categories_remind_months_check
  check (remind_months is null or remind_months between 1 and 24);
alter table public.subcategories drop constraint if exists subcategories_remind_months_check;
alter table public.subcategories add constraint subcategories_remind_months_check
  check (remind_months is null or remind_months between 1 and 24);

-- The suggestions in the plan; the owner changes them in the console.
update public.subcategories set remind_months = 6
where remind_months is null and lower(name) = 'ac servicing';
update public.subcategories set remind_months = 3
where remind_months is null and lower(name) = 'deep home cleaning';
update public.categories set remind_months = 3
where remind_months is null and lower(name) = 'pest control';
update public.categories set remind_months = 1
where remind_months is null and lower(name) = 'gardening';

create table if not exists public.reminders (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  booking_id uuid not null unique references public.bookings(id) on delete cascade,
  service_id uuid references public.services(id) on delete set null,
  months     smallint not null check (months in (1, 2, 3, 6, 12)),
  remind_on  date not null,
  status     text not null default 'waiting' check (status in ('waiting', 'sent', 'cancelled')),
  sent_at    timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_reminders_user on public.reminders(user_id, remind_on);
create index if not exists idx_reminders_due on public.reminders(remind_on) where status = 'waiting';
alter table public.reminders enable row level security;
drop policy if exists "own reminders readable" on public.reminders;
create policy "own reminders readable" on public.reminders
  for select using (user_id = auth.uid() or public.is_admin());
revoke all on public.reminders from anon, authenticated;
grant select on public.reminders to authenticated;

-- Set or change a reminder on a finished job of the caller's.
create or replace function public.set_reminder(p_booking uuid, p_months integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  b bookings%rowtype;
  v_from date;
  v_on date;
begin
  if p_months is null or p_months not in (1, 2, 3, 6, 12) then
    return jsonb_build_object('error', 'bad_months');
  end if;
  select * into b from bookings where id = p_booking;
  if b.id is null or b.buyer_id is distinct from auth.uid() then
    return jsonb_build_object('error', 'not_found');
  end if;
  if b.status <> 'completed' then
    return jsonb_build_object('error', 'not_done');
  end if;
  v_from := (coalesce(b.completed_at, now()) at time zone 'Asia/Colombo')::date;
  v_on := greatest((v_from + make_interval(months => p_months))::date,
                   (now() at time zone 'Asia/Colombo')::date + 1);
  insert into reminders (user_id, booking_id, service_id, months, remind_on)
  values (b.buyer_id, b.id, b.service_id, p_months, v_on)
  on conflict (booking_id) do update
    set months = excluded.months, remind_on = excluded.remind_on, status = 'waiting',
        sent_at = null, updated_at = now();
  return jsonb_build_object('ok', true, 'remind_on', v_on);
end;
$$;

create or replace function public.cancel_reminder(p_booking uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  update reminders set status = 'cancelled', updated_at = now()
  where booking_id = p_booking and user_id = auth.uid() and status = 'waiting';
  if not found then
    return jsonb_build_object('error', 'not_found');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- Send the reminders due today (Sri Lanka time). Daily, from cron.
create or replace function public.send_due_reminders()
returns integer language plpgsql security definer set search_path = public as $$
declare
  r record;
  n integer := 0;
begin
  for r in
    select rm.id, rm.user_id, rm.booking_id
    from reminders rm
    where rm.status = 'waiting' and rm.remind_on <= (now() at time zone 'Asia/Colombo')::date
    order by rm.remind_on
    limit 500
    for update skip locked
  loop
    update reminders set status = 'sent', sent_at = now(), updated_at = now() where id = r.id;
    perform queue_notification(r.user_id, 'remind_me', coalesce(booking_notice_data(r.booking_id), '{}'::jsonb),
                             '/reminders/' || r.id);
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Money: cash and credit kept apart
-- ---------------------------------------------------------------------------
create or replace function public.money_summary()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    -- Money that came in by card (the credit part of a booking is not cash).
    'collected_bookings', (select coalesce(sum(amount - credit_amount), 0) from payments
                           where status in ('succeeded', 'refunded', 'partially_refunded')),
    'collected_plans',    (select coalesce(sum(amount), 0) from plan_purchases where status = 'succeeded'),
    'collected_boosts',   (select coalesce(sum(amount), 0) from boosts where paid_at is not null),
    'refunds_sent',       (select coalesce(sum(amount - credit_amount), 0) from refunds where status = 'completed'),
    'refunds_to_send',    (select coalesce(sum(amount - credit_amount), 0) from refunds
                           where status in ('approved', 'processing')),
    'refunds_to_send_count', (select count(*) from refunds
                              where status in ('approved', 'processing') and amount - credit_amount > 0),
    'disputes_open',      (select coalesce(sum(amount), 0) from refunds where status = 'pending'),
    'disputes_open_count', (select count(*) from refunds where status = 'pending'),
    'payouts_paid',       (select coalesce(sum(amount), 0) from payouts where status = 'completed'),
    'payouts_in_run',     (select coalesce(sum(amount), 0) from payouts where status in ('pending', 'approved', 'processing')),
    'seller_earnings',    (select coalesce(sum(amount), 0) from wallet_entries where type = 'earning'),
    'seller_clawbacks',   (select coalesce(sum(amount), 0) from wallet_entries where type = 'refund_clawback'),
    'seller_held',        (select coalesce(sum(held), 0) from seller_balances()),
    'seller_available',   (select coalesce(sum(available), 0) from seller_balances()),
    'held_for_upcoming',  (select coalesce(sum(total_charged - credit_used), 0) from bookings
                           where paid_at is not null and status in ('pending', 'accepted', 'arrived', 'in_progress')),
    'upcoming_count',     (select count(*) from bookings
                           where paid_at is not null and status in ('pending', 'accepted', 'arrived', 'in_progress')),
    'profit_moved',       (select coalesce(sum(amount), 0) from profit_transfers),
    -- Sewa Credit: what people hold (Sewa owes it as bookings, never cash).
    'credit_held',        (select coalesce(sum(amount), 0) from credit_entries),
    'credit_people',      (select count(*) from (select user_id from credit_entries group by user_id
                                                 having sum(amount) > 0) x),
    'credit_from_referrals', (select coalesce(sum(amount), 0) from credit_entries where kind = 'referral'),
    'credit_from_refunds', (select coalesce(sum(amount), 0) from credit_entries where kind = 'refund'),
    'credit_from_console', (select coalesce(sum(amount), 0) from credit_entries where kind = 'admin'),
    'credit_spent',       (select coalesce(-sum(amount), 0) from credit_entries where kind = 'spend')
  );
$$;

create or replace function public.monthly_statement(p_month date)
returns table (happened_at timestamptz, kind text, reference text, description text, amount numeric)
language sql stable security definer set search_path = public as $$
  with bounds as (
    select (date_trunc('month', p_month)::timestamp at time zone 'Asia/Colombo') as s,
           ((date_trunc('month', p_month) + interval '1 month')::timestamp at time zone 'Asia/Colombo') as e
  )
  select p.created_at, 'Payment received', coalesce(p.payhere_payment_id, p.id::text),
         'Booking ' || left(p.booking_id::text, 8), p.amount - p.credit_amount
  from payments p, bounds where p.created_at >= bounds.s and p.created_at < bounds.e
    and p.status in ('succeeded', 'refunded', 'partially_refunded') and p.amount - p.credit_amount > 0
  union all
  select pp.processed_at, 'Plan purchase', coalesce(pp.payhere_payment_id, pp.id::text), 'Seller plan', pp.amount
  from plan_purchases pp, bounds where pp.status = 'succeeded' and pp.processed_at >= bounds.s and pp.processed_at < bounds.e
  union all
  select b.paid_at, 'Boost purchase', coalesce(b.payhere_payment_id, b.id::text), 'Boosted listing', b.amount
  from boosts b, bounds where b.paid_at >= bounds.s and b.paid_at < bounds.e
  union all
  select r.sent_at, 'Refund sent', coalesce(r.sent_reference, r.id::text),
         'Booking ' || left(r.booking_id::text, 8) || ' (' || r.kind || ')', -(r.amount - r.credit_amount)
  from refunds r, bounds where r.status = 'completed' and r.sent_at >= bounds.s and r.sent_at < bounds.e
    and r.amount - r.credit_amount > 0
  union all
  select py.processed_at, 'Seller payout', coalesce(py.bank_reference, py.id::text), 'Payout', -py.amount
  from payouts py, bounds where py.status = 'completed' and py.processed_at >= bounds.s and py.processed_at < bounds.e
  union all
  select t.created_at, 'Profit moved', coalesce(t.bank_reference, t.id::text), coalesce(t.note, 'Profit transfer'), -t.amount
  from profit_transfers t, bounds where t.created_at >= bounds.s and t.created_at < bounds.e
  order by 1;
$$;

-- The nightly check also looks at credit.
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

  -- 7. Someone holds less than no credit (should never happen).
  select count(*) into n from (select user_id from credit_entries group by user_id having sum(amount) < 0) x;
  if n > 0 then v_problems := v_problems || jsonb_build_object('check', 'credit_below_zero', 'count', n); v_total := v_total + n; end if;

  -- 8. Credit on a payment that does not match what the booking took, or
  --    credit returned by refunds that is not in the ledger.
  select count(*) into n from payments py
  left join credit_entries ce on ce.booking_id = py.booking_id and ce.kind = 'spend'
  where py.charge_id is null and py.credit_amount > 0 and coalesce(-ce.amount, 0) <> py.credit_amount;
  select n + count(*) into n from refunds rf
  where rf.credit_amount > 0 and rf.status in ('approved', 'processing', 'completed')
    and rf.credit_amount <> coalesce((select sum(amount) from credit_entries
                                      where refund_id = rf.id and kind = 'refund'), 0);
  if n > 0 then v_problems := v_problems || jsonb_build_object('check', 'credit_mismatch', 'count', n); v_total := v_total + n; end if;

  insert into money_checks (problems) values (v_problems);
  delete from money_checks where ran_at < now() - interval '180 days';
  if v_total > 0 then
    perform notify_admins('admin_money_check', jsonb_build_object('count', v_total), '/admin/money');
  end if;
  return v_problems;
end;
$$;

-- ---------------------------------------------------------------------------
-- 9. Who may call what, and the schedules
-- ---------------------------------------------------------------------------
revoke execute on function public.credit_balance_of(uuid) from public, anon, authenticated;
revoke execute on function public.lock_credit(uuid) from public, anon, authenticated;
revoke execute on function public.apply_booking_payment(uuid, numeric, text, text) from public, anon, authenticated;
revoke execute on function public.trg_refund_credit_split() from public, anon, authenticated;
revoke execute on function public.trg_refund_credit_entry() from public, anon, authenticated;
revoke execute on function public.admin_adjust_credit(uuid, numeric, text, uuid) from public, anon, authenticated;
revoke execute on function public.process_referrals() from public, anon, authenticated;
revoke execute on function public.send_due_reminders() from public, anon, authenticated;
revoke execute on function public.phone_hash(text) from public, anon, authenticated;
revoke execute on function public.money_summary() from public, anon, authenticated;
revoke execute on function public.monthly_statement(date) from public, anon, authenticated;
revoke execute on function public.run_money_check() from public, anon, authenticated;

revoke execute on function public.my_credit() from public, anon;
revoke execute on function public.booking_set_credit(uuid, boolean) from public, anon;
revoke execute on function public.take_refund_as_credit(uuid) from public, anon;
revoke execute on function public.my_referral_code() from public, anon;
revoke execute on function public.claim_referral(text) from public, anon;
revoke execute on function public.my_referrals() from public, anon;
revoke execute on function public.my_invite() from public, anon;
revoke execute on function public.set_reminder(uuid, integer) from public, anon;
revoke execute on function public.cancel_reminder(uuid) from public, anon;
grant execute on function public.my_credit() to authenticated;
grant execute on function public.booking_set_credit(uuid, boolean) to authenticated;
grant execute on function public.take_refund_as_credit(uuid) to authenticated;
grant execute on function public.my_referral_code() to authenticated;
grant execute on function public.claim_referral(text) to authenticated;
grant execute on function public.my_referrals() to authenticated;
grant execute on function public.my_invite() to authenticated;
grant execute on function public.set_reminder(uuid, integer) to authenticated;
grant execute on function public.cancel_reminder(uuid) to authenticated;

grant execute on function public.credit_balance_of(uuid) to service_role;
grant execute on function public.apply_booking_payment(uuid, numeric, text, text) to service_role;
grant execute on function public.admin_adjust_credit(uuid, numeric, text, uuid) to service_role;
grant execute on function public.process_referrals() to service_role;
grant execute on function public.send_due_reminders() to service_role;
grant execute on function public.money_summary() to service_role;
grant execute on function public.monthly_statement(date) to service_role;
grant execute on function public.run_money_check() to service_role;
grant select on public.referral_rules to anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname in ('sewa-referrals', 'sewa-reminders');
    perform cron.schedule('sewa-referrals', '17 * * * *', 'select public.process_referrals()');
    -- 03:30 UTC is 9:00 AM in Sri Lanka.
    perform cron.schedule('sewa-reminders', '30 3 * * *', 'select public.send_due_reminders()');
  end if;
end;
$$;
