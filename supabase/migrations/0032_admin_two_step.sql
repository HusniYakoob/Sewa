-- Console two-step sign-in. Admin rights count in the database only for a
-- session that has passed the authenticator code (Supabase marks it aal2 in
-- the sign-in token). A password alone, even the owner's, reads nothing
-- beyond what an ordinary account can.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

-- Fix for 0031: the services rule calls has_booked_service(), and Postgres
-- checks the right to call it even when the visitor is signed out, so every
-- signed-out read of an ad failed with "permission denied". For a visitor
-- it simply answers false (no auth.uid()), so anon may call it.
grant execute on function public.has_booked_service(uuid) to anon;
