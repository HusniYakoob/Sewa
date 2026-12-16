-- 0029: Post a Task. A buyer describes a job, Sewa checks it, sellers nearby
-- ask questions and send offers, and the buyer accepts one and pays. From
-- there it is an ordinary booking (PINs, held money, reviews, payouts).
--
--   * tasks: the job, its area and timing, an optional budget and its state.
--     Every new or edited task waits for the console before it is public.
--   * task_photos: up to 6 photos per task (public bucket task-photos).
--   * task_questions: public questions from sellers, answered by the buyer.
--   * task_offers: one live offer per seller per task, tied to one of the
--     seller's live ads in the task's category, so the booking, reviews and
--     ranking all hang off a real ad.
--   * bookings.task_id, bookings.offer_id: where a booking came from.
--
-- Only the server writes these tables (the service role, after its own
-- checks). The rules below are read access and the limits the database keeps
-- whatever the server does.

-- ---------------------------------------------------------------------------
-- Tasks
-- ---------------------------------------------------------------------------
create table if not exists public.tasks (
  id              uuid primary key default gen_random_uuid(),
  buyer_id        uuid not null references public.profiles(id) on delete cascade,
  category_id     uuid not null references public.categories(id),
  subcategory_id  uuid references public.subcategories(id) on delete set null,
  title           text not null check (length(title) between 3 and 120),
  details         text not null check (length(details) between 10 and 2000),
  place_id        text,
  area_name       text not null check (length(area_name) between 1 and 120),
  district        text,
  lat             numeric(8,5),
  lng             numeric(8,5),
  when_type       text not null default 'flexible' check (when_type in ('on', 'before', 'flexible')),
  when_date       date,
  time_of_day     text not null default 'any' check (time_of_day in ('morning', 'afternoon', 'evening', 'any')),
  budget          numeric(12,2) check (budget is null or (budget > 0 and budget <= 10000000)),
  budget_unit     text not null default 'job' check (budget_unit in ('job', 'hour')),
  status          text not null default 'review' check (status in (
                    'review',      -- waiting for the console
                    'changes',     -- sent back to the buyer with a note
                    'open',        -- public, taking offers
                    'assigned',    -- an offer was accepted and paid
                    'closed',      -- closed by the buyer or the console
                    'expired',     -- open time ran out
                    'removed')),   -- taken down by the console
  review_note     text check (review_note is null or length(review_note) <= 500),
  reviewed_at     timestamptz,
  reviewed_by     uuid references public.profiles(id) on delete set null,
  submitted_at    timestamptz not null default now(),
  opened_at       timestamptz,
  expires_at      timestamptz,
  closed_at       timestamptz,
  accepted_offer_id uuid,
  booking_id      uuid references public.bookings(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (when_type = 'flexible' or when_date is not null),
  check (status <> 'open' or expires_at is not null)
);
create index if not exists tasks_buyer_idx on public.tasks (buyer_id, created_at desc);
create index if not exists tasks_open_idx on public.tasks (category_id, opened_at desc) where status = 'open';
create index if not exists tasks_review_idx on public.tasks (submitted_at) where status = 'review';

drop trigger if exists trg_tasks_updated on public.tasks;
create trigger trg_tasks_updated before update on public.tasks
  for each row execute function set_updated_at();

-- A buyer has at most 3 tasks waiting or open at once.
create or replace function public.limit_open_tasks()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.status in ('review', 'changes', 'open')
     and (tg_op = 'INSERT' or old.status not in ('review', 'changes', 'open')) then
    if (select count(*) from tasks
        where buyer_id = new.buyer_id and status in ('review', 'changes', 'open') and id <> new.id) >= 3 then
      raise exception 'You can have up to 3 open tasks at a time.' using errcode = 'P0004';
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.limit_open_tasks() from public, anon, authenticated;
drop trigger if exists tasks_limit_open on public.tasks;
create trigger tasks_limit_open before insert or update of status on public.tasks
  for each row execute function public.limit_open_tasks();

-- ---------------------------------------------------------------------------
-- Photos
-- ---------------------------------------------------------------------------
create table if not exists public.task_photos (
  id          uuid primary key default gen_random_uuid(),
  task_id     uuid not null references public.tasks(id) on delete cascade,
  path        text not null check (path like 'tasks/%'),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists task_photos_task_idx on public.task_photos (task_id, sort_order);

create or replace function public.limit_task_photos()
returns trigger language plpgsql set search_path = public as $$
begin
  if (select count(*) from task_photos where task_id = new.task_id) >= 6 then
    raise exception 'A task can have up to 6 photos.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function public.limit_task_photos() from public, anon, authenticated;
drop trigger if exists task_photos_limit on public.task_photos;
create trigger task_photos_limit before insert on public.task_photos
  for each row execute function public.limit_task_photos();

-- ---------------------------------------------------------------------------
-- Questions
-- ---------------------------------------------------------------------------
create table if not exists public.task_questions (
  id          uuid primary key default gen_random_uuid(),
  task_id     uuid not null references public.tasks(id) on delete cascade,
  seller_id   uuid not null references public.seller_profiles(id) on delete cascade,
  question    text not null check (length(question) between 2 and 500),
  answer      text check (answer is null or length(answer) between 1 and 1000),
  answered_at timestamptz,
  hidden_at   timestamptz,
  hidden_by   uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists task_questions_task_idx on public.task_questions (task_id, created_at);

-- ---------------------------------------------------------------------------
-- Offers
-- ---------------------------------------------------------------------------
create table if not exists public.task_offers (
  id           uuid primary key default gen_random_uuid(),
  task_id      uuid not null references public.tasks(id) on delete cascade,
  seller_id    uuid not null references public.seller_profiles(id) on delete cascade,
  service_id   uuid not null references public.services(id),
  price_unit   text not null check (price_unit in ('job', 'hour')),
  amount       numeric(12,2) not null check (amount >= 100 and amount <= 10000000),
  hours        numeric(4,1) check (hours is null or (hours >= 1 and hours <= 12)),
  message      text not null check (length(message) between 10 and 1000),
  start_at     timestamptz not null,
  status       text not null default 'active' check (status in ('active', 'withdrawn', 'accepted', 'declined', 'removed')),
  low_price    boolean not null default false,
  removed_reason text check (removed_reason is null or length(removed_reason) <= 500),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check ((price_unit = 'hour') = (hours is not null))
);
create unique index if not exists task_offers_one_live on public.task_offers (task_id, seller_id)
  where status in ('active', 'accepted');
create index if not exists task_offers_seller_day on public.task_offers (seller_id, created_at desc);

drop trigger if exists trg_task_offers_updated on public.task_offers;
create trigger trg_task_offers_updated before update on public.task_offers
  for each row execute function set_updated_at();

alter table public.tasks drop constraint if exists tasks_accepted_offer_fk;
alter table public.tasks add constraint tasks_accepted_offer_fk
  foreign key (accepted_offer_id) references public.task_offers(id) on delete set null;

-- Offers a seller may send in 24 hours, by plan (Starter 5, Pro 25, Business 60).
alter table public.plans add column if not exists task_offers_per_day integer not null default 5;
update public.plans set task_offers_per_day = case key when 'pro' then 25 when 'business' then 60 else 5 end;

-- New offers: an open task, a seller who is verified, not paused, not the
-- buyer, with a live ad of their own in the task's category, inside the daily
-- limit of their plan.
create or replace function public.check_task_offer()
returns trigger language plpgsql set search_path = public as $$
declare
  t tasks%rowtype;
  sp seller_profiles%rowtype;
  v_limit integer;
begin
  select * into t from tasks where id = new.task_id;
  select * into sp from seller_profiles where id = new.seller_id;
  if t.id is null or t.status <> 'open' or t.expires_at <= now() then
    raise exception 'This task is no longer taking offers.' using errcode = 'P0005';
  end if;
  if sp.id is null or not sp.nic_verified or sp.suspended then
    raise exception 'Verify your NIC before sending offers.' using errcode = 'P0001';
  end if;
  if sp.user_id = t.buyer_id then
    raise exception 'You cannot send an offer on your own task.' using errcode = 'P0005';
  end if;
  if not exists (select 1 from services s where s.id = new.service_id and s.seller_id = new.seller_id
                 and s.category_id = t.category_id and s.status = 'active' and s.deleted_at is null) then
    raise exception 'Choose one of your live ads in this category.' using errcode = 'P0005';
  end if;
  if tg_op = 'INSERT' then
    select coalesce(p.task_offers_per_day, 5) into v_limit from plans p where p.id = sp.plan_id;
    if (select count(*) from task_offers where seller_id = new.seller_id and created_at > now() - interval '24 hours')
       >= coalesce(v_limit, 5) then
      raise exception 'You have sent the most offers your plan allows today.' using errcode = 'P0006';
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.check_task_offer() from public, anon, authenticated;
drop trigger if exists task_offers_check on public.task_offers;
create trigger task_offers_check before insert or update of amount, hours, price_unit, start_at, service_id
  on public.task_offers for each row when (new.status = 'active')
  execute function public.check_task_offer();

-- ---------------------------------------------------------------------------
-- Bookings from a task
-- ---------------------------------------------------------------------------
alter table public.bookings add column if not exists task_id uuid references public.tasks(id) on delete set null;
alter table public.bookings add column if not exists offer_id uuid references public.task_offers(id) on delete set null;
create index if not exists bookings_task_idx on public.bookings (task_id) where task_id is not null;

-- ---------------------------------------------------------------------------
-- Read access. Nobody writes from the browser: the server does, after checks.
--   * A task: its buyer, the console, and signed-in people while it is open
--     (or assigned to them).
--   * Photos and questions: whoever can read the task. Hidden questions only
--     for the console.
--   * Offers: the seller who sent it, the task's buyer, the console.
-- ---------------------------------------------------------------------------
alter table public.tasks enable row level security;
alter table public.task_photos enable row level security;
alter table public.task_questions enable row level security;
alter table public.task_offers enable row level security;

create or replace function public.can_read_task(p_task uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from tasks t
    where t.id = p_task
      and (t.buyer_id = auth.uid()
           or is_admin()
           or (auth.uid() is not null and t.status = 'open')
           or exists (select 1 from task_offers o where o.task_id = t.id and o.seller_id = current_seller_id()))
  );
$$;
revoke execute on function public.can_read_task(uuid) from public, anon;
grant execute on function public.can_read_task(uuid) to authenticated;

drop policy if exists "task readers" on public.tasks;
create policy "task readers" on public.tasks for select using (public.can_read_task(id));

drop policy if exists "task photo readers" on public.task_photos;
create policy "task photo readers" on public.task_photos for select using (public.can_read_task(task_id));

drop policy if exists "task question readers" on public.task_questions;
create policy "task question readers" on public.task_questions for select
  using (public.can_read_task(task_id) and (hidden_at is null or is_admin()));

drop policy if exists "task offer readers" on public.task_offers;
create policy "task offer readers" on public.task_offers for select using (
  seller_id = current_seller_id()
  or is_admin()
  or exists (select 1 from tasks t where t.id = task_offers.task_id and t.buyer_id = auth.uid())
);

-- ---------------------------------------------------------------------------
-- Storage: a public bucket for task photos, JPEG only, written by the server.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('task-photos', 'task-photos', true, 2097152, array['image/jpeg'])
on conflict (id) do update set
  public = true,
  file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg'];

-- ---------------------------------------------------------------------------
-- Open tasks close by themselves when their time runs out: the buyer is told,
-- and offers still waiting are closed. Runs every 10 minutes.
-- ---------------------------------------------------------------------------
create or replace function public.expire_tasks()
returns integer language plpgsql security definer set search_path = public as $$
declare
  r record;
  v_count integer := 0;
begin
  for r in
    update tasks set status = 'expired', closed_at = now()
    where status = 'open' and expires_at <= now()
    returning id, buyer_id, title
  loop
    update task_offers set status = 'declined' where task_id = r.id and status = 'active';
    perform queue_notification(r.buyer_id, 'task_expired', jsonb_build_object('task', r.title), '/tasks/' || r.id);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke execute on function public.expire_tasks() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'sewa-expire-tasks';
    perform cron.schedule('sewa-expire-tasks', '*/10 * * * *', 'select public.expire_tasks()');
  end if;
end;
$$;
