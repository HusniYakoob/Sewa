-- 0030: the seller's public page.
--
--   * seller_profiles.handle: the seller's own address, sewa.lk/s/<handle>
--     (3 to 30 lowercase letters, numbers and hyphens). Every seller gets
--     one made from their name; they can change it.
--   * seller_profiles.headline: one short public line under the name
--     ("Electrician in Colombo, 8 years").
--   * seller_profiles.profile_public: Public or Private. Private hides the
--     profile page, share card and work photos from others; the seller's
--     live ads stay bookable.
--   * seller_photos: photos of past work (portfolio), written by the server
--     only. How many a seller can keep is set per plan (plans.portfolio_limit).
--   * Storage bucket seller-photos (public, JPEG).

alter table public.seller_profiles add column if not exists handle text;
alter table public.seller_profiles add column if not exists headline text;
alter table public.seller_profiles add column if not exists profile_public boolean not null default true;

alter table public.seller_profiles drop constraint if exists seller_profiles_handle_shape;
alter table public.seller_profiles add constraint seller_profiles_handle_shape
  check (handle is null or handle ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$');
alter table public.seller_profiles drop constraint if exists seller_profiles_headline_len;
alter table public.seller_profiles add constraint seller_profiles_headline_len
  check (headline is null or length(headline) <= 80);
create unique index if not exists seller_profiles_handle_key on public.seller_profiles (handle);

-- A handle made from the person's name and a few letters of the row id, so
-- it is unique without asking. Names in Sinhala or Tamil letters give
-- "seller-xxxxx".
create or replace function public.default_seller_handle(p_name text, p_id uuid)
returns text language sql immutable set search_path = public as $$
  select coalesce(
    nullif(left(trim(both '-' from regexp_replace(lower(coalesce(p_name, '')), '[^a-z0-9]+', '-', 'g')), 22), ''),
    'seller'
  ) || '-' || substr(md5(p_id::text), 1, 5);
$$;

update public.seller_profiles sp
   set handle = public.default_seller_handle(p.full_name, sp.id)
  from public.profiles p
 where p.id = sp.user_id and sp.handle is null;

create or replace function public.set_default_seller_handle()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.handle is null then
    new.handle := public.default_seller_handle(
      (select full_name from public.profiles where id = new.user_id), new.id);
  end if;
  return new;
end;
$$;
drop trigger if exists trg_seller_default_handle on public.seller_profiles;
create trigger trg_seller_default_handle
  before insert on public.seller_profiles
  for each row execute function public.set_default_seller_handle();

-- Sellers may now also change their headline, handle and Public or Private.
create or replace function public.guard_seller_profile_write()
returns trigger language plpgsql set search_path = public as $$
declare
  v public.seller_profiles;
begin
  if public.is_trusted_writer() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    select id, commission_rate into new.plan_id, new.commission_rate
      from public.plans where key = 'starter';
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
  v.headline := new.headline;
  v.handle := new.handle;
  v.profile_public := new.profile_public;
  v.updated_at := new.updated_at;
  return v;
end;
$$;

-- ---------------------------------------------------------------------------
-- Work photos (portfolio)
-- ---------------------------------------------------------------------------
alter table public.plans add column if not exists portfolio_limit integer not null default 4;
update public.plans set portfolio_limit = 4 where key = 'starter';
update public.plans set portfolio_limit = 20 where key = 'pro';
update public.plans set portfolio_limit = 40 where key = 'business';

create table if not exists public.seller_photos (
  id          uuid primary key default gen_random_uuid(),
  seller_id   uuid not null references public.seller_profiles(id) on delete cascade,
  path        text not null,
  caption     text check (caption is null or length(caption) <= 140),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists seller_photos_seller_idx on public.seller_photos (seller_id, sort_order);

alter table public.seller_photos enable row level security;
revoke insert, update, delete on public.seller_photos from anon, authenticated;

-- Everyone sees the work photos of a public seller who is not suspended; the
-- seller always sees their own; the console sees all. Writes go through the
-- server only (no client policy).
drop policy if exists "seller photos readable" on public.seller_photos;
create policy "seller photos readable" on public.seller_photos
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.seller_profiles sp
      where sp.id = seller_photos.seller_id
        and (sp.user_id = auth.uid() or (sp.profile_public and not sp.suspended))
    )
  );

-- The plan's limit holds whoever adds the photo.
create or replace function public.guard_seller_photo_limit()
returns trigger language plpgsql set search_path = public as $$
declare
  v_limit integer;
  v_count integer;
begin
  select coalesce(pl.portfolio_limit, 4) into v_limit
    from public.seller_profiles sp left join public.plans pl on pl.id = sp.plan_id
   where sp.id = new.seller_id;
  select count(*) into v_count from public.seller_photos where seller_id = new.seller_id;
  if v_count >= coalesce(v_limit, 4) then
    raise exception 'work photos are full for your plan' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_seller_photo_limit on public.seller_photos;
create trigger trg_seller_photo_limit
  before insert on public.seller_photos
  for each row execute function public.guard_seller_photo_limit();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('seller-photos', 'seller-photos', true, 2097152, array['image/jpeg'])
on conflict (id) do update set
  public = true,
  file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg'];
