-- ============================================================================
-- 0044: console roles
--
-- Every console account has one or more roles:
--   owner   everything, including the team, settings and privacy
--   support support inbox, SOS, reports, chats, bookings, people
--   money   money, refunds, payouts, chargebacks, invites, plans
--   trust   ads, tasks, ID checks, companies, words, fraud flags, bans
-- The app checks the role on every console page and action. Admins who
-- exist today become owners. Only the server can change roles: the column
-- is not in the browser's update grant.
--
-- Safe to run more than once.
-- ============================================================================

alter table public.profiles add column if not exists staff_roles text[] not null default '{}';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_staff_roles_check') then
    alter table public.profiles add constraint profiles_staff_roles_check
      check (staff_roles <@ array['owner', 'support', 'money', 'trust']::text[]);
  end if;
end;
$$;
update public.profiles set staff_roles = '{owner}' where role = 'admin' and staff_roles = '{}';

-- Add, change or remove a console account. Empty roles remove the person
-- from the team (they become a customer account again). A provider account
-- cannot join: staff use their own accounts. The last owner cannot be
-- removed, and nobody can take owner away from themselves.
create or replace function public.set_staff(p_target uuid, p_roles text[], p_by uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_role text;
  v_roles text[];
begin
  select role into v_role from profiles where id = p_target for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if v_role = 'seller' then
    return jsonb_build_object('ok', false, 'error', 'is_seller');
  end if;
  select coalesce(array_agg(distinct r order by r), '{}') into v_roles from unnest(coalesce(p_roles, '{}')) r;
  if not v_roles <@ array['owner', 'support', 'money', 'trust']::text[] then
    return jsonb_build_object('ok', false, 'error', 'bad_role');
  end if;
  if p_target = p_by and not ('owner' = any (v_roles)) then
    return jsonb_build_object('ok', false, 'error', 'self');
  end if;
  if not ('owner' = any (v_roles))
     and not exists (select 1 from profiles where role = 'admin' and 'owner' = any (staff_roles) and id <> p_target) then
    return jsonb_build_object('ok', false, 'error', 'last_owner');
  end if;

  if cardinality(v_roles) = 0 then
    if v_role <> 'admin' then
      return jsonb_build_object('ok', true, 'changed', false);
    end if;
    update profiles set role = 'buyer', staff_roles = '{}', active_context = 'buyer' where id = p_target;
  else
    update profiles set role = 'admin', staff_roles = v_roles where id = p_target;
  end if;
  return jsonb_build_object('ok', true, 'changed', true, 'roles', to_jsonb(v_roles));
end;
$$;
revoke execute on function public.set_staff(uuid, text[], uuid) from public, anon, authenticated;
grant execute on function public.set_staff(uuid, text[], uuid) to service_role;
