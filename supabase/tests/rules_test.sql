\set ON_ERROR_STOP 0
-- Rule checks. Each block prints what it expects. Run with supabase/tests/run.sh.
-- The service hours check is switched on again for its own tests at the end;
-- earlier checks book relative to the moment they run.
set sewa.skip_time_check = on;
-- seed as owner
insert into auth.users (id, email, phone, raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a','a@x','+94771111111','{"full_name":"Buyer A"}'),
 ('00000000-0000-0000-0000-00000000000b','b@x','+94772222222','{"full_name":"Seller B","role":"seller"}');
update profiles set phone = '+94772222222' where id = '00000000-0000-0000-0000-00000000000b';
update profiles set phone = '+94771111111' where id = '00000000-0000-0000-0000-00000000000a';
insert into categories (id, name, slug) values ('00000000-0000-0000-0000-0000000000c1','Cleaning','cleaning');
update seller_profiles set nic_verified = true where user_id = '00000000-0000-0000-0000-00000000000b';
-- Seller B has finished the setup steps (0039), so their ads can go live.
update profiles set avatar_url = 'b/avatar.jpg', phone_verified = true where id = '00000000-0000-0000-0000-00000000000b';
insert into seller_payout_accounts (seller_id, account_name, account_number, bank_name)
  select id, 'B Seller', '1234567890', 'Commercial Bank' from seller_profiles where user_id = '00000000-0000-0000-0000-00000000000b';
insert into services (id, seller_id, category_id, title, price, status, review_status)
 select '00000000-0000-0000-0000-0000000000e1'::text::uuid, id, '00000000-0000-0000-0000-0000000000c1', 'Home cleaning', 5000, 'active', 'approved' from seller_profiles limit 1;
insert into bookings (id, buyer_id, seller_id, service_id, scheduled_at, service_amount, buyer_fee, total_charged, seller_commission, seller_net, platform_net, status, paid_at, request_expires_at)
 select '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000000a', seller_id, id, now() + interval '3 days', 5000, 250, 5250, 500, 4500, 618.75, 'pending', now() - interval '25 hours', now() - interval '1 hour' from services;
insert into payments (booking_id, buyer_id, seller_id, amount, status) select id, buyer_id, seller_id, 5250, 'succeeded' from bookings;

-- act as buyer A
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select set_config('request.jwt.claim.role','authenticated', false);
\echo '--- T1 role escalation (expect: phone_verified update denied; role stays buyer)'
update profiles set role = 'admin' where id = auth.uid();
update profiles set phone_verified = true where id = auth.uid();
select role, phone_verified from profiles where id = auth.uid();
\echo '--- T2 read phone column (expect permission denied)'
select phone from profiles where id = auth.uid();
\echo '--- T3 see seller name (expect Seller B)'
select full_name from profiles where id = '00000000-0000-0000-0000-00000000000b';
\echo '--- T4 insert booking (expect RLS error)'
insert into bookings (buyer_id, seller_id, service_id, scheduled_at, service_amount, total_charged) select auth.uid(), seller_id, id, now()+interval '1 day', 1, 1 from services;
\echo '--- T5 contact before accept (expect 0 rows)'
select * from booking_contact('00000000-0000-0000-0000-0000000000f1');
\echo '--- T6 call server-only function (expect permission denied)'
select expire_stale_requests();
\echo '--- T7 read bank table (expect 0 rows)'
select count(*) from seller_payout_accounts;
reset role;

-- act as seller B
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
\echo '--- T8 seller self-verify/commission (expect strikes 0, commission 0.100, description changed)'
update seller_profiles set commission_rate = 0, strikes = 0, suspended = false, description = 'Hello' where user_id = auth.uid();
select commission_rate, description from seller_profiles where user_id = auth.uid();
\echo '--- T9 seller edits service rating (expect rating 0)'
update services set rating = 5, title = 'Deep cleaning' returning rating, title;
reset role;

\echo '--- T10 expiry job (expect 1, then cancelled + approved refund 5250)'
select expire_stale_requests();
select status, cancelled_by from bookings;
select amount, status, kind from refunds;

\echo '--- T11 contact after accept'
update bookings set status = 'accepted', paid_at = now();
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select * from booking_contact('00000000-0000-0000-0000-0000000000f1');
reset role;

\echo '--- T12 strikes: three suspend'
select add_seller_strike(id, null, 'test') from seller_profiles;
select add_seller_strike(id, null, 'test') from seller_profiles;
select add_seller_strike(id, null, 'test') from seller_profiles;
select strikes, suspended, suspended_reason from seller_profiles;
select rank_score from services;

\echo '--- T13 payout run'
update seller_profiles set suspended = false;
insert into wallet_entries (seller_id, booking_id, type, amount, status, available_at) select id, null, 'earning', 4500, 'pending', now() - interval '1 hour' from seller_profiles;
insert into seller_payout_accounts (seller_id, account_name, account_number, bank_name, verified_at) select id, 'B Seller', '1234567890', 'Commercial Bank', now() from seller_profiles
  on conflict (seller_id) do update set verified_at = now();
select * from seller_balances();
select create_payout_run('00000000-0000-0000-0000-00000000000a') is not null as run_created;
select amount, status, bank_account_number from payouts;
select * from seller_balances();
\echo '--- T14 bank change resets check'
update seller_payout_accounts set account_number = '999999999';
select verified_at is null from seller_payout_accounts;
\echo '--- T15 money summary and statement'
select money_summary();
select kind, amount from monthly_statement(current_date);
\echo '--- T16 notifications: queue on expiry and reminders (expect in-app rows for buyer and seller, email rows)'
update profiles set email = 'a@x' where id = '00000000-0000-0000-0000-00000000000a';
update profiles set email = 'b@x' where id = '00000000-0000-0000-0000-00000000000b';
update bookings set status = 'pending', paid_at = now() - interval '25 hours', request_expires_at = now() - interval '1 minute';
delete from refunds;
select expire_stale_requests();
select kind, user_id = '00000000-0000-0000-0000-00000000000a' as is_buyer from notifications order by kind;
select channel, kind from notification_outbox order by kind;
select count(*) as claimed from claim_outbox(10);
\echo '--- T17 a user can mark own notification read but not change its kind (expect error on kind)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
update notifications set read_at = now() where user_id = auth.uid();
update notifications set kind = 'x';
select count(*) filter (where read_at is not null) as read_rows from notifications;
reset role;

-- 0015: buyer A becomes a seller from their own session and asks for Pro
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
\echo '--- T50 self-made seller row asking for Pro (expect plan starter, commission = starter rate)'
insert into seller_profiles (user_id, plan_id, commission_rate)
  select auth.uid(), id, 0 from plans where key <> 'starter' order by price_lkr desc limit 1;
reset role;
select p.key as plan, s.commission_rate, (select commission_rate from plans where key = 'starter') as starter_rate
  from seller_profiles s join plans p on p.id = s.plan_id
  where s.user_id = '00000000-0000-0000-0000-00000000000a';

-- 0016: service portfolio photos (service e1 belongs to seller B and is active)
\echo '--- T51 browser cannot add a photo (expect permission denied)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
insert into service_photos (service_id, path) values ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e1/x.jpg');
reset role;
\echo '--- T52 path must sit in the ad folder (expect check violation)'
insert into service_photos (service_id, path) values ('00000000-0000-0000-0000-0000000000e1', 'other/x.jpg');
\echo '--- T53 at most six photos (expect 6 rows, then an error on the seventh)'
insert into service_photos (service_id, path, sort_order)
  select '00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e1/p' || g || '.jpg', g from generate_series(1, 6) g;
select count(*) as photos from service_photos;
insert into service_photos (service_id, path) values ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e1/p7.jpg');
-- earlier strike tests leave seller B suspended, which hides their ads
update seller_profiles set suspended = false, strikes = 0;
\echo '--- T54 a buyer sees photos of an active ad (expect 6), not of a draft ad (expect 0)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select count(*) as visible_active from service_photos;
reset role;
update services set status = 'draft' where id = '00000000-0000-0000-0000-0000000000e1';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select count(*) as visible_draft from service_photos;
\echo '--- T55 the owner still sees photos of their draft ad (expect 6)'
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
select count(*) as owner_visible from service_photos;
reset role;
update services set status = 'active' where id = '00000000-0000-0000-0000-0000000000e1';

-- 0017: signed-in devices and bans. A has sessions a1 (current) and a2; B has b1.
insert into auth.sessions (id, user_id, user_agent, ip) values
 ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', 'Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile Safari/537.36', '203.0.113.5'),
 ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-00000000000a', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile/15E148 Safari/604.1', '203.0.113.6'),
 ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000b', 'Mozilla/5.0 (Windows NT 10.0) Chrome/131.0', '203.0.113.7');
