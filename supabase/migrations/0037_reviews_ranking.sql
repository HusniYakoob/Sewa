-- ============================================================================
-- 0037: Two-way reviews, review replies, earned badges and the ranking score.
--
-- Customers review providers as before, now through one function that takes
-- the provider and the ad from the booking itself (before, the app sent them
-- and nothing checked they matched the booking). Providers rate customers in
-- private. A review is shown once both sides have rated, or 14 days after the
-- job, so neither side writes in revenge. Providers may reply once, in public.
--
-- Every 10 minutes each provider's ranking score and badges are worked out
-- again from their record, as set out in the Master Plan:
--   score = (0.40 quality + 0.30 reliability + 0.15 response + 0.15 profile)
--           x new provider lift x penalty, plus a tiny daily tie-breaker.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Reviews: tags, when they are shown, a reply, and hiding by staff
-- ---------------------------------------------------------------------------
alter table public.reviews add column if not exists tags text[] not null default '{}';
alter table public.reviews add column if not exists visible_at timestamptz;
alter table public.reviews add column if not exists reply text;
alter table public.reviews add column if not exists replied_at timestamptz;
alter table public.reviews add column if not exists hidden_at timestamptz;
alter table public.reviews add column if not exists hidden_by uuid references public.profiles(id) on delete set null;
alter table public.reviews add column if not exists hidden_reason text;
-- Reviews written before this change stay shown.
update public.reviews set visible_at = created_at where visible_at is null;
alter table public.reviews alter column visible_at set default now();
alter table public.reviews alter column visible_at set not null;

alter table public.reviews drop constraint if exists reviews_reply_ok;
alter table public.reviews add constraint reviews_reply_ok
  check (reply is null or length(btrim(reply)) between 1 and 1000);
alter table public.reviews drop constraint if exists reviews_hidden_reason_ok;
alter table public.reviews add constraint reviews_hidden_reason_ok
  check (hidden_reason is null or length(hidden_reason) <= 500);
alter table public.reviews drop constraint if exists reviews_comment_ok;
alter table public.reviews add constraint reviews_comment_ok
  check (comment is null or length(comment) <= 2000);
alter table public.reviews drop constraint if exists reviews_tags_ok;
alter table public.reviews add constraint reviews_tags_ok
  check (tags <@ array['on_time', 'friendly', 'tidy', 'great_work', 'good_value', 'kept_me_updated']::text[]);

create index if not exists idx_reviews_seller_shown on public.reviews (seller_id, visible_at desc) where hidden_at is null;

-- Shown reviews are public. The writer sees their own straight away.
drop policy if exists "reviews readable" on public.reviews;
drop policy if exists "shown reviews readable" on public.reviews;
create policy "shown reviews readable" on public.reviews for select
  using ((visible_at <= now() and hidden_at is null) or reviewer_id = auth.uid() or public.is_admin());

-- Writing goes through leave_review, which checks the booking.
drop policy if exists "reviewer creates review" on public.reviews;
revoke insert, update, delete on public.reviews from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Providers rate customers, in private
-- ---------------------------------------------------------------------------
create table if not exists public.buyer_ratings (
  id         uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete cascade,
  seller_id  uuid not null references public.seller_profiles(id) on delete cascade,
  buyer_id   uuid not null references public.profiles(id) on delete cascade,
  rating     smallint not null check (rating between 1 and 5),
  tags       text[] not null default '{}'
             check (tags <@ array['ready_on_time', 'clear_instructions', 'respectful', 'easy_to_find']::text[]),
  note       text check (note is null or length(note) <= 500),
  created_at timestamptz not null default now()
);
create index if not exists idx_buyer_ratings_buyer on public.buyer_ratings (buyer_id);
alter table public.buyer_ratings enable row level security;
revoke all on public.buyer_ratings from anon, authenticated;
grant select on public.buyer_ratings to authenticated;
-- The customer never sees these; the provider sees the ones they gave.
drop policy if exists "rater reads own ratings" on public.buyer_ratings;
create policy "rater reads own ratings" on public.buyer_ratings for select
  using (seller_id = public.current_seller_id() or public.is_admin());

