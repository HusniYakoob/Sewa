-- ============================================================================
-- 0036: Help chats with Sewa, SOS alerts and the reports queue.
--
-- A person opens a help chat about a booking (or about their account or a
-- payment), picks the problem, and writes to Sewa. Staff answer from the
-- console Support Inbox, which is sorted safety first, then money, then the
-- rest. Staff notes marked internal are never shown to the person.
-- SOS opens a safety chat at once and raises an alert that the console shows
-- above everything else. Solved help chats are erased after a year.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Help chats
-- ---------------------------------------------------------------------------
create table if not exists public.support_tickets (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references public.profiles(id) on delete cascade,
  booking_id           uuid references public.bookings(id) on delete set null,
  topic                text not null check (topic in (
                         'late', 'no_show', 'not_home', 'not_finished', 'price_changed',
                         'damage', 'unsafe', 'refund', 'payment', 'account', 'other')),
  queue                text not null default 'general' check (queue in ('safety', 'money', 'general')),
  status               text not null default 'open' check (status in ('open', 'waiting', 'solved')),
  assigned_to          uuid references public.profiles(id) on delete set null,
  last_message_at      timestamptz not null default now(),
  last_user_message_at timestamptz not null default now(),
  user_read_at         timestamptz not null default now(),
  rating               smallint check (rating between 1 and 5),
  rating_note          text check (rating_note is null or length(rating_note) <= 500),
  solved_at            timestamptz,
  created_at           timestamptz not null default now()
);
create index if not exists support_tickets_user_idx on public.support_tickets (user_id, last_message_at desc);
create index if not exists support_tickets_queue_idx on public.support_tickets (status, queue, last_user_message_at);