insert into auth.refresh_tokens (token, user_id, session_id) values
 ('t-a2', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a2'),
 ('t-b1', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000b1');
insert into known_devices (user_id, device_hash, label) values
 ('00000000-0000-0000-0000-00000000000a', repeat('a', 64), 'Chrome on Android'),
 ('00000000-0000-0000-0000-00000000000b', repeat('b', 64), 'Chrome on Windows');
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select set_config('request.jwt.claims','{"session_id":"00000000-0000-0000-0000-0000000000a1"}', false);
\echo '--- T60 my_sessions lists only my sessions (expect 2 rows, ...a1 and ...a2)'
select id from my_sessions() order by id;
\echo '--- T61 reading auth.sessions directly (expect permission denied)'
select count(*) from auth.sessions;
\echo '--- T62 known_devices: only my rows (expect 1), no writes (expect permission denied twice)'
select count(*) as my_devices from known_devices;
insert into known_devices (user_id, device_hash, label) values (auth.uid(), repeat('c', 64), 'x');
update known_devices set label = 'x';
\echo '--- T63 revoke another user''s session (expect f) and my current one (expect f)'
select revoke_my_session('00000000-0000-0000-0000-0000000000b1') as revoked_other_user;
select revoke_my_session('00000000-0000-0000-0000-0000000000a1') as revoked_current;
\echo '--- T64 revoke my other session (expect t)'
select revoke_my_session('00000000-0000-0000-0000-0000000000a2') as revoked_mine;
\echo '--- T65 ending all sessions of a user is server-only (expect permission denied)'
select end_user_sessions('00000000-0000-0000-0000-00000000000b');
reset role;
\echo '--- T66 after T63 to T65 (expect a1 and b1 kept, a2 gone with its refresh token: 2 sessions, 1 token)'
select count(*) as sessions from auth.sessions;
select count(*) as tokens from auth.refresh_tokens;
\echo '--- T67 anon cannot list or revoke sessions (expect permission denied twice)'
set role anon;
select * from my_sessions();
select revoke_my_session('00000000-0000-0000-0000-0000000000b1');
reset role;

update profiles set banned_at = now(), banned_reason = 'Test ban' where id = '00000000-0000-0000-0000-00000000000a';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
\echo '--- T68 a banned user lifts their own ban (expect permission denied twice)'
update profiles set banned_at = null where id = auth.uid();
update profiles set banned_reason = null, banned_reason_public = true where id = auth.uid();
\echo '--- T69 reading ban columns from the browser (expect permission denied)'
select banned_at from profiles where id = auth.uid();
reset role;
\echo '--- T70 still banned after T68 (expect t, Test ban)'
select banned_at is not null as banned, banned_reason from profiles where id = '00000000-0000-0000-0000-00000000000a';
\echo '--- T71 the server ends all of B''s sessions (expect 1, then 0 left)'
set role service_role;
select end_user_sessions('00000000-0000-0000-0000-00000000000b') as ended;
reset role;
select count(*) as b_sessions from auth.sessions where user_id = '00000000-0000-0000-0000-00000000000b';
update profiles set banned_at = null, banned_reason = null where id = '00000000-0000-0000-0000-00000000000a';
\echo '--- T72 the profile guard keeps ban columns even if a column grant slipped in (expect t, Guard test)'
update profiles set banned_at = now(), banned_reason = 'Guard test' where id = '00000000-0000-0000-0000-00000000000a';
grant update (banned_at, banned_reason) on profiles to authenticated;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
update profiles set banned_at = null, banned_reason = null where id = auth.uid();
reset role;
revoke update (banned_at, banned_reason) on profiles from authenticated;
select banned_at is not null as banned, banned_reason from profiles where id = '00000000-0000-0000-0000-00000000000a';
update profiles set banned_at = null, banned_reason = null where id = '00000000-0000-0000-0000-00000000000a';

-- 0018: a browser cannot set its profile phone
\echo '--- T80 browser sets own phone (expect permission denied)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
update profiles set phone = '+94770000000' where id = auth.uid();
reset role;

-- 0019: an ad's place is written by the server only; services_near
\echo '--- T90 seller inserts an ad with a place of their own (expect place_id, lat, lng all empty)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
insert into services (id, seller_id, category_id, title, price, status, place_id, lat, lng)
  select '00000000-0000-0000-0000-0000000000e2', id, '00000000-0000-0000-0000-0000000000c1', 'Garden care', 4000, 'draft', 'colombo-03', 6.9, 79.85
  from seller_profiles where user_id = auth.uid()
  returning place_id is null as no_place, lat is null as no_lat, lng is null as no_lng;
reset role;
\echo '--- T91 the server sets places (expect 2 rows updated)'
set role service_role;
update services set place_id = 'colombo-03', lat = 6.90056, lng = 79.85333 where id = '00000000-0000-0000-0000-0000000000e1';
update services set place_id = 'gn-1241622', lat = 7.2906, lng = 80.6336, review_status = 'approved', status = 'active' where id = '00000000-0000-0000-0000-0000000000e2';
reset role;
\echo '--- T92 seller moves their ad to made-up coordinates (expect colombo-03 6.90056 79.85333, and Deep move title)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
update services set place_id = 'gn-1', lat = 6.0, lng = 80.0, title = 'Deep move' where id = '00000000-0000-0000-0000-0000000000e1'
  returning place_id, lat, lng, title;
reset role;
\echo '--- T93 a bad place id or a point outside Sri Lanka, even from the server (expect check violation twice)'
update services set place_id = 'x;drop' where id = '00000000-0000-0000-0000-0000000000e1';
update services set lat = 51.5, lng = -0.12 where id = '00000000-0000-0000-0000-0000000000e1';
\echo '--- T94 anon: ads near Kollupitiya, nearest first (expect e1 at about 0 km, then e2 at about 97 km)'
set role anon;
select id, round(km::numeric, 0) as km from services_near(6.9, 79.85);
\echo '--- T95 within 10 km only (expect e1 only)'
select id from services_near(6.9, 79.85, 10);
reset role;
\echo '--- T96 drafts and suspended sellers are left out (expect e2 only, then 0 rows)'
update services set status = 'draft' where id = '00000000-0000-0000-0000-0000000000e1';
set role anon;
select id from services_near(6.9, 79.85);
reset role;
update seller_profiles set suspended = true where user_id = '00000000-0000-0000-0000-00000000000b';
set role anon;
select count(*) as near_suspended from services_near(6.9, 79.85);
reset role;
update seller_profiles set suspended = false where user_id = '00000000-0000-0000-0000-00000000000b';
update services set status = 'active' where id = '00000000-0000-0000-0000-0000000000e1';
\echo '--- T97 the 0012 rules still hold for services (expect rating 0 after a seller sets 5)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
update services set rating = 5 where id = '00000000-0000-0000-0000-0000000000e2' returning rating;
reset role;

-- ===========================================================================
-- 0020 booking endings, late rules and timers
-- ===========================================================================
-- A clean seller B (earlier checks gave B strikes), an admin, and a helper
-- that makes a paid booking in any state. LKR 5,000 job: total 5,250,
-- seller gets 4,500.
delete from seller_strikes;
update seller_profiles set strikes = 0, suspended = false, suspended_reason = null
 where user_id = '00000000-0000-0000-0000-00000000000b';
insert into auth.users (id, email, phone, raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000ad','admin@x','+94773333333','{"full_name":"Admin"}');
update profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000ad';
create function pg_temp.mk(p_status booking_status, p_at interval, p_extra text default '')
returns uuid language plpgsql as $f$
declare v uuid := gen_random_uuid();
begin
  insert into bookings (id, buyer_id, seller_id, service_id, scheduled_at, service_amount, buyer_fee,
    total_charged, seller_commission, seller_net, platform_net, status, paid_at, accepted_at)
  select v, '00000000-0000-0000-0000-00000000000a', sp.id, '00000000-0000-0000-0000-0000000000e1',
    now() + p_at, 5000, 250, 5250, 500, 4500, 618.75, 'pending', now() - interval '2 days', null
  from seller_profiles sp where sp.user_id = '00000000-0000-0000-0000-00000000000b';
  insert into payments (booking_id, buyer_id, seller_id, amount, status)
  select id, buyer_id, seller_id, 5250, 'succeeded' from bookings where id = v;
  if p_status <> 'pending' then
    update bookings set status = 'accepted', accepted_at = now() - interval '1 day' where id = v;
  end if;
  if p_status in ('arrived', 'in_progress') then
    update bookings set status = 'arrived', arrived_at = now() where id = v;
  end if;
  if p_status = 'in_progress' then
    update bookings set status = 'in_progress', started_at = now() where id = v;
  end if;
  if p_extra <> '' then
    execute format('update bookings set %s where id = %L', p_extra, v);
  end if;
  return v;
end;
$f$;
create temp table t (name text primary key, id uuid);
grant all on t to authenticated;

\echo '--- T100 timeline: a new paid, accepted booking (expect requested, paid, accepted)'
insert into t select 'a', pg_temp.mk('accepted', interval '3 days');
select kind, actor from booking_events where booking_id = (select id from t where name = 'a') order by id;

\echo '--- T101 buyer cancels 3 hours before (expect fee 1312.50, refund 3937.50, buyer_cancelled, seller share 1125.00)'
insert into t select 'b', pg_temp.mk('accepted', interval '3 hours');
select cancel_booking((select id from t where name = 'b'), '00000000-0000-0000-0000-00000000000a', 'Plans changed') - 'strikes';
select amount from wallet_entries where booking_id = (select id from t where name = 'b');

\echo '--- T102 THE BUG: buyer cancels 20 minutes after the time, seller not there (expect fee 0, refund 5250, seller_late, 1 late mark)'
insert into t select 'c', pg_temp.mk('accepted', interval '-20 minutes');
select cancel_booking((select id from t where name = 'c'), '00000000-0000-0000-0000-00000000000a', null) - 'strikes';
select count(*) as late_marks from seller_late_marks where booking_id = (select id from t where name = 'c');

\echo '--- T103 a stranger cancels (expect not_yours); a seller cancels a request (expect use_decline)'
insert into t select 'd', pg_temp.mk('pending', interval '2 days');
select cancel_booking((select id from t where name = 'd'), '00000000-0000-0000-0000-0000000000ad', null);
select cancel_booking((select id from t where name = 'd'), '00000000-0000-0000-0000-00000000000b', null);

\echo '--- T104 seller cancels an accepted job (expect refund 5250, seller_cancelled, strikes 1)'
insert into t select 'e', pg_temp.mk('accepted', interval '2 days');
select cancel_booking((select id from t where name = 'e'), '00000000-0000-0000-0000-00000000000b', 'Sick');

\echo '--- T105 Running Late: bad minutes, then 30, then again (expect bad_minutes, ok, already_reported)'
insert into t select 'f', pg_temp.mk('accepted', interval '10 minutes');
select report_running_late((select id from t where name = 'f'), '00000000-0000-0000-0000-00000000000b', 20) ->> 'error' as first;
select report_running_late((select id from t where name = 'f'), '00000000-0000-0000-0000-00000000000b', 30) ? 'ok' as second;
select report_running_late((select id from t where name = 'f'), '00000000-0000-0000-0000-00000000000b', 30) ->> 'error' as third;
\echo '--- T106 after Running Late the buyer cancels before the time, free (expect fee 0, seller_late, still 1 late mark for it)'
select cancel_booking((select id from t where name = 'f'), '00000000-0000-0000-0000-00000000000a', null) - 'strikes';
select count(*) as late_marks from seller_late_marks where booking_id = (select id from t where name = 'f');

\echo '--- T107 Provider Did Not Come: 10 minutes after (expect too_early), 40 minutes after (expect ok, refund 5250 no_show, strikes 2)'
insert into t select 'g', pg_temp.mk('accepted', interval '-10 minutes');
select provider_no_show((select id from t where name = 'g'), 'buyer', '00000000-0000-0000-0000-00000000000a') ->> 'error' as early;
update bookings set scheduled_at = now() - interval '40 minutes' where id = (select id from t where name = 'g');
select provider_no_show((select id from t where name = 'g'), 'buyer', '00000000-0000-0000-0000-00000000000a');
select kind, amount, reason from refunds where booking_id = (select id from t where name = 'g');
select outcome from bookings where id = (select id from t where name = 'g');

\echo '--- T108 the seller cannot call it on themselves (expect not_yours)'
insert into t select 'h', pg_temp.mk('accepted', interval '-50 minutes');
select provider_no_show((select id from t where name = 'h'), 'seller', '00000000-0000-0000-0000-00000000000b') ->> 'error';

\echo '--- T109 timers: 40 minutes late is flagged, 7 hours late is closed (expect h flagged; i cancelled provider_no_show by system)'
insert into t select 'i', pg_temp.mk('accepted', interval '-7 hours');
select watch_jobs() > 0 as did_something;
select name, status, outcome, cancelled_by, no_show_alerted_at is not null as flagged
from bookings b join t on t.id = b.id where name in ('h', 'i') order by name;
select count(*) as provider_late_notices from notifications
where kind = 'booking_provider_late' and data ->> 'booking_id' = (select id::text from t where name = 'h');

\echo '--- T110 strikes now 3 (e, g, i): suspended (expect 3, t)'
select strikes, suspended from seller_profiles where user_id = '00000000-0000-0000-0000-00000000000b';
update seller_profiles set strikes = 0, suspended = false, suspended_reason = null
 where user_id = '00000000-0000-0000-0000-00000000000b';
delete from seller_strikes;

\echo '--- T111 Customer Not Available: after 10 minutes (expect too_early), after 35 (expect fee 2625, refund 2625, seller share 2250)'
insert into t select 'j', pg_temp.mk('arrived', interval '-35 minutes', 'arrived_at = now() - interval ''10 minutes''');
select customer_not_available((select id from t where name = 'j'), '00000000-0000-0000-0000-00000000000b') ->> 'error';
update bookings set arrived_at = now() - interval '35 minutes' where id = (select id from t where name = 'j');
select customer_not_available((select id from t where name = 'j'), '00000000-0000-0000-0000-00000000000b');
select amount from wallet_entries where booking_id = (select id from t where name = 'j');
\echo '--- T112 arriving early does not start the clock (expect too_early: arrived 2 hours ago for a job 10 minutes ago)'
insert into t select 'k', pg_temp.mk('arrived', interval '-10 minutes', 'arrived_at = now() - interval ''2 hours''');
select customer_not_available((select id from t where name = 'k'), '00000000-0000-0000-0000-00000000000b') ->> 'error';

\echo '--- T113 a dispute remembers where the booking was (expect cancelled)'
update bookings set status = 'disputed' where id = (select id from t where name = 'j');
select status_before_dispute from bookings where id = (select id from t where name = 'j');

\echo '--- T114 time change: the asker cannot answer (expect not_yours); seller accepts (expect moved, proposal cleared, event)'
insert into t select 'l', pg_temp.mk('accepted', interval '2 days',
  'reschedule_proposed_at = now() + interval ''4 days'', reschedule_requested_by = ''buyer''');
select answer_time_change((select id from t where name = 'l'), '00000000-0000-0000-0000-00000000000a', true) ->> 'error';
select answer_time_change((select id from t where name = 'l'), '00000000-0000-0000-0000-00000000000b', true);
select scheduled_at > now() + interval '3 days' as moved, reschedule_proposed_at is null as cleared
from bookings where id = (select id from t where name = 'l');
select kind from booking_events where booking_id = (select id from t where name = 'l') and kind like 'time%' order by id;
\echo '--- T115 seller declines a time change (expect time stays, proposal cleared, buyer told)'
insert into t select 'm', pg_temp.mk('accepted', interval '2 days',
  'reschedule_proposed_at = now() + interval ''5 days'', reschedule_requested_by = ''buyer''');
select answer_time_change((select id from t where name = 'm'), '00000000-0000-0000-0000-00000000000b', false);
select scheduled_at < now() + interval '3 days' as kept, reschedule_proposed_at is null as cleared
from bookings where id = (select id from t where name = 'm');
select count(*) as told from notifications where kind = 'booking_time_declined';

\echo '--- T116 no End PIN: asked after 12 hours past the end, completed 48 hours later (expect asked, then completed auto_completed, earning 4500)'
insert into t select 'n', pg_temp.mk('in_progress', interval '-20 hours', 'started_at = now() - interval ''14 hours''');
select watch_jobs() >= 1 as ran;
select end_asked_at is not null as asked, status from bookings where id = (select id from t where name = 'n');
update bookings set end_asked_at = now() - interval '49 hours' where id = (select id from t where name = 'n');
select watch_jobs() >= 1 as ran;
select status, outcome, completed_by from bookings where id = (select id from t where name = 'n');
select amount, status from wallet_entries where booking_id = (select id from t where name = 'n');

\echo '--- T117 the buyer confirms done (expect confirmed); twice is harmless (expect already)'
insert into t select 'o', pg_temp.mk('in_progress', interval '-2 hours');
select complete_booking((select id from t where name = 'o'), 'buyer', '00000000-0000-0000-0000-00000000000a') ->> 'outcome';
select complete_booking((select id from t where name = 'o'), 'buyer', '00000000-0000-0000-0000-00000000000a') ->> 'already';
select count(*) as one_earning from wallet_entries where booking_id = (select id from t where name = 'o');

\echo '--- T118 arrived but not started in 3 hours: both and the admin told once (expect 3 notices, then still 3)'
insert into t select 'p', pg_temp.mk('arrived', interval '-4 hours', 'arrived_at = now() - interval ''4 hours''');
select watch_jobs() >= 1 as ran;
select count(*) as notices from notifications
where data ->> 'booking_id' = (select id::text from t where name = 'p') and kind in ('job_not_started', 'admin_job_stuck');
select watch_jobs() >= 0 as ran_again;
select count(*) as notices from notifications
where data ->> 'booking_id' = (select id::text from t where name = 'p') and kind in ('job_not_started', 'admin_job_stuck');

\echo '--- T119 console cancel: not an admin (expect not_admin); admin keeps 1,250 (expect refund 4000 kind admin, seller share 1071.43, strike)'
insert into t select 'q', pg_temp.mk('accepted', interval '1 day');
select admin_cancel_booking((select id from t where name = 'q'), '00000000-0000-0000-0000-00000000000a', 0, 'x') ->> 'error';
select admin_cancel_booking((select id from t where name = 'q'), '00000000-0000-0000-0000-0000000000ad', 4000, 'Seller unreachable', true);
select kind, amount from refunds where booking_id = (select id from t where name = 'q');
select amount from wallet_entries where booking_id = (select id from t where name = 'q');
select count(*) as strikes from seller_strikes where booking_id = (select id from t where name = 'q');

\echo '--- T120 three late marks make one strike (expect late marks c, f and a new one linked to 1 strike "Late 3 times in 90 days")'
insert into t select 'r', pg_temp.mk('accepted', interval '1 day');
select add_late_mark((select seller_id from bookings where id = (select id from t where name = 'r')),
  (select id from t where name = 'r'), 'Test');
select count(*) filter (where strike_id is not null) as linked, count(distinct strike_id) as strikes
from seller_late_marks;
select reason from seller_strikes where booking_id is null;

\echo '--- T121 paid plan: reminded 3 days before, back to Starter after (expect reminded, then starter, not pro)'
update seller_profiles set plan_id = (select id from plans where key = 'pro'), is_pro = true,
  plan_renews_at = now() + interval '2 days'
 where user_id = '00000000-0000-0000-0000-00000000000b';
select expire_paid_plans() as expired;
select plan_reminded_at is not null as reminded from seller_profiles where user_id = '00000000-0000-0000-0000-00000000000b';
update seller_profiles set plan_renews_at = now() - interval '1 minute'
 where user_id = '00000000-0000-0000-0000-00000000000b';
select expire_paid_plans() as expired;
select p.key, sp.is_pro, sp.commission_rate = p.commission_rate as starter_rate
from seller_profiles sp join plans p on p.id = sp.plan_id
where sp.user_id = '00000000-0000-0000-0000-00000000000b';
select count(*) as notices from notifications where kind in ('plan_expiring', 'plan_expired');

\echo '--- T122 losing NIC verification pauses live ads (expect paused)'
update seller_profiles set nic_verified = false where user_id = '00000000-0000-0000-0000-00000000000b';
select status from services where id = '00000000-0000-0000-0000-0000000000e1';
update seller_profiles set nic_verified = true where user_id = '00000000-0000-0000-0000-00000000000b';
update services set status = 'active' where id = '00000000-0000-0000-0000-0000000000e1';

\echo '--- T123 the browser cannot call the new functions (expect permission denied 4 times)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select cancel_booking((select id from t where name = 'a'), auth.uid(), null);
select provider_no_show((select id from t where name = 'a'), 'buyer', auth.uid());
select complete_booking((select id from t where name = 'a'), 'buyer', auth.uid());
select watch_jobs();
\echo '--- T124 the buyer reads their own timeline (expect 3) and cannot write it (expect row-level security error)'
select count(*) from booking_events where booking_id = (select id from t where name = 'a');
insert into booking_events (booking_id, actor, kind) select id, 'buyer', 'fake' from t where name = 'a';
reset role;

\echo '--- T125 search_path is set on the functions the advisor named (expect 3 rows with search_path, 0 old guards)'
select proname, proconfig from pg_proc
where proname in ('set_updated_at', 'set_seller_commission_on_insert', 'notification_channels') order by proname;
select count(*) as old_guards from pg_proc where proname in ('guard_seller_plan', 'guard_seller_is_pro');

\echo '--- T126 full cycle in the 10-minute job still works (expect a number, no error)'
select expire_stale_requests() >= 0 as ok;

\echo '--- T127 console finds a booking by its SW reference (expect true, then 0 for junk, then permission denied)'
select (select id from t where name = 'a') in (select bookings_by_ref(left((select id from t where name = 'a')::text, 5))) as found;
select count(*) as junk from bookings_by_ref('zz''; --');
set role authenticated;
select bookings_by_ref('0000');
reset role;

\echo '--- T128 email change: a browser cannot write the email or read codes (expect 2 permission denied)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
update profiles set email = 'stolen@example.com' where id = auth.uid();
select count(*) from email_change_codes;
reset role;

\echo '--- T129 email_in_use sees other accounts, not your own (expect t, f, f, then permission denied)'
select email_in_use((select email from auth.users where id = '00000000-0000-0000-0000-00000000000b'), '00000000-0000-0000-0000-00000000000a') as other;
select email_in_use((select email from auth.users where id = '00000000-0000-0000-0000-00000000000a'), '00000000-0000-0000-0000-00000000000a') as own;
select email_in_use('nobody-here@example.com', '00000000-0000-0000-0000-00000000000a') as unused;
set role authenticated;
select email_in_use('x@example.com', auth.uid());
reset role;

-- ===========================================================================
-- 0022 hourly ads, more time and extras
-- ===========================================================================
-- An hourly job: LKR 2,000 an hour, paid for p_hours, started p_started ago.
-- 2 hours: service 4,000, fee 200, total 4,200, commission 400, seller 3,600.
create function pg_temp.mkh(p_hours numeric, p_started interval)
returns uuid language plpgsql as $f$
declare v uuid := gen_random_uuid();
begin
  insert into bookings (id, buyer_id, seller_id, service_id, scheduled_at, service_amount, buyer_fee,
    total_charged, seller_commission, seller_net, platform_net, status, paid_at,
    price_unit, hourly_rate, min_hours, paid_hours, duration_hours, commission_rate)
  select v, '00000000-0000-0000-0000-00000000000a', sp.id, '00000000-0000-0000-0000-0000000000e1',
    now() - p_started, 2000 * p_hours, 100 * p_hours, 2100 * p_hours, 200 * p_hours, 1800 * p_hours, 0,
    'pending', now() - interval '2 days', 'hour', 2000, 1, p_hours, p_hours, 0.1
  from seller_profiles sp where sp.user_id = '00000000-0000-0000-0000-00000000000b';
  insert into payments (booking_id, buyer_id, seller_id, amount, status)
  select id, buyer_id, seller_id, total_charged, 'succeeded' from bookings where id = v;
  update bookings set status = 'accepted', accepted_at = now() - interval '1 day' where id = v;
  update bookings set status = 'arrived', arrived_at = now() - p_started where id = v;
  update bookings set status = 'in_progress', started_at = now() - p_started where id = v;
  return v;
end;
$f$;
create function pg_temp.seller() returns uuid language sql as
  $f$ select '00000000-0000-0000-0000-00000000000b'::uuid $f$;
create function pg_temp.buyer() returns uuid language sql as
  $f$ select '00000000-0000-0000-0000-00000000000a'::uuid $f$;

\echo '--- T130 an hourly booking needs its rate and hours (expect check violation)'
insert into bookings (buyer_id, seller_id, service_id, scheduled_at, service_amount, total_charged, price_unit)
select pg_temp.buyer(), sp.id, '00000000-0000-0000-0000-0000000000e1', now(), 1000, 1050, 'hour'
from seller_profiles sp where sp.user_id = pg_temp.seller();

\echo '--- T131 2 hours paid, End PIN after 50 minutes: billed 1 hour (expect 1.0, refund 2100 unused_time, earning 1800, final 2000)'
insert into t select 'h1', pg_temp.mkh(2, interval '50 minutes');
select complete_booking((select id from t where name = 'h1'), 'seller', pg_temp.seller()) ->> 'billed_hours' as billed;
select kind, amount from refunds where booking_id = (select id from t where name = 'h1');
select amount as earning from wallet_entries where booking_id = (select id from t where name = 'h1');
select final_service_amount, final_seller_net, worked_minutes from bookings where id = (select id from t where name = 'h1');

\echo '--- T132 rounding: 1 hour 14 minutes bills 1.0, 1 hour 15 bills 1.5; never under the minimum (10 minutes bills 1.0)'
insert into t select 'h2', pg_temp.mkh(2, interval '74 minutes');
insert into t select 'h3', pg_temp.mkh(2, interval '75 minutes');
insert into t select 'h4', pg_temp.mkh(2, interval '10 minutes');
select complete_booking((select id from t where name = 'h2'), 'seller', pg_temp.seller()) ->> 'billed_hours' as b74,
       complete_booking((select id from t where name = 'h3'), 'seller', pg_temp.seller()) ->> 'billed_hours' as b75,
       complete_booking((select id from t where name = 'h4'), 'seller', pg_temp.seller()) ->> 'billed_hours' as b10;

\echo '--- T133 more time: request 1 hour (expect total 2100); End PIN waits (expect charge_open); buyer declines; seller told'
insert into t select 'h5', pg_temp.mkh(2, interval '2 hours 10 minutes');
select request_charge((select id from t where name = 'h5'), pg_temp.seller(), 'time', 1) ->> 'total' as total;
select complete_booking((select id from t where name = 'h5'), 'seller', pg_temp.seller()) ->> 'error' as err;
select request_charge((select id from t where name = 'h5'), pg_temp.seller(), 'time', 1) ->> 'error' as second;
select decline_charge((select id from booking_charges where booking_id = (select id from t where name = 'h5')), pg_temp.buyer()) ->> 'ok' as declined;
select count(*) as seller_told from notifications n where n.kind = 'charge_declined';

\echo '--- T134 asked again and paid: wrong amount refused, right amount adds the hour (expect amount_mismatch, then paid_hours 3.0)'
select request_charge((select id from t where name = 'h5'), pg_temp.seller(), 'time', 1) ->> 'ok' as asked;
select charge_paid((select id from booking_charges where booking_id = (select id from t where name = 'h5') and status = 'requested'), 2000, 'PH1', 'VISA') ->> 'error' as wrong;
select charge_paid((select id from booking_charges where booking_id = (select id from t where name = 'h5') and status = 'requested'), 2100, 'PH1', 'VISA') ->> 'ok' as paid;
select paid_hours from bookings where id = (select id from t where name = 'h5');
select charge_paid((select id from booking_charges where booking_id = (select id from t where name = 'h5') and status = 'paid'), 2100, 'PH1', 'VISA') ->> 'already' as again;

\echo '--- T135 finished at 2 hours 10 minutes of 3 paid: billed 2.0, the 2,100 back from the more-time payment (expect refund on the charge payment, earning 3600)'
select complete_booking((select id from t where name = 'h5'), 'seller', pg_temp.seller()) ->> 'refund' as refund;
select r.kind, r.amount, p.charge_id is not null as from_charge
from refunds r join payments p on p.id = r.payment_id where r.booking_id = (select id from t where name = 'h5');
select amount as earning from wallet_entries where booking_id = (select id from t where name = 'h5');

\echo '--- T136 an extra on a job priced by the job: 1,500 parts (expect total 1575; earning 4500 + 1350 = 5850, final 6500)'
insert into t select 'x1', pg_temp.mk('in_progress', interval '-1 hour');
select request_charge((select id from t where name = 'x1'), pg_temp.seller(), 'extra', null, 'Pipe and fittings', 1500) ->> 'total' as total;
select charge_paid((select id from booking_charges where booking_id = (select id from t where name = 'x1')), 1575, 'PH2', 'VISA') ->> 'ok' as paid;
select complete_booking((select id from t where name = 'x1'), 'seller', pg_temp.seller()) ->> 'ok' as done;
select amount as earning from wallet_entries where booking_id = (select id from t where name = 'x1');
select final_service_amount, final_seller_net from bookings where id = (select id from t where name = 'x1');

\echo '--- T137 wrong requests (expect not_hourly, bad_hours, bad_amount, title_needed, not_yours, not_started)'
insert into t select 'x2', pg_temp.mk('in_progress', interval '-1 hour');
select request_charge((select id from t where name = 'x2'), pg_temp.seller(), 'time', 1) ->> 'error';
insert into t select 'h6', pg_temp.mkh(2, interval '1 hour');
select request_charge((select id from t where name = 'h6'), pg_temp.seller(), 'time', 0.7) ->> 'error';
select request_charge((select id from t where name = 'x2'), pg_temp.seller(), 'extra', null, 'Parts', 50) ->> 'error';
select request_charge((select id from t where name = 'x2'), pg_temp.seller(), 'extra', null, ' ', 500) ->> 'error';
select request_charge((select id from t where name = 'x2'), pg_temp.buyer(), 'extra', null, 'Parts', 500) ->> 'error';
select request_charge((select id from t where name = 'a'), pg_temp.seller(), 'extra', null, 'Parts', 500) ->> 'error';

\echo '--- T138 a payment after the request closed is refunded in full (expect refunded, refund 1050 kind charge, paid_hours still 2.0)'
select request_charge((select id from t where name = 'h6'), pg_temp.seller(), 'time', 0.5) ->> 'ok' as asked;
select withdraw_charge((select id from booking_charges where booking_id = (select id from t where name = 'h6')), pg_temp.seller()) ->> 'ok' as withdrawn;
select charge_paid((select id from booking_charges where booking_id = (select id from t where name = 'h6')), 1050, 'PH3', 'VISA') ->> 'refunded' as refunded;
select kind, amount from refunds where booking_id = (select id from t where name = 'h6');
select paid_hours from bookings where id = (select id from t where name = 'h6');

\echo '--- T139 console cancels a job with a paid extra: everything back, from both payments (expect 2 refunds adding to 6825)'
insert into t select 'x3', pg_temp.mk('in_progress', interval '-1 hour');
select request_charge((select id from t where name = 'x3'), pg_temp.seller(), 'extra', null, 'Extra room', 1500) ->> 'ok';
select charge_paid((select id from booking_charges where booking_id = (select id from t where name = 'x3')), 1575, 'PH4', 'VISA') ->> 'ok';
select admin_cancel_booking((select id from t where name = 'x3'), '00000000-0000-0000-0000-0000000000ad', null, 'Customer complaint') ->> 'refund' as refund;
select count(*) as refunds, sum(amount) as total from refunds where booking_id = (select id from t where name = 'x3');

\echo '--- T140 a request nobody answers closes after 12 hours (expect 1 expired, then 1 charge_expired event)'
select request_charge((select id from t where name = 'x2'), pg_temp.seller(), 'extra', null, 'Parts', 500) ->> 'ok';
update booking_charges set requested_at = now() - interval '13 hours' where booking_id = (select id from t where name = 'x2');
select expire_charges() as expired;
select count(*) as events from booking_events
where booking_id = (select id from t where name = 'x2') and kind = 'charge_expired' and actor = 'system';

\echo '--- T141 the browser: reads its own charges, cannot write them or call the functions (expect 1, then 3 permission denied)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select count(*) from booking_charges where booking_id = (select id from t where name = 'x2');
insert into booking_charges (booking_id, kind, title, service_amount, total, seller_net)
select id, 'extra', 'Free money', 1, 1, 1 from t where name = 'x2';
select request_charge((select id from t where name = 'x2'), auth.uid(), 'extra', null, 'Parts', 500);
select charge_paid(gen_random_uuid(), 1, 'x', 'x');
reset role;

\echo '--- T142 the timer completes an hourly job at the hours paid (expect billed 2.0, no refund)'
insert into t select 'h7', pg_temp.mkh(2, interval '30 hours');
select complete_booking((select id from t where name = 'h7'), 'system') ->> 'billed_hours' as billed,
       (select count(*) from refunds where booking_id = (select id from t where name = 'h7')) as refunds;

-- 0023: ad review, areas, blocked words
reset role;
update seller_profiles set suspended = false, strikes = 0;
\echo '--- T143 a seller cannot insert a live ad (expect Ads are checked by Sewa)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
insert into services (id, seller_id, category_id, title, price, status)
  select '00000000-0000-0000-0000-0000000000e3', id, '00000000-0000-0000-0000-0000000000c1', 'Tile work', 3000, 'active'
  from seller_profiles where user_id = auth.uid();
\echo '--- T144 a seller inserts a draft that claims to be approved (expect draft, no reviewed_at)'
insert into services (id, seller_id, category_id, title, price, review_status, reviewed_at)
  select '00000000-0000-0000-0000-0000000000e3', id, '00000000-0000-0000-0000-0000000000c1', 'Tile work', 3000, 'approved', now()
  from seller_profiles where user_id = auth.uid()
  returning review_status, reviewed_at is null as no_review;
\echo '--- T145 send for review, then try to approve it or go live (expect pending with a time, then 2 Ads are checked errors)'
update services set review_status = 'pending' where id = '00000000-0000-0000-0000-0000000000e3'
  returning review_status, submitted_at is not null as sent;
update services set review_status = 'approved' where id = '00000000-0000-0000-0000-0000000000e3';
update services set status = 'active' where id = '00000000-0000-0000-0000-0000000000e3';
\echo '--- T146 take it back to a draft (expect draft)'
update services set review_status = 'draft' where id = '00000000-0000-0000-0000-0000000000e3' returning review_status;
reset role;
\echo '--- T147 approved while the seller is not verified: waits as a draft, goes live with the NIC (expect draft, then active)'
update seller_profiles set nic_verified = false where user_id = '00000000-0000-0000-0000-00000000000b';
update services set review_status = 'approved', reviewed_at = now() where id = '00000000-0000-0000-0000-0000000000e3' returning status;
update seller_profiles set nic_verified = true where user_id = '00000000-0000-0000-0000-00000000000b';
select status from services where id = '00000000-0000-0000-0000-0000000000e3';
\echo '--- T148 editing a live approved ad keeps it live and marks it edited (expect active approved true)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
update services set title = 'Tile and grout work' where id = '00000000-0000-0000-0000-0000000000e3'
  returning status, review_status, edited_at is not null as edited;
\echo '--- T149 pausing does not mark it edited again (expect paused, same edited_at)'
update services set edited_at = null where id = '00000000-0000-0000-0000-0000000000e3';
update services set status = 'paused' where id = '00000000-0000-0000-0000-0000000000e3' returning status, edited_at is not null as edited;
reset role;
\echo '--- T150 a removed ad cannot be changed by its seller (expect This ad can no longer be changed)'
update services set review_status = 'removed', status = 'draft' where id = '00000000-0000-0000-0000-0000000000e3';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
update services set review_status = 'pending' where id = '00000000-0000-0000-0000-0000000000e3';
\echo '--- T151 a seller cannot write areas (expect permission denied)'
insert into service_areas (service_id, place_id, name, lat, lng) values ('00000000-0000-0000-0000-0000000000e1', 'colombo-05', 'Colombo 05', 6.88, 79.86);
reset role;
\echo '--- T152 areas: e2 also covers all of Colombo district (expect e1 about 8 km by its own point, e2 0 km)'
update services set status = 'active' where id in ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e2');
select set_config('request.jwt.claim.sub', '', false);
insert into service_areas (service_id, district, name, lat, lng)
  values ('00000000-0000-0000-0000-0000000000e2', 'Colombo', 'All of Colombo', 6.93548, 79.84868);
set role anon;
select id, round(km::numeric, 0) as km from services_near(6.85, 79.9, null, 'Colombo') order by id;
\echo '--- T153 the same buyer without a district gets the distance to the nearest area (expect e2 about 11 km)'
select round(km::numeric, 0) as km from services_near(6.85, 79.9) where id = '00000000-0000-0000-0000-0000000000e2';
\echo '--- T154 areas of a draft ad are hidden from buyers (expect 0)'
reset role;
update services set status = 'draft' where id = '00000000-0000-0000-0000-0000000000e2';
set role anon;
select count(*) as hidden_areas from service_areas where service_id = '00000000-0000-0000-0000-0000000000e2';
\echo '--- T155 the browser cannot read blocked words (expect permission denied)'
select * from blocked_words;
reset role;
\echo '--- T156 blocked words are stored lower case and trimmed (expect check violation)'
insert into blocked_words (word) values (' Badword');
\echo '--- T157 service hours: 6:30 AM, 8:30 PM start, 9 PM for 2 hours and 9 AM (expect outside_service_hours x3, then ok)'
reset role;
set sewa.skip_time_check = off;
select coalesce(booking_time_problem(null, ((current_date + 3) + time '06:30') at time zone 'Asia/Colombo', 1), 'ok') as a,
       coalesce(booking_time_problem(null, ((current_date + 3) + time '20:30') at time zone 'Asia/Colombo', 1), 'ok') as b,
       coalesce(booking_time_problem(null, ((current_date + 3) + time '21:00') at time zone 'Asia/Colombo', 2), 'ok') as c,
       coalesce(booking_time_problem(null, ((current_date + 3) + time '09:00') at time zone 'Asia/Colombo', 1), 'ok') as d;
\echo '--- T158 seller hours: closed Sundays, 9 to 5 other days (expect seller_day_off, seller_hours, ok)'
update seller_profiles set working_hours = '{"0":null,"1":{"open":"09:00","close":"17:00"},"2":{"open":"09:00","close":"17:00"},"3":{"open":"09:00","close":"17:00"},"4":{"open":"09:00","close":"17:00"},"5":{"open":"09:00","close":"17:00"},"6":{"open":"09:00","close":"17:00"}}'
  where user_id = '00000000-0000-0000-0000-00000000000b';
select coalesce(booking_time_problem(sp.id, (d.sun + time '10:00') at time zone 'Asia/Colombo', 1), 'ok') as sunday,
       coalesce(booking_time_problem(sp.id, ((d.sun + 1) + time '16:30') at time zone 'Asia/Colombo', 1), 'ok') as late_monday,
       coalesce(booking_time_problem(sp.id, ((d.sun + 1) + time '10:00') at time zone 'Asia/Colombo', 1), 'ok') as monday
from seller_profiles sp, (select current_date + 7 - extract(dow from current_date)::int as sun) d
where sp.user_id = '00000000-0000-0000-0000-00000000000b';
\echo '--- T159 a holiday blocks its days (expect seller_away)'
insert into seller_holidays (seller_id, starts_on, ends_on)
  select id, current_date + 8 - extract(dow from current_date)::int, current_date + 9 - extract(dow from current_date)::int
  from seller_profiles where user_id = '00000000-0000-0000-0000-00000000000b';
select booking_time_problem(sp.id, ((current_date + 8 - extract(dow from current_date)::int) + time '10:00') at time zone 'Asia/Colombo', 1) as holiday
from seller_profiles sp where sp.user_id = '00000000-0000-0000-0000-00000000000b';
\echo '--- T160 a booking outside the hours cannot be written (expect booking_time:outside_service_hours)'
insert into bookings (buyer_id, seller_id, service_id, scheduled_at, service_amount, total_charged)
  select '00000000-0000-0000-0000-00000000000a', seller_id, id, ((current_date + 3) + time '23:00') at time zone 'Asia/Colombo', 1, 1
  from services where id = '00000000-0000-0000-0000-0000000000e1';
\echo '--- T161 working hours outside the service day are refused (expect check violation)'
update seller_profiles set working_hours = '{"1":{"open":"06:00","close":"17:00"}}' where user_id = '00000000-0000-0000-0000-00000000000b';
\echo '--- T162 the browser cannot add holidays (expect permission denied)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
insert into seller_holidays (seller_id, starts_on, ends_on) select id, current_date, current_date from seller_profiles limit 1;
reset role;
\echo '--- T163 the browser cannot start a chat (expect permission denied)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
insert into conversations (buyer_id, seller_id)
  select '00000000-0000-0000-0000-00000000000a', id from seller_profiles where user_id = '00000000-0000-0000-0000-00000000000b';
reset role;
\echo '--- T164 no message before a confirmed booking (expect chat_open f, then row-level security error)'
set sewa.skip_time_check = on;
update bookings set status = 'cancelled'
  where buyer_id = '00000000-0000-0000-0000-00000000000a'
    and seller_id = (select id from seller_profiles where user_id = '00000000-0000-0000-0000-00000000000b');
insert into conversations (buyer_id, seller_id)
  select '00000000-0000-0000-0000-00000000000a', id from seller_profiles where user_id = '00000000-0000-0000-0000-00000000000b'
  on conflict do nothing;
select chat_open('00000000-0000-0000-0000-00000000000a', id) as chat_open
  from seller_profiles where user_id = '00000000-0000-0000-0000-00000000000b';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
insert into messages (conversation_id, sender_id, type, body)
  select c.id, '00000000-0000-0000-0000-00000000000a', 'text', 'hello' from conversations c
  where c.buyer_id = '00000000-0000-0000-0000-00000000000a';
reset role;
\echo '--- T165 with an accepted booking both sides can message (expect chat_open t, then 2 messages)'
insert into bookings (buyer_id, seller_id, service_id, scheduled_at, service_amount, total_charged, status)
  select '00000000-0000-0000-0000-00000000000a', seller_id, id, now() + interval '3 days', 1, 1, 'accepted'
  from services where id = '00000000-0000-0000-0000-0000000000e1';
select chat_open('00000000-0000-0000-0000-00000000000a', id) as chat_open
  from seller_profiles where user_id = '00000000-0000-0000-0000-00000000000b';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
insert into messages (conversation_id, sender_id, type, body)
  select c.id, '00000000-0000-0000-0000-00000000000a', 'text', 'hello' from conversations c
  where c.buyer_id = '00000000-0000-0000-0000-00000000000a';
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
insert into messages (conversation_id, sender_id, type, body)
  select c.id, '00000000-0000-0000-0000-00000000000b', 'text', 'hi' from conversations c
  where c.buyer_id = '00000000-0000-0000-0000-00000000000a';
reset role;
select count(*) as messages from messages m join conversations c on c.id = m.conversation_id
  where c.buyer_id = '00000000-0000-0000-0000-00000000000a';
\echo '--- T166 a job completed over 7 days ago closes the chat (expect chat_open f)'
update bookings set status = 'completed', completed_at = now() - interval '8 days'
  where buyer_id = '00000000-0000-0000-0000-00000000000a' and status = 'accepted';
select chat_open('00000000-0000-0000-0000-00000000000a', id) as chat_open
  from seller_profiles where user_id = '00000000-0000-0000-0000-00000000000b';
\echo '--- T167 catalog images: our bucket link is accepted (expect UPDATE 1)'
update categories set image_url = 'https://xyz.supabase.co/storage/v1/object/public/catalog-art/categories/a.webp'
  where id = (select id from categories order by sort_order limit 1);
\echo '--- T168 a link to another site is refused (expect check constraint error)'
update categories set image_url = 'https://evil.example/x.webp'
  where id = (select id from categories order by sort_order limit 1);
\echo '--- T169 a signed-in person cannot change a category image (expect 0 rows or permission error)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
update categories set image_url = null;
reset role;
select count(*) filter (where image_url is not null) as still_set from categories;
\echo '--- T170 catalog-art bucket is public, WebP only (expect t, {image/webp})'
select public, allowed_mime_types from storage.buckets where id = 'catalog-art';
update categories set image_url = null;
\echo '--- T171 the console hides an ad (expect UPDATE 1)'
update services set hidden_at = now(), hidden_reason = 'Checking a complaint', status = 'paused'
  where id = '00000000-0000-0000-0000-0000000000e1';
\echo '--- T172 the seller cannot put a hidden ad back live (expect error: Sewa has hidden this ad)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
update services set status = 'active' where id = '00000000-0000-0000-0000-0000000000e1';
\echo '--- T173 the seller cannot clear the hidden flag (expect hidden t)'
update services set hidden_at = null, hidden_reason = null where id = '00000000-0000-0000-0000-0000000000e1';
reset role;
select hidden_at is not null as hidden, status from services where id = '00000000-0000-0000-0000-0000000000e1';
\echo '--- T174 a reason without a hidden date is refused (expect check constraint error)'
update services set hidden_at = null where id = '00000000-0000-0000-0000-0000000000e1';
\echo '--- T176 even the server cannot put a hidden ad live (expect check constraint services_hidden_offline error)'
update services set status = 'active' where id = '00000000-0000-0000-0000-0000000000e1';
\echo '--- T177 a hidden ad waiting for the NIC stays offline when the NIC is approved (expect draft)'
update services set status = 'draft' where id = '00000000-0000-0000-0000-0000000000e1';
update seller_profiles set nic_verified = false where user_id = '00000000-0000-0000-0000-00000000000b';
update seller_profiles set nic_verified = true where user_id = '00000000-0000-0000-0000-00000000000b';
select status from services where id = '00000000-0000-0000-0000-0000000000e1';
\echo '--- T175 the console shows it again (expect UPDATE 1, then hidden f, active)'
update services set hidden_at = null, hidden_reason = null, hidden_by = null, status = 'active'
  where id = '00000000-0000-0000-0000-0000000000e1';
select hidden_at is not null as hidden, status from services where id = '00000000-0000-0000-0000-0000000000e1';

-- ---------------------------------------------------------------------------
-- 0029 Post a Task
-- ---------------------------------------------------------------------------
\echo '--- T180 a task set for a date needs the date (expect check constraint error)'
insert into tasks (id, buyer_id, category_id, title, details, area_name, when_type)
  values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000c1',
          'Clean my flat', 'Two bedrooms and a kitchen, this week.', 'Colombo 05', 'on');
\echo '--- T181 the server adds a task waiting for review (expect INSERT, status review)'
insert into tasks (id, buyer_id, category_id, title, details, area_name)
  values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000c1',
          'Clean my flat', 'Two bedrooms and a kitchen, this week.', 'Colombo 05');
select status from tasks where id = '00000000-0000-0000-0000-0000000000a1';
\echo '--- T182 a seller cannot read a task still in review (expect 0)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
select count(*) from tasks;
\echo '--- T183 nobody writes tasks from the browser (expect permission denied or 0 rows)'
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
update tasks set status = 'open' where id = '00000000-0000-0000-0000-0000000000a1';
insert into tasks (buyer_id, category_id, title, details, area_name)
  values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000c1', 'Sneaky task', 'Posted from the browser.', 'Kandy');
reset role;
select status from tasks where id = '00000000-0000-0000-0000-0000000000a1';
\echo '--- T184 the console opens it; now the seller can read it (expect 1)'
update tasks set status = 'open', opened_at = now(), expires_at = now() + interval '3 days'
  where id = '00000000-0000-0000-0000-0000000000a1';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
select count(*) from tasks;
reset role;
\echo '--- T185 at most 3 open tasks per buyer (expect the 4th refused: up to 3 open tasks)'
insert into tasks (buyer_id, category_id, title, details, area_name)
  select '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000c1', 'Task ' || g, 'Some details for this task.', 'Kandy'
  from generate_series(1, 2) g;
insert into tasks (buyer_id, category_id, title, details, area_name)
  values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000c1', 'Task 4', 'Some details for this task.', 'Kandy');
\echo '--- T186 a seller offers through their live ad (expect INSERT)'
insert into task_offers (id, task_id, seller_id, service_id, price_unit, amount, message, start_at)
  select '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', sp.id, '00000000-0000-0000-0000-0000000000e1',
         'job', 6000, 'I can do this on Saturday morning.', now() + interval '2 days'
  from seller_profiles sp where sp.user_id = '00000000-0000-0000-0000-00000000000b';
\echo '--- T187 a second live offer from the same seller is refused (expect unique violation)'
insert into task_offers (task_id, seller_id, service_id, price_unit, amount, message, start_at)
  select '00000000-0000-0000-0000-0000000000a1', sp.id, '00000000-0000-0000-0000-0000000000e1',
         'job', 5500, 'Cheaper offer from the same seller.', now() + interval '2 days'
  from seller_profiles sp where sp.user_id = '00000000-0000-0000-0000-00000000000b';
\echo '--- T188 an hourly offer needs hours (expect check constraint error)'
insert into task_offers (task_id, seller_id, service_id, price_unit, amount, message, start_at, status)
  select '00000000-0000-0000-0000-0000000000a1', sp.id, '00000000-0000-0000-0000-0000000000e1',
         'hour', 1500, 'Hourly offer without hours.', now() + interval '2 days', 'withdrawn'
  from seller_profiles sp where sp.user_id = '00000000-0000-0000-0000-00000000000b';
\echo '--- T189 the buyer reads offers on their task; another user does not (expect 1, then 0)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select count(*) from task_offers;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000ff', false);
select count(*) from task_offers;
reset role;
\echo '--- T190 the seller cannot offer on their own task (expect: cannot send an offer on your own task)'
insert into tasks (id, buyer_id, category_id, title, details, area_name, status, opened_at, expires_at)
  values ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000c1',
          'Own task', 'The seller posted this one.', 'Kandy', 'open', now(), now() + interval '3 days');
