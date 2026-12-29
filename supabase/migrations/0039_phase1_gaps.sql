-- ============================================================================
-- 0039: the Phase 1 gaps
--
--   * Seller setup steps. An ad goes live only once its seller has a profile
--     photo, a verified phone, a verified NIC and bank details. An approved
--     ad that is waiting for a step goes live by itself the moment the last
--     step is done, and the seller is told. Ads live today stay live.
--   * Bank and branch codes from the Central Bank lists, kept with the bank
--     details and copied into each payout for the bank file.
--   * Chargebacks. A card holder's bank taking a payment back opens a case:
--     the seller's earning for that job is held until the console settles it
--     (won, lost and covered by Sewa, or lost and taken back from the seller).
--   * Where the Start and End PINs were entered, when the seller shares it.
--   * A map pin on saved addresses and on bookings.
--
-- Safe to run more than once.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Setup steps
-- ---------------------------------------------------------------------------

-- The steps a seller still has to finish: photo, phone, nic, bank (in that
-- order). An empty list means done. For the database's own rules and the
-- server only.
create or replace function public.seller_setup_missing_raw(p_seller uuid)
returns text[] language sql stable security definer set search_path = public as $$
  select array_remove(array[
    case when coalesce(btrim(p.avatar_url), '') = '' then 'photo' end,
    case when not p.phone_verified then 'phone' end,
    case when not sp.nic_verified then 'nic' end,
    case when not exists (select 1 from seller_payout_accounts a where a.seller_id = sp.id) then 'bank' end
  ], null)
  from seller_profiles sp
  join profiles p on p.id = sp.user_id
  where sp.id = p_seller;
$$;
revoke execute on function public.seller_setup_missing_raw(uuid) from public, anon, authenticated;
grant execute on function public.seller_setup_missing_raw(uuid) to service_role;

-- The same for the app: a seller may ask about themselves, the console about
-- anyone, the server (no signed-in user) about anyone. Anyone else gets null.
create or replace function public.seller_setup_missing(p_seller uuid)
returns text[] language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() and p_seller is distinct from public.current_seller_id() then
    return null;
  end if;
  return public.seller_setup_missing_raw(p_seller);
end;
$$;
revoke execute on function public.seller_setup_missing(uuid) from public, anon;
grant execute on function public.seller_setup_missing(uuid) to authenticated, service_role;

-- Missing steps for many sellers at once (the console lists).
create or replace function public.sellers_setup_missing(p_sellers uuid[])
returns table (seller_id uuid, missing text[])
language sql stable security definer set search_path = public as $$
  select s, public.seller_setup_missing(s) from unnest(p_sellers) as s
  where auth.uid() is null or public.is_admin();
$$;
revoke execute on function public.sellers_setup_missing(uuid[]) from public, anon;
grant execute on function public.sellers_setup_missing(uuid[]) to authenticated, service_role;

-- An ad cannot go live before the setup steps are done. A seller pressing
-- publish is told why; the server and the console (approving an ad, the NIC
-- being approved) leave it waiting instead, and it goes live by itself later.
-- Runs as the caller, so it can tell the seller from the server.
create or replace function public.hold_ads_until_setup()
returns trigger language plpgsql set search_path = public as $$
declare
  v_trusted boolean := public.is_trusted_writer();
  v_missing text[];
begin
  if new.status = 'active' and (tg_op = 'INSERT' or old.status is distinct from 'active') then
    -- A seller only ever writes their own ads, which they may ask about; an
    -- answer of null (not theirs) counts as not ready.
    if v_trusted then
      v_missing := public.seller_setup_missing_raw(new.seller_id);
    else
      v_missing := public.seller_setup_missing(new.seller_id);
    end if;
    if v_missing is not null and cardinality(v_missing) = 0 then
      return new;
    end if;
    if v_trusted then
      new.status := case when tg_op = 'UPDATE' and old.status = 'paused' then 'paused' else 'draft' end;
    else
      raise exception 'Finish your setup steps before your ad goes live.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.hold_ads_until_setup() from public, anon, authenticated;
drop trigger if exists trg_hold_ads_until_setup on public.services;
create trigger trg_hold_ads_until_setup
  before insert or update of status on public.services
  for each row execute function public.hold_ads_until_setup();

