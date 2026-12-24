-- ---------------------------------------------------------------------------
-- Chat upgrades: unsend, delete for me, report a message, warnings, live ticks.
--
-- Unsend: the sender can take a text or photo back within 10 minutes. The
-- message stays in the thread as "Message Unsent"; what it said is moved to
-- message_unsent, which only the console can read, and is erased after 90
-- days (the privacy policy says so). Unsent photo files go to storage_trash,
-- which the server empties through the Storage API.
--
-- Delete for me: hides a message for one person only (message_hides).
--
-- Report a message: a row in reports with the message and a copy of what it
-- said at the time, so unsending it later does not remove the evidence.
--
-- Warnings: the server marks a message that asks to pay outside Sewa, shares
-- bank details or carries a link (messages.warning); both people see a note.
-- ---------------------------------------------------------------------------

alter table public.messages add column if not exists unsent_at timestamptz;
alter table public.messages add column if not exists warning text;
alter table public.messages drop constraint if exists messages_warning_check;
alter table public.messages add constraint messages_warning_check
  check (warning is null or warning in ('pay_outside', 'bank_details', 'link'));

-- True when the signed-in person is the buyer or the seller in this chat.
create or replace function public.in_conversation(p_conversation uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from conversations c
    where c.id = p_conversation
      and (c.buyer_id = auth.uid() or c.seller_id = current_seller_id())
  );
$$;
revoke all on function public.in_conversation(uuid) from public;
grant execute on function public.in_conversation(uuid) to authenticated, service_role;

-- What an unsent message said, for disputes. Console only.
create table if not exists public.message_unsent (
  message_id      uuid primary key references public.messages(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id       uuid not null references public.profiles(id),
  type            text not null,
  body            text,
  photo_url       text,
  sent_at         timestamptz not null,
  unsent_at       timestamptz not null default now()
);
create index if not exists idx_message_unsent_when on public.message_unsent(unsent_at);
alter table public.message_unsent enable row level security;
revoke all on public.message_unsent from anon, authenticated;
grant select on public.message_unsent to authenticated;
drop policy if exists "admin reads unsent" on public.message_unsent;
create policy "admin reads unsent" on public.message_unsent for select using (public.is_admin());

-- Files to remove from storage. The server empties it (Storage API only).
create table if not exists public.storage_trash (
  id         bigint generated always as identity primary key,
  bucket     text not null,
  path       text not null,
  created_at timestamptz not null default now()
);
alter table public.storage_trash enable row level security;
revoke all on public.storage_trash from anon, authenticated;

-- Unsend a message: the sender, within 10 minutes, once.
create or replace function public.unsend_message(p_message uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  m messages%rowtype;
begin
  select * into m from messages where id = p_message for update;
  if not found or m.sender_id is distinct from auth.uid() then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  if m.unsent_at is not null then
    return;
  end if;
  if m.type not in ('text', 'photo') then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  if m.created_at < now() - interval '10 minutes' then
    raise exception 'too_late' using errcode = 'P0002';
  end if;

  insert into message_unsent (message_id, conversation_id, sender_id, type, body, photo_url, sent_at)
  values (m.id, m.conversation_id, m.sender_id, m.type, m.body, m.photo_url, m.created_at)
  on conflict (message_id) do nothing;

  update messages
  set body = null, photo_url = null, warning = null, unsent_at = now()
  where id = m.id;
end;
$$;
revoke all on function public.unsend_message(uuid) from public;
grant execute on function public.unsend_message(uuid) to authenticated, service_role;

-- Delete for me: one person's hidden messages.
create table if not exists public.message_hides (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  message_id uuid not null references public.messages(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, message_id)
);
alter table public.message_hides enable row level security;
revoke all on public.message_hides from anon, authenticated;
grant select, insert, delete on public.message_hides to authenticated;
drop policy if exists "own hides read" on public.message_hides;
create policy "own hides read" on public.message_hides for select using (user_id = auth.uid());
drop policy if exists "own hides add" on public.message_hides;
create policy "own hides add" on public.message_hides for insert with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.messages m
    where m.id = message_hides.message_id and public.in_conversation(m.conversation_id)
  )
);
drop policy if exists "own hides remove" on public.message_hides;
create policy "own hides remove" on public.message_hides for delete using (user_id = auth.uid());