insert into task_offers (task_id, seller_id, service_id, price_unit, amount, message, start_at)
  select '00000000-0000-0000-0000-0000000000a2', sp.id, '00000000-0000-0000-0000-0000000000e1',
         'job', 6000, 'Offer on my own task.', now() + interval '2 days'
  from seller_profiles sp where sp.user_id = '00000000-0000-0000-0000-00000000000b';
\echo '--- T191 the daily offer limit holds (expect: most offers your plan allows today)'
update task_offers set created_at = now() where true;
insert into task_offers (task_id, seller_id, service_id, price_unit, amount, message, start_at, status)
  select '00000000-0000-0000-0000-0000000000a1', sp.id, '00000000-0000-0000-0000-0000000000e1',
         'job', 6000, 'Earlier offer, withdrawn.', now() + interval '2 days', 'withdrawn'
  from seller_profiles sp, generate_series(1, 4) g where sp.user_id = '00000000-0000-0000-0000-00000000000b';
update task_offers set status = 'withdrawn' where id = '00000000-0000-0000-0000-0000000000b1';
insert into task_offers (task_id, seller_id, service_id, price_unit, amount, message, start_at)
  select '00000000-0000-0000-0000-0000000000a1', sp.id, '00000000-0000-0000-0000-0000000000e1',
         'job', 6000, 'Sixth offer today.', now() + interval '2 days'
  from seller_profiles sp where sp.user_id = '00000000-0000-0000-0000-00000000000b';
