-- 0018: the phone number on a profile is written only by the server.
--
-- 0012 let the browser update profiles.phone (marked unverified). Since the
-- app only ever sets a number after Supabase Auth has confirmed it with a
-- code (phone sign-in, Settings > Phone Number), a typed number is never
-- needed, and allowing it let someone put another person's number on their
-- own profile. Safe to run more than once.

revoke update (phone) on public.profiles from authenticated, anon;
