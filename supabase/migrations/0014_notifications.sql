-- ============================================================================
-- 0014 Notifications
--
-- One way to tell people what happened, used by the app's server and by the
-- scheduled database job alike:
--   queue_notification(user, kind, data, link)
--     * adds a line to the person's in-app list (the bell),
--     * queues an email and, for urgent booking events, a text message, in
--       notification_outbox, depending on the person's settings.
-- The server sends the queue straight away. For anything due later (chat
-- emails, reminders, expired requests queued by the database itself), the
-- scheduler calls the server once a minute, only when something is due
-- (ping_outbox, needs the pg_net extension and two Vault secrets; see
-- docs/SETUP_STEPS.md).
-- Words are not stored: the app writes them in the reader's language when it
-- shows or sends each notification (src/i18n/messages/notify.ts).
-- ============================================================================

-- The language each person chose, so emails and texts use it too.
alter table public.profiles add column if not exists locale text not null default 'en';
alter table public.profiles drop constraint if exists profiles_locale_check;
alter table public.profiles add constraint profiles_locale_check check (locale in ('en', 'si', 'ta'));

-- In-app list ----------------------------------------------------------------
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  kind       text not null,
  data       jsonb not null default '{}'::jsonb,
  link       text,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_notifications_user on public.notifications(user_id, created_at desc);
create index if not exists idx_notifications_unread on public.notifications(user_id) where read_at is null;
alter table public.notifications enable row level security;
drop policy if exists "own notifications readable" on public.notifications;
create policy "own notifications readable" on public.notifications
  for select using (user_id = auth.uid());
drop policy if exists "own notifications mark read" on public.notifications;
create policy "own notifications mark read" on public.notifications
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
-- People may only set read_at on their own lines.
revoke insert, update, delete on public.notifications from anon, authenticated;
grant update (read_at) on public.notifications to authenticated;

-- Settings (the switches in Settings, Notifications) --------------------------
create table if not exists public.notification_settings (
  user_id        uuid primary key references public.profiles(id) on delete cascade,
  bookings       boolean not null default true,  -- bookings and payments: email and text
  messages       boolean not null default true,  -- email about unread chat messages
  promo          boolean not null default false, -- news and offers (nothing sent yet)
  updated_at     timestamptz not null default now()
);
alter table public.notification_settings enable row level security;
drop policy if exists "own notification settings" on public.notification_settings;
create policy "own notification settings" on public.notification_settings
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Send queue -----------------------------------------------------------------
create table if not exists public.notification_outbox (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  channel    text not null check (channel in ('email', 'sms')),
  kind       text not null,
  data       jsonb not null default '{}'::jsonb,
  link       text,
  send_after timestamptz not null default now(),
  claimed_at timestamptz,
  sent_at    timestamptz,
  skipped    text,
  attempts   integer not null default 0,
  last_error text,
  created_at timestamptz not null default now()
);
create index if not exists idx_outbox_due on public.notification_outbox(send_after)
  where sent_at is null and skipped is null;
alter table public.notification_outbox enable row level security;

-- A console switch for text messages (they cost money), off at first.
alter table public.app_settings drop constraint if exists app_settings_key_check;
alter table public.app_settings add constraint app_settings_key_check check (key in (
  'signups', 'bookings', 'payments', 'boosts', 'pro_plans', 'corporate', 'maintenance', 'sms_alerts'));
insert into public.app_settings (key, enabled) values ('sms_alerts', false) on conflict (key) do nothing;

-- Which kinds go by which channel ---------------------------------------------
-- Urgent booking events also go by text message (when switched on).
create or replace function public.notification_channels(p_kind text)
returns text[] language sql immutable as $$
  select case
    when p_kind in ('booking_request', 'request_expiring', 'booking_accepted', 'booking_expired')
      then array['email', 'sms']
    when p_kind in ('seller_arrived')
      then array['sms']
    when p_kind in ('new_message')
      then array['email']
    else array['email']
  end;