\echo '--- T192 open time runs out: the task expires and the buyer is told (expect 1, expired, task_expired queued)'
update tasks set expires_at = now() - interval '1 minute' where id = '00000000-0000-0000-0000-0000000000a1';
select expire_tasks() >= 1 as expired_some;
select status from tasks where id = '00000000-0000-0000-0000-0000000000a1';
select count(*) > 0 as told from notifications where kind = 'task_expired';
\echo '--- T193 no offers on an expired task (expect: no longer taking offers)'
update task_offers set created_at = now() - interval '2 days' where true;
insert into task_offers (task_id, seller_id, service_id, price_unit, amount, message, start_at)
  select '00000000-0000-0000-0000-0000000000a1', sp.id, '00000000-0000-0000-0000-0000000000e1',
         'job', 6000, 'Too late for this one.', now() + interval '2 days'
  from seller_profiles sp where sp.user_id = '00000000-0000-0000-0000-00000000000b';

-- 0030: the seller's public page
\echo '--- T194 every seller has a handle made from their name (expect 0 without one, and B''s starts with their name)'
select count(*) as without_handle from seller_profiles where handle is null;
select handle ~ '^[a-z0-9-]+-[0-9a-f]{5}$' as shaped from seller_profiles where user_id = '00000000-0000-0000-0000-00000000000b';
\echo '--- T195 a seller changes their headline, handle and Public or Private, but not their plan (expect fixer-b, Fix It Fast, f, is_pro f)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
update seller_profiles set handle = 'fixer-b', headline = 'Fix It Fast', profile_public = false, is_pro = true
  where user_id = auth.uid();
