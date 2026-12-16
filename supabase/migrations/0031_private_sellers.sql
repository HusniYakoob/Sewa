-- 0031: Private means private everywhere.
--
-- Before, a Private seller's profile page, card and work photos were hidden
-- but their ads stayed live. Now a Private seller is out of the marketplace
-- for buyers: their ads leave search, Home, categories and the service page
-- (and with them the ads' photos and areas, whose rules follow the ad), and
-- nobody can start a new booking with them. The seller still sees and edits
-- their own ads, the console sees everything, and a buyer who already booked
-- one of the ads can still open it from that booking.

-- Did this signed-in buyer book this ad? Security definer, so the check
-- does not run the bookings rules inside the services rule.
create or replace function public.has_booked_service(p_service uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.bookings b
    where b.service_id = p_service and b.buyer_id = auth.uid()
  );
$$;
revoke all on function public.has_booked_service(uuid) from public, anon;
grant execute on function public.has_booked_service(uuid) to authenticated;

drop policy if exists "active services readable" on public.services;
create policy "active services readable" on public.services
  for select using (
    (status = 'active' and exists (
      select 1 from public.seller_profiles sp
      where sp.id = services.seller_id and not sp.suspended and sp.profile_public
    ))
    or seller_id = public.current_seller_id()
    or public.is_admin()
    or (auth.uid() is not null and public.has_booked_service(id))
  );
