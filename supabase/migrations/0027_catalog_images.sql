-- 0027: images for categories and service types, set from the console.
--
-- Each category and service type may carry its own picture. When it has none,
-- the app keeps showing Sewa's own artwork (or the icon), so nothing changes
-- until an admin uploads one. Pictures live in a public bucket that only the
-- server (service role) writes to; buyers read them by their public link.

alter table public.categories add column if not exists image_url text;
alter table public.subcategories add column if not exists image_url text;

-- A stored picture is always one of ours: a link into the catalog-art bucket.
alter table public.categories drop constraint if exists categories_image_url_check;
alter table public.categories add constraint categories_image_url_check
  check (image_url is null or (length(image_url) <= 500 and image_url ~ '^https?://[^ ]+/storage/v1/object/public/catalog-art/'));
alter table public.subcategories drop constraint if exists subcategories_image_url_check;
alter table public.subcategories add constraint subcategories_image_url_check
  check (image_url is null or (length(image_url) <= 500 and image_url ~ '^https?://[^ ]+/storage/v1/object/public/catalog-art/'));

-- Public bucket, WebP only, 2 MB at most. No upload policy: browsers cannot
-- write here, only the console's server actions with the service role.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('catalog-art', 'catalog-art', true, 2097152, array['image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/webp'];