reset role;
select handle, headline, profile_public, is_pro from seller_profiles where user_id = '00000000-0000-0000-0000-00000000000b';
\echo '--- T196 a badly shaped handle is refused (expect: violates check constraint seller_profiles_handle_shape)'
update seller_profiles set handle = 'Bad Handle!' where user_id = '00000000-0000-0000-0000-00000000000b';
\echo '--- T197 two sellers cannot share a handle (expect: duplicate key value)'
update seller_profiles set handle = 'fixer-b' where user_id = '00000000-0000-0000-0000-00000000000a';
\echo '--- T198 work photos stop at the plan limit (expect 4 added, then: work photos are full for your plan)'
update seller_profiles set plan_id = (select id from plans where key = 'starter') where user_id = '00000000-0000-0000-0000-00000000000b';
insert into seller_photos (seller_id, path, sort_order)
  select sp.id, 'x/' || g || '.jpg', g from seller_profiles sp, generate_series(1, 4) g
  where sp.user_id = '00000000-0000-0000-0000-00000000000b';
select count(*) as added from seller_photos;
insert into seller_photos (seller_id, path)
  select sp.id, 'x/5.jpg' from seller_profiles sp where sp.user_id = '00000000-0000-0000-0000-00000000000b';
\echo '--- T199 a private seller''s photos: hidden from others, seen by the seller (expect 0, then 4)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select count(*) from seller_photos;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
select count(*) from seller_photos;
reset role;
\echo '--- T200 public again: everyone sees them; the browser cannot add one (expect 4, then permission denied)'
update seller_profiles set profile_public = true where user_id = '00000000-0000-0000-0000-00000000000b';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select count(*) from seller_photos;
insert into seller_photos (seller_id, path)
  select sp.id, 'x/6.jpg' from seller_profiles sp where sp.user_id = '00000000-0000-0000-0000-00000000000b';
reset role;

\echo '--- T201 a private seller''s ads leave the marketplace (expect 0 for a new buyer, 1 for the buyer who booked, 1 for the seller)'
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000c9','c9@x','{"full_name":"Buyer C"}') on conflict do nothing;
update seller_profiles set profile_public = false where user_id = '00000000-0000-0000-0000-00000000000b';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c9', false);
select count(*) from services where id = '00000000-0000-0000-0000-0000000000e1';
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select count(*) from services where id = '00000000-0000-0000-0000-0000000000e1';
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
select count(*) from services where id = '00000000-0000-0000-0000-0000000000e1';
reset role;
\echo '--- T202 public again: the ad is back for everyone (expect 1)'
update seller_profiles set profile_public = true where user_id = '00000000-0000-0000-0000-00000000000b';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c9', false);
select count(*) from services where id = '00000000-0000-0000-0000-0000000000e1';
reset role;

\echo '--- T210 console two-step: admin with password only (expect f), after the code (expect t), buyer with the code (expect f)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000ad', false);
select set_config('request.jwt.claims','{"aal":"aal1"}', false);
select public.is_admin();
select set_config('request.jwt.claims','{"aal":"aal2"}', false);
select public.is_admin();
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select public.is_admin();
reset role;
select set_config('request.jwt.claims','', false);
\echo '--- T211 signed out: read a public ad (expect Deep move, no permission error)'
set role anon;
select title from services where id = '00000000-0000-0000-0000-0000000000e1';
reset role;

\echo '--- T212 bank change: 48-hour hold set, check cleared, seller told (expect t, t, 1)'
update seller_payout_accounts set account_number = '5550001112', verified_at = now()
 where seller_id = (select id from seller_profiles where user_id = '00000000-0000-0000-0000-00000000000b');
select hold_until between now() + interval '47 hours' and now() + interval '49 hours' as held_48h, verified_at is null as check_cleared
 from seller_payout_accounts where seller_id = (select id from seller_profiles where user_id = '00000000-0000-0000-0000-00000000000b');
select count(*) as bank_alerts from notifications where user_id = '00000000-0000-0000-0000-00000000000b' and kind = 'bank_changed' and data ->> 'last4' = '1112';
\echo '--- T213 payout run skips the new account until the 48 hours pass (expect 0, then 1)'
update seller_payout_accounts set verified_at = now()
 where seller_id = (select id from seller_profiles where user_id = '00000000-0000-0000-0000-00000000000b');
insert into wallet_entries (seller_id, booking_id, type, amount, status, available_at)
 select id, null, 'earning', 50000, 'pending', now() - interval '1 hour' from seller_profiles where user_id = '00000000-0000-0000-0000-00000000000b';
select create_payout_run('00000000-0000-0000-0000-0000000000ad') is not null as run_made_without_b;
select count(*) from payouts where bank_account_number = '5550001112';
update seller_payout_accounts set hold_until = now() - interval '1 minute'
 where seller_id = (select id from seller_profiles where user_id = '00000000-0000-0000-0000-00000000000b');
select create_payout_run('00000000-0000-0000-0000-0000000000ad') is not null as run_made;
select count(*) from payouts where bank_account_number = '5550001112';
\echo '--- T214 nightly money check: an overpaid seller is found and the console told (expect overpaid_sellers listed, then admin notices > 0)'
insert into payouts (seller_id, amount, status, bank_account_name, bank_account_number, bank_name)
 select id, 9999999, 'completed', 'B Seller', '5550001112', 'Commercial Bank' from seller_profiles where user_id = '00000000-0000-0000-0000-00000000000b';
select jsonb_path_exists(run_money_check(), '$[*] ? (@.check == "overpaid_sellers")') as overpaid_found;
select count(*) > 0 as admin_told from notifications where user_id = '00000000-0000-0000-0000-0000000000ad' and kind = 'admin_money_check';
\echo '--- T215 the browser cannot run the money check (expect permission denied)'
set role authenticated;
select run_money_check();
reset role;
\echo '--- T216 job photos: the buyer on the booking sees them, someone else does not (expect 1, then 0)'
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000e','e@x','{"full_name":"Stranger E"}') on conflict do nothing;
insert into booking_photos (booking_id, stage, path, uploaded_by)
 values ('00000000-0000-0000-0000-0000000000f1', 'before', 'jobs/f1/a.jpg', '00000000-0000-0000-0000-00000000000b');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
set role authenticated;
select count(*) as buyer_sees from booking_photos where booking_id = '00000000-0000-0000-0000-0000000000f1';
reset role;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000e', false);
set role authenticated;
select count(*) as stranger_sees from booking_photos where booking_id = '00000000-0000-0000-0000-0000000000f1';
\echo '--- T217 job photos cannot be added from the browser (expect permission or policy error)'
insert into booking_photos (booking_id, stage, path, uploaded_by)
 values ('00000000-0000-0000-0000-0000000000f1', 'after', 'jobs/f1/x.jpg', '00000000-0000-0000-0000-00000000000e');
reset role;
\echo '--- T218 saved addresses: own only, 10 at most (expect 1 then 0 for the other person, then the limit error)'
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
set role authenticated;
insert into saved_addresses (user_id, label, address, notes) values (auth.uid(), 'Home', 'No. 24, Flower Road, Colombo 07', 'Gate code 2580');
select count(*) as mine from saved_addresses;
reset role;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000e', false);
set role authenticated;
select count(*) as theirs from saved_addresses;
insert into saved_addresses (user_id, address) values ('00000000-0000-0000-0000-00000000000a', 'Someone else');
reset role;
insert into saved_addresses (user_id, address) select '00000000-0000-0000-0000-00000000000a', 'Place ' || g from generate_series(1, 9) g;
insert into saved_addresses (user_id, address) values ('00000000-0000-0000-0000-00000000000a', 'One too many');
\echo '--- T219 On My Way goes by text (expect {sms})'
select notification_channels('seller_on_way');
\echo '--- T220 unsend: the sender takes a fresh message back; its words move to the console copy (expect body null + unsent, then 1 copy with the words)'
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select unsend_message((select m.id from messages m join conversations c on c.id = m.conversation_id
  where c.buyer_id = '00000000-0000-0000-0000-00000000000a' and m.sender_id = '00000000-0000-0000-0000-00000000000a' limit 1));
select body is null as body_gone, unsent_at is not null as unsent from messages
  where sender_id = '00000000-0000-0000-0000-00000000000a' and type = 'text' order by created_at limit 1;
select count(*) as copies, max(body) as words from message_unsent where sender_id = '00000000-0000-0000-0000-00000000000a';
\echo '--- T221 unsend: not someone else''s message, and not after 10 minutes (expect not_allowed, then too_late)'
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select unsend_message((select id from messages where sender_id = '00000000-0000-0000-0000-00000000000b' limit 1));
update messages set created_at = now() - interval '11 minutes' where sender_id = '00000000-0000-0000-0000-00000000000b';
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
select unsend_message((select id from messages where sender_id = '00000000-0000-0000-0000-00000000000b' limit 1));
\echo '--- T222 the browser cannot read unsent copies (expect 0 for the buyer, then 1 for the admin)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select count(*) as buyer_sees from message_unsent;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000ad', false);
select set_config('request.jwt.claims','{"aal":"aal2"}', false);
select count(*) as admin_sees from message_unsent;
reset role;
\echo '--- T223 delete for me: only in your own chat, only for you (expect 1 hide, then row-level security error for a stranger)'
select id as their_msg from messages where sender_id = '00000000-0000-0000-0000-00000000000b' limit 1 \gset
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
insert into message_hides (user_id, message_id)
  select auth.uid(), id from messages where sender_id = '00000000-0000-0000-0000-00000000000b' limit 1;
select count(*) as hidden from message_hides;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000e', false);
insert into message_hides (user_id, message_id) values (auth.uid(), :'their_msg');
reset role;
\echo '--- T224 report a message: keeps a copy of the words, once per person (expect chat_message hi, then already_reported)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select report_message((select id from messages where sender_id = '00000000-0000-0000-0000-00000000000b' limit 1), 'pay_outside', 'Asked for cash');
reset role;
select category, message_body, subject from reports where message_id is not null;
set role authenticated;
select report_message((select id from messages where sender_id = '00000000-0000-0000-0000-00000000000b' limit 1), 'rude', null);
\echo '--- T225 you cannot report your own message or one outside your chats (expect not_allowed twice)'
select report_message((select id from messages where sender_id = '00000000-0000-0000-0000-00000000000a' limit 1), 'rude', null);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000e', false);
select report_message((select id from messages where sender_id = '00000000-0000-0000-0000-00000000000b' limit 1), 'rude', null);
reset role;
\echo '--- T226 after 90 days the unsent copy is erased and an unsent photo goes to the trash (expect 2 erased, then 1 file)'
insert into message_unsent (message_id, conversation_id, sender_id, type, photo_url, sent_at, unsent_at)
  select id, conversation_id, sender_id, 'photo', 'c/old.jpg', created_at, now() - interval '91 days'
  from messages where sender_id = '00000000-0000-0000-0000-00000000000b' limit 1;
update message_unsent set unsent_at = now() - interval '91 days';
select erase_old_unsent() as erased;
select count(*) as trash from storage_trash where path = 'c/old.jpg';
\echo '--- T227 a bad warning value is refused (expect check violation)'
update messages set warning = 'other' where sender_id = '00000000-0000-0000-0000-00000000000b';
\echo '--- T228 open a help chat about your booking; safety goes first, money second (expect 1 chat with 1 message, queue money; then safety)'
set role authenticated;
select set_config('request.jwt.claims','{}', false);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select open_support_ticket('refund', '00000000-0000-0000-0000-0000000000f1', 'Where is my refund?') as help_id \gset
select count(*) as chats, max(queue) as queue from support_tickets;
select count(*) as messages from support_messages where ticket_id = :'help_id';
select support_queue('unsafe') as unsafe_queue;
\echo '--- T229 not about someone else''s booking, and not a blank message (expect not_allowed, then bad_body)'
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000e', false);
select open_support_ticket('late', '00000000-0000-0000-0000-0000000000f1', 'Hello');
select open_support_ticket('account', null, '   ');
\echo '--- T230 others cannot read a help chat, nor write in it (expect 0 and 0, then not_allowed; then permission denied for a direct insert)'
select count(*) as stranger_chats from support_tickets;
select count(*) as stranger_messages from support_messages;
select reply_support(:'help_id', 'Let me in');
insert into support_messages (ticket_id, sender_id, body) values (:'help_id', auth.uid(), 'x');
reset role;
\echo '--- T231 staff notes marked internal stay in the console (expect the person sees 2 of 3 messages)'
insert into support_messages (ticket_id, sender_id, from_staff, body) values (:'help_id', '00000000-0000-0000-0000-0000000000ad', true, 'We are checking it now.');
insert into support_messages (ticket_id, sender_id, from_staff, internal, body) values (:'help_id', '00000000-0000-0000-0000-0000000000ad', true, true, 'PayHere ref 12345');
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select count(*) as person_sees from support_messages where ticket_id = :'help_id';
\echo '--- T232 rating waits until solved; writing again opens a solved chat (expect not_allowed, then rated 5, then open)'
select rate_support(:'help_id', 5, 'Quick');
reset role;
update support_tickets set status = 'solved', solved_at = now() where id = :'help_id';
set role authenticated;
select rate_support(:'help_id', 5, 'Quick');
select rating from support_tickets where id = :'help_id';
select reply_support(:'help_id', 'One more thing');
select status from support_tickets where id = :'help_id';
\echo '--- T233 SOS opens a safety chat and an alert; pressed again soon, it joins the same chat (expect 1 safety chat, 2 alerts, 2 messages)'
select raise_sos('00000000-0000-0000-0000-0000000000f1', 6.9, 79.86, 'I pressed SOS') as sos_id \gset
select raise_sos('00000000-0000-0000-0000-0000000000f1', 6.91, 79.86, 'I pressed SOS');
select count(*) as safety_chats from support_tickets where queue = 'safety';
select count(*) as alerts from sos_alerts;
select count(*) as sos_messages from support_messages where ticket_id = :'sos_id';
\echo '--- T234 SOS only on your own booking (expect not_allowed)'
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000e', false);
select raise_sos('00000000-0000-0000-0000-0000000000f1', null, null, null);
reset role;
\echo '--- T235 a solved help chat is erased after a year (expect 1 erased, its messages gone)'
update support_tickets set status = 'solved', solved_at = now() - interval '366 days' where id = :'help_id';
select erase_old_support() as erased;
select count(*) as left_messages from support_messages where ticket_id = :'help_id';
\echo '--- T236 signed-out visitors cannot open a help chat (expect permission denied)'
set role anon;
select open_support_ticket('other', null, 'hi');
reset role;
\echo '--- T237 a finished job: the customer reviews it; the provider and ad come from the booking (expect 1 review for seller B on ad e1, not shown yet)'
update bookings set status = 'completed', completed_at = now() - interval '1 day', outcome = 'done' where id = '00000000-0000-0000-0000-0000000000f1';
delete from reviews where booking_id = '00000000-0000-0000-0000-0000000000f1';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select leave_review('00000000-0000-0000-0000-0000000000f1', 5, 'Spotless work', array['on_time','tidy']) is not null as reviewed;
reset role;
select count(*) as reviews, bool_and(seller_id = (select seller_id from bookings where id = '00000000-0000-0000-0000-0000000000f1')) as right_seller,
       bool_and(service_id = '00000000-0000-0000-0000-0000000000e1') as right_ad, bool_and(visible_at > now()) as waiting
