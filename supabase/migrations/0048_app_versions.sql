-- 0048: phone app versions (docs/PHONE_APPS.md).
--
-- For each app: the newest version in the store (Latest) and the oldest
-- that may still be used (Minimum). An app older than Latest shows a
-- dismissible "new version" note; older than Minimum, a screen that only
-- offers the update. Set in the console, Switches. Anyone may read them:
-- the app checks before sign-in too.

create table if not exists public.app_versions (
  platform   text primary key check (platform in ('android', 'ios')),
  latest     text not null check (latest ~ '^[0-9]{1,4}(\.[0-9]{1,4}){0,3}$'),
  minimum    text not null check (minimum ~ '^[0-9]{1,4}(\.[0-9]{1,4}){0,3}$'),
  store_url  text check (store_url is null or store_url ~ '^https://(play\.google\.com|apps\.apple\.com)/'),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);

-- "2.1.10" as {2,1,10}, so versions compare part by part as numbers.
create or replace function public.version_parts(p text)
returns int[] language sql immutable set search_path = public as $$
  select array_agg(x::int order by n) from unnest(string_to_array(p, '.')) with ordinality as t(x, n);
$$;

alter table public.app_versions drop constraint if exists app_versions_minimum_not_above_latest;
alter table public.app_versions add constraint app_versions_minimum_not_above_latest
  check (version_parts(minimum) <= version_parts(latest));

insert into public.app_versions (platform, latest, minimum, store_url) values
  ('android', '1.0.0', '1.0.0', 'https://play.google.com/store/apps/details?id=lk.sewa.app'),
  ('ios', '1.0.0', '1.0.0', null)
on conflict (platform) do nothing;

alter table public.app_versions enable row level security;
drop policy if exists app_versions_read on public.app_versions;
create policy app_versions_read on public.app_versions for select to anon, authenticated using (true);
revoke all on public.app_versions from anon, authenticated;
grant select on public.app_versions to anon, authenticated;
