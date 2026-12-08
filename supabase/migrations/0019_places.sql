-- ============================================================================
-- 0019 Places
--
-- An ad's area is now a place from Sewa's list of Sri Lankan places (GeoNames
-- plus Colombo 01 to 15, kept on the app's server), not free text:
--   * services.place_id, lat, lng: the chosen place and its centre. The
--     server writes them with the service role after checking the place id
--     against its list; browsers cannot set or change them (the services
--     guard below), so nobody can put an ad at made-up coordinates.
--     location_area stays as the place's display name, so every screen that
--     shows it keeps working.
--   * services_near(lat, lng, km): ids of public ads with their distance
--     from a point, nearest first, for Home's Featured row and Browse.
--     It runs with the caller's rights, so it only sees what the caller may
--     already read, and it returns ids and distances only.
--
-- Safe to run more than once.
-- ============================================================================

alter table public.services add column if not exists place_id text;
alter table public.services add column if not exists lat double precision;
alter table public.services add column if not exists lng double precision;

-- A place id looks like "gn-1234567" or "colombo-03"; a point is inside
-- Sri Lanka (with a little sea), and lat and lng come together.
alter table public.services drop constraint if exists services_place_shape;
alter table public.services add constraint services_place_shape check (
  (place_id is null or place_id ~ '^(gn-[0-9]{1,10}|colombo-(0[1-9]|1[0-5]))$')
  and ((lat is null and lng is null)
       or (lat between 5.7 and 10.0 and lng between 79.4 and 82.1))
);

create index if not exists idx_services_lat_lng on public.services(lat, lng)
  where lat is not null and status = 'active';

-- ---------------------------------------------------------------------------
-- The services guard from 0012, unchanged except for the three new columns:
-- a browser's insert starts without a place and its update keeps the place
-- the server set. Everything else is exactly as before.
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
    new.place_id := null;
    new.lat := null;
    new.lng := null;
  else
    new.seller_id := old.seller_id;
    new.rating := old.rating;
    new.total_bookings := old.total_bookings;
    new.created_at := old.created_at;
    new.place_id := old.place_id;
    new.lat := old.lat;
    new.lng := old.lng;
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
revoke execute on function public.guard_service_write() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Ads near a point: active ads of sellers who are not suspended, with a
-- place, nearest first (haversine, kilometres), within p_km when given.
-- ---------------------------------------------------------------------------
create or replace function public.services_near(
  p_lat double precision,
  p_lng double precision,
  p_km double precision default null
)
returns table (id uuid, km double precision)
language sql stable security invoker set search_path = public as $$
  select s.id, d.km
  from public.services s
  cross join lateral (
    select 6371 * 2 * asin(least(1, sqrt(
      power(sin(radians(s.lat - p_lat) / 2), 2)
      + cos(radians(p_lat)) * cos(radians(s.lat)) * power(sin(radians(s.lng - p_lng) / 2), 2)
    ))) as km
  ) d
  where s.status = 'active'
    and s.lat is not null
    and s.lng is not null
    and p_lat between -90 and 90
    and p_lng between -180 and 180
    and exists (
      select 1 from public.seller_profiles sp where sp.id = s.seller_id and not sp.suspended
    )
    and (p_km is null or d.km <= p_km)
  order by d.km, s.id
$$;
revoke execute on function public.services_near(double precision, double precision, double precision) from public;
grant execute on function public.services_near(double precision, double precision, double precision)
  to anon, authenticated, service_role;