-- Report a message: linked to the message, with a copy of what it said.
alter table public.reports add column if not exists message_id uuid references public.messages(id) on delete set null;
alter table public.reports add column if not exists message_body text;
alter table public.reports drop constraint if exists reports_message_body_length;
alter table public.reports add constraint reports_message_body_length
  check (message_body is null or length(message_body) <= 2000);
create unique index if not exists idx_reports_one_per_message
  on public.reports(reporter_id, message_id) where message_id is not null;

create or replace function public.report_message(p_message uuid, p_reason text, p_note text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  m messages%rowtype;
  v_booking uuid;
  v_body text;
  v_id uuid;
begin
  if p_reason not in ('pay_outside', 'scam', 'rude', 'threat', 'other') then
    raise exception 'bad_reason' using errcode = 'P0001';
  end if;
  if p_note is not null and length(p_note) > 500 then
    raise exception 'too_long' using errcode = 'P0001';
  end if;
  select * into m from messages where id = p_message;
  if not found or not in_conversation(m.conversation_id) or m.sender_id = auth.uid() then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  if exists (select 1 from reports where reporter_id = auth.uid() and message_id = p_message) then
    raise exception 'already_reported' using errcode = 'P0003';
  end if;

  select booking_id into v_booking from conversations where id = m.conversation_id;
  -- What it said, even if it was unsent before the report.
  select coalesce(m.body, u.body, case when coalesce(m.photo_url, u.photo_url) is not null then '[photo]' end)
  into v_body
  from (select 1) x left join message_unsent u on u.message_id = m.id;

  insert into reports (reporter_id, reported_user_id, booking_id, category, subject, details, message_id, message_body)
  values (auth.uid(), m.sender_id, v_booking, 'chat_message', p_reason, nullif(trim(p_note), ''), m.id, left(v_body, 2000))
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.report_message(uuid, text, text) from public;
grant execute on function public.report_message(uuid, text, text) to authenticated, service_role;

-- Nightly: erase unsent messages older than 90 days; their photos go to the trash.
create or replace function public.erase_old_unsent()
returns integer language plpgsql security definer set search_path = public as $$
declare
  n integer;
begin
  insert into storage_trash (bucket, path)
  select 'chat-photos', photo_url from message_unsent
  where unsent_at < now() - interval '90 days' and photo_url is not null;
  delete from message_unsent where unsent_at < now() - interval '90 days';
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.erase_old_unsent() from public, anon, authenticated;

-- The once-a-minute ping also fires while the storage trash has files in it.
create or replace function public.ping_outbox()
returns void language plpgsql security definer set search_path = public as $$
declare
  v_url text;
  v_secret text;
begin
  if not exists (
    select 1 from notification_outbox
    where sent_at is null and skipped is null and send_after <= now() and attempts < 5
  ) and not exists (select 1 from storage_trash) then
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
revoke execute on function public.ping_outbox() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'sewa-erase-unsent';
    perform cron.schedule('sewa-erase-unsent', '10 21 * * *', 'select public.erase_old_unsent()');
  end if;
end;
$$;

-- Live read ticks: the other person's read time reaches an open chat.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'conversations'
     ) then
    alter publication supabase_realtime add table public.conversations;
  end if;
end;
$$;

-- Signed-out visitors cannot call the chat functions (Supabase grants new
-- functions to anon by default; each also checks who is signed in).
revoke execute on function public.in_conversation(uuid) from anon;
revoke execute on function public.unsend_message(uuid) from anon;
revoke execute on function public.report_message(uuid, text, text) from anon;
revoke execute on function public.erase_old_unsent() from anon;