-- Approved ads that were waiting go live once every step is done.
create or replace function public.activate_ready_ads(p_seller uuid, p_notify boolean default true)
returns integer language plpgsql security definer set search_path = public as $$
declare
  r record;
  n integer := 0;
  v_user uuid;
begin
  if p_seller is null or coalesce(cardinality(seller_setup_missing_raw(p_seller)), 1) > 0 then
    return 0;
  end if;
  if not exists (select 1 from seller_profiles where id = p_seller and not suspended) then
    return 0;
  end if;
  select user_id into v_user from seller_profiles where id = p_seller;
  for r in
    update services set status = 'active'
    where seller_id = p_seller and status = 'draft' and review_status = 'approved'
      and deleted_at is null and hidden_at is null
    returning id, title
  loop
    n := n + 1;
    if p_notify then
      perform queue_notification(v_user, 'ad_approved', jsonb_build_object('service', r.title), '/service/' || r.id);
    end if;
  end loop;
  return n;
end;
$$;
revoke execute on function public.activate_ready_ads(uuid, boolean) from public, anon, authenticated;

-- A new photo or a verified phone can be the last step.
create or replace function public.setup_step_done_profile()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (coalesce(btrim(new.avatar_url), '') <> '' and coalesce(btrim(old.avatar_url), '') = '')
     or (new.phone_verified and not old.phone_verified) then
    perform activate_ready_ads(sp.id) from seller_profiles sp where sp.user_id = new.id;
  end if;
  return new;
end;
$$;
revoke execute on function public.setup_step_done_profile() from public, anon, authenticated;
drop trigger if exists trg_setup_step_done_profile on public.profiles;
create trigger trg_setup_step_done_profile
  after update of avatar_url, phone_verified on public.profiles
  for each row execute function public.setup_step_done_profile();

-- So can the first bank details.
create or replace function public.setup_step_done_bank()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform activate_ready_ads(new.seller_id);
  return new;
end;
$$;
revoke execute on function public.setup_step_done_bank() from public, anon, authenticated;
drop trigger if exists trg_setup_step_done_bank on public.seller_payout_accounts;
create trigger trg_setup_step_done_bank
  after insert on public.seller_payout_accounts
  for each row execute function public.setup_step_done_bank();

-- And the NIC. The NIC approval has its own message, so no ad messages here.
create or replace function public.pause_ads_when_unverified()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.nic_verified and not new.nic_verified then
    update services set status = 'paused' where seller_id = new.id and status = 'active';
  elsif new.nic_verified and not old.nic_verified and not new.suspended then
    perform activate_ready_ads(new.id, false);
  end if;
  return new;
end;
$$;
revoke execute on function public.pause_ads_when_unverified() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Bank and branch codes
-- ---------------------------------------------------------------------------
alter table public.seller_payout_accounts add column if not exists bank_code text;
alter table public.seller_payout_accounts add column if not exists branch_code text;
alter table public.payouts add column if not exists bank_code text;
alter table public.payouts add column if not exists branch_code text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'seller_payout_accounts_codes_check') then
    alter table public.seller_payout_accounts add constraint seller_payout_accounts_codes_check
      check ((bank_code is null or bank_code ~ '^[0-9]{4}$') and (branch_code is null or branch_code ~ '^[0-9]{3}$'));
  end if;
end $$;

