\set ON_ERROR_STOP 0
-- Rule checks. Each block prints what it expects. Run with supabase/tests/run.sh.
-- seed as owner
insert into auth.users (id, email, phone, raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a','a@x','+94771111111','{"full_name":"Buyer A"}'),
 ('00000000-0000-0000-0000-00000000000b','b@x','+94772222222','{"full_name":"Seller B","role":"seller"}');
update profiles set phone = '+94772222222' where id = '00000000-0000-0000-0000-00000000000b';
update profiles set phone = '+94771111111' where id = '00000000-0000-0000-0000-00000000000a';
insert into categories (id, name, slug) values ('00000000-0000-0000-0000-0000000000c1','Cleaning','cleaning');
update seller_profiles set nic_verified = true where user_id = '00000000-0000-0000-0000-00000000000b';
insert into services (id, seller_id, category_id, title, price, status)
 select '00000000-0000-0000-0000-0000000000e1'::text::uuid, id, '00000000-0000-0000-0000-0000000000c1', 'Home cleaning', 5000, 'active' from seller_profiles limit 1;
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
insert into seller_payout_accounts (seller_id, account_name, account_number, bank_name, verified_at) select id, 'B Seller', '1234567890', 'Commercial Bank', now() from seller_profiles;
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
  select '00000000-0000-0000-0000-0000000000e2', id, '00000000-0000-0000-0000-0000000000c1', 'Garden care', 4000, 'active', 'colombo-03', 6.9, 79.85
  from seller_profiles where user_id = auth.uid()
  returning place_id is null as no_place, lat is null as no_lat, lng is null as no_lng;
reset role;
\echo '--- T91 the server sets places (expect 2 rows updated)'
set role service_role;
update services set place_id = 'colombo-03', lat = 6.90056, lng = 79.85333 where id = '00000000-0000-0000-0000-0000000000e1';
update services set place_id = 'gn-1241622', lat = 7.2906, lng = 80.6336 where id = '00000000-0000-0000-0000-0000000000e2';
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
