-- ============================================================================
-- 0023: ad review, areas, Other services and blocked words
--
--   * Every ad is checked in the console before it first goes live:
--     services.review_status is draft, pending, approved, changes_needed or
--     removed. Only an approved ad of a verified seller can be active. An
--     approved ad whose seller is not verified yet goes live by itself the
--     moment the NIC is approved. A live ad edited by its seller stays live
--     and is marked (edited_at) for the console to look at again.
--   * An ad can cover several places, or whole districts (service_areas);
--     services_near measures from the closest of them, and a district the
--     buyer is in counts as 0 km.
--   * "Other" category and subcategory: the seller types what the service is
--     (custom_category, custom_subcategory), for the console to sort later.
--   * New categories (with the artwork already in the app) and two
--     subcategories for each category that had none.
--   * Words added in the console for the content filter (blocked_words).
--   * Ads with bookings are hidden when deleted (deleted_at) instead of
--     being removed, so old bookings, receipts and reviews keep their ad.
--
-- Safe to run more than once.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Review columns. Ads that exist now were live under the old rules, so they
-- start approved; drafts that never went through the console start as drafts.
-- ---------------------------------------------------------------------------
alter table public.services add column if not exists review_status text not null default 'approved';
alter table public.services alter column review_status set default 'draft';
alter table public.services add column if not exists review_note text;
alter table public.services add column if not exists reviewed_at timestamptz;
alter table public.services add column if not exists reviewed_by uuid references public.profiles(id) on delete set null;
alter table public.services add column if not exists submitted_at timestamptz;
alter table public.services add column if not exists edited_at timestamptz;
alter table public.services add column if not exists custom_category text;
alter table public.services add column if not exists custom_subcategory text;
alter table public.services add column if not exists deleted_at timestamptz;

update public.services set review_status = 'draft'
where status = 'draft' and review_status = 'approved' and reviewed_at is null and deleted_at is null;

alter table public.services drop constraint if exists services_review_shape;
alter table public.services add constraint services_review_shape check (
  review_status in ('draft', 'pending', 'approved', 'changes_needed', 'removed')
  and (review_note is null or length(review_note) <= 500)
  and (custom_category is null or length(custom_category) between 2 and 60)
  and (custom_subcategory is null or length(custom_subcategory) between 2 and 60)
);

create index if not exists idx_services_review on public.services(submitted_at)
  where review_status = 'pending';
create index if not exists idx_services_edited on public.services(edited_at)
  where edited_at is not null;

-- ---------------------------------------------------------------------------
-- The services guard (0019) with the review rules added. The server (a
-- trusted writer) does reviews, places and deletes; a seller's browser can
-- only send a draft for review, take it back, edit, and pause or resume.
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
    new.review_status := case when new.review_status = 'pending' then 'pending' else 'draft' end;
    new.submitted_at := case when new.review_status = 'pending' then now() end;
    new.review_note := null;
    new.reviewed_at := null;
    new.reviewed_by := null;
    new.edited_at := null;
    new.deleted_at := null;
  else
    if old.review_status = 'removed' or old.deleted_at is not null then
      raise exception 'This ad can no longer be changed.' using errcode = 'P0001';
    end if;
    new.seller_id := old.seller_id;
    new.rating := old.rating;
    new.total_bookings := old.total_bookings;
    new.created_at := old.created_at;
    new.place_id := old.place_id;
    new.lat := old.lat;
    new.lng := old.lng;
    new.review_note := old.review_note;
    new.reviewed_at := old.reviewed_at;
    new.reviewed_by := old.reviewed_by;
    new.deleted_at := old.deleted_at;
    if new.review_status is distinct from old.review_status then
      if new.review_status = 'pending' and old.review_status in ('draft', 'changes_needed') then
        new.submitted_at := now();
      elsif new.review_status = 'draft' and old.review_status = 'pending' then
        new.submitted_at := old.submitted_at;
      else
        raise exception 'Ads are checked by Sewa before they go live.' using errcode = 'P0001';
      end if;
    else
      new.submitted_at := old.submitted_at;
    end if;
    if old.review_status = 'approved' and (
      new.title, new.description, new.category_id, new.subcategory_id, new.price, new.price_unit,
      new.min_hours, new.custom_category, new.custom_subcategory, new.location_area
    ) is distinct from (
      old.title, old.description, old.category_id, old.subcategory_id, old.price, old.price_unit,
      old.min_hours, old.custom_category, old.custom_subcategory, old.location_area
    ) then
      new.edited_at := now();
    else
      new.edited_at := old.edited_at;
    end if;
  end if;
  if new.status = 'active' then
    if new.review_status <> 'approved' then
      raise exception 'Ads are checked by Sewa before they go live.' using errcode = 'P0001';
    end if;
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
-- Verification and live ads (0020 paused ads when it was lost). Now an
-- approved ad that was waiting for the NIC goes live when it is approved.
-- ---------------------------------------------------------------------------
create or replace function public.pause_ads_when_unverified()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.nic_verified and not new.nic_verified then
    update services set status = 'paused' where seller_id = new.id and status = 'active';
  elsif new.nic_verified and not old.nic_verified and not new.suspended then
    update services set status = 'active'
    where seller_id = new.id and status = 'draft' and review_status = 'approved' and deleted_at is null;
  end if;
  return new;