-- ---------------------------------------------------------------------------
-- Badges and the parts of the score, kept on the provider
-- ---------------------------------------------------------------------------
alter table public.seller_profiles add column if not exists badges text[] not null default '{}';
alter table public.seller_profiles add column if not exists rank_parts jsonb;
alter table public.seller_profiles add column if not exists ranked_at timestamptz;
alter table public.services alter column rank_score type numeric(10, 6);

-- Work out one provider's ratings, badges and score again.
create or replace function public.refresh_seller_rank(p_seller uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  sp            record;
  v_n           integer;
  v_sum         numeric;
  v_n12         integer;
  v_avg12       numeric;
  v_quality     numeric;
  v_done90      integer;
  v_failed90    integer;
  v_reliability numeric;
  v_asked30     integer;
  v_quick30     integer;
  v_response    numeric;
  v_photo       boolean;
  v_about       boolean;
  v_work        boolean;
  v_areas       boolean;
  v_bank        boolean;
  v_profile     numeric;
  v_jobs        integer;
  v_repeat      integer;
  v_lost        boolean;
  v_lift        numeric;
  v_penalty     numeric;
  v_score       numeric;
  v_badges      text[] := '{}';
begin
  select s.*, p.avatar_url into sp
  from seller_profiles s join profiles p on p.id = s.user_id
  where s.id = p_seller;
  if not found then
    return;
  end if;

  -- Ratings count only reviews that are shown.
  select count(*), coalesce(sum(rating), 0) into v_n, v_sum
  from reviews where seller_id = p_seller and visible_at <= now() and hidden_at is null;
  select count(*), avg(rating) into v_n12, v_avg12
  from reviews where seller_id = p_seller and visible_at <= now() and hidden_at is null
    and created_at > now() - interval '365 days';

  -- Quality: ten imagined reviews at 4.3 pull short records to the middle.
  v_quality := ((10 * 4.3 + v_sum) / (10 + v_n) - 1) / 4;

  -- Reliability: jobs finished against jobs the provider let down, 90 days.
  select count(*) filter (where status = 'completed'),
         count(*) filter (where outcome in ('seller_cancelled', 'provider_no_show'))
  into v_done90, v_failed90
  from bookings where seller_id = p_seller and accepted_at > now() - interval '90 days';
  v_reliability := greatest(0, least(1,
    (v_done90 + 4)::numeric / (v_done90 + v_failed90 + 5) - 0.1 * coalesce(sp.strikes, 0)));

  -- Response: requests answered (accepted or declined) within 2 hours, 30 days.
  select count(*),
         count(*) filter (where coalesce(b.accepted_at, (
           select min(e.created_at) from booking_events e where e.booking_id = b.id and e.kind = 'declined'
         )) <= coalesce(b.paid_at, b.created_at) + interval '2 hours')
  into v_asked30, v_quick30
  from bookings b
  where b.seller_id = p_seller
    and coalesce(b.paid_at, b.created_at) > now() - interval '30 days'
    and (b.paid_at is not null or b.status <> 'pending')
    and coalesce(b.outcome, '') not in ('withdrawn', 'unpaid');
  v_response := (v_quick30 + 3.5) / (v_asked30 + 5);

  -- Profile: five things a customer looks for, a fifth each.
  v_photo := sp.avatar_url is not null;
  v_about := length(coalesce(nullif(btrim(sp.description), ''), btrim(sp.headline), '')) >= 20;
  v_work  := (select count(*) from seller_photos where seller_id = p_seller) >= 3;
  v_areas := coalesce(array_length(sp.service_areas, 1), 0) > 0;
  v_bank  := exists (select 1 from seller_payout_accounts where seller_id = p_seller and verified_at is not null);
  v_profile := (v_photo::int + v_about::int + v_work::int + v_areas::int + v_bank::int) / 5.0;

  -- New providers get a lift for their first 5 jobs or 30 days.
  select count(*) into v_jobs from bookings where seller_id = p_seller and status = 'completed';
  v_lift := case when v_jobs < 5 or sp.created_at > now() - interval '30 days' then 1.25 else 1 end;

  -- Penalty: hidden while suspended or not verified; less after a lost dispute.
  v_lost := exists (
    select 1 from refunds r join bookings b on b.id = r.booking_id
    where b.seller_id = p_seller and r.kind = 'dispute'
      and r.status in ('approved', 'processing', 'completed')
      and coalesce(r.approved_at, r.updated_at) > now() - interval '30 days'
  );
  v_penalty := case
    when sp.suspended or not sp.nic_verified then 0
    when v_lost then 0.7
    else 1
  end;

  v_score := (0.40 * v_quality + 0.30 * v_reliability + 0.15 * v_response + 0.15 * v_profile) * v_lift * v_penalty;

  -- Badges, earned only.
  if v_n12 >= 10 and v_avg12 >= 4.8 then
    v_badges := v_badges || 'top_rated';
  end if;
  if v_asked30 >= 5 and v_quick30::numeric / v_asked30 >= 0.9 then
    v_badges := v_badges || 'quick_reply';
  end if;
  if v_done90 >= 5 and v_failed90 = 0 and coalesce(sp.strikes, 0) = 0 then
    v_badges := v_badges || 'reliable';
  end if;
  select count(*) into v_repeat from (
    select buyer_id from bookings where seller_id = p_seller and status = 'completed'
    group by buyer_id having count(*) >= 2
  ) x;
  if v_repeat >= 5 then
    v_badges := v_badges || 'repeat_favourite';
  end if;

  update seller_profiles set
    total_reviews = v_n,
    rating = case when v_n > 0 then round(v_sum / v_n, 2) else 0 end,
    badges = v_badges,
    ranked_at = now(),
    rank_parts = jsonb_build_object(
      'quality', round(v_quality, 3), 'reliability', round(v_reliability, 3),
      'response', round(v_response, 3), 'profile', round(v_profile, 3),
      'lift', v_lift, 'penalty', v_penalty, 'score', round(v_score, 4),
      'asked30', v_asked30, 'quick30', v_quick30, 'done90', v_done90, 'failed90', v_failed90,
      'photo', v_photo, 'about', v_about, 'work_photos', v_work, 'areas', v_areas, 'bank', v_bank)
  where id = p_seller;

  -- Each ad: the provider's score, its own shown rating, and a tiny tie-breaker
  -- that changes every day so equal providers take turns.
  update services sv set
    rating = coalesce((
      select round(avg(r.rating)::numeric, 2) from reviews r
      where r.service_id = sv.id and r.visible_at <= now() and r.hidden_at is null), 0),
    rank_score = round(v_score, 4) + (abs(hashtext(sv.id::text || current_date::text)) % 1000) / 10000000.0
  where sv.seller_id = p_seller;
end;
$$;

create or replace function public.refresh_all_ranks()
returns integer language plpgsql security definer set search_path = public as $$
declare
  r record;
  n integer := 0;
begin
  for r in select id from seller_profiles loop
    perform refresh_seller_rank(r.id);
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- A new ad starts with its provider's current score.
create or replace function public.set_service_rank_on_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.rank_score := coalesce(
    (select round(((sp.rank_parts ->> 'score')::numeric), 4) from seller_profiles sp where sp.id = new.seller_id), 0);
  return new;
end;
$$;

-- Ratings follow reviews as they are written, shown or hidden.
create or replace function public.on_review_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform refresh_seller_rank(new.seller_id);
  return new;
end;
$$;
drop trigger if exists trg_review_update on public.reviews;
create trigger trg_review_update
  after update of visible_at, hidden_at on public.reviews
  for each row execute function public.on_review_change();

-- ---------------------------------------------------------------------------
-- Writing reviews and ratings
-- ---------------------------------------------------------------------------
create or replace function public.leave_review(p_booking uuid, p_rating int, p_comment text, p_tags text[])
returns uuid language plpgsql security definer set search_path = public as $$
declare
  b    record;
  v_id uuid;
begin
  select * into b from bookings where id = p_booking and buyer_id = auth.uid();
  if not found or b.status <> 'completed' then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  if coalesce(b.completed_at, b.updated_at) < now() - interval '14 days' then
    raise exception 'too_late' using errcode = 'P0001';
  end if;
  if p_rating is null or p_rating not between 1 and 5 then
    raise exception 'bad_rating' using errcode = 'P0001';
  end if;
  if p_comment is not null and length(p_comment) > 2000 then
    raise exception 'bad_comment' using errcode = 'P0001';
  end if;
  if not coalesce(p_tags, '{}') <@ array['on_time', 'friendly', 'tidy', 'great_work', 'good_value', 'kept_me_updated']::text[] then
    raise exception 'bad_tags' using errcode = 'P0001';
  end if;
  if exists (select 1 from reviews where booking_id = p_booking) then
    raise exception 'already_reviewed' using errcode = 'P0001';
  end if;

  insert into reviews (booking_id, reviewer_id, seller_id, service_id, rating, comment, tags, visible_at)
  values (
    p_booking, auth.uid(), b.seller_id, b.service_id, p_rating,
    nullif(btrim(p_comment), ''), coalesce(p_tags, '{}'),
    case when exists (select 1 from buyer_ratings where booking_id = p_booking)
      then now() else coalesce(b.completed_at, now()) + interval '14 days' end
  )
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.rate_buyer(p_booking uuid, p_rating int, p_tags text[], p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare
  b record;
begin
  select * into b from bookings where id = p_booking and seller_id = current_seller_id();
  if not found or not (b.status = 'completed' or b.outcome = 'customer_absent') then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  if coalesce(b.completed_at, b.cancelled_at, b.updated_at) < now() - interval '14 days' then
    raise exception 'too_late' using errcode = 'P0001';
  end if;
  if p_rating is null or p_rating not between 1 and 5 then
    raise exception 'bad_rating' using errcode = 'P0001';
  end if;
  if (p_note is not null and length(p_note) > 500)
     or not coalesce(p_tags, '{}') <@ array['ready_on_time', 'clear_instructions', 'respectful', 'easy_to_find']::text[] then
    raise exception 'bad_rating' using errcode = 'P0001';
  end if;
  if exists (select 1 from buyer_ratings where booking_id = p_booking) then
    raise exception 'already_rated' using errcode = 'P0001';
  end if;

  insert into buyer_ratings (booking_id, seller_id, buyer_id, rating, tags, note)
  values (p_booking, b.seller_id, b.buyer_id, p_rating, coalesce(p_tags, '{}'), nullif(btrim(p_note), ''));
  -- Both sides have rated: the customer's review is shown now.
  update reviews set visible_at = now() where booking_id = p_booking and visible_at > now();
end;
$$;

-- A customer's average, for a provider deciding on their request.
create or replace function public.buyer_rating_summary(p_buyer uuid)
returns table (rating numeric, ratings integer)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.is_admin() or exists (
    select 1 from bookings where buyer_id = p_buyer and seller_id = current_seller_id()
  )) then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  return query
    select round(avg(br.rating)::numeric, 1), count(*)::integer from buyer_ratings br where br.buyer_id = p_buyer;
end;
$$;

-- One public reply per shown review.
create or replace function public.reply_to_review(p_review uuid, p_body text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_body is null or length(btrim(p_body)) = 0 or length(p_body) > 1000 then
    raise exception 'bad_body' using errcode = 'P0001';
  end if;
  update reviews set reply = btrim(p_body), replied_at = now()
  where id = p_review and seller_id = current_seller_id()
    and visible_at <= now() and hidden_at is null and reply is null;
  if not found then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Every 10 minutes, and once now
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'sewa-ranking';
    perform cron.schedule('sewa-ranking', '*/10 * * * *', 'select public.refresh_all_ranks()');
  end if;
end;
$$;
select public.refresh_all_ranks();

-- Who may call what.
revoke all on function public.refresh_seller_rank(uuid) from public, anon, authenticated;
revoke all on function public.refresh_all_ranks() from public, anon, authenticated;
revoke all on function public.leave_review(uuid, int, text, text[]) from public, anon;
revoke all on function public.rate_buyer(uuid, int, text[], text) from public, anon;
revoke all on function public.buyer_rating_summary(uuid) from public, anon;
revoke all on function public.reply_to_review(uuid, text) from public, anon;
grant execute on function public.refresh_seller_rank(uuid) to service_role;
grant execute on function public.refresh_all_ranks() to service_role;
grant execute on function public.leave_review(uuid, int, text, text[]) to authenticated, service_role;
grant execute on function public.rate_buyer(uuid, int, text[], text) to authenticated, service_role;
grant execute on function public.buyer_rating_summary(uuid) to authenticated, service_role;
grant execute on function public.reply_to_review(uuid, text) to authenticated, service_role;
