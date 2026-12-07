-- 0015: a new seller always starts on the free Starter plan.
--
-- Until now the person's own session could create their seller_profiles row
-- with any plan_id (for example Pro) and so get a paid plan, and its lower
-- commission, without paying. The insert guard now always sets the Starter
-- plan and its commission; paid plans are only ever set by the server after
-- a confirmed payment (the PayHere webhook, which is a trusted writer).
-- Safe to run more than once.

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
  v.updated_at := new.updated_at;
  return v;
end;
$$;
