-- 0028: Sewa can hide an ad from the console.
--
-- Hiding takes an ad offline while Sewa looks into it, without removing it.
-- The seller sees it is hidden and why, but cannot put it back live: only the
-- console can show it again. Removing (review_status 'removed') stays the
-- final step for ads that break the rules.
--
--   * services.hidden_at, hidden_reason, hidden_by: set and cleared by the
--     server only (the console, with the service role).
--   * A hidden ad cannot be made active by anyone else, and sellers cannot
--     change the three columns.

alter table public.services add column if not exists hidden_at timestamptz;
alter table public.services add column if not exists hidden_reason text;
alter table public.services add column if not exists hidden_by uuid references public.profiles(id) on delete set null;

alter table public.services drop constraint if exists services_hidden_shape;
alter table public.services add constraint services_hidden_shape check (
  (hidden_reason is null or length(hidden_reason) <= 500)
  and (hidden_at is not null or (hidden_reason is null and hidden_by is null))
);

-- A hidden ad is never live, whoever writes it (the NIC trigger included).
alter table public.services drop constraint if exists services_hidden_offline;
alter table public.services add constraint services_hidden_offline check (hidden_at is null or status <> 'active');

create index if not exists services_hidden_idx on public.services (hidden_at) where hidden_at is not null;

create or replace function public.guard_service_hidden()
returns trigger language plpgsql set search_path = public as $$
begin
  if public.is_trusted_writer() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.hidden_at := null;
    new.hidden_reason := null;
    new.hidden_by := null;
  else
    new.hidden_at := old.hidden_at;
    new.hidden_reason := old.hidden_reason;
    new.hidden_by := old.hidden_by;
    if old.hidden_at is not null and new.status = 'active' then
      raise exception 'Sewa has hidden this ad. Contact Support to show it again.' using errcode = 'P0003';
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.guard_service_hidden() from public, anon, authenticated;

drop trigger if exists services_guard_hidden on public.services;
create trigger services_guard_hidden
  before insert or update on public.services
  for each row execute function public.guard_service_hidden();

-- ---------------------------------------------------------------------------
-- An approved ad waiting for the NIC goes live when the NIC is approved,
-- unless Sewa has hidden it (it waits until the console shows it again).
-- ---------------------------------------------------------------------------
create or replace function public.pause_ads_when_unverified()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.nic_verified and not new.nic_verified then
    update services set status = 'paused' where seller_id = new.id and status = 'active';
  elsif new.nic_verified and not old.nic_verified and not new.suspended then
    update services set status = 'active'
    where seller_id = new.id and status = 'draft' and review_status = 'approved'
      and deleted_at is null and hidden_at is null;
  end if;
  return new;
end;
$$;
revoke execute on function public.pause_ads_when_unverified() from public, anon, authenticated;
