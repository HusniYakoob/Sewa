-- ============================================================================
-- 0013 Operations
--
-- Launch decisions from docs/PRODUCTION_PLAN.md:
--   * Buyers pay when they book; the seller has 24 hours to accept. No
--     answer, a decline, or a seller cancelling refunds the buyer in full.
--   * A seller who cancels after accepting gets a strike; strikes lower the
--     seller's ads in lists, and 3 strikes in 90 days suspend the seller.
--   * NIC numbers are stored as a keyed hash plus the last 4 digits; photos
--     are deleted after the decision; banned people are kept out by hash.
--   * Payouts run on Mondays and Thursdays as a bank file.
--   * The console shows where the money is, and what is safe to move.
--   * Console switches, a price guide, boosted listings and company accounts.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Bookings: paid at request time, 24 hours for the seller to answer
-- ---------------------------------------------------------------------------
alter table public.bookings add column if not exists paid_at timestamptz;
alter table public.bookings add column if not exists request_expires_at timestamptz;
create index if not exists idx_bookings_expiry on public.bookings(request_expires_at)
  where status = 'pending';

-- Existing paid bookings (paid under the old request-then-pay flow).
update public.bookings b set paid_at = p.created_at
from public.payments p
where p.booking_id = b.id and p.status <> 'failed' and b.paid_at is null;

-- Refunds: what caused each one, and when it was sent back through PayHere.
alter table public.refunds add column if not exists kind text not null default 'dispute';
alter table public.refunds drop constraint if exists refunds_kind_check;
alter table public.refunds add constraint refunds_kind_check
  check (kind in ('dispute', 'cancellation', 'decline', 'expiry', 'late_payment'));
update public.refunds set kind = 'cancellation' where explanation like 'Cancelled by%';
alter table public.refunds add column if not exists sent_reference text;
alter table public.refunds add column if not exists sent_at timestamptz;
alter table public.refunds add column if not exists sent_by uuid references public.profiles(id);
create unique index if not exists uniq_refund_booking_kind on public.refunds(booking_id, kind);

-- ---------------------------------------------------------------------------
-- Seller strikes and ranking
-- ---------------------------------------------------------------------------
create table if not exists public.seller_strikes (
  id          uuid primary key default gen_random_uuid(),
  seller_id   uuid not null references public.seller_profiles(id) on delete cascade,
  booking_id  uuid references public.bookings(id),
  reason      text not null,
  created_at  timestamptz not null default now(),
  removed_at  timestamptz,
  removed_by  uuid references public.profiles(id),
  removed_note text
);
create index if not exists idx_strikes_seller on public.seller_strikes(seller_id);
create unique index if not exists uniq_strike_booking on public.seller_strikes(booking_id)
  where booking_id is not null;
alter table public.seller_strikes enable row level security;
drop policy if exists "seller or admin reads strikes" on public.seller_strikes;
create policy "seller or admin reads strikes" on public.seller_strikes
  for select using (seller_id = public.current_seller_id() or public.is_admin());

alter table public.services add column if not exists rank_score numeric(6,3) not null default 0;
create index if not exists idx_services_rank on public.services(rank_score desc);

-- Rating counts most; more reviews add confidence; each active strike costs
-- three quarters of a star; NIC verification adds a little.
create or replace function public.refresh_seller_rank(p_seller uuid)
returns void language sql security definer set search_path = public as $$
  update services s set rank_score = (
    select sp.rating
         + least(sp.total_reviews, 50) / 50.0
         - 0.75 * sp.strikes
         + case when sp.nic_verified then 0.25 else 0 end
    from seller_profiles sp where sp.id = p_seller
  )
  where s.seller_id = p_seller;
$$;

create or replace function public.set_service_rank_on_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  select sp.rating + least(sp.total_reviews, 50) / 50.0 - 0.75 * sp.strikes
         + case when sp.nic_verified then 0.25 else 0 end
  into new.rank_score
  from seller_profiles sp where sp.id = new.seller_id;
  new.rank_score := coalesce(new.rank_score, 0);
  return new;
