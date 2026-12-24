import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { listingArt, type ListingArtworkSource } from "@/lib/subcategory-art";
import { ChatThread, type BookingContext, type Msg } from "./chat-thread";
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

  let bookingContext: BookingContext | null = null;
  let phone: string | null = null;
  if (convo.booking_id) {
    const [{ data: bk }, { data: contactRows }] = await Promise.all([
      supabase
        .from("bookings")
        .select("id, scheduled_at, service:services(title, custom_subcategory, category:categories(name, slug), subcategory:subcategories(*))")
        .eq("id", convo.booking_id)
        .maybeSingle(),
      // The phone number only through booking_contact(), which the database
      // releases once the booking is paid and accepted ("contact hidden until paid").
      supabase.rpc("booking_contact", { p_booking: convo.booking_id }),
    ]);
    if (bk) {
      const service = bk.service as unknown as ListingArtworkSource | null;
      bookingContext = {
        id: bk.id,
        title: service?.title ?? t.account.chat.bookingFallback,
        scheduled_at: bk.scheduled_at,
        art: listingArt(service),
      };
    }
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
      initialMessages={((msgData ?? []) as unknown as Msg[]).filter((m) => !hidden.has(m.id))}
      reportedIds={reportedIds}
    />
  );
}
