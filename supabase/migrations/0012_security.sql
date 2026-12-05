-- ============================================================================
-- 0012 Security
--
-- Closes holes found in the December 2026 review. Before this migration a
-- signed-in user could, with a direct API call:
--   * make themselves admin (profiles.role) or mark their phone verified;
--   * mark themselves NIC verified, clear their strikes, lift a suspension or
--     change their commission (seller_profiles);
--   * read any seller's bank account number (seller_profiles was public);
--   * insert a booking with made-up amounts, a refund for any amount, a payout
--     for any amount, or a plan purchase at any price;
--   * read any chat photo by its public link.
--
-- The rule from here on: the app's server writes anything that involves
-- money, trust or identity with the service role; clients may only change a
-- short list of harmless columns, enforced in the database.
-- ============================================================================

-- A write is "trusted" when it does not run as a browser session's database
-- role: the service role (our server), the database owner (SQL editor,
-- migrations, the scheduled job) or one of our security definer functions
-- (for example the review trigger that updates a seller's rating).
create or replace function public.is_trusted_writer()
returns boolean language sql stable set search_path = public as $$
  select current_user not in ('anon', 'authenticated');
$$;

-- The older single-column guards (0008, 0009) are covered by the guard
-- below and checked the sign-in token rather than the database role.
drop trigger if exists trg_guard_seller_is_pro on public.seller_profiles;
drop trigger if exists trg_guard_seller_plan on public.seller_profiles;

-- ---------------------------------------------------------------------------
-- profiles: column guard, private contact columns, wider (safe) read access
-- ---------------------------------------------------------------------------
create or replace function public.guard_profile_write()
returns trigger language plpgsql set search_path = public as $$
begin
  if public.is_trusted_writer() then
    return new;
  end if;
  new.id := old.id;
  new.created_at := old.created_at;
  new.phone_verified := old.phone_verified;
  -- Nobody becomes or stops being admin from the app.
  if new.role = 'admin' or old.role = 'admin' then
    new.role := old.role;
  end if;
  -- A phone number changed from the app is unverified until a code proves it.
  if new.phone is distinct from old.phone then
    new.phone_verified := false;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_guard_profile_write on public.profiles;
create trigger trg_guard_profile_write
  before update on public.profiles
  for each row execute function public.guard_profile_write();

-- Phone and email are private. Browsers may read every other column; the
-- server reads contact details with the service role, and the other party
-- of a paid booking reads them through booking_contact() below.
revoke select, insert, update, delete on public.profiles from anon, authenticated;
grant select (id, role, full_name, avatar_url, bio, active_context,
              onboarding_completed, phone_verified, created_at, updated_at)
  on public.profiles to anon, authenticated;
-- avatar_url is set by the server after it cleans the photo, so a profile
-- can never point at a picture hosted somewhere else.
grant update (full_name, bio, active_context, onboarding_completed, role, email, phone)
  on public.profiles to authenticated;

-- Rows: your own, sellers (public listings), reviewers (names on reviews),
-- and the buyers a seller has a booking or chat with.
drop policy if exists "read own or admin" on public.profiles;
drop policy if exists "profiles readable where needed" on public.profiles;
create policy "profiles readable where needed" on public.profiles
  for select using (
    id = auth.uid()
    or public.is_admin()
    or exists (select 1 from public.seller_profiles sp where sp.user_id = profiles.id)
    or exists (select 1 from public.reviews r where r.reviewer_id = profiles.id)
    or exists (
      select 1 from public.bookings b
      where b.buyer_id = profiles.id and b.seller_id = public.current_seller_id()
    )
    or exists (
      select 1 from public.conversations c
      where c.buyer_id = profiles.id and c.seller_id = public.current_seller_id()
    )
  );

-- The other party's name and phone, only once the booking is paid and the
-- seller has accepted it. The database enforces "contact hidden until paid".
create or replace function public.booking_contact(p_booking uuid)
returns table (full_name text, phone text)
language plpgsql stable security definer set search_path = public as $$
declare
  b record;
  v_seller_user uuid;
begin
  select bk.*, sp.user_id as seller_user_id into b
  from bookings bk join seller_profiles sp on sp.id = bk.seller_id
  where bk.id = p_booking;
  if not found then
    return;
  end if;
  if b.status not in ('accepted', 'arrived', 'in_progress') then
    return;
  end if;
  v_seller_user := b.seller_user_id;
  if auth.uid() = b.buyer_id then
    return query select p.full_name, p.phone from profiles p where p.id = v_seller_user;
  elsif auth.uid() = v_seller_user then
    return query select p.full_name, p.phone from profiles p where p.id = b.buyer_id;
  end if;
end;
$$;
revoke execute on function public.booking_contact(uuid) from public, anon;
grant execute on function public.booking_contact(uuid) to authenticated;

-- Phone lookups let anyone test whether a number has an account. Unused.
revoke execute on function public.phone_in_use(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- seller_profiles: clients may change only their description, areas and
-- availability. Everything about trust and money is server-only.
-- ---------------------------------------------------------------------------
create or replace function public.guard_seller_profile_write()
returns trigger language plpgsql set search_path = public as $$
declare
  v public.seller_profiles;
begin
  if public.is_trusted_writer() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.rating := 0;
    new.total_reviews := 0;
    new.total_bookings := 0;
    new.nic_verified := false;
    new.nic_verified_at := null;
    new.is_pro := false;
    new.strikes := 0;
    new.suspended := false;
    new.plan_renews_at := null;
    return new;
  end if;
  v := old;
  v.description := new.description;
  v.service_areas := new.service_areas;
  v.availability := new.availability;
  v.updated_at := new.updated_at;
  return v;
end;
$$;
drop trigger if exists trg_guard_seller_profile_write on public.seller_profiles;
create trigger trg_guard_seller_profile_write
  before insert or update on public.seller_profiles
  for each row execute function public.guard_seller_profile_write();

-- Bank details move to their own private table (owner and admin only).
create table if not exists public.seller_payout_accounts (
  seller_id      uuid primary key references public.seller_profiles(id) on delete cascade,
  account_name   text not null check (length(account_name) between 2 and 120),
  account_number text not null check (account_number ~ '^[0-9]{6,20}$'),
  bank_name      text not null check (length(bank_name) between 2 and 80),
  branch         text check (branch is null or length(branch) <= 80),
  -- Set by an admin after checking the account name against the NIC name.
  -- Changing any detail clears it, so payouts stop until it is checked again.
  verified_at    timestamptz,
  verified_by    uuid references public.profiles(id),
  updated_at     timestamptz not null default now()
);
alter table public.seller_payout_accounts enable row level security;
drop policy if exists "owner or admin reads payout account" on public.seller_payout_accounts;
create policy "owner or admin reads payout account" on public.seller_payout_accounts
  for select using (seller_id = public.current_seller_id() or public.is_admin());

create or replace function public.reset_payout_account_check()
returns trigger language plpgsql set search_path = public as $$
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
  end if;
  return new;
end;
$$;
drop trigger if exists trg_reset_payout_account_check on public.seller_payout_accounts;
create trigger trg_reset_payout_account_check
  before update on public.seller_payout_accounts
  for each row execute function public.reset_payout_account_check();

-- Copy existing bank details across (skipped if this file has run before).
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'seller_profiles'
               and column_name = 'bank_account_number') then
    insert into public.seller_payout_accounts (seller_id, account_name, account_number, bank_name, branch)
    select id, bank_account_name, regexp_replace(bank_account_number, '\D', '', 'g'), bank_name, bank_branch
    from public.seller_profiles
    where bank_account_number is not null
      and regexp_replace(bank_account_number, '\D', '', 'g') ~ '^[0-9]{6,20}$'
      and coalesce(length(bank_account_name), 0) >= 2
      and coalesce(length(bank_name), 0) >= 2
    on conflict (seller_id) do nothing;
  end if;
end;
$$;

alter table public.seller_profiles drop column if exists bank_account_name;
alter table public.seller_profiles drop column if exists bank_account_number;
alter table public.seller_profiles drop column if exists bank_name;
alter table public.seller_profiles drop column if exists bank_branch;
alter table public.seller_profiles add column if not exists suspended_reason text;

-- ---------------------------------------------------------------------------
-- services: sellers manage their own ads, but not ratings or counters, and an
-- ad goes live only for a NIC-verified seller who is not suspended.
-- ---------------------------------------------------------------------------
create or replace function public.guard_service_write()
returns trigger language plpgsql set search_path = public as $$
declare
  v_ok boolean;
begin
  if public.is_trusted_writer() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.rating := 0;
    new.total_bookings := 0;
  else
    new.seller_id := old.seller_id;
    new.rating := old.rating;
    new.total_bookings := old.total_bookings;
    new.created_at := old.created_at;
  end if;
  if new.status = 'active' then
    select sp.nic_verified and not sp.suspended into v_ok
    from public.seller_profiles sp where sp.id = new.seller_id;
    if not coalesce(v_ok, false) then
      raise exception 'Verify your NIC before publishing an ad.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_guard_service_write on public.services;
create trigger trg_guard_service_write
  before insert or update on public.services
  for each row execute function public.guard_service_write();

alter table public.services drop constraint if exists services_text_lengths;
alter table public.services add constraint services_text_lengths check (
  length(title) between 3 and 120 and length(description) <= 5000 and price < 10000000
) not valid;

-- Buyers only see ads from sellers who are not suspended.
drop policy if exists "active services readable" on public.services;
create policy "active services readable" on public.services
  for select using (
    (status = 'active' and exists (
      select 1 from public.seller_profiles sp where sp.id = services.seller_id and not sp.suspended
    ))
    or seller_id = public.current_seller_id()
    or public.is_admin()
  );

-- ---------------------------------------------------------------------------
-- Money tables: no client inserts. The server creates bookings (with fees it
-- computes), refunds, payouts and plan purchases after its own checks.
-- ---------------------------------------------------------------------------
drop policy if exists "buyer creates booking" on public.bookings;
drop policy if exists "buyer requests refund" on public.refunds;
drop policy if exists "seller requests payout" on public.payouts;
drop policy if exists "seller creates own pending purchase" on public.plan_purchases;

-- ---------------------------------------------------------------------------
-- Chat: read markers are the only thing a participant may update; buyers
-- start conversations; blocked pairs cannot message; text has a length cap;
-- photos are posted by the server only.
-- ---------------------------------------------------------------------------
create or replace function public.guard_conversation_write()
returns trigger language plpgsql set search_path = public as $$
declare
  v public.conversations;
begin
  if public.is_trusted_writer() then
    return new;
  end if;
  v := old;
  if old.buyer_id = auth.uid() then
    v.buyer_last_read_at := new.buyer_last_read_at;
  end if;
  if old.seller_id = public.current_seller_id() then
    v.seller_last_read_at := new.seller_last_read_at;
  end if;
  v.updated_at := new.updated_at;
  return v;
end;
$$;
drop trigger if exists trg_guard_conversation_write on public.conversations;
create trigger trg_guard_conversation_write
  before update on public.conversations
  for each row execute function public.guard_conversation_write();

drop policy if exists "buyer or seller starts conversation" on public.conversations;
drop policy if exists "buyer starts conversation" on public.conversations;
create policy "buyer starts conversation" on public.conversations
  for insert with check (
    buyer_id = auth.uid()
    and not exists (
      select 1 from public.seller_profiles sp
      where sp.id = conversations.seller_id and sp.user_id = auth.uid()
    )
  );

drop policy if exists "participant sends message" on public.messages;
create policy "participant sends message" on public.messages
  for insert with check (
    sender_id = auth.uid()
    and type in ('text', 'location')
    and photo_url is null
    and exists (
      select 1 from public.conversations c
      join public.seller_profiles sp on sp.id = c.seller_id
      where c.id = messages.conversation_id
        and (c.buyer_id = auth.uid() or c.seller_id = public.current_seller_id())
        and not exists (
          select 1 from public.blocks bl
          where (bl.blocker_id = c.buyer_id and bl.blocked_id = sp.user_id)
             or (bl.blocker_id = sp.user_id and bl.blocked_id = c.buyer_id)
        )
    )
  );
alter table public.messages drop constraint if exists messages_body_length;
alter table public.messages add constraint messages_body_length
  check (body is null or length(body) <= 2000) not valid;

alter table public.reports drop constraint if exists reports_text_lengths;
alter table public.reports add constraint reports_text_lengths
  check (length(subject) <= 200 and (details is null or length(details) <= 4000)) not valid;

alter table public.reviews drop constraint if exists reviews_comment_length;
alter table public.reviews add constraint reviews_comment_length
  check (comment is null or length(comment) <= 2000) not valid;

-- ---------------------------------------------------------------------------
-- Storage. Every upload now goes through our server, which re-encodes the
-- image (removing location and camera data) before storing it. Browsers no
-- longer write to any bucket directly.
-- ---------------------------------------------------------------------------
update storage.buckets set public = false,
  file_size_limit = 5242880, allowed_mime_types = array['image/jpeg']
where id = 'chat-photos';
update storage.buckets set
  file_size_limit = 2097152, allowed_mime_types = array['image/jpeg']
where id = 'avatars';
update storage.buckets set public = false,
  file_size_limit = 5242880, allowed_mime_types = array['image/jpeg']
where id = 'nic-documents';

drop policy if exists "chat photo public read" on storage.objects;
drop policy if exists "chat photo upload own" on storage.objects;
drop policy if exists "avatar upload own" on storage.objects;
drop policy if exists "avatar update own" on storage.objects;
drop policy if exists "avatar delete own" on storage.objects;
drop policy if exists "nic upload own" on storage.objects;
drop policy if exists "nic read own or admin" on storage.objects;
drop policy if exists "nic read admin" on storage.objects;
create policy "nic read admin" on storage.objects
  for select to authenticated
  using (bucket_id = 'nic-documents' and public.is_admin());

-- ---------------------------------------------------------------------------
-- Rate limits, kept in the database so they hold across server instances.
-- Called by the server only.
-- ---------------------------------------------------------------------------
create table if not exists public.rate_limits (
  key          text not null,
  window_start timestamptz not null,
  hits         integer not null default 0,
  primary key (key, window_start)
);
alter table public.rate_limits enable row level security;

create or replace function public.hit_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits integer;
begin
  insert into rate_limits (key, window_start, hits) values (p_key, v_window, 1)
  on conflict (key, window_start) do update set hits = rate_limits.hits + 1
  returning hits into v_hits;
  -- Tidy old windows now and then.
  if random() < 0.01 then
    delete from rate_limits where window_start < now() - interval '2 days';
  end if;
  return v_hits <= p_limit;
end;
$$;
revoke execute on function public.hit_rate_limit(text, integer, integer) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Audit log: keep what changed and from where.
-- ---------------------------------------------------------------------------
alter table public.audit_logs add column if not exists note text;
create index if not exists idx_audit_created on public.audit_logs(created_at desc);

-- Trigger-only and server-only functions are not part of the public API.
revoke execute on function public.guard_profile_write() from public, anon, authenticated;
revoke execute on function public.guard_seller_profile_write() from public, anon, authenticated;
revoke execute on function public.guard_service_write() from public, anon, authenticated;
revoke execute on function public.guard_conversation_write() from public, anon, authenticated;
revoke execute on function public.reset_payout_account_check() from public, anon, authenticated;