from reviews where booking_id = '00000000-0000-0000-0000-0000000000f1';
\echo '--- T238 no second review, no direct insert, no bad tag (expect already_reviewed, permission denied, bad_tags)'
set role authenticated;
select leave_review('00000000-0000-0000-0000-0000000000f1', 1, 'Again', null);
insert into reviews (booking_id, reviewer_id, seller_id, service_id, rating) select id, buyer_id, seller_id, service_id, 1 from bookings limit 1;
reset role;
delete from reviews where booking_id = '00000000-0000-0000-0000-0000000000f1';
set role authenticated;
select leave_review('00000000-0000-0000-0000-0000000000f1', 4, null, array['cheap']);
select leave_review('00000000-0000-0000-0000-0000000000f1', 5, 'Spotless work', array['on_time']) is not null as reviewed_again;
\echo '--- T239 others do not see a review before it is shown (expect the writer sees 1, a stranger 0)'
select count(*) as writer_sees from reviews where booking_id = '00000000-0000-0000-0000-0000000000f1';
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000e', false);
select count(*) as stranger_sees from reviews where booking_id = '00000000-0000-0000-0000-0000000000f1';
\echo '--- T240 only the job''s provider rates the customer (expect not_allowed)'
select rate_buyer('00000000-0000-0000-0000-0000000000f1', 4, null, null);
\echo '--- T241 the provider rates the customer; the review is shown now (expect rated, then shown, stranger sees 1)'
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
select 'yes' as rated from (select rate_buyer('00000000-0000-0000-0000-0000000000f1', 4, array['respectful'], 'Gate code was wrong')) x;
select bool_and(visible_at <= now()) as shown from reviews where booking_id = '00000000-0000-0000-0000-0000000000f1';
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000e', false);
select count(*) as stranger_sees from reviews where booking_id = '00000000-0000-0000-0000-0000000000f1';
\echo '--- T242 the customer never sees ratings about them; the provider sees their score (expect 0, then 4.0 from 1)'
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select count(*) as customer_sees from buyer_ratings;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
select * from buyer_rating_summary('00000000-0000-0000-0000-00000000000a');
\echo '--- T243 a stranger cannot look up a customer''s score; no second rating (expect not_allowed, already_rated)'
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000e', false);
select * from buyer_rating_summary('00000000-0000-0000-0000-00000000000a');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
select rate_buyer('00000000-0000-0000-0000-0000000000f1', 1, null, null);
\echo '--- T244 the provider replies once, in public (expect replied, then not_allowed)'
select 'yes' as replied from (select reply_to_review((select id from reviews where booking_id = '00000000-0000-0000-0000-0000000000f1'), 'Thank you, see you next time.')) x;
select reply_to_review((select id from reviews where booking_id = '00000000-0000-0000-0000-0000000000f1'), 'Second reply');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select reply_to_review((select id from reviews where booking_id = '00000000-0000-0000-0000-0000000000f1'), 'Not mine');
reset role;
\echo '--- T245 shown reviews set the rating and the score; a hidden one stops counting (expect rating 5 and a score above 0, then 0 reviews)'
select public.refresh_seller_rank(seller_id) from bookings where id = '00000000-0000-0000-0000-0000000000f1';
select sp.rating, sp.total_reviews, (sp.rank_parts ->> 'score')::numeric > 0 as scored, s.rank_score > 0 as ad_ranked
from seller_profiles sp join services s on s.seller_id = sp.id where s.id = '00000000-0000-0000-0000-0000000000e1';
update reviews set hidden_at = now(), hidden_reason = 'Test' where booking_id = '00000000-0000-0000-0000-0000000000f1';
select total_reviews from seller_profiles where id = (select seller_id from bookings where id = '00000000-0000-0000-0000-0000000000f1');
\echo '--- T246 a suspended provider drops to 0; reviews close after 14 days (expect 0, then too_late)'
update seller_profiles set suspended = true where id = (select seller_id from bookings where id = '00000000-0000-0000-0000-0000000000f1');
select public.refresh_seller_rank(seller_id) from bookings where id = '00000000-0000-0000-0000-0000000000f1';
select floor(rank_score * 1000) as suspended_score from services where id = '00000000-0000-0000-0000-0000000000e1';
update seller_profiles set suspended = false where id = (select seller_id from bookings where id = '00000000-0000-0000-0000-0000000000f1');
delete from reviews where booking_id = '00000000-0000-0000-0000-0000000000f1';
update bookings set completed_at = now() - interval '15 days' where id = '00000000-0000-0000-0000-0000000000f1';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select leave_review('00000000-0000-0000-0000-0000000000f1', 5, null, null);
\echo '--- T247 signed-out visitors cannot rate or reply, and only the server refreshes scores (expect permission denied twice)'
set role anon;
select rate_buyer('00000000-0000-0000-0000-0000000000f1', 5, null, null);
set role authenticated;
select refresh_all_ranks();
reset role;

-- ===========================================================================
-- 0038 Sewa Credit, referrals and Remind Me
-- ===========================================================================
reset role;
set sewa.skip_time_check = on;
create function pg_temp.mkpending(p_id uuid) returns uuid language plpgsql as $f$
begin
  insert into bookings (id, buyer_id, seller_id, service_id, scheduled_at, service_amount, buyer_fee,
    total_charged, seller_commission, seller_net, platform_net, status)
  select p_id, '00000000-0000-0000-0000-00000000000a', sp.id, '00000000-0000-0000-0000-0000000000e1',
    now() + interval '5 days', 5000, 250, 5250, 500, 4500, 618.75, 'pending'
  from seller_profiles sp where sp.user_id = '00000000-0000-0000-0000-00000000000b';
  return p_id;
end;
$f$;
delete from credit_entries;
\echo '--- T248 the console adds credit; only the owner sees it; nobody writes the ledger directly (expect ok 1000, 1000, 0, permission denied)'
select admin_adjust_credit('00000000-0000-0000-0000-00000000000a', 1000, 'Sorry for the wait', '00000000-0000-0000-0000-0000000000ad') ->> 'balance' as balance;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select my_credit() as mine;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000e', false);
select count(*) as stranger_sees from credit_entries;
insert into credit_entries (user_id, amount, kind) values (auth.uid(), 9999, 'admin');
reset role;
select pg_temp.mkpending('00000000-0000-0000-0000-0000000000a1');
\echo '--- T249 the customer turns credit on for an unpaid booking; nothing is taken yet; a stranger cannot (expect 1000 and 4250, balance still 1000, not_found)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select x ->> 'credit_used' as credit_used, x ->> 'to_pay' as to_pay
from (select booking_set_credit('00000000-0000-0000-0000-0000000000a1', true) as x) q;
select my_credit() as still_held;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000e', false);
select booking_set_credit('00000000-0000-0000-0000-0000000000a1', true) ->> 'error' as stranger;
\echo '--- T250 only the server records a payment (expect permission denied)'
select apply_booking_payment('00000000-0000-0000-0000-0000000000a1', 4250, 'x', 'VISA');
reset role;
\echo '--- T251 the card part arrives: credit taken once, the payment holds the full price (expect ok, 1000 spent, 5250/1000, balance 0, then already)'
select apply_booking_payment('00000000-0000-0000-0000-0000000000a1', 4250, 'PH1', 'VISA') ->> 'credit' as credit;
select amount, credit_amount from payments where booking_id = '00000000-0000-0000-0000-0000000000a1';
select credit_balance_of('00000000-0000-0000-0000-00000000000a') as balance;
select apply_booking_payment('00000000-0000-0000-0000-0000000000a1', 4250, 'PH1', 'VISA') ->> 'already' as already;
update bookings set paid_at = now() where id = '00000000-0000-0000-0000-0000000000a1';
\echo '--- T252 a full refund sends the credit part back at once; the card part waits (expect 1000 credit, approved, balance 1000)'
insert into refunds (payment_id, booking_id, requester_id, amount, reason, explanation, status, refund_method, kind, approved_at)
select id, booking_id, buyer_id, 5250, 'other', 'Cancelled by the provider', 'approved', 'original', 'decline', now()
from payments where booking_id = '00000000-0000-0000-0000-0000000000a1';
select credit_amount, status from refunds where booking_id = '00000000-0000-0000-0000-0000000000a1';
select credit_balance_of('00000000-0000-0000-0000-00000000000a') as balance;
\echo '--- T253 the customer takes the card part as credit now; not twice; not someone else''s (expect 4250, balance 5250, completed and refunded, not_waiting, not_found)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select take_refund_as_credit(id) ->> 'amount' as taken from refunds where booking_id = '00000000-0000-0000-0000-0000000000a1';
select my_credit() as balance;
reset role;
select r.status, p.status from refunds r join payments p on p.id = r.payment_id where r.booking_id = '00000000-0000-0000-0000-0000000000a1';
set role authenticated;
select take_refund_as_credit(id) ->> 'error' from refunds where booking_id = '00000000-0000-0000-0000-0000000000a1';
reset role;
select id as rid from refunds where booking_id = '00000000-0000-0000-0000-0000000000a1' \gset
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000e', false);
select take_refund_as_credit(:'rid') ->> 'error' as stranger;
reset role;
\echo '--- T254 part refunds split in proportion and add up (expect 380.95 then 619.05, total 1000, card 1619.05 and 2630.95)'
select admin_adjust_credit('00000000-0000-0000-0000-00000000000a', -4250, 'Test reset', '00000000-0000-0000-0000-0000000000ad') ->> 'balance' as balance;
select pg_temp.mkpending('00000000-0000-0000-0000-0000000000a2');
update bookings set credit_used = 1000 where id = '00000000-0000-0000-0000-0000000000a2';
select apply_booking_payment('00000000-0000-0000-0000-0000000000a2', 4250, 'PH2', 'VISA') ->> 'ok' as paid;
update bookings set paid_at = now() where id = '00000000-0000-0000-0000-0000000000a2';
insert into refunds (payment_id, booking_id, requester_id, amount, reason, explanation, status, refund_method, kind, approved_at)
select id, booking_id, buyer_id, 2000, 'other', 'Part', 'approved', 'original', 'cancellation', now()
from payments where booking_id = '00000000-0000-0000-0000-0000000000a2';
insert into refunds (payment_id, booking_id, requester_id, amount, reason, explanation, status, refund_method, kind, approved_at)
select id, booking_id, buyer_id, 3250, 'other', 'Rest', 'approved', 'original', 'admin', now()
from payments where booking_id = '00000000-0000-0000-0000-0000000000a2';
select kind, credit_amount, amount - credit_amount as card from refunds where booking_id = '00000000-0000-0000-0000-0000000000a2' order by amount;
select sum(credit_amount) as credit_back from refunds where booking_id = '00000000-0000-0000-0000-0000000000a2';
\echo '--- T255 credit spent elsewhere meanwhile: the card part comes back in full and the booking closes (expect credit_short, cancelled, refund 4250 approved)'
select admin_adjust_credit('00000000-0000-0000-0000-00000000000a', -credit_balance_of('00000000-0000-0000-0000-00000000000a'), 'Test reset', '00000000-0000-0000-0000-0000000000ad') ->> 'balance' as balance;
select pg_temp.mkpending('00000000-0000-0000-0000-0000000000a3');
select apply_booking_payment('00000000-0000-0000-0000-0000000000a3', 4250, 'PH3', 'VISA') ->> 'error' as result;
select status from bookings where id = '00000000-0000-0000-0000-0000000000a3';
select amount, status from refunds where booking_id = '00000000-0000-0000-0000-0000000000a3';
\echo '--- T255b Pay With Sewa Credit from an old page with too little credit: nothing taken, booking stays open (expect credit_short, true, pending, 0, no payment)'
select pg_temp.mkpending('00000000-0000-0000-0000-0000000000a9');
update bookings set credit_used = total_charged where id = '00000000-0000-0000-0000-0000000000a9';
select r ->> 'error' as result, r ->> 'unpaid' as unpaid
from (select apply_booking_payment('00000000-0000-0000-0000-0000000000a9', 0, null, null) as r) x;
select status, credit_used, paid_at is null as unpaid from bookings where id = '00000000-0000-0000-0000-0000000000a9';
select count(*) as payments from payments where booking_id = '00000000-0000-0000-0000-0000000000a9';
\echo '--- T256 the console cannot take more than someone holds, needs a reason; customers cannot call it (expect not_enough, note_required, permission denied)'
select admin_adjust_credit('00000000-0000-0000-0000-00000000000a', -1, 'Too much', '00000000-0000-0000-0000-0000000000ad') ->> 'error';
select admin_adjust_credit('00000000-0000-0000-0000-00000000000a', 10, '', '00000000-0000-0000-0000-0000000000ad') ->> 'error';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select admin_adjust_credit('00000000-0000-0000-0000-00000000000a', 100, 'Self', null);
reset role;
\echo '--- T257 referral codes: one per person; a new customer joins with a friend''s code once (expect same code twice, ok, already, own_code, too_late)'
insert into auth.users (id, email, phone, raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000d1','d1@x','+94775550001','{"full_name":"Nimal Perera"}'),
 ('00000000-0000-0000-0000-0000000000d2','d2@x','+94775550002','{"full_name":"Kamal Silva"}') on conflict do nothing;
update profiles set phone = '+94775550001', phone_verified = true where id = '00000000-0000-0000-0000-0000000000d1';
update profiles set phone = '+94775550002', phone_verified = true where id = '00000000-0000-0000-0000-0000000000d2';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select my_referral_code() = my_referral_code() as same_code;
select my_referral_code() as acode \gset
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d1', false);
select claim_referral(:'acode') ->> 'ok' as joined;
select claim_referral(:'acode') ->> 'error' as again;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select claim_referral(my_referral_code()) ->> 'error' as own;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000e', false);
reset role;
update profiles set created_at = now() - interval '40 days' where id = '00000000-0000-0000-0000-00000000000e';
set role authenticated;
select claim_referral(:'acode') ->> 'error' as late;
\echo '--- T258 others cannot read referrals; the inviter sees first names only (expect permission denied, then Nimal waiting)'
select count(*) from referrals;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select friend_name, status from my_referrals();
reset role;
create function pg_temp.mkdone(p_id uuid, p_buyer uuid, p_cash numeric) returns uuid language plpgsql as $f$
begin
  insert into bookings (id, buyer_id, seller_id, service_id, scheduled_at, service_amount, buyer_fee,
    total_charged, seller_commission, seller_net, platform_net, status, paid_at, completed_at, credit_used)
  select p_id, p_buyer, sp.id, '00000000-0000-0000-0000-0000000000e1',
    now() - interval '5 days', 5000, 250, 5250, 500, 4500, 618.75, 'completed', now() - interval '6 days',
    now() - interval '4 days', 5250 - p_cash
  from seller_profiles sp where sp.user_id = '00000000-0000-0000-0000-00000000000b';
  insert into payments (booking_id, buyer_id, seller_id, amount, credit_amount, status)
  select id, buyer_id, seller_id, 5250, 5250 - p_cash, 'succeeded' from bookings where id = p_id;
  return p_id;
end;
$f$;
\echo '--- T259 the friend finishes a paid job: both get credit once (expect 1 paid, rewarded, 500 each, then 0 more)'
select pg_temp.mkdone('00000000-0000-0000-0000-0000000000a4', '00000000-0000-0000-0000-0000000000d1', 5250);
select process_referrals() as paid;
select status from referrals where friend_id = '00000000-0000-0000-0000-0000000000d1';
select credit_balance_of('00000000-0000-0000-0000-00000000000a') as inviter, credit_balance_of('00000000-0000-0000-0000-0000000000d1') as friend;
select process_referrals() as paid_again;
\echo '--- T260 the same phone number cannot earn twice; a job with the inviter does not count (expect phone_used, then own_job)'
insert into referrals (referrer_id, friend_id, code, expires_at)
select '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000d2', code, now() + interval '30 days'
from referral_codes where user_id = '00000000-0000-0000-0000-00000000000a';
update profiles set phone = null where id = '00000000-0000-0000-0000-0000000000d1';
update profiles set phone = '+94775550001' where id = '00000000-0000-0000-0000-0000000000d2';
select pg_temp.mkdone('00000000-0000-0000-0000-0000000000a5', '00000000-0000-0000-0000-0000000000d2', 5250);
select process_referrals();
select blocked_reason from referrals where friend_id = '00000000-0000-0000-0000-0000000000d2';
update referrals set status = 'waiting', blocked_reason = null, referrer_id = '00000000-0000-0000-0000-00000000000b'
where friend_id = '00000000-0000-0000-0000-0000000000d2';
update profiles set phone = '+94775550002' where id = '00000000-0000-0000-0000-0000000000d2';
select process_referrals();
select blocked_reason from referrals where friend_id = '00000000-0000-0000-0000-0000000000d2';
\echo '--- T261 a job paid mostly with credit is too small to count (expect small_job)'
update referrals set status = 'waiting', blocked_reason = null, referrer_id = '00000000-0000-0000-0000-00000000000a'
where friend_id = '00000000-0000-0000-0000-0000000000d2';
delete from payments where booking_id = '00000000-0000-0000-0000-0000000000a5';
delete from bookings where id = '00000000-0000-0000-0000-0000000000a5';
select pg_temp.mkdone('00000000-0000-0000-0000-0000000000a6', '00000000-0000-0000-0000-0000000000d2', 1000);
select process_referrals();
select blocked_reason from referrals where friend_id = '00000000-0000-0000-0000-0000000000d2';
delete from payments where booking_id = '00000000-0000-0000-0000-0000000000a6';
\echo '--- T262 Remind Me on a finished job: only the customer, only set months; sent once when due (expect ok, not_found, bad_months, 1 sent, 1 notice, then 0)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d1', false);
select set_reminder('00000000-0000-0000-0000-0000000000a4', 6) ->> 'ok' as set;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000e', false);
select set_reminder('00000000-0000-0000-0000-0000000000a4', 6) ->> 'error' as stranger;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d1', false);
select set_reminder('00000000-0000-0000-0000-0000000000a4', 5) ->> 'error' as bad;
reset role;
update reminders set remind_on = current_date - 1 where booking_id = '00000000-0000-0000-0000-0000000000a4';
select send_due_reminders() as sent;
select count(*) as notices from notifications where user_id = '00000000-0000-0000-0000-0000000000d1' and kind = 'remind_me';
select send_due_reminders() as sent_again;
\echo '--- T263 customers cannot run the reminder or referral jobs (expect permission denied twice)'
set role authenticated;
select send_due_reminders();
select process_referrals();
reset role;
\echo '--- T264 the nightly check finds nothing wrong with credit (expect no credit checks listed)'
select coalesce((select string_agg(x ->> 'check', ',') from jsonb_array_elements(run_money_check()) x
                 where x ->> 'check' like 'credit%'), 'none') as credit_checks;

