-- ============================================================================
-- 0045: gender preference for home visits
--
--   * seller_profiles.gender: a provider may say woman or man, or leave it
--     empty. It is their own choice, changed on About You. Customers can
--     then ask to see only women or only men; a provider who has not said
--     does not appear under either.
--   * customer_prefs: a customer's lasting choice, applied to search until
--     they change it. Only the customer can read or change their own row.
--
-- Safe to run more than once.
-- ============================================================================

alter table public.seller_profiles add column if not exists gender text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'seller_profiles_gender_check') then
    alter table public.seller_profiles add constraint seller_profiles_gender_check check (gender in ('woman', 'man'));
  end if;
end;
$$;

-- The provider may change gender from the app; everything else stays as before.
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
  v.gender := new.gender;
  v.updated_at := new.updated_at;
  return v;
end;
$$;


create table if not exists public.customer_prefs (
  user_id         uuid primary key references public.profiles(id) on delete cascade,
  provider_gender text check (provider_gender in ('women', 'men')),
  updated_at      timestamptz not null default now()
);
alter table public.customer_prefs enable row level security;
drop policy if exists "own prefs read" on public.customer_prefs;
create policy "own prefs read" on public.customer_prefs for select using (user_id = auth.uid());
drop policy if exists "own prefs insert" on public.customer_prefs;
create policy "own prefs insert" on public.customer_prefs for insert with check (user_id = auth.uid());
drop policy if exists "own prefs update" on public.customer_prefs;
create policy "own prefs update" on public.customer_prefs for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "own prefs delete" on public.customer_prefs;
create policy "own prefs delete" on public.customer_prefs for delete using (user_id = auth.uid());
revoke all on public.customer_prefs from anon;
grant select, insert, update, delete on public.customer_prefs to authenticated;