$$;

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

  -- Account events (verification, strikes, payouts, refunds) always email;
  -- booking events follow the Bookings switch; chat follows the Messages one.
  if 'email' = any(v_channels) and p.email is not null
     and (p_kind <> 'new_message' or coalesce(s.messages, true))
     and (p_kind not like 'booking%' and p_kind not like 'request%' and p_kind not like 'job%'
          or coalesce(s.bookings, true)) then
    insert into notification_outbox (user_id, channel, kind, data, link, send_after)
    values (p_user, 'email', p_kind, p_data, p_link, p_send_after);
  end if;

  if 'sms' = any(v_channels) and coalesce(v_sms_on, false) and p.phone is not null
     and p.phone_verified and coalesce(s.bookings, true) then
    insert into notification_outbox (user_id, channel, kind, data, link, send_after)
    values (p_user, 'sms', p_kind, p_data, p_link, p_send_after);
  end if;
end;
$$;

-- The server claims due messages in small batches, so two runs never send
-- the same one twice. A claim older than 10 minutes counts as failed.
create or replace function public.claim_outbox(p_limit integer default 25)
returns setof public.notification_outbox
language sql security definer set search_path = public as $$
  update notification_outbox o set claimed_at = now(), attempts = o.attempts + 1
  where o.id in (
    select id from notification_outbox
    where sent_at is null and skipped is null and send_after <= now() and attempts < 5
      and (claimed_at is null or claimed_at < now() - interval '10 minutes')
    order by send_after
    limit p_limit
    for update skip locked
  )
  returning o.*;
$$;

-- Booking details every notification about a booking carries.
create or replace function public.booking_notice_data(p_booking uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'booking_id', b.id,
    'service', s.title,
    'scheduled_at', b.scheduled_at,
    'total', b.total_charged,
    'seller_net', b.seller_net,
    'buyer_name', bp.full_name,
    'seller_name', sp_p.full_name
  )
  from bookings b
  join services s on s.id = b.service_id
  join profiles bp on bp.id = b.buyer_id
  join seller_profiles sp on sp.id = b.seller_id
  join profiles sp_p on sp_p.id = sp.user_id
  where b.id = p_booking;
$$;

-- Reminders ------------------------------------------------------------------
alter table public.bookings add column if not exists expiry_reminded_at timestamptz;
alter table public.bookings add column if not exists job_reminded_at timestamptz;

create or replace function public.queue_reminders()
returns integer language plpgsql security definer set search_path = public as $$
declare
  r record;
  n integer := 0;
begin
  -- 6 hours left to answer a paid request.
  for r in
    select b.id, sp.user_id as seller_user
    from bookings b join seller_profiles sp on sp.id = b.seller_id
    where b.status = 'pending' and b.paid_at is not null and b.expiry_reminded_at is null
      and b.request_expires_at > now() and b.request_expires_at <= now() + interval '6 hours'
      and b.request_expires_at > b.paid_at + interval '6 hours'
    for update of b skip locked
  loop
    update bookings set expiry_reminded_at = now() where id = r.id;
    perform queue_notification(r.seller_user, 'request_expiring', booking_notice_data(r.id), '/booking/' || r.id);
    n := n + 1;
  end loop;

  -- The day before an accepted job, to both people.
  for r in
    select b.id, b.buyer_id, sp.user_id as seller_user
    from bookings b join seller_profiles sp on sp.id = b.seller_id
    where b.status = 'accepted' and b.job_reminded_at is null
      and b.scheduled_at > now() + interval '2 hours' and b.scheduled_at <= now() + interval '24 hours'
      and b.accepted_at < b.scheduled_at - interval '24 hours'
    for update of b skip locked
  loop
    update bookings set job_reminded_at = now() where id = r.id;
    perform queue_notification(r.buyer_id, 'job_reminder', booking_notice_data(r.id), '/booking/' || r.id);
    perform queue_notification(r.seller_user, 'job_reminder', booking_notice_data(r.id), '/booking/' || r.id);
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- The 10-minute job now also tells both people when a request expires.
create or replace function public.expire_stale_requests()
returns integer language plpgsql security definer set search_path = public as $$
declare
  r record;
  v_expired integer := 0;