end;
$$;
revoke execute on function public.pause_ads_when_unverified() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Areas an ad covers: places from the places list, or a whole district
-- (place_id empty, district set, the point is the district's main town).
-- Written by the server only; readable wherever the ad itself is.
-- ---------------------------------------------------------------------------
create table if not exists public.service_areas (
  id         bigserial primary key,
  service_id uuid not null references public.services(id) on delete cascade,
  place_id   text,
  district   text,
  name       text not null,
  lat        double precision not null,
  lng        double precision not null,
  sort_order integer not null default 0,
  constraint service_areas_shape check (
    (place_id is null or place_id ~ '^(gn-[0-9]{1,10}|colombo-(0[1-9]|1[0-5]))$')
    and (place_id is not null or district is not null)
    and length(name) between 1 and 120
    and (district is null or length(district) between 2 and 40)
    and lat between 5.7 and 10.0 and lng between 79.4 and 82.1
  )
);
create unique index if not exists service_areas_place on public.service_areas(service_id, place_id)
  where place_id is not null;
create unique index if not exists service_areas_district on public.service_areas(service_id, lower(district))
  where place_id is null;
create index if not exists idx_service_areas_service on public.service_areas(service_id);

alter table public.service_areas enable row level security;
drop policy if exists "areas readable with their ad" on public.service_areas;
create policy "areas readable with their ad" on public.service_areas
  for select using (exists (select 1 from public.services s where s.id = service_areas.service_id));
revoke insert, update, delete on public.service_areas from anon, authenticated;
grant select on public.service_areas to anon, authenticated;

-- Ads with a place from 0019 get it as their first area.
insert into public.service_areas (service_id, place_id, name, lat, lng)
select s.id, s.place_id, coalesce(nullif(s.location_area, ''), s.place_id), s.lat, s.lng
from public.services s
where s.place_id is not null and s.lat is not null and s.lng is not null
  and not exists (select 1 from public.service_areas a where a.service_id = s.id);

-- ---------------------------------------------------------------------------
-- services_near with areas. p_district is the buyer's district: an ad that
-- covers that whole district is 0 km away. Ads without areas still use
-- their own point.
-- ---------------------------------------------------------------------------
drop function if exists public.services_near(double precision, double precision, double precision);
create or replace function public.services_near(
  p_lat double precision,
  p_lng double precision,
  p_km double precision default null,
  p_district text default null
)
returns table (id uuid, km double precision)
language sql stable security invoker set search_path = public as $$
  with pts as (
    select a.service_id, a.lat, a.lng,
           (a.place_id is null and p_district is not null and lower(a.district) = lower(p_district)) as inside
    from public.service_areas a
    union all
    select s.id, s.lat, s.lng, false
    from public.services s
    where s.lat is not null and s.lng is not null
      and not exists (select 1 from public.service_areas a where a.service_id = s.id)
  ), d as (
    select p.service_id, min(case when p.inside then 0 else
      6371 * 2 * asin(least(1, sqrt(
        power(sin(radians(p.lat - p_lat) / 2), 2)
        + cos(radians(p_lat)) * cos(radians(p.lat)) * power(sin(radians(p.lng - p_lng) / 2), 2)
      ))) end) as km
    from pts p
    group by p.service_id
  )
  select s.id, d.km
  from public.services s
  join d on d.service_id = s.id
  where s.status = 'active'
    and p_lat between -90 and 90
    and p_lng between -180 and 180
    and exists (
      select 1 from public.seller_profiles sp where sp.id = s.seller_id and not sp.suspended
    )
    and (p_km is null or d.km <= p_km)
  order by d.km, s.id
$$;
revoke execute on function public.services_near(double precision, double precision, double precision, text) from public;
grant execute on function public.services_near(double precision, double precision, double precision, text)
  to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Categories: the ones with artwork in the app, and Other Services last.
-- ---------------------------------------------------------------------------
insert into public.categories (name, slug, description, icon, sort_order, is_active) values
  ('Device Repair',           'device-repair',     'Phones, laptops and computers', 'devices',         26, true),
  ('Auto Repair',             'auto-repair',       'Vehicle checks and repairs',    'car_repair',      27, true),
  ('Tailoring & Alterations', 'tailoring',         'Alterations and repairs',       'checkroom',       28, true),
  ('Home Organisation',       'home-organization', 'Decluttering and storage',      'shelves',         29, true),
  ('Personal Fitness',        'fitness',           'Training at home',              'fitness_center',  30, true),
  ('Solar Services',          'solar',             'Solar panels and upkeep',       'solar_power',     31, true),
  ('Other Services',          'other',             'Anything not listed',           'more_horiz',      99, true)
on conflict (slug) do nothing;

-- Two subcategories for each category that has none (names match the artwork).
with wanted(cat, name, slug, sort_order) as (values
  ('carpentry', 'Furniture Assembly', 'furniture-assembly', 1), ('carpentry', 'Woodwork Repairs', 'woodwork-repairs', 2),
  ('moving', 'Packing Help', 'packing-help', 1), ('moving', 'Furniture Moving', 'furniture-moving', 2),
  ('gardening', 'Garden Maintenance', 'garden-maintenance', 1), ('gardening', 'Lawn Care', 'lawn-care', 2),
  ('appliance-repair', 'Washing Machine Repair', 'washing-machine-repair', 1), ('appliance-repair', 'Fridge Repair', 'fridge-repair', 2),
  ('pest-control', 'Termite Treatment', 'termite-treatment', 1), ('pest-control', 'Household Pest Control', 'household-pest-control', 2),
  ('cooking', 'Home Cooking', 'home-cooking', 1), ('cooking', 'Catering', 'catering', 2),
  ('laundry', 'Wash and Fold', 'wash-and-fold', 1), ('laundry', 'Ironing', 'ironing', 2),
  ('events', 'Event Setup', 'event-setup', 1), ('events', 'Event Staff', 'event-staff', 2),
  ('elderly-care', 'Companionship', 'companionship', 1), ('elderly-care', 'Daily Living Support', 'daily-living-support', 2),
  ('baby-care', 'Babysitting', 'babysitting', 1), ('baby-care', 'Nanny Support', 'nanny-support', 2),
  ('pet-care', 'Dog Walking', 'dog-walking', 1), ('pet-care', 'Pet Sitting', 'pet-sitting', 2),
  ('masonry', 'Tiling', 'tiling', 1), ('masonry', 'Plastering', 'plastering', 2),
  ('welding', 'Gate Repair', 'gate-repair', 1), ('welding', 'Metal Fabrication', 'metal-fabrication', 2),
  ('security', 'CCTV Installation', 'cctv-installation', 1), ('security', 'Alarm Installation', 'alarm-installation', 2),
  ('internet', 'Wi-Fi Setup', 'wi-fi-setup', 1), ('internet', 'Network Repairs', 'network-repairs', 2),
  ('device-repair', 'Phone Repair', 'phone-repair', 1), ('device-repair', 'Computer Repair', 'computer-repair', 2),
  ('auto-repair', 'Vehicle Diagnostics', 'vehicle-diagnostics', 1), ('auto-repair', 'Battery Replacement', 'battery-replacement', 2),
  ('tailoring', 'Clothing Alterations', 'clothing-alterations', 1), ('tailoring', 'Zipper Repair', 'zipper-repair', 2),
  ('home-organization', 'Closet Organisation', 'closet-organization', 1), ('home-organization', 'Decluttering', 'decluttering', 2),
  ('fitness', 'Personal Training', 'personal-training', 1), ('fitness', 'Mobility Sessions', 'mobility-sessions', 2),
  ('solar', 'Solar Installation', 'solar-installation', 1), ('solar', 'Solar Maintenance', 'solar-maintenance', 2)
)
insert into public.subcategories (category_id, name, slug, sort_order)
select c.id, w.name, w.slug, w.sort_order
from wanted w
join public.categories c on c.slug = w.cat
where not exists (
  select 1 from public.subcategories s
  where s.category_id = c.id and s.slug not in (select w2.slug from wanted w2 where w2.cat = w.cat)
)
on conflict (category_id, slug) do nothing;

-- ---------------------------------------------------------------------------
-- Words added in the console for the content filter. Only the server reads
-- and writes them.
-- ---------------------------------------------------------------------------
create table if not exists public.blocked_words (
  word       text primary key,
  added_by   uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint blocked_words_shape check (word = lower(btrim(word)) and length(word) between 2 and 60)
);
alter table public.blocked_words enable row level security;
revoke all on public.blocked_words from anon, authenticated;
