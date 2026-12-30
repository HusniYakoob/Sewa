import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { listingArt, type ListingArtworkSource } from "@/lib/subcategory-art";
import { ChatThread, type BookingContext, type Msg } from "./chat-thread";
import { NOTE_KINDS, SYSTEM_SENDER, type ChatBooking, type NoteKind } from "./thread-items";
import type { BookingStatus } from "@/lib/supabase/types";
import { markConversationRead } from "./actions";
import { getDictionary } from "@/i18n/server";
import { chatOpen } from "@/lib/server/chat-access";

type Person = { full_name: string; avatar_url: string | null } | null;

export default async function ChatThreadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const t = await getDictionary();
  const profile = await getCurrentProfile();
  if (!profile) redirect("/welcome");

  const supabase = await createClient();
  const { data: convo } = await supabase
    .from("conversations")
    .select(
      "id, buyer_id, seller_id, booking_id, buyer_last_read_at, seller_last_read_at, buyer:profiles(id, full_name, avatar_url), seller:seller_profiles(id, nic_verified, profile:profiles(full_name, avatar_url))",
    )
    .eq("id", id)
    .maybeSingle();

  if (!convo) notFound();

  const isBuyer = convo.buyer_id === profile.id;
  const seller = convo.seller as unknown as { nic_verified: boolean | null; profile: Person } | null;
  const other: Person = isBuyer ? (seller?.profile ?? null) : (convo.buyer as unknown as Person);
  const otherName = other?.full_name || t.account.chat.otherFallback;
  // When the other person last opened the chat, for the read ticks.
  const otherLastReadAt = (isBuyer ? convo.seller_last_read_at : convo.buyer_last_read_at) as string | null;

  const [{ data: msgData }, { data: hideRows }, { data: reportRows }] = await Promise.all([
    supabase
      .from("messages")
      .select("id, sender_id, type, body, photo_url, location_label, created_at, unsent_at, warning")
      .eq("conversation_id", id)
      .order("created_at", { ascending: true }),
    // Delete for me: messages this person removed from their own view.
    supabase.from("message_hides").select("message_id").eq("user_id", profile.id),
    // Messages this person has reported, marked so they are not reported twice.
    supabase.from("reports").select("message_id").eq("reporter_id", profile.id).not("message_id", "is", null),
  ]);
  const hidden = new Set(((hideRows ?? []) as { message_id: string }[]).map((r) => r.message_id));
  const reportedIds = ((reportRows ?? []) as { message_id: string }[]).map((r) => r.message_id);

  // Every paid booking between these two people, for the cards and notes in
  // the thread, and the one to pin at the top: the next booking still under
  // way, or else the booking the chat started from.
  const { data: bookingRows } = await supabase
    .from("bookings")
    .select(
      "id, status, scheduled_at, paid_at, created_at, service:services(title, custom_subcategory, category:categories(name, slug), subcategory:subcategories(*))",
    )
    .eq("buyer_id", convo.buyer_id)
    .eq("seller_id", convo.seller_id)
    .not("paid_at", "is", null)
    .order("paid_at", { ascending: true });
  const pairBookings: ChatBooking[] = ((bookingRows ?? []) as unknown as {
    id: string;
    status: BookingStatus;
    scheduled_at: string;
    paid_at: string;
    service: ListingArtworkSource | null;
  }[]).map((b) => ({
    id: b.id,
    status: b.status,
    scheduled_at: b.scheduled_at,
    at: b.paid_at,
    title: b.service?.title ?? t.account.chat.bookingFallback,
    art: listingArt(b.service),
  }));
  const ids = pairBookings.map((b) => b.id);
  const { data: eventRows } = ids.length
    ? await supabase
        .from("booking_events")
        .select("id, booking_id, kind, created_at")
        .in("booking_id", ids)
        .in("kind", [...NOTE_KINDS])
        .order("created_at", { ascending: true })
        .limit(300)
    : { data: [] };
  const titleOf = new Map(pairBookings.map((b) => [b.id, b.title]));
  const systemItems: Msg[] = [
    ...pairBookings.map((b) => ({
      id: `booking-${b.id}`,
      sender_id: SYSTEM_SENDER,
      type: "booking" as const,
      body: null,
      photo_url: null,
      location_label: null,
      created_at: b.at,
      booking: b,
    })),
    ...((eventRows ?? []) as { id: number; booking_id: string; kind: NoteKind; created_at: string }[]).map((e) => ({
      id: `event-${e.id}`,
      sender_id: SYSTEM_SENDER,
      type: "note" as const,
      body: null,
      photo_url: null,
      location_label: null,
      created_at: e.created_at,
      note: { kind: e.kind, bookingId: e.booking_id, title: pairBookings.length > 1 ? (titleOf.get(e.booking_id) ?? null) : null },
    })),
  ];

  const live = pairBookings
    .filter((b) => ["pending", "accepted", "arrived", "in_progress"].includes(b.status))
    .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))[0];
  const pinned = live ?? pairBookings.find((b) => b.id === convo.booking_id) ?? null;
  const bookingContext: BookingContext | null = pinned
    ? { id: pinned.id, title: pinned.title, scheduled_at: pinned.scheduled_at, art: pinned.art }
    : null;
  let phone: string | null = null;
  if (pinned) {
    // The phone number only through booking_contact(), which the database
    // releases once the booking is paid and accepted ("contact hidden until paid").
    const { data: contactRows } = await supabase.rpc("booking_contact", { p_booking: pinned.id });
    const contact = (contactRows as { full_name: string; phone: string | null }[] | null)?.[0];
    const digits = contact?.phone?.replace(/[^\d+]/g, "") ?? "";
    phone = digits.length >= 7 ? digits : null;
  }

  await markConversationRead(id);
  const open = await chatOpen(convo.buyer_id, convo.seller_id);

  return (
    <ChatThread
      conversationId={id}
      currentUserId={profile.id}
      otherName={otherName}
      otherAvatarUrl={other?.avatar_url ?? null}
      otherVerified={isBuyer && Boolean(seller?.nic_verified)}
      otherLastReadAt={otherLastReadAt}
      phone={open ? phone : null}
      closed={!open}
      bookingContext={bookingContext}
      initialMessages={[...((msgData ?? []) as unknown as Msg[]).filter((m) => !hidden.has(m.id)), ...systemItems].sort((a, b) =>
        a.created_at.localeCompare(b.created_at),
      )}
      reportedIds={reportedIds}
    />
  );
}
