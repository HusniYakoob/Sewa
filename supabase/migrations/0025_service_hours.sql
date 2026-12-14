-- Service hours, seller working hours and holidays.
--
-- Sewa's service day (Sri Lanka time): a job starts from 7:00 AM, no later
-- than 8:00 PM, and all booked work ends by 10:00 PM. Inside that, each
-- seller sets the days and hours they work and the days they are away. A
-- booking, a time change and extra time are all checked here, so no screen
-- or script can book outside them.

-- Working hours: one entry per weekday, "0" Sunday to "6" Saturday, each
-- {"open": "HH:MM", "close": "HH:MM"} or null for a day off. Every seller
-- starts with the full service day, every day, so nothing changes for
-- sellers until they set their own.
alter table public.seller_profiles
  add column if not exists working_hours jsonb not null default
    '{"0":{"open":"07:00","close":"22:00"},"1":{"open":"07:00","close":"22:00"},"2":{"open":"07:00","close":"22:00"},"3":{"open":"07:00","close":"22:00"},"4":{"open":"07:00","close":"22:00"},"5":{"open":"07:00","close":"22:00"},"6":{"open":"07:00","close":"22:00"}}'::jsonb;

create table if not exists public.seller_holidays (
  id          uuid primary key default gen_random_uuid(),
  seller_id   uuid not null references public.seller_profiles(id) on delete cascade,
  starts_on   date not null,
  ends_on     date not null,
  note        text,
  created_at  timestamptz not null default now(),
  constraint seller_holidays_order check (ends_on >= starts_on),
  constraint seller_holidays_length check (ends_on - starts_on <= 90),
  constraint seller_holidays_note check (note is null or length(note) <= 80)
);
create index if not exists idx_seller_holidays on public.seller_holidays(seller_id, ends_on);

alter table public.seller_holidays enable row level security;
-- Anyone signed in may see away days (the booking calendar greys them out);
-- only the server writes them.
drop policy if exists seller_holidays_read on public.seller_holidays;
create policy seller_holidays_read on public.seller_holidays for select to authenticated using (true);
revoke insert, update, delete on public.seller_holidays from anon, authenticated;

-- A valid working-hours value: seven days, each null or open < close, on the
-- half hour, inside the service day, at least one hour long.
create or replace function public.valid_working_hours(p jsonb)
returns boolean language plpgsql immutable set search_path = public as $$
declare
  d int;
  v jsonb;
  o time;
  c time;
begin
  if p is null or jsonb_typeof(p) <> 'object' then return false; end if;
  for d in 0..6 loop
    v := p -> d::text;
    if v is null or jsonb_typeof(v) = 'null' then continue; end if;
    if jsonb_typeof(v) <> 'object' then return false; end if;
    begin
      o := (v ->> 'open')::time;
      c := (v ->> 'close')::time;
    exception when others then
      return false;
    end;
    if o is null or c is null or o < time '07:00' or c > time '22:00' or c - o < interval '1 hour'
       or extract(minute from o)::int % 30 <> 0 or extract(minute from c)::int % 30 <> 0 then
      return false;
    end if;
  end loop;
  return (select count(*) from jsonb_object_keys(p) k where k not in ('0','1','2','3','4','5','6')) = 0;
end;
$$;

alter table public.seller_profiles drop constraint if exists seller_profiles_working_hours_ok;
alter table public.seller_profiles
  add constraint seller_profiles_working_hours_ok check (public.valid_working_hours(working_hours));

-- Why a job at this time cannot be booked, or null when it can.
--   outside_service_hours  before 7:00, starts after 8:00 PM or ends after 10:00 PM
--   seller_day_off         the seller does not work that day
--   seller_hours           outside the seller's hours that day
--   seller_away            the seller marked the day as a holiday
create or replace function public.booking_time_problem(p_seller uuid, p_start timestamptz, p_hours numeric)
returns text language plpgsql stable security definer set search_path = public as $$
declare
  v_local timestamp := p_start at time zone 'Asia/Colombo';
  v_day date := v_local::date;
  v_start time := v_local::time;
  v_end timestamp := v_local + make_interval(mins => (greatest(coalesce(p_hours, 1), 0.5) * 60)::int);
  v_hours jsonb;
  v_today jsonb;
begin
  if v_start < time '07:00' or v_start > time '20:00'
     or v_end > v_day + time '22:00' then
    return 'outside_service_hours';
  end if;
  if p_seller is null then return null; end if;

  select working_hours into v_hours from seller_profiles where id = p_seller;
  v_today := v_hours -> extract(dow from v_day)::int::text;
  if v_today is null or jsonb_typeof(v_today) = 'null' then
    return 'seller_day_off';
  end if;
  if v_start < (v_today ->> 'open')::time or v_end > v_day + (v_today ->> 'close')::time then
    return 'seller_hours';
  end if;
  if exists (select 1 from seller_holidays h
             where h.seller_id = p_seller and v_day between h.starts_on and h.ends_on) then
    return 'seller_away';
  end if;
  return null;
end;
$$;
revoke all on function public.booking_time_problem(uuid, timestamptz, numeric) from public;
grant execute on function public.booking_time_problem(uuid, timestamptz, numeric) to authenticated, service_role;

-- Every new booking and every proposed time change is checked. Times
-- already in the database are left alone, so older bookings keep working;
-- an accepted time change copies a proposal that was checked when made.
-- (The rule checks in supabase/tests switch this off with
-- sewa.skip_time_check, since they book relative to the moment they run.)
create or replace function public.check_booking_time()
returns trigger language plpgsql set search_path = public as $$
declare
  v_problem text;
begin
  if coalesce(current_setting('sewa.skip_time_check', true), '') = 'on' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    v_problem := booking_time_problem(new.seller_id, new.scheduled_at, coalesce(new.paid_hours, new.duration_hours));
  elsif new.reschedule_proposed_at is not null
        and new.reschedule_proposed_at is distinct from old.reschedule_proposed_at then
    v_problem := booking_time_problem(new.seller_id, new.reschedule_proposed_at, coalesce(new.paid_hours, new.duration_hours));
  end if;
  if v_problem is not null then
    raise exception 'booking_time:%', v_problem using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists bookings_check_time on public.bookings;
create trigger bookings_check_time
  before insert or update of reschedule_proposed_at on public.bookings
  for each row execute function public.check_booking_time();

-- Extra time may not take an hourly job past 10:00 PM.
create or replace function public.check_more_time()
returns trigger language plpgsql set search_path = public as $$
declare
  b bookings;
  v_local timestamp;
begin
  if coalesce(current_setting('sewa.skip_time_check', true), '') = 'on' then
    return new;
  end if;
  if new.kind <> 'time' or new.hours is null then return new; end if;
  select * into b from bookings where id = new.booking_id;
  v_local := coalesce(b.started_at, now()) at time zone 'Asia/Colombo';
  if v_local + make_interval(mins => ((coalesce(b.paid_hours, 0) + new.hours) * 60)::int)
     > v_local::date + time '22:00' then
    raise exception 'booking_time:past_closing' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists booking_charges_check_time on public.booking_charges;
create trigger booking_charges_check_time
  before insert on public.booking_charges
  for each row execute function public.check_more_time();
