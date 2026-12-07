-- ============================================================================
-- 0016 Service photos (portfolio)
--
-- Sellers can show up to six photos of their work on each ad. The photos are
-- shown in a carousel at the top of the service page.
--
-- Same rules as every other upload since 0012: the browser never writes to
-- the table or the bucket. The app's server checks the seller owns the ad,
-- re-encodes the photo (cleanImage removes location and camera data), stores
-- it in the service-photos bucket with the service role and adds the row.
-- The database itself refuses a seventh photo, whoever writes.
-- Safe to run more than once.
-- ============================================================================

create table if not exists public.service_photos (
  id         uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services(id) on delete cascade,
  path       text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists idx_service_photos_service
  on public.service_photos(service_id, sort_order);
create unique index if not exists idx_service_photos_path on public.service_photos(path);

-- The file must sit in the ad's own folder of the bucket: <service id>/<name>.
alter table public.service_photos drop constraint if exists service_photos_path_check;
alter table public.service_photos add constraint service_photos_path_check check (
  length(path) <= 200 and path like service_id::text || '/%' and path not like '%..%'
);

-- At most six photos per ad. The ad's row is locked first, so two uploads at
-- the same moment cannot both slip in as the sixth.
create or replace function public.limit_service_photos()
returns trigger language plpgsql set search_path = public as $$
declare
  v_count integer;
begin
  perform 1 from public.services where id = new.service_id for update;
  select count(*) into v_count from public.service_photos where service_id = new.service_id;
  if v_count >= 6 then
    raise exception 'An ad can have at most 6 photos.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_limit_service_photos on public.service_photos;
create trigger trg_limit_service_photos
  before insert on public.service_photos
  for each row execute function public.limit_service_photos();
revoke execute on function public.limit_service_photos() from public, anon, authenticated;

-- Row-level security: anyone may see the photos of a live ad (same rule as
-- the ad itself: active and the seller is not suspended); the seller sees
-- their own at any time; admins see all. No browser writes at all.
alter table public.service_photos enable row level security;
drop policy if exists "photos readable with active service" on public.service_photos;
create policy "photos readable with active service" on public.service_photos
  for select using (
    exists (
      select 1 from public.services s
      join public.seller_profiles sp on sp.id = s.seller_id
      where s.id = service_photos.service_id
        and s.status = 'active' and not sp.suspended
    )
  );
drop policy if exists "seller reads own service photos" on public.service_photos;
create policy "seller reads own service photos" on public.service_photos
  for select using (
    exists (
      select 1 from public.services s
      where s.id = service_photos.service_id and s.seller_id = public.current_seller_id()
    )
    or public.is_admin()
  );
revoke insert, update, delete on public.service_photos from anon, authenticated;
grant select on public.service_photos to anon, authenticated;
grant select, insert, update, delete on public.service_photos to service_role;

-- ---------------------------------------------------------------------------
-- Storage: a public bucket (the photos are shown to everyone, like the ad),
-- JPEG only (cleanImage always writes JPEG), at most 2 MB a file. There are
-- no insert, update or delete policies, so only the server's service role
-- can write to it.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('service-photos', 'service-photos', true, 2097152, array['image/jpeg'])
on conflict (id) do update set
  public = true,
  file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg'];

drop policy if exists "service photo upload" on storage.objects;
drop policy if exists "service photo update" on storage.objects;
drop policy if exists "service photo delete" on storage.objects;