-- 0039: setup steps, bank codes, chargebacks, PIN places and map pins
reset role;
-- As the server: nobody signed in.
select set_config('request.jwt.claim.sub', '', false);
\echo '--- T265 a new seller has four setup steps to do (expect {photo,phone,nic,bank})'
insert into auth.users (id, email, phone, raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000f1','f1@x','+94773333333','{"full_name":"Seller F","role":"seller"}');
select seller_setup_missing(id) as missing from seller_profiles where user_id = '00000000-0000-0000-0000-0000000000f1';
\echo '--- T266 another seller cannot read them; the seller can (expect null, then the four steps)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
select seller_setup_missing((select id from seller_profiles where user_id = '00000000-0000-0000-0000-0000000000f1')) as other;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000f1', false);
select seller_setup_missing(current_seller_id()) as own;
reset role;
\echo '--- T267 approved before setup: the ad waits as a draft, even with the NIC done (expect draft, draft)'
insert into services (id, seller_id, category_id, title, price, status, review_status, reviewed_at)
  select '00000000-0000-0000-0000-0000000000e7', id, '00000000-0000-0000-0000-0000000000c1', 'Window cleaning', 3500, 'active', 'approved', now()
  from seller_profiles where user_id = '00000000-0000-0000-0000-0000000000f1'
  returning status;
update seller_profiles set nic_verified = true where user_id = '00000000-0000-0000-0000-0000000000f1';
select status from services where id = '00000000-0000-0000-0000-0000000000e7';
\echo '--- T268 the seller cannot publish it yet (expect Finish your setup steps)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000f1', false);
update services set status = 'active' where id = '00000000-0000-0000-0000-0000000000e7';
reset role;
\echo '--- T269 photo and phone done, bank still missing (expect {bank}, draft)'
update profiles set avatar_url = 'f1/a.jpg', phone_verified = true where id = '00000000-0000-0000-0000-0000000000f1';
select seller_setup_missing(id) as missing from seller_profiles where user_id = '00000000-0000-0000-0000-0000000000f1';
select status from services where id = '00000000-0000-0000-0000-0000000000e7';
\echo '--- T270 the bank details are the last step: the ad goes live and the seller is told (expect active, 1)'
insert into seller_payout_accounts (seller_id, account_name, account_number, bank_name, bank_code, branch_code)
  select id, 'F Seller', '9876543210', 'Bank of Ceylon', '7010', '001' from seller_profiles where user_id = '00000000-0000-0000-0000-0000000000f1';
select status from services where id = '00000000-0000-0000-0000-0000000000e7';
select count(*) as told from notifications where user_id = '00000000-0000-0000-0000-0000000000f1' and kind = 'ad_approved';
\echo '--- T271 a live ad stays live when a step is undone later and the ad is edited (expect active)'
update profiles set avatar_url = null where id = '00000000-0000-0000-0000-0000000000f1';
update services set title = 'Window and glass cleaning' where id = '00000000-0000-0000-0000-0000000000e7' returning status;
\echo '--- T272 changing the bank or branch code restarts the check and the 48 hours (expect true, true); a bad code is refused'
update seller_payout_accounts set verified_at = now(), hold_until = null
  where seller_id = (select id from seller_profiles where user_id = '00000000-0000-0000-0000-0000000000f1');
update seller_payout_accounts set branch_code = '002'
  where seller_id = (select id from seller_profiles where user_id = '00000000-0000-0000-0000-0000000000f1')
  returning verified_at is null as unchecked, hold_until > now() as waiting;
update seller_payout_accounts set bank_code = '70'
  where seller_id = (select id from seller_profiles where user_id = '00000000-0000-0000-0000-0000000000f1');
\echo '--- T273 a payout copies the codes (expect 7010 002)'
update seller_payout_accounts set verified_at = now(), hold_until = null
  where seller_id = (select id from seller_profiles where user_id = '00000000-0000-0000-0000-0000000000f1');
insert into wallet_entries (seller_id, type, amount, status, available_at)
  select id, 'earning', 2000, 'available', now() - interval '1 day' from seller_profiles where user_id = '00000000-0000-0000-0000-0000000000f1';
select create_payout_run('00000000-0000-0000-0000-00000000000a') is not null as run;
select bank_code, branch_code from payouts
  where seller_id = (select id from seller_profiles where user_id = '00000000-0000-0000-0000-0000000000f1');
\echo '--- T274 a chargeback on a job holds the seller earning for it, once (expect same case, 1 case, 4500 held, 1 notice)'
select pg_temp.mkdone('00000000-0000-0000-0000-0000000000a7', '00000000-0000-0000-0000-00000000000a', 5250);
insert into wallet_entries (seller_id, booking_id, type, amount, status, available_at)
  select seller_id, id, 'earning', 4500, 'available', now() - interval '1 day' from bookings where id = '00000000-0000-0000-0000-0000000000a7';
create temp table cb_before as select held from seller_balances()
  where seller_id = (select seller_id from bookings where id = '00000000-0000-0000-0000-0000000000a7');
select record_chargeback('00000000-0000-0000-0000-0000000000a7', 'PH-1', 5250) = record_chargeback('00000000-0000-0000-0000-0000000000a7', 'PH-1', 5250) as same_case;
select count(*) as cases, min(kind) as kind from chargebacks where booking_id = '00000000-0000-0000-0000-0000000000a7';
select held - (select held from cb_before) as held from seller_balances()
  where seller_id = (select seller_id from bookings where id = '00000000-0000-0000-0000-0000000000a7');
select count(*) as notices from notifications where user_id = '00000000-0000-0000-0000-00000000000b' and kind = 'chargeback_hold';
\echo '--- T275 customers cannot open or settle chargebacks, nor read them (expect 2 permission denied, 0 rows)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select record_chargeback('x', 'y', 1);
select settle_chargeback(gen_random_uuid(), 'won', auth.uid(), '');
select count(*) as seen from chargebacks;
reset role;
\echo '--- T276 lost and taken back: no longer held, taken back once (expect 4500, 0 held, 1 take-back, already_settled)'
select settle_chargeback((select id from chargebacks where booking_id = '00000000-0000-0000-0000-0000000000a7'),
  'lost_taken_back', '00000000-0000-0000-0000-00000000000a', 'Bank decided for the card holder') ->> 'taken_back' as taken;
select held - (select held from cb_before) as held from seller_balances()
  where seller_id = (select seller_id from bookings where id = '00000000-0000-0000-0000-0000000000a7');
select count(*) as taken_back from wallet_entries where booking_id = '00000000-0000-0000-0000-0000000000a7' and type = 'refund_clawback' and amount = 4500;
select settle_chargeback((select id from chargebacks where booking_id = '00000000-0000-0000-0000-0000000000a7'),
  'won', '00000000-0000-0000-0000-00000000000a', '') ->> 'error' as again;
\echo '--- T277 a chargeback on a boost is kept for the console; it cannot be taken back from a job (expect boost, no_job, true)'
select record_chargeback('boost_nothing', 'PH-2', 900) is not null as recorded;
select kind from chargebacks where order_id = 'boost_nothing';
select settle_chargeback((select id from chargebacks where order_id = 'boost_nothing'), 'lost_taken_back', '00000000-0000-0000-0000-00000000000a', '') ->> 'error' as err;
select settle_chargeback((select id from chargebacks where order_id = 'boost_nothing'), 'lost_covered', '00000000-0000-0000-0000-00000000000a', 'Small amount') ->> 'ok' as ok;
\echo '--- T278 map pins must be in Sri Lanka (expect one saved, one refused)'
insert into saved_addresses (user_id, address, lat, lng) values ('00000000-0000-0000-0000-0000000000f1', '12 Galle Road, Colombo 3', 6.9022, 79.8530) returning lat is not null as saved;
insert into saved_addresses (user_id, address, lat, lng) values ('00000000-0000-0000-0000-0000000000f1', 'London', 51.5, -0.12);

-- ============================================================================
-- 0040: Phase 2 gaps
-- ============================================================================
select set_config('request.jwt.claim.sub', '', false);
\echo '--- T279 a person makes a privacy request, due in 21 days; one open per kind (expect id, 21, already_open)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select submit_privacy_request('copy', 'Please send me everything you hold about me.') is not null as made;
select round(extract(epoch from (due_at - created_at)) / 86400) as days from privacy_requests where kind = 'copy';
select submit_privacy_request('copy', 'Again please.');
reset role;
\echo '--- T280 others cannot see it, nor answer it (expect 0 rows, permission denied)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
select count(*) as seen from privacy_requests;
select answer_privacy_request(gen_random_uuid(), 'done', 'Done for you', auth.uid());
reset role;
select set_config('request.jwt.claim.sub', '', false);
\echo '--- T281 the console answers; the person is told; it cannot be answered twice (expect true, 1 notice, already_answered)'
select answer_privacy_request((select id from privacy_requests where kind = 'copy'), 'done', 'Sent by email on request.', '00000000-0000-0000-0000-0000000000ad') ->> 'ok' as ok;
select count(*) as notices from notifications where user_id = '00000000-0000-0000-0000-00000000000a' and kind = 'privacy_done';
select answer_privacy_request((select id from privacy_requests where kind = 'copy'), 'refused', 'No reason at all', '00000000-0000-0000-0000-0000000000ad') ->> 'error' as again;
\echo '--- T282 retention erases old devices and old PIN places, keeps recent ones (expect 1 device gone, 1 kept, pin place gone, recent kept, logged)'
insert into known_devices (user_id, device_hash, label, last_seen_at) values
  ('00000000-0000-0000-0000-0000000000f1', repeat('d', 64), 'Old phone', now() - interval '100 days'),
  ('00000000-0000-0000-0000-0000000000f1', repeat('e', 64), 'New phone', now() - interval '5 days');
insert into booking_pins (booking_id) values ('00000000-0000-0000-0000-0000000000a7') on conflict (booking_id) do nothing;
update booking_pins set start_pin_verified_at = now() - interval '400 days', start_pin_lat = 6.91, start_pin_lng = 79.85, start_pin_accuracy = 10
  where booking_id = '00000000-0000-0000-0000-0000000000a7';
update booking_pins set end_pin_verified_at = now() - interval '10 days', end_pin_lat = 6.92, end_pin_lng = 79.86
  where booking_id = '00000000-0000-0000-0000-0000000000a7';
select (run_retention() ->> 'devices')::int >= 1 as erased;
select count(*) as kept from known_devices where user_id = '00000000-0000-0000-0000-0000000000f1';
select start_pin_lat is null as old_gone, end_pin_lat is not null as recent_kept from booking_pins where booking_id = '00000000-0000-0000-0000-0000000000a7';
select count(*) >= 1 as logged from retention_runs;
\echo '--- T283 customers cannot run retention or read the breach log (expect permission denied, 0 rows)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select run_retention();
select count(*) as seen from data_incidents;
reset role;
select set_config('request.jwt.claim.sub', '', false);

-- ============================================================================
-- 0041: review reminders
-- ============================================================================
create temp table noon as select (date_trunc('day', now() at time zone 'Asia/Colombo') + interval '12 hours') at time zone 'Asia/Colombo' as t;
select pg_temp.mkdone('00000000-0000-0000-0000-0000000000a8', '00000000-0000-0000-0000-00000000000a', 5250);
select pg_temp.mkdone('00000000-0000-0000-0000-000000000ab9', '00000000-0000-0000-0000-00000000000a', 5250);
select pg_temp.mkdone('00000000-0000-0000-0000-0000000000aa', '00000000-0000-0000-0000-00000000000a', 5250);
update bookings set completed_at = (select t from noon) - interval '3 hours' where id in ('00000000-0000-0000-0000-0000000000a8', '00000000-0000-0000-0000-0000000000aa');
update bookings set completed_at = (select t from noon) - interval '6 days' where id = '00000000-0000-0000-0000-000000000ab9';
insert into reviews (booking_id, reviewer_id, seller_id, service_id, rating, visible_at)
  select id, buyer_id, seller_id, service_id, 5, now() from bookings where id = '00000000-0000-0000-0000-0000000000aa';
\echo '--- T284 at night nothing is sent (expect 0)'
select send_review_nudges((select t from noon) + interval '11 hours') as sent;
\echo '--- T285 two hours after a job: the customer and the provider are each reminded once, in the app only (expect 1, 1, 0 emails, then 1 again)'
select send_review_nudges((select t from noon)) > 0 as sent;
select count(*) as buyer_nudges from notifications where kind = 'job_review_nudge' and data ->> 'booking_id' = '00000000-0000-0000-0000-0000000000a8';
select count(*) as seller_nudges from notifications where kind = 'job_rate_customer' and data ->> 'booking_id' = '00000000-0000-0000-0000-0000000000a8';
select count(*) as emails from notification_outbox where kind in ('job_review_nudge', 'job_rate_customer') and data ->> 'booking_id' = '00000000-0000-0000-0000-0000000000a8';
select send_review_nudges((select t from noon)) is not null as again;
select count(*) as buyer_nudges from notifications where kind = 'job_review_nudge' and data ->> 'booking_id' = '00000000-0000-0000-0000-0000000000a8';
\echo '--- T286 on day 6 only the last call goes, by email too, with the closing date; a reviewed job gets nothing (expect 0, 1, 1 email, true, 0)'
select count(*) as early from notifications where kind = 'job_review_nudge' and data ->> 'booking_id' = '00000000-0000-0000-0000-000000000ab9';
select count(*) as last_call from notifications where kind = 'job_review_last' and data ->> 'booking_id' = '00000000-0000-0000-0000-000000000ab9';
select count(*) as emails from notification_outbox where kind = 'job_review_last' and data ->> 'booking_id' = '00000000-0000-0000-0000-000000000ab9';
select (data ->> 'until')::timestamptz = (select completed_at + interval '14 days' from bookings where id = '00000000-0000-0000-0000-000000000ab9') as until_right
  from notifications where kind = 'job_review_last' and data ->> 'booking_id' = '00000000-0000-0000-0000-000000000ab9';