create or replace function public.reset_payout_account_check()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and (
    new.account_name is distinct from old.account_name
    or new.account_number is distinct from old.account_number
    or new.bank_name is distinct from old.bank_name
    or new.branch is distinct from old.branch
    or new.bank_code is distinct from old.bank_code
    or new.branch_code is distinct from old.branch_code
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
    select b.seller_id, b.available, a.account_name, a.account_number, a.bank_name, a.branch,
           a.bank_code, a.branch_code
    from seller_balances() b
    join seller_profiles sp on sp.id = b.seller_id
    join seller_payout_accounts a on a.seller_id = b.seller_id
    where b.available >= p_min
      and sp.nic_verified and not sp.suspended
      and a.verified_at is not null
      and (a.hold_until is null or a.hold_until <= now())
  loop
    insert into payouts (seller_id, amount, status, bank_account_name, bank_account_number,
                         bank_name, bank_branch, bank_code, branch_code, run_id, approved_by, approved_at)
    values (r.seller_id, round(r.available, 2), 'approved', r.account_name, r.account_number,
            r.bank_name, r.branch, r.bank_code, r.branch_code, v_run, p_admin, now());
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

-- ---------------------------------------------------------------------------
-- Chargebacks
-- ---------------------------------------------------------------------------
create table if not exists public.chargebacks (
  id                 uuid primary key default gen_random_uuid(),
  order_id           text not null unique,
  kind               text not null check (kind in ('booking', 'charge', 'plan', 'boost', 'unknown')),
  booking_id         uuid references public.bookings(id),
  seller_id          uuid references public.seller_profiles(id),
  amount             numeric(12,2) not null default 0,
  payhere_payment_id text,
  status             text not null default 'open' check (status in ('open', 'won', 'lost_covered', 'lost_taken_back')),
  note               text check (note is null or char_length(note) <= 1000),
  taken_back         numeric(12,2) not null default 0,
  created_at         timestamptz not null default now(),
  resolved_at        timestamptz,
  resolved_by        uuid references public.profiles(id)
);
create index if not exists chargebacks_open_idx on public.chargebacks (created_at desc) where status = 'open';
create index if not exists chargebacks_booking_idx on public.chargebacks (booking_id);
alter table public.chargebacks enable row level security;
drop policy if exists "admins read chargebacks" on public.chargebacks;
create policy "admins read chargebacks" on public.chargebacks for select using (public.is_admin());

-- PayHere said a payment was charged back. Works out what it was for, holds
-- the seller's earning for the job and tells the seller. Once per order.
create or replace function public.record_chargeback(p_order text, p_payment text, p_amount numeric)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_kind text := 'unknown';
  v_booking uuid;
  v_seller uuid;
  v_title text;
begin
  if p_order is null or btrim(p_order) = '' then
    return null;
  end if;
  if p_order ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select b.id, b.seller_id into v_booking, v_seller from bookings b where b.id = p_order::uuid;
    if v_booking is not null then v_kind := 'booking'; end if;
  elsif p_order like 'charge\_%' then
    begin
      select b.id, b.seller_id into v_booking, v_seller
      from booking_charges c join bookings b on b.id = c.booking_id
      where c.id = substr(p_order, 8)::uuid;
    exception when invalid_text_representation then
      v_booking := null;
    end;
    if v_booking is not null then v_kind := 'charge'; end if;
  elsif p_order like 'plan\_%' then
    v_kind := 'plan';
    begin
      select seller_id into v_seller from plan_purchases where id = substr(p_order, 6)::uuid;
    exception when invalid_text_representation then
      v_seller := null;
    end;
  elsif p_order like 'boost\_%' then
    v_kind := 'boost';
  end if;

  insert into chargebacks (order_id, kind, booking_id, seller_id, amount, payhere_payment_id)
  values (p_order, v_kind, v_booking, v_seller, greatest(coalesce(p_amount, 0), 0), nullif(p_payment, ''))
  on conflict (order_id) do nothing
  returning id into v_id;
  if v_id is null then
    return (select id from chargebacks where order_id = p_order);
  end if;

  if v_booking is not null then
    select coalesce(s.title, '') into v_title from bookings b left join services s on s.id = b.service_id where b.id = v_booking;
    perform queue_notification(seller_user_id(v_seller), 'chargeback_hold',
      jsonb_build_object('service', v_title), '/earnings');
  end if;
  return v_id;
end;
$$;
revoke execute on function public.record_chargeback(text, text, numeric) from public, anon, authenticated;
grant execute on function public.record_chargeback(text, text, numeric) to service_role;

-- The console settles a case. Taking it back from the seller takes back
-- their earning for the job, up to the amount charged back.
create or replace function public.settle_chargeback(p_id uuid, p_outcome text, p_admin uuid, p_note text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  c chargebacks;
  v_earned numeric := 0;
  v_take numeric := 0;
  v_title text;
begin
  if p_outcome not in ('won', 'lost_covered', 'lost_taken_back') then
    return jsonb_build_object('error', 'bad_outcome');
  end if;
  select * into c from chargebacks where id = p_id for update;
  if not found then
    return jsonb_build_object('error', 'not_found');
  end if;
  if c.status <> 'open' then
    return jsonb_build_object('error', 'already_settled');
  end if;
  if p_outcome = 'lost_taken_back' then
    if c.booking_id is null then
      return jsonb_build_object('error', 'no_job');
    end if;
    select coalesce(sum(case when type = 'earning' then amount end), 0)
         - coalesce(sum(case when type = 'refund_clawback' then amount end), 0)
    into v_earned
    from wallet_entries where booking_id = c.booking_id and seller_id = c.seller_id;
    v_take := round(least(greatest(v_earned, 0), c.amount), 2);
    if v_take > 0 then
      insert into wallet_entries (seller_id, booking_id, type, amount, status, available_at, note)
      values (c.seller_id, c.booking_id, 'refund_clawback', v_take, 'available', now(), 'Chargeback lost');
    end if;
  end if;
  update chargebacks
  set status = p_outcome, note = nullif(btrim(coalesce(p_note, '')), ''), taken_back = v_take,
      resolved_at = now(), resolved_by = p_admin
  where id = p_id;
  if c.booking_id is not null then
    select coalesce(s.title, '') into v_title from bookings b left join services s on s.id = b.service_id where b.id = c.booking_id;
    perform queue_notification(seller_user_id(c.seller_id),
      case when p_outcome = 'lost_taken_back' then 'chargeback_taken' else 'chargeback_released' end,
      jsonb_build_object('service', v_title, 'amount', v_take), '/earnings');
  end if;
  return jsonb_build_object('ok', true, 'taken_back', v_take);
end;
$$;
revoke execute on function public.settle_chargeback(uuid, text, uuid, text) from public, anon, authenticated;
grant execute on function public.settle_chargeback(uuid, text, uuid, text) to service_role;

-- Earnings are held during the 72 hours, while the customer has an open
-- dispute, and while a chargeback on the job is open.
create or replace function public.seller_balances()
returns table (seller_id uuid, held numeric, available numeric)
language sql stable security definer set search_path = public as $$
  with cb as (
    select distinct booking_id from chargebacks where status = 'open' and booking_id is not null
  ), e as (
    select w.seller_id,
      coalesce(sum(case when w.type = 'earning'
                         and (w.available_at > now() or b.status = 'disputed' or cb.booking_id is not null)
                        then w.amount end), 0) as held,
      coalesce(sum(case when w.type = 'earning'
                         and (w.available_at is null or w.available_at <= now())
                         and b.status is distinct from 'disputed'
                         and cb.booking_id is null then w.amount end), 0)
        - coalesce(sum(case when w.type = 'refund_clawback' then w.amount end), 0) as cleared
    from wallet_entries w
    left join bookings b on b.id = w.booking_id
    left join cb on cb.booking_id = w.booking_id
    group by w.seller_id
  ), p as (
    select py.seller_id, sum(py.amount) as reserved
    from payouts py where py.status in ('pending', 'approved', 'processing', 'completed')
    group by py.seller_id
  )
  select e.seller_id, e.held, greatest(0, e.cleared - coalesce(p.reserved, 0))
  from e left join p on p.seller_id = e.seller_id;
$$;
revoke execute on function public.seller_balances() from public, anon, authenticated;
grant execute on function public.seller_balances() to service_role;

-- ---------------------------------------------------------------------------
-- Where the PINs were entered, and map pins
-- ---------------------------------------------------------------------------
alter table public.booking_pins add column if not exists start_pin_lat double precision;
alter table public.booking_pins add column if not exists start_pin_lng double precision;
alter table public.booking_pins add column if not exists start_pin_accuracy integer;
alter table public.booking_pins add column if not exists end_pin_lat double precision;
alter table public.booking_pins add column if not exists end_pin_lng double precision;
alter table public.booking_pins add column if not exists end_pin_accuracy integer;

alter table public.saved_addresses add column if not exists lat double precision;
alter table public.saved_addresses add column if not exists lng double precision;
alter table public.bookings add column if not exists location_lat double precision;
alter table public.bookings add column if not exists location_lng double precision;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'saved_addresses_pin_check') then
    alter table public.saved_addresses add constraint saved_addresses_pin_check check (
      (lat is null and lng is null) or (lat between 5.5 and 10.2 and lng between 79.3 and 82.2));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'bookings_location_pin_check') then
    alter table public.bookings add constraint bookings_location_pin_check check (
      (location_lat is null and location_lng is null)
      or (location_lat between 5.5 and 10.2 and location_lng between 79.3 and 82.2));
  end if;
end $$;
