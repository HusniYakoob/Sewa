-- 0047: push notifications for the phone apps (docs/PHONE_APPS.md).
--
-- Each phone that allows notifications registers a token: an FCM token on
-- Android, an Apple device token on the iPhone. queue_notification adds a
-- 'push' row to the outbox next to the email and the text, following the
-- same Bookings and Messages switches; the server sends it (push.ts) and
-- removes tokens the phone no longer accepts. Deleting an account removes
-- its tokens (cascade).

create table if not exists public.push_devices (
  token        text primary key check (length(token) between 20 and 4096),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  platform     text not null check (platform in ('android', 'ios')),
  app_version  text check (app_version ~ '^[0-9]{1,4}(\.[0-9]{1,4}){0,3}$'),
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index if not exists idx_push_devices_user on public.push_devices(user_id);

alter table public.push_devices enable row level security;
drop policy if exists push_devices_select_own on public.push_devices;
create policy push_devices_select_own on public.push_devices
  for select to authenticated using (user_id = auth.uid());
drop policy if exists push_devices_delete_own on public.push_devices;
create policy push_devices_delete_own on public.push_devices
  for delete to authenticated using (user_id = auth.uid());
revoke all on public.push_devices from anon, authenticated;
grant select, delete on public.push_devices to authenticated;

-- Register this phone for the signed-in person. A phone that changes
-- account moves its token to the new one, so alerts never go to the
-- previous person. At most 10 phones each: the oldest is dropped.
create or replace function public.register_push_device(p_token text, p_platform text, p_app_version text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if p_token is null or length(p_token) not between 20 and 4096 or p_token !~ '^[A-Za-z0-9:_.-]+$' then
    raise exception 'Bad token' using errcode = '22023';
  end if;
  if p_platform not in ('android', 'ios') then
    raise exception 'Bad platform' using errcode = '22023';
  end if;
  if p_app_version is not null and p_app_version !~ '^[0-9]{1,4}(\.[0-9]{1,4}){0,3}$' then
    p_app_version := null;
  end if;
  insert into push_devices (token, user_id, platform, app_version)
  values (p_token, v_user, p_platform, p_app_version)
  on conflict (token) do update
    set user_id = excluded.user_id, platform = excluded.platform,
        app_version = coalesce(excluded.app_version, push_devices.app_version),
        created_at = case when push_devices.user_id = excluded.user_id then push_devices.created_at else now() end,
        last_seen_at = now();
  delete from push_devices
  where user_id = v_user
    and token in (select token from push_devices where user_id = v_user order by last_seen_at desc offset 10);
end;
$$;
revoke execute on function public.register_push_device(text, text, text) from public, anon;
grant execute on function public.register_push_device(text, text, text) to authenticated;

-- The outbox gains a third channel.
alter table public.notification_outbox drop constraint if exists notification_outbox_channel_check;
alter table public.notification_outbox add constraint notification_outbox_channel_check
  check (channel in ('email', 'sms', 'push'));

-- As in 0014, plus the push row: for everything that appears in the
-- notification list, and for chat messages straight away (the chat email
-- still waits 10 minutes). Only for people with the app on a phone.
create or replace function public.queue_notification(
  p_user uuid, p_kind text, p_data jsonb default '{}'::jsonb, p_link text default null,
  p_in_app boolean default true, p_send_after timestamptz default now()
)
returns void language plpgsql security definer set search_path = public as $$
declare
  s record;
  p record;
  v_channels text[] := notification_channels(p_kind);
  v_sms_on boolean;
  v_switch_on boolean;
begin
  if p_user is null then
    return;
  end if;
  if p_in_app then
    insert into notifications (user_id, kind, data, link) values (p_user, p_kind, p_data, p_link);
  end if;

  select * into s from notification_settings where user_id = p_user;
  select email, phone, phone_verified, full_name into p from profiles where id = p_user;
  select enabled into v_sms_on from app_settings where key = 'sms_alerts';

  -- Account events (verification, strikes, payouts, refunds) always go out;
  -- booking events follow the Bookings switch; chat follows the Messages one.
  v_switch_on := (p_kind <> 'new_message' or coalesce(s.messages, true))
     and (p_kind not like 'booking%' and p_kind not like 'request%' and p_kind not like 'job%'
          or coalesce(s.bookings, true));

  if 'email' = any(v_channels) and p.email is not null and v_switch_on then
    insert into notification_outbox (user_id, channel, kind, data, link, send_after)
    values (p_user, 'email', p_kind, p_data, p_link, p_send_after);
  end if;

  if 'sms' = any(v_channels) and coalesce(v_sms_on, false) and p.phone is not null
     and p.phone_verified and coalesce(s.bookings, true) then
    insert into notification_outbox (user_id, channel, kind, data, link, send_after)
    values (p_user, 'sms', p_kind, p_data, p_link, p_send_after);
  end if;

  if (p_in_app or p_kind = 'new_message') and v_switch_on
     and exists (select 1 from push_devices where user_id = p_user) then
    insert into notification_outbox (user_id, channel, kind, data, link, send_after)
    values (p_user, 'push', p_kind, p_data, p_link,
            case when p_kind = 'new_message' then least(p_send_after, now()) else p_send_after end);
  end if;
end;
$$;
revoke execute on function public.queue_notification(uuid, text, jsonb, text, boolean, timestamptz) from public, anon, authenticated;
grant execute on function public.queue_notification(uuid, text, jsonb, text, boolean, timestamptz) to service_role;