create table if not exists public.support_messages (
  id         uuid primary key default gen_random_uuid(),
  ticket_id  uuid not null references public.support_tickets(id) on delete cascade,
  sender_id  uuid references public.profiles(id) on delete set null,
  from_staff boolean not null default false,
  internal   boolean not null default false,
  body       text not null check (length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  check (not internal or from_staff)
);
create index if not exists support_messages_ticket_idx on public.support_messages (ticket_id, created_at);

alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;
revoke all on public.support_tickets from anon, authenticated;
revoke all on public.support_messages from anon, authenticated;
grant select on public.support_tickets to authenticated;
grant select on public.support_messages to authenticated;

drop policy if exists "own help chats" on public.support_tickets;
create policy "own help chats" on public.support_tickets for select
  using (user_id = auth.uid() or public.is_admin());

-- Internal staff notes stay in the console.
drop policy if exists "own help messages" on public.support_messages;
create policy "own help messages" on public.support_messages for select
  using (
    public.is_admin()
    or (not internal and exists (
      select 1 from public.support_tickets t where t.id = ticket_id and t.user_id = auth.uid()
    ))
  );

-- Which line of the inbox a problem goes to.
create or replace function public.support_queue(p_topic text)
returns text language sql immutable set search_path = public as $$
  select case
    when p_topic = 'unsafe' then 'safety'
    when p_topic in ('refund', 'payment', 'price_changed', 'damage') then 'money'
    else 'general'
  end;
$$;

-- Open a help chat with its first message. A booking must be one's own.
create or replace function public.open_support_ticket(p_topic text, p_booking uuid, p_body text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  if p_topic is null or p_topic not in ('late', 'no_show', 'not_home', 'not_finished', 'price_changed',
                                         'damage', 'unsafe', 'refund', 'payment', 'account', 'other') then
    raise exception 'bad_topic' using errcode = 'P0001';
  end if;
  if p_body is null or length(btrim(p_body)) = 0 or length(p_body) > 2000 then
    raise exception 'bad_body' using errcode = 'P0001';
  end if;
  if p_booking is not null and not exists (
    select 1 from bookings b
    where b.id = p_booking
      and (b.buyer_id = auth.uid() or b.seller_id = current_seller_id())
  ) then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  if (select count(*) from support_tickets where user_id = auth.uid() and status <> 'solved') >= 5 then
    raise exception 'too_many' using errcode = 'P0004';
  end if;

  insert into support_tickets (user_id, booking_id, topic, queue)
  values (auth.uid(), p_booking, p_topic, support_queue(p_topic))
  returning id into v_id;
  insert into support_messages (ticket_id, sender_id, body)
  values (v_id, auth.uid(), btrim(p_body));
  return v_id;
end;
$$;

-- The person writes again. A solved chat opens again.
create or replace function public.reply_support(p_ticket uuid, p_body text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_body is null or length(btrim(p_body)) = 0 or length(p_body) > 2000 then
    raise exception 'bad_body' using errcode = 'P0001';
  end if;
  if not exists (select 1 from support_tickets where id = p_ticket and user_id = auth.uid()) then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  insert into support_messages (ticket_id, sender_id, body) values (p_ticket, auth.uid(), btrim(p_body));
  update support_tickets
  set status = 'open', solved_at = null, last_message_at = now(),
      last_user_message_at = now(), user_read_at = now()
  where id = p_ticket;
end;
$$;

create or replace function public.mark_support_read(p_ticket uuid)
returns void language sql security definer set search_path = public as $$
  update support_tickets set user_read_at = now() where id = p_ticket and user_id = auth.uid();
$$;

-- Rate the help once the chat is solved.
create or replace function public.rate_support(p_ticket uuid, p_rating int, p_note text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_rating is null or p_rating not between 1 and 5 or (p_note is not null and length(p_note) > 500) then
    raise exception 'bad_rating' using errcode = 'P0001';
  end if;
  update support_tickets set rating = p_rating, rating_note = nullif(btrim(p_note), '')
  where id = p_ticket and user_id = auth.uid() and status = 'solved';
  if not found then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- SOS
-- ---------------------------------------------------------------------------
create table if not exists public.sos_alerts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  booking_id   uuid references public.bookings(id) on delete set null,
  ticket_id    uuid references public.support_tickets(id) on delete set null,
  lat          double precision check (lat is null or lat between -90 and 90),
  lng          double precision check (lng is null or lng between -180 and 180),
  handled_at   timestamptz,
  handled_by   uuid references public.profiles(id) on delete set null,
  handled_note text check (handled_note is null or length(handled_note) <= 1000),
  created_at   timestamptz not null default now()
);
create index if not exists sos_alerts_open_idx on public.sos_alerts (created_at desc) where handled_at is null;
alter table public.sos_alerts enable row level security;
revoke all on public.sos_alerts from anon, authenticated;
grant select on public.sos_alerts to authenticated;
drop policy if exists "own sos" on public.sos_alerts;
create policy "own sos" on public.sos_alerts for select using (user_id = auth.uid() or public.is_admin());

-- Press SOS on a booking: opens a safety chat and an alert. Pressing again
-- within 10 minutes adds the new place to the same chat instead of a new one.
-- Returns the help chat's id.
create or replace function public.raise_sos(p_booking uuid, p_lat double precision, p_lng double precision, p_note text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_ticket uuid;
  v_body text := coalesce(nullif(btrim(p_note), ''), 'SOS');
begin
  if auth.uid() is null or p_booking is null or not exists (
    select 1 from bookings b
    where b.id = p_booking
      and (b.buyer_id = auth.uid() or b.seller_id = current_seller_id())
  ) then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  if length(v_body) > 2000 then
    v_body := left(v_body, 2000);
  end if;

  select ticket_id into v_ticket from sos_alerts
  where user_id = auth.uid() and booking_id = p_booking and handled_at is null
    and created_at > now() - interval '10 minutes' and ticket_id is not null
  order by created_at desc limit 1;

  if v_ticket is null then
    insert into support_tickets (user_id, booking_id, topic, queue)
    values (auth.uid(), p_booking, 'unsafe', 'safety')
    returning id into v_ticket;
  else
    update support_tickets
    set status = 'open', solved_at = null, last_message_at = now(), last_user_message_at = now()
    where id = v_ticket;
  end if;
  insert into support_messages (ticket_id, sender_id, body) values (v_ticket, auth.uid(), v_body);
  insert into sos_alerts (user_id, booking_id, ticket_id, lat, lng)
  values (auth.uid(), p_booking, v_ticket, p_lat, p_lng);
  return v_ticket;
end;
$$;

-- ---------------------------------------------------------------------------
-- Reports queue: who closed a report, when, and what was done.
-- ---------------------------------------------------------------------------
alter table public.reports add column if not exists resolved_at timestamptz;
alter table public.reports add column if not exists resolved_by uuid references public.profiles(id) on delete set null;
alter table public.reports add column if not exists resolution_note text;
alter table public.reports drop constraint if exists reports_resolution_length;
alter table public.reports add constraint reports_resolution_length
  check (resolution_note is null or length(resolution_note) <= 1000);

-- ---------------------------------------------------------------------------
-- Keep help chats a year after they are solved, then erase them.
-- ---------------------------------------------------------------------------
create or replace function public.erase_old_support()
returns integer language plpgsql security definer set search_path = public as $$
declare
  n integer;
begin
  delete from sos_alerts where created_at < now() - interval '365 days' and handled_at is not null;
  delete from support_tickets where status = 'solved' and solved_at < now() - interval '365 days';
  get diagnostics n = row_count;
  return n;
end;
$$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'sewa-erase-support';
    perform cron.schedule('sewa-erase-support', '20 21 * * *', 'select public.erase_old_support()');
  end if;
end;
$$;

-- Staff replies appear in the person's open help chat straight away.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'support_messages'
     ) then
    alter publication supabase_realtime add table public.support_messages;
  end if;
end;
$$;

-- Who may call what. Staff work goes through the server with the service key.
revoke all on function public.open_support_ticket(text, uuid, text) from public, anon;
revoke all on function public.reply_support(uuid, text) from public, anon;
revoke all on function public.mark_support_read(uuid) from public, anon;
revoke all on function public.rate_support(uuid, int, text) from public, anon;
revoke all on function public.raise_sos(uuid, double precision, double precision, text) from public, anon;
revoke all on function public.erase_old_support() from public, anon, authenticated;
grant execute on function public.open_support_ticket(text, uuid, text) to authenticated, service_role;
grant execute on function public.reply_support(uuid, text) to authenticated, service_role;
grant execute on function public.mark_support_read(uuid) to authenticated, service_role;
grant execute on function public.rate_support(uuid, int, text) to authenticated, service_role;
grant execute on function public.raise_sos(uuid, double precision, double precision, text) to authenticated, service_role;