select count(*) as reviewed_job from notifications where kind like 'job_review%' and data ->> 'booking_id' = '00000000-0000-0000-0000-0000000000aa';
\echo '--- T287 the next day the second reminder goes (expect 2)'
select send_review_nudges((select t from noon) + interval '1 day') is not null as ran;
select count(*) as buyer_nudges from notifications where kind = 'job_review_nudge' and data ->> 'booking_id' = '00000000-0000-0000-0000-0000000000a8';
\echo '--- T288 customers cannot run it (expect permission denied)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select send_review_nudges();
reset role;
select set_config('request.jwt.claim.sub', '', false);

-- ============================================================================
-- 0042: fraud flags
-- ============================================================================
\echo '--- T289 two accounts on one device who booked each other: a strong flag (expect high, true)'
insert into known_devices (user_id, device_hash, label, last_seen_at) values
  ('00000000-0000-0000-0000-00000000000a', repeat('9', 64), 'Samsung A15', now()),
  ('00000000-0000-0000-0000-00000000000b', repeat('9', 64), 'Samsung A15', now() - interval '1 day');
select strength, (detail ->> 'booked_each_other')::boolean as booked from fraud_flags()
  where kind = 'shared_device' and people = array['00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b']::uuid[];
\echo '--- T290 once checked it leaves the open list; a third account on the device brings it back (expect 0, 1)'
insert into fraud_flag_checks (flag_key, kind, note)
  select flag_key, kind, 'Husband and wife, checked by phone' from fraud_flags()
  where kind = 'shared_device' and people = array['00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b']::uuid[];
select count(*) as open from open_fraud_flags() where kind = 'shared_device' and '00000000-0000-0000-0000-00000000000b' = any (people);
insert into known_devices (user_id, device_hash, label, last_seen_at) values ('00000000-0000-0000-0000-0000000000f1', repeat('9', 64), 'Samsung A15', now());
select count(*) as open from open_fraud_flags() where kind = 'shared_device' and '00000000-0000-0000-0000-0000000000f1' = any (people);
\echo '--- T291 three problem reports in 90 days flag the customer (expect 1 flag, 3 or more reports)'
insert into refunds (payment_id, booking_id, requester_id, amount, reason, explanation, status, refund_method, kind)
select p.id, p.booking_id, p.buyer_id, 100, 'other', 'Not happy with the job', 'pending', 'original', 'dispute'
from payments p where p.booking_id in ('00000000-0000-0000-0000-0000000000a8', '00000000-0000-0000-0000-000000000ab9', '00000000-0000-0000-0000-0000000000aa');
select count(*) as flags, max((detail ->> 'reports_90_days')::int) >= 3 as reports from fraud_flags()
  where kind = 'refund_pattern' and people = array['00000000-0000-0000-0000-00000000000a']::uuid[];
\echo '--- T292 three cancels between one pair in 90 days flag both people (expect 1, 2 people, 3 by the customer)'
select pg_temp.mkdone(('00000000-0000-0000-0000-0000000000c' || n)::uuid, '00000000-0000-0000-0000-0000000000f1', 5250) from generate_series(2, 4) n;
update bookings set status = 'cancelled', cancelled_at = now(), cancelled_by = 'buyer', completed_at = null
  where id in ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-0000000000c4');
select count(*) as flags, max(cardinality(people)) as people, max((detail ->> 'by_customer')::int) as by_customer from fraud_flags()
  where kind = 'pair_cancels' and people[1] = '00000000-0000-0000-0000-0000000000f1';
\echo '--- T293 customers cannot see flags or checks (expect 2 permission denied, 0 rows)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select count(*) from fraud_flags();
select count(*) from open_fraud_flags();
select count(*) as seen from fraud_flag_checks;
reset role;
select set_config('request.jwt.claim.sub', '', false);

-- ============================================================================
-- 0043: error log, system health and alerts
-- ============================================================================
\echo '--- T294 errors are logged and grouped by kind, numbers aside (expect 3 rows, 2 kinds)'
select log_app_error('server', 'Booking 1234 could not be loaded', '/booking/00000000-0000-0000-0000-0000000000a8?x=1', 'at page.tsx:10', 'd1', '00000000-0000-0000-0000-00000000000a');
select log_app_error('server', 'Booking 99 could not be loaded', '/booking/00000000-0000-0000-0000-0000000000aa', null, null, null);
select log_app_error('client', 'Cannot read properties of undefined', '/chats', null, null, null);
select log_app_error('nonsense', 'ignored', null, null, null, null);
select count(*) as rows, count(distinct fingerprint) as kinds from app_errors;
select times, path from error_groups(24) where source = 'server';
\echo '--- T295 new errors alert every admin once, not again within the hour (expect 1 or more sent, 1 notice per admin, 0 more)'
select check_system_health() >= 1 as sent;
select count(*) = (select count(*) from profiles where role = 'admin') as each_admin from notifications where kind = 'system_alert' and data ->> 'reason' like '2 new kinds of error%';
select count(*) as again from (select check_system_health() as n) x where n > 0;
\echo '--- T296 health summary has the counts (expect 3, true)'
select (system_health() ->> 'errors_24h')::int as errors, system_health() ? 'emails_stuck' as has_emails;
\echo '--- T297 customers cannot log, read or check (expect 3 permission denied, 0 rows)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select log_app_error('client', 'x', null, null, null, null);
select system_health();
select check_system_health();
select count(*) as seen from app_errors;
reset role;
select set_config('request.jwt.claim.sub', '', false);

-- ============================================================================
-- 0044: console roles
-- ============================================================================
\echo '--- T298 the existing admin is an owner (expect {owner})'
-- Test accounts are made after the migrations, so repeat the migration's step.
update profiles set staff_roles = '{owner}' where role = 'admin' and staff_roles = '{}';
select staff_roles from profiles where id = '00000000-0000-0000-0000-0000000000ad';
\echo '--- T299 a customer joins as support, and duplicates are dropped (expect true, admin, {money,support})'
select (set_staff('00000000-0000-0000-0000-00000000000a', array['support', 'money', 'support'], '00000000-0000-0000-0000-0000000000ad') ->> 'ok')::boolean as ok;
select role, staff_roles from profiles where id = '00000000-0000-0000-0000-00000000000a';
\echo '--- T300 refused: provider, unknown role, own owner role, last owner (expect is_seller, bad_role, self, last_owner)'
select set_staff('00000000-0000-0000-0000-00000000000b', array['support'], '00000000-0000-0000-0000-0000000000ad') ->> 'error' as e;
select set_staff('00000000-0000-0000-0000-00000000000a', array['boss'], '00000000-0000-0000-0000-0000000000ad') ->> 'error' as e;
select set_staff('00000000-0000-0000-0000-0000000000ad', array['money'], '00000000-0000-0000-0000-0000000000ad') ->> 'error' as e;
select set_staff('00000000-0000-0000-0000-0000000000ad', array['money'], '00000000-0000-0000-0000-00000000000a') ->> 'error' as e;
\echo '--- T301 removing a team member makes them a customer again (expect true, buyer, {})'
select (set_staff('00000000-0000-0000-0000-00000000000a', '{}', '00000000-0000-0000-0000-0000000000ad') ->> 'ok')::boolean as ok;
select role, staff_roles from profiles where id = '00000000-0000-0000-0000-00000000000a';
\echo '--- T302 the app cannot give itself a role (expect 2 permission denied, {})'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
update profiles set staff_roles = '{owner}' where id = '00000000-0000-0000-0000-00000000000a';
select set_staff('00000000-0000-0000-0000-00000000000a', array['owner'], '00000000-0000-0000-0000-00000000000a');
reset role;
select set_config('request.jwt.claim.sub', '', false);
select staff_roles from profiles where id = '00000000-0000-0000-0000-00000000000a';

-- ============================================================================
-- 0045: gender preference for home visits
-- ============================================================================
\echo '--- T303 a provider sets their own gender, nothing else changes (expect woman, strikes still 0 after trying 5)'
select strikes as strikes_before from seller_profiles where user_id = '00000000-0000-0000-0000-00000000000b';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
update seller_profiles set gender = 'woman', strikes = 5 where user_id = auth.uid();
reset role;
select gender, strikes as strikes_after from seller_profiles where user_id = '00000000-0000-0000-0000-00000000000b';
\echo '--- T304 only woman or man (expect check violation)'
update seller_profiles set gender = 'other' where user_id = '00000000-0000-0000-0000-00000000000b';
\echo '--- T305 a customer keeps their own choice private (expect 1 row; RLS error; 0 rows)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
insert into customer_prefs (user_id, provider_gender) values (auth.uid(), 'women');
select count(*) as mine from customer_prefs;
insert into customer_prefs (user_id, provider_gender) values ('00000000-0000-0000-0000-00000000000b', 'men');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
select count(*) as seen_by_other from customer_prefs;
reset role;
\echo '--- T306 signed-out visitors cannot read choices (expect permission denied)'
set role anon;
select count(*) from customer_prefs;
reset role;
select set_config('request.jwt.claim.sub', '', false);

-- ============================================================================
-- 0046: weekly numbers
-- ============================================================================
\echo '--- T307 this week matches a direct count (expect t t t)'
select (weekly_numbers()->'this'->>'bookings')::int = (select count(*) from bookings where created_at >= ((now() at time zone 'Asia/Colombo')::date - 6)::timestamp at time zone 'Asia/Colombo') as bookings_ok,
       (weekly_numbers()->'this'->>'new_accounts')::int = (select count(*) from profiles where created_at >= ((now() at time zone 'Asia/Colombo')::date - 6)::timestamp at time zone 'Asia/Colombo') as accounts_ok,
       (weekly_numbers()->'this'->>'paid_in')::numeric = (select coalesce(sum(total_charged), 0) from bookings where paid_at >= ((now() at time zone 'Asia/Colombo')::date - 6)::timestamp at time zone 'Asia/Colombo' and paid_at < now()) as paid_ok;
\echo '--- T308 a week later, this week becomes last week (expect t)'
select (weekly_numbers(now() + interval '7 days')->'last'->>'bookings')::int = (weekly_numbers()->'this'->>'bookings')::int as moved;
\echo '--- T309 signed-in people cannot call it (expect permission denied)'
set role authenticated;
select weekly_numbers();
reset role;

-- ============================================================================
-- 0047: push devices
-- ============================================================================
\echo '--- T310 a signed-in person registers their phone (expect 1)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select register_push_device('tokenAAAAAAAAAAAAAAAAAAAAAAAA:1', 'android', '1.0.0');
select count(*) as mine from push_devices;
\echo '--- T311 they cannot add rows directly (expect permission denied)'
insert into push_devices (token, user_id, platform) values ('tokenBBBBBBBBBBBBBBBBBBBBBBBB', auth.uid(), 'ios');
\echo '--- T312 bad token, bad platform (expect two errors)'
select register_push_device('short', 'android');
select register_push_device('tokenCCCCCCCCCCCCCCCCCCCCCCCC', 'windows');
\echo '--- T313 the same phone signed in to another account moves over (expect 1 for seller, then 0 for buyer)'
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
select register_push_device('tokenAAAAAAAAAAAAAAAAAAAAAAAA:1', 'android', '1.0.0');
select count(*) as seller_sees from push_devices;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select count(*) as buyer_sees from push_devices;
reset role;
\echo '--- T314 signed-out visitors cannot register (expect permission denied)'
set role anon;
select register_push_device('tokenDDDDDDDDDDDDDDDDDDDDDDDD', 'ios');
reset role;
\echo '--- T315 at most 10 phones each (expect 10)'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
select register_push_device('tokenEEEEEEEEEEEEEEEEEEEEEE' || g, 'ios') from generate_series(1, 11) g;
select count(*) as kept from push_devices;
reset role;
select set_config('request.jwt.claim.sub', '', false);
\echo '--- T316 notices for someone with the app add a push row; chat push goes now, its email later (expect t t t)'
delete from notification_outbox where user_id = '00000000-0000-0000-0000-00000000000a';
select queue_notification('00000000-0000-0000-0000-00000000000a', 'booking_accepted', '{}'::jsonb, '/bookings');
select queue_notification('00000000-0000-0000-0000-00000000000a', 'new_message', '{}'::jsonb, '/chats/x', false, now() + interval '10 minutes');
select exists (select 1 from notification_outbox where user_id = '00000000-0000-0000-0000-00000000000a' and channel = 'push' and kind = 'booking_accepted') as booking_push,
       exists (select 1 from notification_outbox where user_id = '00000000-0000-0000-0000-00000000000a' and channel = 'push' and kind = 'new_message' and send_after <= now()) as chat_push_now,
       not exists (select 1 from notification_outbox where user_id = '00000000-0000-0000-0000-00000000000a' and channel <> 'push' and kind = 'new_message' and send_after <= now()) as chat_email_later;
\echo '--- T317 Messages switched off: no chat push; no phone: no push at all (expect t t)'
insert into notification_settings (user_id, messages) values ('00000000-0000-0000-0000-00000000000a', false)
  on conflict (user_id) do update set messages = false;
delete from notification_outbox where user_id = '00000000-0000-0000-0000-00000000000a';
select queue_notification('00000000-0000-0000-0000-00000000000a', 'new_message', '{}'::jsonb, '/chats/x', false);
select not exists (select 1 from notification_outbox where user_id = '00000000-0000-0000-0000-00000000000a' and channel = 'push') as no_chat_push;
update notification_settings set messages = true where user_id = '00000000-0000-0000-0000-00000000000a';
delete from push_devices where user_id = '00000000-0000-0000-0000-00000000000b';
select queue_notification('00000000-0000-0000-0000-00000000000b', 'booking_request', '{}'::jsonb, '/bookings');
select not exists (select 1 from notification_outbox where user_id = '00000000-0000-0000-0000-00000000000b' and channel = 'push') as no_phone_no_push;

-- ============================================================================
-- 0048: app versions
-- ============================================================================
\echo '--- T318 anyone can read the versions (expect 2)'
set role anon;
select count(*) as versions from app_versions;
\echo '--- T319 nobody but the server can change them (expect permission denied)'
update app_versions set latest = '9.9.9' where platform = 'android';
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
update app_versions set latest = '9.9.9' where platform = 'android';
reset role;
select set_config('request.jwt.claim.sub', '', false);
\echo '--- T320 versions compare as numbers: 1.0.10 above 1.0.9, 2.1.01 equals 2.1.1 (expect t t)'
select version_parts('1.0.10') > version_parts('1.0.9') as ten_above_nine, version_parts('2.1.01') = version_parts('2.1.1') as leading_zero;
\echo '--- T321 Minimum cannot be above Latest; bad version text refused (expect two check violations)'
update app_versions set minimum = '1.0.10', latest = '1.0.9' where platform = 'android';
update app_versions set latest = '1.0.x' where platform = 'android';
\echo '--- T322 store link must be Google Play or the App Store (expect check violation)'
update app_versions set store_url = 'https://example.com/sewa' where platform = 'ios';