end;
$$;
drop trigger if exists trg_service_rank_insert on public.services;
create trigger trg_service_rank_insert
  before insert on public.services
  for each row execute function public.set_service_rank_on_insert();

-- Recount active strikes (last 90 days, not removed), suspend at 3, re-rank.
create or replace function public.recount_seller_strikes(p_seller uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_count integer;
begin
  select count(*) into v_count from seller_strikes
  where seller_id = p_seller and removed_at is null and created_at > now() - interval '90 days';
  update seller_profiles set strikes = v_count where id = p_seller;
  if v_count >= 3 then
    update seller_profiles
    set suspended = true,
        suspended_reason = coalesce(suspended_reason, '3 cancellations in 90 days. Waiting for review.')
    where id = p_seller and not suspended;
  end if;
  perform refresh_seller_rank(p_seller);
  return v_count;
end;
$$;

create or replace function public.add_seller_strike(p_seller uuid, p_booking uuid, p_reason text)
returns integer language plpgsql security definer set search_path = public as $$
begin
  insert into seller_strikes (seller_id, booking_id, reason)
  values (p_seller, p_booking, p_reason)
  on conflict do nothing;
  return recount_seller_strikes(p_seller);
end;
$$;

-- Reviews keep updating the rank as well as the rating.
create or replace function public.on_review_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update seller_profiles sp set
    total_reviews = (select count(*) from reviews r where r.seller_id = new.seller_id),
    rating = coalesce(
      (select round(avg(r.rating)::numeric, 2) from reviews r where r.seller_id = new.seller_id), 0)
  where sp.id = new.seller_id;
  update services s set
    rating = coalesce(
      (select round(avg(r.rating)::numeric, 2) from reviews r where r.service_id = new.service_id), 0)
  where s.id = new.service_id;
  perform refresh_seller_rank(new.seller_id);
  return new;
end;
$$;

select public.refresh_seller_rank(id) from public.seller_profiles;

-- ---------------------------------------------------------------------------
-- NIC: keyed hash plus last 4 digits; photos deleted after the decision
-- ---------------------------------------------------------------------------
alter table public.nic_verifications add column if not exists nic_hash text;
alter table public.nic_verifications add column if not exists nic_last4 text;
alter table public.nic_verifications add column if not exists documents_deleted_at timestamptz;
alter table public.nic_verifications drop column if exists nic_number_enc;
create unique index if not exists uniq_nic_hash_in_use on public.nic_verifications(nic_hash)
  where nic_hash is not null and status <> 'rejected';
-- The server submits NIC details now (it hashes the number first).
drop policy if exists "owner submits own nic" on public.nic_verifications;

create table if not exists public.banned_nics (
  nic_hash   text primary key,
  reason     text not null,
  banned_by  uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
alter table public.banned_nics enable row level security;

-- ---------------------------------------------------------------------------
-- Payouts: runs on Mondays and Thursdays, paid by bank file
-- ---------------------------------------------------------------------------
create table if not exists public.payout_runs (
  id             uuid primary key default gen_random_uuid(),
  run_date       date not null default current_date,
  status         text not null default 'open' check (status in ('open', 'paid', 'cancelled')),
  payout_count   integer not null default 0,
  total_amount   numeric(12,2) not null default 0,
  bank_reference text,
  created_by     uuid references public.profiles(id),
  created_at     timestamptz not null default now(),
  paid_at        timestamptz,
  paid_by        uuid references public.profiles(id)
);
alter table public.payout_runs enable row level security;
drop policy if exists "admin reads payout runs" on public.payout_runs;
create policy "admin reads payout runs" on public.payout_runs for select using (public.is_admin());

alter table public.payouts add column if not exists run_id uuid references public.payout_runs(id);
alter table public.payouts add column if not exists bank_branch text;
alter table public.payouts add column if not exists bank_reference text;
create index if not exists idx_payouts_run on public.payouts(run_id);

-- What each seller has waiting (inside the hold) and can be paid now.
create or replace function public.seller_balances()
returns table (seller_id uuid, held numeric, available numeric)
language sql stable security definer set search_path = public as $$
  -- An earning is held during its 72-hour window, and for as long as the
  -- customer has an open dispute about the job.
  with e as (
    select w.seller_id,
      coalesce(sum(case when w.type = 'earning'
                         and (w.available_at > now() or b.status = 'disputed') then w.amount end), 0) as held,
      coalesce(sum(case when w.type = 'earning'
                         and (w.available_at is null or w.available_at <= now())
                         and b.status is distinct from 'disputed' then w.amount end), 0)
        - coalesce(sum(case when w.type = 'refund_clawback' then w.amount end), 0) as cleared
    from wallet_entries w
    left join bookings b on b.id = w.booking_id
    group by w.seller_id
  ), p as (
    select py.seller_id, sum(py.amount) as reserved
    from payouts py where py.status in ('pending', 'approved', 'processing', 'completed')
    group by py.seller_id
  )
  select e.seller_id, e.held, greatest(0, e.cleared - coalesce(p.reserved, 0))
  from e left join p on p.seller_id = e.seller_id;
$$;

-- Create a payout run for every seller who can be paid: balance of at least
-- the minimum, NIC verified, not suspended, bank account checked by an admin.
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

-- ---------------------------------------------------------------------------
-- Money view: profit moved to the owner's account is recorded here
-- ---------------------------------------------------------------------------
create table if not exists public.profit_transfers (
  id             uuid primary key default gen_random_uuid(),
  amount         numeric(12,2) not null check (amount > 0),
  bank_reference text,
  note           text,
  created_by     uuid references public.profiles(id),
  created_at     timestamptz not null default now()
);
alter table public.profit_transfers enable row level security;
drop policy if exists "admin reads profit transfers" on public.profit_transfers;
create policy "admin reads profit transfers" on public.profit_transfers for select using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Console switches
-- ---------------------------------------------------------------------------
create table if not exists public.app_settings (
  key        text primary key check (key in (
               'signups', 'bookings', 'payments', 'boosts', 'pro_plans', 'corporate', 'maintenance')),
  enabled    boolean not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id)
);
insert into public.app_settings (key, enabled) values
  ('signups', true), ('bookings', true), ('payments', true),
  ('boosts', false), ('pro_plans', false), ('corporate', true), ('maintenance', false)
on conflict (key) do nothing;
alter table public.app_settings enable row level security;
drop policy if exists "settings readable" on public.app_settings;
create policy "settings readable" on public.app_settings for select using (true);

-- ---------------------------------------------------------------------------
-- Price guide: Low, Good and High ranges set by the admin
-- ---------------------------------------------------------------------------
create table if not exists public.price_guides (
  id             uuid primary key default gen_random_uuid(),
  category_id    uuid not null references public.categories(id) on delete cascade,
  subcategory_id uuid references public.subcategories(id) on delete cascade,
  low            numeric(12,2) not null check (low > 0),
  high           numeric(12,2) not null,
  updated_at     timestamptz not null default now(),
  updated_by     uuid references public.profiles(id),
  check (high > low)
);
create unique index if not exists uniq_price_guide on public.price_guides(
  category_id, coalesce(subcategory_id, '00000000-0000-0000-0000-000000000000'::uuid));
alter table public.price_guides enable row level security;
drop policy if exists "price guides readable" on public.price_guides;
create policy "price guides readable" on public.price_guides for select using (true);

-- ---------------------------------------------------------------------------
-- Boosted listings ("Sponsored")
-- ---------------------------------------------------------------------------
create table if not exists public.boost_options (
  id         uuid primary key default gen_random_uuid(),
  days       integer not null check (days between 1 and 60),
  price_lkr  numeric(12,2) not null check (price_lkr > 0),
  active     boolean not null default true,
  sort_order integer not null default 0
);
-- Starting prices; change them in the console.
insert into public.boost_options (days, price_lkr, sort_order)
select * from (values (7, 1000.00, 1), (14, 1800.00, 2)) v(days, price_lkr, sort_order)
where not exists (select 1 from public.boost_options);
alter table public.boost_options enable row level security;
drop policy if exists "boost options readable" on public.boost_options;
create policy "boost options readable" on public.boost_options for select using (true);

create table if not exists public.boosts (
  id                 uuid primary key default gen_random_uuid(),
  service_id         uuid not null references public.services(id) on delete cascade,
  seller_id          uuid not null references public.seller_profiles(id) on delete cascade,
  option_id          uuid references public.boost_options(id),
  days               integer not null,
  amount             numeric(12,2) not null,
  status             text not null default 'pending'
                       check (status in ('pending', 'active', 'expired', 'failed')),
  starts_at          timestamptz,
  ends_at            timestamptz,
  payhere_payment_id text,
  paid_at            timestamptz,
  created_at         timestamptz not null default now()
);
create index if not exists idx_boosts_live on public.boosts(status, ends_at);
create index if not exists idx_boosts_service on public.boosts(service_id);
alter table public.boosts enable row level security;
drop policy if exists "boosts readable" on public.boosts;
create policy "boosts readable" on public.boosts for select using (
  seller_id = public.current_seller_id() or public.is_admin()
  or (status = 'active' and ends_at > now())
);

-- ---------------------------------------------------------------------------
-- Company accounts
-- ---------------------------------------------------------------------------
create table if not exists public.companies (
  id               uuid primary key default gen_random_uuid(),
  name             text not null check (length(name) between 2 and 120),
  br_number        text not null check (length(br_number) between 2 and 40),
  contact_name     text not null check (length(contact_name) between 2 and 120),
  contact_phone    text not null check (length(contact_phone) between 9 and 20),
  contact_email    text not null check (length(contact_email) between 5 and 200),
  billing_address  text not null check (length(billing_address) between 5 and 400),
  status           text not null default 'pending'
                     check (status in ('pending', 'approved', 'rejected', 'suspended')),
  rejection_reason text,
  created_by       uuid references public.profiles(id),
  reviewed_by      uuid references public.profiles(id),
  reviewed_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
drop trigger if exists trg_companies_updated on public.companies;
create trigger trg_companies_updated before update on public.companies
  for each row execute function set_updated_at();

create table if not exists public.company_members (
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  role       text not null check (role in ('owner', 'admin', 'staff')),
  added_by   uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  primary key (company_id, user_id)
);
-- One company per person keeps billing simple.
create unique index if not exists uniq_company_member_user on public.company_members(user_id);

create or replace function public.my_company_role(p_company uuid)
returns text language sql stable security definer set search_path = public as $$
  select role from company_members where company_id = p_company and user_id = auth.uid();
$$;

alter table public.companies enable row level security;
alter table public.company_members enable row level security;
drop policy if exists "members read company" on public.companies;
create policy "members read company" on public.companies for select using (
  public.my_company_role(id) is not null or created_by = auth.uid() or public.is_admin()
);
drop policy if exists "members read members" on public.company_members;
create policy "members read members" on public.company_members for select using (
  public.my_company_role(company_id) is not null or public.is_admin()
);

alter table public.bookings add column if not exists company_id uuid references public.companies(id);
create index if not exists idx_bookings_company on public.bookings(company_id);
drop policy if exists "company admins read company bookings" on public.bookings;
create policy "company admins read company bookings" on public.bookings for select using (
  company_id is not null and public.my_company_role(company_id) in ('owner', 'admin')
);

-- ---------------------------------------------------------------------------
-- The scheduled job: expire unanswered requests (full refund), close unpaid
-- requests, expire old strikes and finished boosts. Runs every 10 minutes.
-- ---------------------------------------------------------------------------
create or replace function public.expire_stale_requests()
returns integer language plpgsql security definer set search_path = public as $$
declare
  r record;
  v_expired integer := 0;
begin
  for r in
    select b.id, b.buyer_id, b.total_charged, p.id as payment_id
    from bookings b
    join payments p on p.booking_id = b.id and p.status = 'succeeded'
    where b.status = 'pending' and b.paid_at is not null and b.request_expires_at <= now()
    for update of b skip locked
  loop
    update bookings set status = 'cancelled', cancelled_at = now(), cancelled_by = 'system',
      cancel_reason = 'The provider did not answer in time.', cancellation_fee = 0
    where id = r.id;
    update payments set escrow_status = 'refunded' where id = r.payment_id;
    insert into refunds (payment_id, booking_id, requester_id, amount, reason, explanation,
                         status, refund_method, kind, approved_at)
    values (r.payment_id, r.id, r.buyer_id, r.total_charged, 'no_show',
            'Automatic full refund: the provider did not answer in time.',
            'approved', 'original', 'expiry', now())
    on conflict (booking_id, kind) do nothing;
    v_expired := v_expired + 1;
  end loop;

  update bookings set status = 'cancelled', cancelled_at = now(), cancelled_by = 'system',
    cancel_reason = 'Payment was not completed.'
  where status = 'pending' and paid_at is null
    and (created_at < now() - interval '24 hours' or scheduled_at < now());

  update seller_strikes set removed_at = now(), removed_note = 'Expired after 90 days'
  where removed_at is null and created_at <= now() - interval '90 days';
  perform recount_seller_strikes(sp.id)
  from seller_profiles sp where sp.strikes > 0;

  update boosts set status = 'expired' where status = 'active' and ends_at <= now();
  return v_expired;
end;
$$;

do $$
begin
  create extension if not exists pg_cron;
exception when others then
  raise notice 'pg_cron is not available. Turn it on in Database, Extensions, then run this file again.';
end;
$$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'sewa-expire-requests';
    perform cron.schedule('sewa-expire-requests', '*/10 * * * *', 'select public.expire_stale_requests()');
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Money summary for the console (sums in the database, so no row limits).
-- ---------------------------------------------------------------------------
create or replace function public.money_summary()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'collected_bookings', (select coalesce(sum(amount), 0) from payments
                           where status in ('succeeded', 'refunded', 'partially_refunded')),
    'collected_plans',    (select coalesce(sum(amount), 0) from plan_purchases where status = 'succeeded'),
    'collected_boosts',   (select coalesce(sum(amount), 0) from boosts where paid_at is not null),
    'refunds_sent',       (select coalesce(sum(amount), 0) from refunds where status = 'completed'),
    'refunds_to_send',    (select coalesce(sum(amount), 0) from refunds where status in ('approved', 'processing')),
    'refunds_to_send_count', (select count(*) from refunds where status in ('approved', 'processing')),
    'disputes_open',      (select coalesce(sum(amount), 0) from refunds where status = 'pending'),
    'disputes_open_count', (select count(*) from refunds where status = 'pending'),
    'payouts_paid',       (select coalesce(sum(amount), 0) from payouts where status = 'completed'),
    'payouts_in_run',     (select coalesce(sum(amount), 0) from payouts where status in ('pending', 'approved', 'processing')),
    'seller_earnings',    (select coalesce(sum(amount), 0) from wallet_entries where type = 'earning'),
    'seller_clawbacks',   (select coalesce(sum(amount), 0) from wallet_entries where type = 'refund_clawback'),
    'seller_held',        (select coalesce(sum(held), 0) from seller_balances()),
    'seller_available',   (select coalesce(sum(available), 0) from seller_balances()),
    'held_for_upcoming',  (select coalesce(sum(total_charged), 0) from bookings
                           where paid_at is not null and status in ('pending', 'accepted', 'arrived', 'in_progress')),
    'upcoming_count',     (select count(*) from bookings
                           where paid_at is not null and status in ('pending', 'accepted', 'arrived', 'in_progress')),
    'profit_moved',       (select coalesce(sum(amount), 0) from profit_transfers)
  );
$$;

-- Monthly statement lines for the accountant (Sri Lanka time).
create or replace function public.monthly_statement(p_month date)
returns table (happened_at timestamptz, kind text, reference text, description text, amount numeric)
language sql stable security definer set search_path = public as $$
  with bounds as (
    select (date_trunc('month', p_month)::timestamp at time zone 'Asia/Colombo') as s,
           ((date_trunc('month', p_month) + interval '1 month')::timestamp at time zone 'Asia/Colombo') as e
  )
  select p.created_at, 'Payment received', coalesce(p.payhere_payment_id, p.id::text),
         'Booking ' || left(p.booking_id::text, 8), p.amount
  from payments p, bounds where p.created_at >= bounds.s and p.created_at < bounds.e
    and p.status in ('succeeded', 'refunded', 'partially_refunded')
  union all
  select pp.processed_at, 'Plan purchase', coalesce(pp.payhere_payment_id, pp.id::text), 'Seller plan', pp.amount
  from plan_purchases pp, bounds where pp.status = 'succeeded' and pp.processed_at >= bounds.s and pp.processed_at < bounds.e
  union all
  select b.paid_at, 'Boost purchase', coalesce(b.payhere_payment_id, b.id::text), 'Boosted listing', b.amount
  from boosts b, bounds where b.paid_at >= bounds.s and b.paid_at < bounds.e
  union all
  select r.sent_at, 'Refund sent', coalesce(r.sent_reference, r.id::text),
         'Booking ' || left(r.booking_id::text, 8) || ' (' || r.kind || ')', -r.amount
  from refunds r, bounds where r.status = 'completed' and r.sent_at >= bounds.s and r.sent_at < bounds.e
  union all
  select py.processed_at, 'Seller payout', coalesce(py.bank_reference, py.id::text), 'Payout', -py.amount
  from payouts py, bounds where py.status = 'completed' and py.processed_at >= bounds.s and py.processed_at < bounds.e
  union all
  select t.created_at, 'Profit moved', coalesce(t.bank_reference, t.id::text), coalesce(t.note, 'Profit transfer'), -t.amount
  from profit_transfers t, bounds where t.created_at >= bounds.s and t.created_at < bounds.e
  order by 1;
$$;

-- ---------------------------------------------------------------------------
-- Server-only functions
-- ---------------------------------------------------------------------------
revoke execute on function public.refresh_seller_rank(uuid) from public, anon, authenticated;
revoke execute on function public.set_service_rank_on_insert() from public, anon, authenticated;
revoke execute on function public.recount_seller_strikes(uuid) from public, anon, authenticated;
revoke execute on function public.add_seller_strike(uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public.seller_balances() from public, anon, authenticated;
revoke execute on function public.create_payout_run(uuid, numeric) from public, anon, authenticated;
revoke execute on function public.expire_stale_requests() from public, anon, authenticated;
revoke execute on function public.on_review_change() from public, anon, authenticated;
revoke execute on function public.money_summary() from public, anon, authenticated;
revoke execute on function public.monthly_statement(date) from public, anon, authenticated;

-- Our server (the service role) calls these.
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;
grant execute on function public.refresh_seller_rank(uuid) to service_role;
grant execute on function public.recount_seller_strikes(uuid) to service_role;
grant execute on function public.add_seller_strike(uuid, uuid, text) to service_role;
grant execute on function public.seller_balances() to service_role;
grant execute on function public.create_payout_run(uuid, numeric) to service_role;
grant execute on function public.expire_stale_requests() to service_role;
grant execute on function public.money_summary() to service_role;
grant execute on function public.monthly_statement(date) to service_role;