begin
  for r in
    select b.id, b.buyer_id, b.total_charged, p.id as payment_id, sp.user_id as seller_user
    from bookings b
    join payments p on p.booking_id = b.id and p.status = 'succeeded'
    join seller_profiles sp on sp.id = b.seller_id
    where b.status = 'pending' and b.paid_at is not null and b.request_expires_at <= now()
    for update of b skip locked
  loop
    update bookings set status = 'cancelled', cancelled_at = now(), cancelled_by = 'system',
      cancel_reason = 'The provider did not answer in time.', cancellation_fee = 0
    where id = r.id;
    update payments set escrow_status = 'refunded' where id = r.payment_id;
    insert into refunds (payment_id, booking_id, requester_id, amount, reason, explanation,
                         status, refund_method, kind, approved_at)
    values (r.payment_id, r.id, r.buyer_id, r.total_charged, 'no_show',
            'Automatic full refund: the provider did not answer in time.',
            'approved', 'original', 'expiry', now())
    on conflict (booking_id, kind) do nothing;
    perform queue_notification(r.buyer_id, 'booking_expired', booking_notice_data(r.id), '/bookings');
    perform queue_notification(r.seller_user, 'request_missed', booking_notice_data(r.id), '/bookings');
    v_expired := v_expired + 1;
  end loop;

  update bookings set status = 'cancelled', cancelled_at = now(), cancelled_by = 'system',
    cancel_reason = 'Payment was not completed.'
  where status = 'pending' and paid_at is null
    and (created_at < now() - interval '24 hours' or scheduled_at < now());

  update seller_strikes set removed_at = now(), removed_note = 'Expired after 90 days'
  where removed_at is null and created_at <= now() - interval '90 days';
  perform recount_seller_strikes(sp.id)
  from seller_profiles sp where sp.strikes > 0;

  update boosts set status = 'expired' where status = 'active' and ends_at <= now();

  perform queue_reminders();

  -- Tidy: read in-app lines older than 90 days, sent queue items older than 30.
  delete from notifications where read_at is not null and created_at < now() - interval '90 days';
  delete from notification_outbox where (sent_at is not null or skipped is not null)
    and created_at < now() - interval '30 days';
  return v_expired;
end;
$$;

-- Once a minute: if anything is due, ask the server to send it.
create or replace function public.ping_outbox()
returns void language plpgsql security definer set search_path = public as $$
declare
  v_url text;
  v_secret text;
begin
  if not exists (
    select 1 from notification_outbox
    where sent_at is null and skipped is null and send_after <= now() and attempts < 5
  ) then
    return;
  end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'sewa_outbox_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'sewa_outbox_secret';
  if v_url is null or v_secret is null then
    return;
  end if;
  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-outbox-secret', v_secret),
    body := '{}'::jsonb
  );
end;
$$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron')
     and exists (select 1 from pg_extension where extname = 'pg_net') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'sewa-send-notifications';
    perform cron.schedule('sewa-send-notifications', '* * * * *', 'select public.ping_outbox()');
  end if;
end;
$$;

revoke execute on function public.ping_outbox() from public, anon, authenticated;
revoke execute on function public.queue_notification(uuid, text, jsonb, text, boolean, timestamptz) from public, anon, authenticated;
revoke execute on function public.claim_outbox(integer) from public, anon, authenticated;
revoke execute on function public.booking_notice_data(uuid) from public, anon, authenticated;
revoke execute on function public.queue_reminders() from public, anon, authenticated;
revoke execute on function public.expire_stale_requests() from public, anon, authenticated;
grant execute on function public.queue_notification(uuid, text, jsonb, text, boolean, timestamptz) to service_role;
grant execute on function public.claim_outbox(integer) to service_role;
grant execute on function public.booking_notice_data(uuid) to service_role;
grant execute on function public.queue_reminders() to service_role;
grant execute on function public.expire_stale_requests() to service_role;
