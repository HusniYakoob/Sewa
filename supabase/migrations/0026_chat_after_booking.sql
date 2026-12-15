-- Chat only after a confirmed booking.
--
-- A buyer and a seller can message each other only while they have a
-- confirmed booking together: accepted, on the way or under way, in a
-- dispute, or completed in the last 7 days. Before the seller accepts (or
-- after a cancellation) there is no chat, from either side. The app checks
-- the same rule (src/lib/server/chat-access.ts); a change here must be made
-- there too.

create or replace function public.chat_open(p_buyer uuid, p_seller uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from bookings b
    where b.buyer_id = p_buyer
      and b.seller_id = p_seller
      and (b.status in ('accepted', 'arrived', 'in_progress', 'disputed')
           or (b.status = 'completed' and b.completed_at > now() - interval '7 days'))
  );
$$;
revoke all on function public.chat_open(uuid, uuid) from public;
grant execute on function public.chat_open(uuid, uuid) to authenticated, service_role;

-- Starting a conversation: only the server does it now, from a confirmed
-- booking (browsers may no longer insert conversations).
drop policy if exists "buyer starts conversation" on public.conversations;
revoke insert on public.conversations from anon, authenticated;

-- Sending a message: a participant, not blocked, and the chat is open.
drop policy if exists "participant sends message" on public.messages;
create policy "participant sends message" on public.messages
  for insert with check (
    sender_id = auth.uid()
    and type in ('text', 'location')
    and photo_url is null
    and exists (
      select 1 from public.conversations c
      join public.seller_profiles sp on sp.id = c.seller_id
      where c.id = messages.conversation_id
        and (c.buyer_id = auth.uid() or c.seller_id = public.current_seller_id())
        and public.chat_open(c.buyer_id, c.seller_id)
        and not exists (
          select 1 from public.blocks bl
          where (bl.blocker_id = c.buyer_id and bl.blocked_id = sp.user_id)
             or (bl.blocker_id = sp.user_id and bl.blocked_id = c.buyer_id)
        )
    )
  );
