-- Job day.
--  * On My Way: the seller says they are leaving and when they expect to
--    arrive; the buyer gets a text and an in-app notice.
--  * Before and after photos taken by the seller on the job. They show the
--    inside of someone's home, so they sit in a private bucket and are only
--    shown through short-lived links to the two people on the booking and
--    the console.
--  * Saved addresses: a buyer can keep up to 10 addresses with their access
--    notes (gate code, parking, pets) and pick one when booking.

-- ---------------------------------------------------------------------------
-- On My Way
-- ---------------------------------------------------------------------------
alter table public.bookings add column if not exists on_way_at timestamptz;
alter table public.bookings add column if not exists on_way_eta timestamptz;

-- The On My Way notice goes by text (and in the app), like Arrived.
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
    else array['email']
  end;
$$;

-- ---------------------------------------------------------------------------
-- Before and after photos
-- ---------------------------------------------------------------------------
create table if not exists public.booking_photos (
  id          uuid primary key default gen_random_uuid(),
  booking_id  uuid not null references public.bookings(id) on delete cascade,
  stage       text not null check (stage in ('before', 'after')),
  path        text not null,
  uploaded_by uuid not null references public.profiles(id),
  created_at  timestamptz not null default now()
);
create index if not exists booking_photos_booking_idx on public.booking_photos (booking_id, stage, created_at);

create or replace function public.limit_booking_photos()
returns trigger language plpgsql set search_path = public as $$
begin
  if (select count(*) from booking_photos where booking_id = new.booking_id and stage = new.stage) >= 6 then
    raise exception 'Up to 6 photos for each stage' using errcode = 'P0004';
  end if;
  return new;
end;
$$;
revoke execute on function public.limit_booking_photos() from public, anon, authenticated;
drop trigger if exists booking_photos_limit on public.booking_photos;
create trigger booking_photos_limit before insert on public.booking_photos
  for each row execute function public.limit_booking_photos();

alter table public.booking_photos enable row level security;
-- Read: the buyer, the seller on the booking, and the console. Writes only
-- through the server, which checks the job step first.
drop policy if exists "booking parties read photos" on public.booking_photos;
create policy "booking parties read photos" on public.booking_photos for select using (
  public.is_admin() or exists (
    select 1 from bookings b join seller_profiles sp on sp.id = b.seller_id
    where b.id = booking_photos.booking_id and (b.buyer_id = auth.uid() or sp.user_id = auth.uid())
  )
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('job-photos', 'job-photos', false, 2097152, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------------
-- Saved addresses
-- ---------------------------------------------------------------------------
create table if not exists public.saved_addresses (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  label        text not null default '' check (char_length(label) <= 40),
  address      text not null check (char_length(address) between 3 and 300),
  notes        text not null default '' check (char_length(notes) <= 500),
  created_at   timestamptz not null default now(),
  last_used_at timestamptz not null default now()
);
create index if not exists saved_addresses_user_idx on public.saved_addresses (user_id, last_used_at desc);

create or replace function public.limit_saved_addresses()
returns trigger language plpgsql set search_path = public as $$
begin
  if (select count(*) from saved_addresses where user_id = new.user_id) >= 10 then
    raise exception 'Up to 10 saved addresses' using errcode = 'P0004';
  end if;
  return new;
end;
$$;
revoke execute on function public.limit_saved_addresses() from public, anon, authenticated;
drop trigger if exists saved_addresses_limit on public.saved_addresses;
create trigger saved_addresses_limit before insert on public.saved_addresses
  for each row execute function public.limit_saved_addresses();

alter table public.saved_addresses enable row level security;
drop policy if exists "own saved addresses" on public.saved_addresses;
create policy "own saved addresses" on public.saved_addresses
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
