import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { allow } from "@/lib/server/rate-limit";

/**
 * Download My Data: everything Sewa holds about the signed-in person, as one
 * JSON file. It reads with the person's own sign-in, so the row rules only
 * ever return their rows, and each query also filters to them. Internal
 * fields (device fingerprints, ID document files, who in the team reviewed
 * something) are left out.
 */
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new NextResponse("Please sign in.", { status: 401 });
  if (!(await allow(`mydata:${user.id}`, 3, 86400))) {
    return new NextResponse("You can download your data 3 times a day. Please try again tomorrow.", { status: 429 });
  }
  const uid = user.id;

  const { data: seller } = await supabase.from("seller_profiles").select("*").eq("user_id", uid).maybeSingle();
  const sid = (seller as { id?: string } | null)?.id ?? null;

  const rows = async (q: PromiseLike<{ data: unknown[] | null }>) => (await q).data ?? [];
  const one = async (q: PromiseLike<{ data: unknown | null }>) => (await q).data ?? null;

  const [
    profile,
    notificationSettings,
    devices,
    bookingsAsBuyer,
    payments,
    refunds,
    reviewsWritten,
    savedServices,
    tasks,
    conversationsAsBuyer,
    reports,
    notifications,
    identityChecks,
  ] = await Promise.all([
    one(supabase.from("profiles").select("id, role, full_name, phone, phone_verified, email, avatar_url, bio, locale, active_context, created_at, updated_at").eq("id", uid).maybeSingle()),
    one(supabase.from("notification_settings").select("bookings, messages, promo, updated_at").eq("user_id", uid).maybeSingle()),
    rows(supabase.from("known_devices").select("label, browser, os, city, country, first_seen_at, last_seen_at").eq("user_id", uid)),
    rows(supabase.from("bookings").select("*").eq("buyer_id", uid).order("created_at")),
    rows(supabase.from("payments").select("id, booking_id, amount, credit_amount, currency, status, payment_method, created_at").eq("buyer_id", uid).order("created_at")),
    rows(supabase.from("refunds").select("id, booking_id, amount, credit_amount, kind, status, refund_method, explanation, sent_reference, sent_at, created_at").eq("requester_id", uid).order("created_at")),
    rows(supabase.from("reviews").select("*").eq("reviewer_id", uid).order("created_at")),
    rows(supabase.from("saved_services").select("*").eq("buyer_id", uid)),
    rows(supabase.from("tasks").select("*").eq("buyer_id", uid).order("created_at")),
    rows(supabase.from("conversations").select("*").eq("buyer_id", uid)),
    rows(supabase.from("reports").select("id, reported_user_id, booking_id, category, subject, details, status, created_at").eq("reporter_id", uid).order("created_at")),
    rows(supabase.from("notifications").select("kind, data, link, read_at, created_at").eq("user_id", uid).order("created_at")),
    rows(supabase.from("nic_verifications").select("nic_masked, full_name, status, rejection_reason, created_at, reviewed_at").eq("user_id", uid).order("created_at")),
  ]);

  const sellerPart = sid
    ? await (async () => {
        const [services, bookings, payoutAccount, payouts, wallet, reviewsReceived, offers, conversations, holidays, strikes, plans, customerRatingsGiven] =
          await Promise.all([
            rows(supabase.from("services").select("*").eq("seller_id", sid).order("created_at")),
            rows(supabase.from("bookings").select("*").eq("seller_id", sid).order("created_at")),
            one(supabase.from("seller_payout_accounts").select("account_name, account_number, bank_name, branch, verified_at, hold_until, updated_at").eq("seller_id", sid).maybeSingle()),
            rows(supabase.from("payouts").select("id, amount, status, bank_name, bank_reference, requested_at, processed_at, failure_reason").eq("seller_id", sid).order("requested_at")),
            rows(supabase.from("wallet_entries").select("*").eq("seller_id", sid).order("created_at")),
            rows(supabase.from("reviews").select("*").eq("seller_id", sid).order("created_at")),
            rows(supabase.from("task_offers").select("*").eq("seller_id", sid).order("created_at")),
            rows(supabase.from("conversations").select("*").eq("seller_id", sid)),
            rows(supabase.from("seller_holidays").select("*").eq("seller_id", sid)),
            rows(supabase.from("seller_strikes").select("*").eq("seller_id", sid)),
            rows(supabase.from("plan_purchases").select("*").eq("seller_id", sid).order("created_at")),
            rows(supabase.from("buyer_ratings").select("booking_id, rating, tags, note, created_at").eq("seller_id", sid).order("created_at")),
          ]);
        return { profile: seller, services, bookings, payoutAccount, payouts, wallet, reviewsReceived, offers, conversations, holidays, strikes, plans, customerRatingsGiven };
      })()
    : null;

  // Messages in the person's own chats, sent and received.
  const convoIds = [
    ...(conversationsAsBuyer as { id: string }[]),
    ...((sellerPart?.conversations ?? []) as { id: string }[]),
  ].map((c) => c.id);
  const messages = convoIds.length
    ? await rows(
        supabase
          .from("messages")
          .select("id, conversation_id, sender_id, type, body, photo_url, location_label, created_at")
          .in("conversation_id", convoIds)
          .order("created_at"),
      )
    : [];

  // Help chats with Sewa: the person's own messages and staff answers (internal staff notes are not theirs).
  const helpChats = await rows(
    supabase
      .from("support_tickets")
      .select("id, booking_id, topic, status, rating, rating_note, created_at, solved_at")
      .eq("user_id", uid)
      .order("created_at"),
  );
  const helpIds = (helpChats as { id: string }[]).map((h) => h.id);
  const helpMessages = helpIds.length
    ? await rows(
        supabase
          .from("support_messages")
          .select("ticket_id, from_staff, body, created_at")
          .in("ticket_id", helpIds)
          .eq("internal", false)
          .order("created_at"),
      )
    : [];
  // Sewa Credit, invites and reminders (0038).
  const [creditEntries, creditBalance, inviteCode, invitesSent, joinedWith, reminders] = await Promise.all([
    rows(supabase.from("credit_entries").select("amount, kind, booking_id, note, created_at").eq("user_id", uid).order("created_at")),
    one(supabase.rpc("my_credit")),
    one(supabase.from("referral_codes").select("code, created_at").eq("user_id", uid).maybeSingle()),
    one(supabase.rpc("my_referrals")),
    one(supabase.rpc("my_invite")),
    rows(supabase.from("reminders").select("booking_id, months, remind_on, status, sent_at, created_at").eq("user_id", uid).order("created_at")),
  ]);

  const [sosAlerts, savedAddresses, privacyRequests, homeVisits, phoneApps] = await Promise.all([
    rows(supabase.from("sos_alerts").select("booking_id, lat, lng, created_at, handled_at").eq("user_id", uid).order("created_at")),
    rows(supabase.from("saved_addresses").select("label, address, lat, lng, created_at").eq("user_id", uid).order("created_at")),
    rows(supabase.from("privacy_requests").select("kind, details, status, due_at, reply, created_at, resolved_at").eq("user_id", uid).order("created_at")),
    one(supabase.from("customer_prefs").select("provider_gender, updated_at").eq("user_id", uid).maybeSingle()),
    // Phones with the app that get alerts: which kind and when, not the token itself.
    rows(supabase.from("push_devices").select("platform, app_version, created_at, last_seen_at").eq("user_id", uid).order("created_at")),
  ]);

  // Where this provider's phone was when they entered each job PIN. Read with
  // the service key because the PIN row itself is never shown to anyone.
  let pinPlaces: unknown[] = [];
  if (sid) {
    const { data: pinRows } = await createAdminClient()
      .from("booking_pins")
      .select("booking_id, start_pin_verified_at, start_pin_lat, start_pin_lng, start_pin_accuracy, end_pin_verified_at, end_pin_lat, end_pin_lng, end_pin_accuracy, bookings!inner(seller_id)")
      .eq("bookings.seller_id", sid)
      .or("start_pin_lat.not.is.null,end_pin_lat.not.is.null");
    pinPlaces = ((pinRows ?? []) as Record<string, unknown>[]).map((r) => {
      const copy = { ...r };
      delete copy.bookings;
      return copy;
    });
  }

  // Providers' private ratings of this person as a customer: the average and
  // how many, which is what providers they request see. Read with the service
  // key because customers cannot read the ratings rows themselves.
  const { data: ratedRows } = await createAdminClient().from("buyer_ratings").select("rating").eq("buyer_id", uid);
  const rated = (ratedRows ?? []) as { rating: number }[];
  const customerRating = {
    ratings: rated.length,
    average: rated.length ? Math.round((rated.reduce((n, r) => n + Number(r.rating), 0) / rated.length) * 10) / 10 : null,
  };

  const body = {
    about:
      "Your data from Sewa. Times are in UTC. Money is in Sri Lankan rupees (LKR). For questions, write to support@sewa.lk.",
    exportedAt: new Date().toISOString(),
    account: { profile, notificationSettings, signedInDevices: devices, identityChecks, savedAddresses, privacyRequests, homeVisits, phoneApps },
    asBuyer: { bookings: bookingsAsBuyer, payments, refunds, reviewsWritten, customerRating, savedServices, tasks, reports },
    asSeller: sellerPart ? { ...sellerPart, pinPlaces } : sellerPart,
    chats: { conversations: [...conversationsAsBuyer, ...((sellerPart?.conversations ?? []) as unknown[])], messages },
    helpChats: { chats: helpChats, messages: helpMessages, sosAlerts },
    sewaCredit: { balance: creditBalance, entries: creditEntries },
    invites: { yourCode: inviteCode, friendsYouInvited: invitesSent, joinedWithCode: joinedWith },
    reminders,
    notifications,
  };
  const day = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="sewa-my-data-${day}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
