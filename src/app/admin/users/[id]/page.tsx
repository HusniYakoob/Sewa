import { isFuture } from "@/lib/utils";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ReasonPicker } from "@/app/admin/reason-picker";
import { BAN, CONTACT_CHANGE, CREDIT_ADJUST, PHOTO_REMOVE, REPLY_REMOVE, REVIEW_HIDE, SELLER_PAUSE, SIGN_OUT, USER_EDIT } from "@/app/admin/reasons";
import { DICTIONARIES } from "@/i18n/dictionaries";
import { BUYER_TAGS, badgesOf, readRankParts, shownScore, type BuyerTag, type ReviewTag } from "@/lib/ratings";
import { nowMs } from "@/lib/clock";
import { servicePhotoUrl } from "@/app/(app)/services/photo-url";
import { sellerPhotoUrl } from "@/lib/seller-page";
import { AD_STATES, adStateOf } from "@/app/admin/ads/state";
import { TASK_STATES } from "@/app/admin/tasks/state";
import type { TaskStatus } from "@/lib/tasks";
import { requireAdmin, isUuid } from "@/lib/server/guards";
import { formatDay } from "@/lib/server/money";
import { formatLKR } from "@/lib/pricing";
import { WEEKDAYS, type WorkingHours } from "@/lib/service-hours";
import type { BookingStatus } from "@/lib/supabase/types";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Input, Select, Textarea } from "@/components/ui/input";
import { banUser, removeStrike, setSellerPlan, setSellerSuspended, unbanUser, verifyPayoutAccount } from "../../actions";
import {
  changeUserEmail,
  changeUserPhone,
  removeUserPhoto,
  removeReviewReply,
  removeWorkPhoto,
  setReviewHidden,
  signOutUserEverywhere,
  adjustUserCredit,
  updateSellerAbout,
  updateUserDetails,
} from "../actions";
import { STATUS, bookingRef } from "../../bookings/shared";
import { ActionPanel, CardHeading, Labelled, Notice, PageTitle, RowItem, SectionTitle, rowButton } from "../../ui";

const PLAN_KEYS = ["starter", "pro", "business"] as const;
const ROLE: Record<string, string> = { buyer: "Customer", seller: "Seller", admin: "Admin" };
const LANG: Record<string, string> = { en: "English", si: "Sinhala", ta: "Tamil" };
const DAY: Record<string, string> = { "1": "Mon", "2": "Tue", "3": "Wed", "4": "Thu", "5": "Fri", "6": "Sat", "0": "Sun" };
const PAYOUT: Record<string, { label: string; variant: "neutral" | "success" | "warning" | "danger" }> = {
  pending: { label: "Waiting", variant: "neutral" },
  approved: { label: "In a Run", variant: "warning" },
  processing: { label: "Sending", variant: "warning" },
  completed: { label: "Paid", variant: "success" },
  failed: { label: "Failed", variant: "danger" },
};
const NIC: Record<string, { label: string; variant: "neutral" | "success" | "warning" | "danger" }> = {
  pending: { label: "Waiting for Review", variant: "warning" },
  approved: { label: "Verified", variant: "success" },
  verified: { label: "Verified", variant: "success" },
  rejected: { label: "Not Verified", variant: "danger" },
};
/** Console actions in the log, in words. Unknown ones show as written. */
const ACTION: Record<string, string> = {
  edited_user: "Edited details",
  edited_seller_about: "Edited seller About",
  removed_user_photo: "Removed profile photo",
  removed_work_photo: "Removed a work photo",
  changed_user_email: "Changed email",
  changed_user_phone: "Changed mobile number",
  signed_out_user: "Signed out everywhere",
  banned_user: "Banned the account",
  unbanned_user: "Lifted the ban",
  banned_nic: "Blocked the NIC",
  approved_nic: "Approved the NIC",
  rejected_nic: "Rejected the NIC",
  set_plan: "Set the plan",
  suspended_seller: "Paused the seller",
  restored_seller: "Restored the seller",
  verified_payout_account: "Checked the bank account",
  hid_review: "Hid a review",
  showed_review: "Showed a review again",
  removed_review_reply: "Removed a review reply",
};

type Profile = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  phone_verified: boolean | null;
  avatar_url: string | null;
  bio: string | null;
  locale: string | null;
  role: string;
  active_context: string | null;
  onboarding_completed: boolean | null;
  created_at: string;
  updated_at: string | null;
  banned_at: string | null;
  banned_reason: string | null;
  banned_reason_public: boolean | null;
};

type Seller = {
  id: string;
  nic_verified: boolean;
  nic_verified_at: string | null;
  gender: string | null;
  suspended: boolean;
  suspended_reason: string | null;
  strikes: number;
  total_bookings: number;
  total_reviews: number;
  badges: string[] | null;
  rank_parts: unknown;
  ranked_at: string | null;
  rating: number;
  commission_rate: number | null;
  description: string | null;
  service_areas: string[] | null;
  working_hours: WorkingHours | null;
  plan_renews_at: string | null;
  plan: { key: string } | null;
};

type Nic = {
  status: string;
  full_name: string | null;
  date_of_birth: string | null;
  nic_last4: string | null;
  document_url: string | null;
  selfie_url: string | null;
  rejection_reason: string | null;
  created_at: string;
  reviewed_at: string | null;
  documents_deleted_at: string | null;
};

type BookingRow = {
  id: string;
  status: BookingStatus;
  scheduled_at: string;
  total_charged: number | null;
  service: { title: string } | null;
  seller?: { profile: { full_name: string | null } | null } | null;
  buyer?: { full_name: string | null } | null;
};

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-bold text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words font-extrabold">{children}</dd>
    </div>
  );
}

/** A section with an anchor, so the chips at the top can jump to it. */
function Part({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24">
      <SectionTitle>{title}</SectionTitle>
      {children}
    </section>
  );
}

function initials(name: string | null): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-3 text-[13px] text-muted-foreground">{children}</p>;
}

/**
 * One person in the console: who they are, everything they have on Sewa,
 * what the console has done to their account, the edits Support may make,
 * and at the bottom, set apart, the Danger Zone.
 */
export default async function AdminUserPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ msg?: string }>;
}) {
  const [{ id }, { msg }] = await Promise.all([params, searchParams]);
  const ctx = await requireAdmin("people");
  if (!ctx) redirect("/home");
  if (!isUuid(id)) notFound();
  const db = ctx.admin;

  const [
    { data: profileData },
    { data: sellerData },
    { data: nicData },
    { data: notifyData },
    { data: companyData },
    { data: deviceData },
    { data: buyerBookingData, count: buyerBookingCount },
    { data: reportsAgainstData },
    { data: reportsByData },
  ] = await Promise.all([
    db
      .from("profiles")
      .select(
        "id, full_name, email, phone, phone_verified, avatar_url, bio, locale, role, active_context, onboarding_completed, created_at, updated_at, banned_at, banned_reason, banned_reason_public",
      )
      .eq("id", id)
      .maybeSingle(),
    db
      .from("seller_profiles")
      .select(
        "id, nic_verified, nic_verified_at, gender, suspended, suspended_reason, strikes, total_bookings, total_reviews, rating, commission_rate, description, service_areas, working_hours, plan_renews_at, badges, rank_parts, ranked_at, plan:plans(key)",
      )
      .eq("user_id", id)
      .maybeSingle(),
    db
      .from("nic_verifications")
      .select(
        "status, full_name, date_of_birth, nic_last4, document_url, selfie_url, rejection_reason, created_at, reviewed_at, documents_deleted_at",
      )
      .eq("user_id", id)
      .maybeSingle(),
    db.from("notification_settings").select("bookings, messages, promo").eq("user_id", id).maybeSingle(),
    db.from("company_members").select("role, company:companies(id, name, status)").eq("user_id", id),
    db
      .from("known_devices")
      .select("label, city, country, first_seen_at, last_seen_at")
      .eq("user_id", id)
      .order("last_seen_at", { ascending: false })
      .limit(10),
    db
      .from("bookings")
      .select("id, status, scheduled_at, total_charged, service:services(title), seller:seller_profiles(profile:profiles(full_name))", {
        count: "exact",
      })
      .eq("buyer_id", id)
      .order("created_at", { ascending: false })
      .limit(8),
    db
      .from("reports")
      .select("id, category, subject, status, created_at")
      .eq("reported_user_id", id)
      .order("created_at", { ascending: false })
      .limit(10),
    db
      .from("reports")
      .select("id, category, subject, status, created_at")
      .eq("reporter_id", id)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);
  const u = profileData as Profile | null;
  if (!u) notFound();
  const seller = sellerData as unknown as Seller | null;
  const nic = nicData as Nic | null;
  const notifications = (notifyData as { bookings: boolean; messages: boolean; promo: boolean } | null) ?? {
    bookings: true,
    messages: true,
    promo: true,
  };
  const companies = ((companyData ?? []) as unknown as {
    role: string;
    company: { id: string; name: string; status: string } | null;
  }[]).filter((c) => c.company);
  const devices = (deviceData ?? []) as {
    label: string;
    city: string | null;
    country: string | null;
    first_seen_at: string;
    last_seen_at: string;
  }[];
  const buyerBookings = (buyerBookingData ?? []) as unknown as BookingRow[];
  type Report = { id: string; category: string; subject: string | null; status: string; created_at: string };
  const reportsAgainst = (reportsAgainstData ?? []) as Report[];
  const reportsBy = (reportsByData ?? []) as Report[];

  const [
    { data: strikeData },
    { data: adData },
    { data: sellerBookingData, count: sellerBookingCount },
    { data: payoutData },
    { data: bankData },
    { data: reviewData },
    { data: logData },
  ] = await Promise.all([
    seller
      ? db
          .from("seller_strikes")
          .select("id, reason, created_at")
          .eq("seller_id", seller.id)
          .is("removed_at", null)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    seller
      ? db
          .from("services")
          .select("id, title, price, price_unit, review_status, status, hidden_at, created_at, category:categories(name), photos:service_photos(path, sort_order)")
          .eq("seller_id", seller.id)
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
          .limit(20)
      : Promise.resolve({ data: [] }),
    seller
      ? db
          .from("bookings")
          .select("id, status, scheduled_at, total_charged, service:services(title), buyer:profiles!bookings_buyer_id_fkey(full_name)", {
            count: "exact",
          })
          .eq("seller_id", seller.id)
          .order("created_at", { ascending: false })
          .limit(8)
      : Promise.resolve({ data: [], count: 0 }),
    seller
      ? db
          .from("payouts")
          .select("id, amount, status, bank_reference, failure_reason, created_at, processed_at")
          .eq("seller_id", seller.id)
          .order("created_at", { ascending: false })
          .limit(8)
      : Promise.resolve({ data: [] }),
    seller
      ? db
          .from("seller_payout_accounts")
          .select("account_name, account_number, bank_name, branch, verified_at, updated_at, hold_until")
          .eq("seller_id", seller.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    seller
      ? db
          .from("reviews")
          .select(
            "id, rating, comment, tags, created_at, visible_at, reply, replied_at, hidden_at, hidden_reason, reviewer:profiles!reviews_reviewer_id_fkey(full_name)",
          )
          .eq("seller_id", seller.id)
          .order("created_at", { ascending: false })
          .limit(12)
      : Promise.resolve({ data: [] }),
    db
      .from("audit_logs")
      .select("id, admin_id, action, note, created_at")
      .in("entity_id", seller ? [u.id, seller.id] : [u.id])
      .order("created_at", { ascending: false })
      .limit(20),
  ]);
  const { data: taskData } = await db
    .from("tasks")
    .select("id, title, status, created_at, category:categories(name)")
    .eq("buyer_id", u.id)
    .order("created_at", { ascending: false })
    .limit(20);
  const tasks = (taskData ?? []) as unknown as { id: string; title: string; status: TaskStatus; created_at: string; category: { name: string } | null }[];
  const strikes = (strikeData ?? []) as { id: string; reason: string; created_at: string }[];
  // Work photos on the seller's public page (0030). Console can take one down.
  const { data: workData } = seller
    ? await db.from("seller_photos").select("id, path, created_at").eq("seller_id", seller.id).order("sort_order")
    : { data: [] };
  const workPhotos = (workData ?? []) as { id: string; path: string; created_at: string }[];
  const ads = (adData ?? []) as unknown as {
    id: string;
    title: string;
    price: number;
    price_unit: string | null;
    review_status: string | null;
    status: string;
    hidden_at: string | null;
    category: { name: string } | null;
    photos: { path: string; sort_order: number }[] | null;
  }[];
  const sellerBookings = (sellerBookingData ?? []) as unknown as BookingRow[];
  const payouts = (payoutData ?? []) as {
    id: string;
    amount: number;
    status: string;
    bank_reference: string | null;
    failure_reason: string | null;
    created_at: string;
    processed_at: string | null;
  }[];
  const bank = bankData as {
    account_name: string;
    account_number: string;
    bank_name: string;
    branch: string | null;
    verified_at: string | null;
    updated_at: string;
    hold_until: string | null;
  } | null;
  const reviews = (reviewData ?? []) as unknown as {
    id: string;
    rating: number;
    comment: string | null;
    tags: string[] | null;
    created_at: string;
    visible_at: string;
    reply: string | null;
    replied_at: string | null;
    hidden_at: string | null;
    hidden_reason: string | null;
    reviewer: { full_name: string | null } | null;
  }[];
  // Private ratings providers gave this person as a customer.
  const { data: buyerRatingData } = await db
    .from("buyer_ratings")
    .select("id, rating, tags, note, created_at, seller:seller_profiles(profile:profiles(full_name))")
    .eq("buyer_id", u.id)
    .order("created_at", { ascending: false })
    .limit(20);
  const buyerRatings = (buyerRatingData ?? []) as unknown as {
    id: string;
    rating: number;
    tags: string[] | null;
    note: string | null;
    created_at: string;
    seller: { profile: { full_name: string | null } | null } | null;
  }[];
  const buyerAverage = buyerRatings.length ? buyerRatings.reduce((n, r) => n + Number(r.rating), 0) / buyerRatings.length : null;
  const rank = seller ? readRankParts(seller.rank_parts) : null;
  const nowIso = new Date(nowMs()).toISOString();
  const log = (logData ?? []) as { id: string; admin_id: string | null; action: string; note: string | null; created_at: string }[];
  const adminIds = [...new Set(log.map((l) => l.admin_id).filter((x): x is string => Boolean(x)))];
  const { data: adminNames } = adminIds.length
    ? await db.from("profiles").select("id, full_name").in("id", adminIds)
    : { data: [] };
  const nameOf = new Map(((adminNames ?? []) as { id: string; full_name: string | null }[]).map((a) => [a.id, a.full_name]));

  // NIC photos exist only until the check is decided; links last 2 minutes.
  const showNicPhotos = nic?.status === "pending" && !nic.documents_deleted_at;
  const sign = async (path: string | null) =>
    path ? ((await db.storage.from("nic-documents").createSignedUrl(path, 120)).data?.signedUrl ?? null) : null;
  const [nicDoc, nicSelfie] = showNicPhotos ? await Promise.all([sign(nic.document_url), sign(nic.selfie_url)]) : [null, null];

  const isSelf = u.id === ctx.adminId;
  const editable = u.role !== "admin" || isSelf;
  const canBan = u.role !== "admin" && !isSelf;
  // Their chats, newest first: who with and when. The words open in Chats, with a reason.
  const sellerProfileId = (seller as { id?: string } | null)?.id ?? null;
  const { data: chatData } = await ctx.admin
    .from("conversations")
    .select("id, buyer_id, seller_id, updated_at")
    .or([`buyer_id.eq.${u.id}`, sellerProfileId ? `seller_id.eq.${sellerProfileId}` : null].filter(Boolean).join(","))
    .order("updated_at", { ascending: false })
    .limit(30);
  const chatRows = (chatData ?? []) as { id: string; buyer_id: string; seller_id: string; updated_at: string }[];
  const chatSellerIds = [...new Set(chatRows.map((c) => c.seller_id))];
  const { data: chatSellers } = chatSellerIds.length
    ? await ctx.admin.from("seller_profiles").select("id, user_id").in("id", chatSellerIds)
    : { data: [] };
  const chatSellerUser = new Map(((chatSellers ?? []) as { id: string; user_id: string }[]).map((x) => [x.id, x.user_id]));
  const chatOtherIds = [
    ...new Set(chatRows.map((c) => (c.buyer_id === u.id ? chatSellerUser.get(c.seller_id) : c.buyer_id)).filter(Boolean)),
  ] as string[];
  const { data: chatNames } = chatOtherIds.length
    ? await ctx.admin.from("profiles").select("id, full_name").in("id", chatOtherIds)
    : { data: [] };
  const chatName = new Map(((chatNames ?? []) as { id: string; full_name: string | null }[]).map((x) => [x.id, x.full_name]));
  const chats = chatRows.map((c) => {
    const asBuyer = c.buyer_id === u.id;
    const otherId = asBuyer ? chatSellerUser.get(c.seller_id) : c.buyer_id;
    return {
      id: c.id,
      as: asBuyer ? "buyer" : "seller",
      with: (otherId && chatName.get(otherId)) || (asBuyer ? "Provider" : "Customer"),
      role: asBuyer ? "Provider" : "Customer",
      at: c.updated_at,
    };
  });

  const here = `/admin/users/${u.id}`;
  const name = u.full_name || "No name";
  const hours = seller?.working_hours ?? null;

  // Sewa Credit (0038): balance, the ledger, and the person's referral.
  const [{ data: creditBal }, { data: creditRows }, { data: refRows }] = await Promise.all([
    db.rpc("credit_balance_of", { p_user: u.id }),
    db
      .from("credit_entries")
      .select("id, amount, kind, note, created_at, booking_id")
      .eq("user_id", u.id)
      .order("created_at", { ascending: false })
      .limit(30),
    db
      .from("referrals")
      .select(
        "id, referrer_id, friend_id, status, blocked_reason, created_at, decided_at, referrer:profiles!referrals_referrer_id_fkey(full_name), friend:profiles!referrals_friend_id_fkey(full_name)",
      )
      .or(`referrer_id.eq.${u.id},friend_id.eq.${u.id}`)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);
  const creditBalance = Number(creditBal ?? 0);
  const credits = (creditRows ?? []) as {
    id: string;
    amount: number;
    kind: string;
    note: string | null;
    created_at: string;
    booking_id: string | null;
  }[];
  const refs = (refRows ?? []) as unknown as {
    id: string;
    referrer_id: string;
    friend_id: string;
    status: string;
    blocked_reason: string | null;
    created_at: string;
    referrer: { full_name: string | null } | null;
    friend: { full_name: string | null } | null;
  }[];
  const CREDIT_KIND: Record<string, string> = {
    referral: "Invite reward",
    refund: "Refund as credit",
    spend: "Paid for a booking",
    admin: "Console",
  };

  const chips = [
    ["details", "Details"],
    editable ? ["edit", "Edit"] : null,
    ["credit", `Credit ${formatLKR(creditBalance)}`],
    seller ? ["seller", "Seller"] : null,
    seller ? ["ads", `Ads ${ads.length}`] : null,
    ["bookings", "Bookings"],
    tasks.length ? ["tasks", `Tasks ${tasks.length}`] : null,
    seller ? ["money", "Payouts and Reviews"] : null,
    ["customer-ratings", `Customer Ratings ${buyerRatings.length}`],
    ["chats", `Chats ${chats.length}`],
    ["reports", `Reports ${reportsAgainst.length + reportsBy.length}`],
    ["devices", "Devices"],
    ["log", "Log"],
    ["danger", "Danger Zone"],
  ].filter((c): c is string[] => Boolean(c));

  const hidden = (
    <>
      <input type="hidden" name="user_id" value={u.id} />
      <input type="hidden" name="return_to" value={here} />
    </>
  );

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle back={{ href: "/admin/users", label: "All Users" }} sub={`Joined ${formatDay(u.created_at)}`}>
        {name}
      </PageTitle>

      <nav aria-label="On this page" className="-mx-1 mb-2 flex gap-2 overflow-x-auto px-1 pb-2">
        {chips.map(([href, label]) => (
          <a
            key={href}
            href={`#${href}`}
            className="flex min-h-10 flex-none items-center rounded-full border border-border-strong px-3.5 text-[13px] font-extrabold hover:bg-formula"
          >
            {label}
          </a>
        ))}
      </nav>

      <section id="details" className="scroll-mt-24">
        <Card className="p-[15px] text-[13px]">
          <div className="card-texture rounded-xl p-2.5 sm:p-3">
          <div className="texture-plate flex items-center gap-4 p-3">
            {u.avatar_url ? (
              <a href={u.avatar_url} target="_blank" rel="noreferrer" className="flex-none rounded-full" aria-label="Open profile photo">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u.avatar_url} alt="" className="photo-ring h-20 w-20 rounded-full object-cover" />
              </a>
            ) : (
              <span className="photo-ring flex h-20 w-20 flex-none items-center justify-center rounded-full bg-brand-tint text-[24px] font-extrabold text-brand-tint-foreground">
                {initials(u.full_name)}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-[19px] font-extrabold">
                <span className="min-w-0 break-words">{name}</span>
                {seller?.nic_verified ? <Icon name="verified" label="NIC verified" className="flex-none text-[18px] text-success" /> : null}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <Badge variant="neutral">{ROLE[u.role] ?? u.role}</Badge>
                {u.banned_at ? <Badge variant="danger">Banned</Badge> : <Badge variant="success">Active</Badge>}
                {seller?.suspended ? <Badge variant="warning">Seller Paused</Badge> : null}
                {u.onboarding_completed ? null : <Badge variant="warning">Set Up Not Finished</Badge>}
              </div>
              {u.avatar_url ? <p className="mt-2 text-xs text-muted-foreground">Tap the photo to open it full size.</p> : null}
            </div>
          </div>
          </div>

          <dl className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Fact label="Email">{u.email || "Not added"}</Fact>
            <Fact label="Mobile">
              {u.phone || "Not added"}
              {u.phone ? (
                <span className="ml-1.5 text-xs font-bold text-muted-foreground">
                  {u.phone_verified ? "Verified" : "Not verified"}
                </span>
              ) : null}
            </Fact>
            <Fact label="Language">{LANG[u.locale ?? "en"] ?? u.locale}</Fact>
            <Fact label="Using the App As">{u.active_context === "seller" ? "Seller" : "Customer"}</Fact>
            <Fact label="Emails and Texts">
              {[
                notifications.bookings ? "Bookings" : null,
                notifications.messages ? "Messages" : null,
                notifications.promo ? "News" : null,
              ]
                .filter(Boolean)
                .join(", ") || "All off"}
            </Fact>
            <Fact label="Last Changed">{u.updated_at ? formatDay(u.updated_at) : "Never"}</Fact>
            {companies.map((c) => (
              <Fact key={c.company!.id} label="Company">
                {c.company!.name}
                <span className="ml-1.5 text-xs font-bold capitalize text-muted-foreground">
                  {c.role} · {c.company!.status}
                </span>
              </Fact>
            ))}
          </dl>
          {u.bio ? (
            <div className="mt-4 rounded-lg bg-formula px-3 py-2.5">
              <p className="text-xs font-bold text-muted-foreground">About</p>
              <p className="mt-0.5 whitespace-pre-line break-words">{u.bio}</p>
            </div>
          ) : null}
          {u.banned_at ? (
            <div className="mt-4 rounded-lg bg-danger-bg px-3 py-2 text-danger">
              <p className="font-bold">Banned {formatDay(u.banned_at)}</p>
              {u.banned_reason ? <p className="mt-0.5">{u.banned_reason}</p> : null}
              <p className="mt-0.5 text-xs">
                {u.banned_reason_public ? "The reason is shown to the person." : "The reason is not shown to the person."}
              </p>
            </div>
          ) : null}
        </Card>
      </section>

      {editable ? (
        <Part id="edit" title="Edit Account">
          <Card className="flex flex-col gap-2.5 p-[15px]">
            <p className="text-[13px] text-muted-foreground">
              For Support cases. Every change needs a reason and is kept in the log below.
            </p>
            <ActionPanel label="Name, About and Language" icon="edit">
              <form action={updateUserDetails} className="flex flex-col gap-[9px]">
                {hidden}
                <Labelled label="Full Name" className="sm:w-full">
                  <Input name="full_name" defaultValue={u.full_name ?? ""} maxLength={80} required />
                </Labelled>
                <Labelled label="About" className="sm:w-full">
                  <Textarea name="bio" defaultValue={u.bio ?? ""} maxLength={500} rows={3} />
                </Labelled>
                <Labelled label="Language" className="sm:w-full">
                  <Select name="locale" defaultValue={u.locale ?? "en"}>
                    {Object.entries(LANG).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </Select>
                </Labelled>
                <ReasonPicker reasons={USER_EDIT} required maxLength={300} label="Reason (kept in the log)" />
                <Button
                  size="sm"
                  type="submit"
                  className={rowButton}
                  confirm={{
                    title: "Save These Details?",
                    body: "The person sees the new details straight away.",
                    confirmLabel: "Save Details",
                  }}
                >
                  Save Details
                </Button>
              </form>
            </ActionPanel>

            <ActionPanel label="Change Email" icon="mail" hint={u.email || "No email"}>
              <form action={changeUserEmail} className="flex flex-col gap-[9px]">
                {hidden}
                <Labelled label="New Email" className="sm:w-full">
                  <Input name="email" type="email" inputMode="email" autoComplete="off" required maxLength={254} />
                </Labelled>
                <ReasonPicker reasons={CONTACT_CHANGE} required maxLength={300} label="Reason (kept in the log)" />
                <Button
                  size="sm"
                  variant="secondary"
                  type="submit"
                  className={rowButton}
                  confirm={{
                    level: 3,
                    word: "CHANGE",
                    tone: "danger",
                    title: "Change the Sign-In Email?",
                    body: "They sign in with the new address from now on, without a code to it. Only do this after Support has checked who they are.",
                    sureBody: "The old address gets an email saying it was changed.",
                    confirmLabel: "Change Email",
                  }}
                >
                  Change Email
                </Button>
              </form>
            </ActionPanel>

            <ActionPanel label="Change Mobile Number" icon="smartphone" hint={u.phone || "No number"}>
              <form action={changeUserPhone} className="flex flex-col gap-[9px]">
                {hidden}
                <Labelled label="New Mobile Number" className="sm:w-full">
                  <Input name="phone" type="tel" inputMode="tel" placeholder="077 123 4567" required maxLength={16} />
                </Labelled>
                <ReasonPicker reasons={CONTACT_CHANGE} required maxLength={300} label="Reason (kept in the log)" />
                <Button
                  size="sm"
                  variant="secondary"
                  type="submit"
                  className={rowButton}
                  confirm={{
                    level: 3,
                    word: "CHANGE",
                    tone: "danger",
                    title: "Change the Mobile Number?",
                    body: "The new number counts as verified and is used for sign-in and booking texts. Only do this after Support has checked who they are.",
                    sureBody: "Sellers and customers with a confirmed booking see the new number.",
                    confirmLabel: "Change Number",
                  }}
                >
                  Change Number
                </Button>
              </form>
            </ActionPanel>

            {u.avatar_url ? (
              <ActionPanel label="Remove Profile Photo" icon="hide_image" tone="danger">
                <form action={removeUserPhoto} className="flex flex-col gap-[9px]">
                  {hidden}
                  <ReasonPicker reasons={PHOTO_REMOVE} required maxLength={300} label="Reason (kept in the log)" />
                  <Button
                    size="sm"
                    variant="destructive"
                    type="submit"
                    className={rowButton}
                    confirm={{
                      level: 2,
                      tone: "danger",
                      title: "Remove the Profile Photo?",
                      body: "The photo is deleted and their initials show instead. They can add a new photo.",
                      sureBody: "This cannot be undone.",
                      confirmLabel: "Remove Photo",
                    }}
                  >
                    Remove Photo
                  </Button>
                </form>
              </ActionPanel>
            ) : null}

            <ActionPanel label="Sign Out Everywhere" icon="logout">
              <form action={signOutUserEverywhere} className="flex flex-col gap-[9px]">
                {hidden}
                <ReasonPicker reasons={SIGN_OUT} required maxLength={300} label="Reason (kept in the log)" />
                <Button
                  size="sm"
                  variant="secondary"
                  type="submit"
                  className={rowButton}
                  confirm={{
                    level: 2,
                    title: "Sign Them Out Everywhere?",
                    body: "Every phone and computer is signed out. They can sign in again with their details.",
                    sureBody: "Use Ban in the Danger Zone if they must not sign in again.",
                    confirmLabel: "Sign Out Everywhere",
                  }}
                >
                  Sign Out Everywhere
                </Button>
              </form>
            </ActionPanel>
          </Card>
        </Part>
      ) : null}

      <Part id="credit" title="Sewa Credit">
        <Card className="p-[15px] text-[13px]">
          <CardHeading sub="Credit pays for bookings only. It is never paid out as cash and has no end date.">
            Balance {formatLKR(creditBalance)}
          </CardHeading>
          {credits.length === 0 ? (
            <Empty>No credit entries yet.</Empty>
          ) : (
            <ul className="mt-2 divide-y divide-border">
              {credits.map((e) => (
                <li key={e.id} className="flex items-start justify-between gap-3 py-2">
                  <span className="min-w-0">
                    <b className="block font-extrabold">{CREDIT_KIND[e.kind] ?? e.kind}</b>
                    <span className="block text-xs text-muted-foreground [overflow-wrap:anywhere]">
                      {formatDay(e.created_at)}
                      {e.booking_id ? ` · ${bookingRef(e.booking_id)}` : ""}
                      {e.note ? ` · ${e.note}` : ""}
                    </span>
                  </span>
                  <b className="flex-none tabular-nums">
                    {Number(e.amount) > 0 ? "+ " : "− "}
                    {formatLKR(Math.abs(Number(e.amount)))}
                  </b>
                </li>
              ))}
            </ul>
          )}
          {refs.length ? (
            <div className="mt-3 border-t border-border pt-3">
              <p className="text-xs font-bold text-muted-foreground">Invites</p>
              <ul className="mt-1.5 flex flex-col gap-1.5">
                {refs.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-2">
                    <Badge variant={r.status === "rewarded" ? "success" : r.status === "blocked" ? "danger" : "neutral"}>
                      {({ waiting: "Waiting", rewarded: "Rewarded", blocked: "Not Eligible", expired: "Expired" } as Record<string, string>)[r.status] ?? r.status}
                    </Badge>
                    <span>
                      {r.referrer_id === u.id ? "Invited " : "Joined with the code of "}
                      <Link
                        className="font-bold underline"
                        href={`/admin/users/${r.referrer_id === u.id ? r.friend_id : r.referrer_id}`}
                      >
                        {(r.referrer_id === u.id ? r.friend?.full_name : r.referrer?.full_name) || "No name"}
                      </Link>
                      {` on ${formatDay(r.created_at)}`}
                      {r.blocked_reason ? ` · ${r.blocked_reason.replace(/_/g, " ")}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Card>
        {editable ? (
          <Card className="mt-3 flex flex-col gap-2.5 p-[15px]">
            <ActionPanel label="Add or Remove Credit" icon="wallet">
              <form action={adjustUserCredit} className="flex flex-col gap-[9px]">
                {hidden}
                <Labelled label="Add or remove">
                  <Select name="direction" defaultValue="add">
                    <option value="add">Add credit</option>
                    <option value="remove">Remove credit</option>
                  </Select>
                </Labelled>
                <Labelled label="Amount (LKR)">
                  <Input name="amount" type="number" inputMode="decimal" min="1" max="100000" step="0.01" required />
                </Labelled>
                <ReasonPicker reasons={CREDIT_ADJUST} required maxLength={300} label="Note (shown to them and kept in the log)" />
                <Button
                  size="sm"
                  variant="secondary"
                  type="submit"
                  className={rowButton}
                  confirm={{
                    title: "Change Their Sewa Credit?",
                    body: "The note is shown to them in their credit history, and the change is kept in the log.",
                    confirmLabel: "Change Credit",
                  }}
                >
                  Change Credit
                </Button>
              </form>
            </ActionPanel>
          </Card>
        ) : null}
      </Part>

      {seller ? (
        <Part id="seller" title="Seller">
          <Card className="p-[15px] text-[13px]">
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Fact label="Jobs">{seller.total_bookings}</Fact>
              <Fact label="Rating">
                {Number(seller.rating).toFixed(1)}
                <span className="ml-1 text-xs font-bold text-muted-foreground">({seller.total_reviews} reviews)</span>
              </Fact>
              <Fact label="Plan">
                <span className="capitalize">{seller.plan?.key ?? "starter"}</span>
                {seller.plan_renews_at ? (
                  <span className="block text-xs font-bold text-muted-foreground">Until {formatDay(seller.plan_renews_at)}</span>
                ) : null}
              </Fact>
              <Fact label="Strikes">{seller.strikes}</Fact>
              <Fact label="Commission">
                {seller.commission_rate != null ? `${Math.round(Number(seller.commission_rate) * 1000) / 10}%` : "Default"}
              </Fact>
              <Fact label="NIC Verified">{seller.nic_verified_at ? formatDay(seller.nic_verified_at) : "No"}</Fact>
              <Fact label="Gender for Home Visits">
                {seller.gender === "woman" ? "Woman" : seller.gender === "man" ? "Man" : "Not said"}
              </Fact>
            </dl>
            <div className="mt-4 rounded-lg border border-border px-3 py-2.5">
              <p className="text-xs font-bold text-muted-foreground">
                Search Score{seller.ranked_at ? ` · worked out ${formatDay(seller.ranked_at)}` : ""}
              </p>
              {rank ? (
                <>
                  <p className="mt-1 font-extrabold">
                    {shownScore(rank)} of 100
                    {rank.lift > 1 ? <span className="ml-2 text-xs font-bold text-muted-foreground">New provider lift ×{rank.lift}</span> : null}
                    {rank.penalty < 1 ? (
                      <span className="ml-2 text-xs font-bold text-danger">
                        {rank.penalty === 0 ? "Not shown in search" : `Lowered ×${rank.penalty} after a refund`}
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Reviews {Math.round(rank.quality * 100)} · Finished jobs {Math.round(rank.reliability * 100)} · Quick answers{" "}
                    {Math.round(rank.response * 100)} ({rank.quick30} of {rank.asked30} in 30 days) · Profile {Math.round(rank.profile * 100)}
                  </p>
                </>
              ) : (
                <p className="mt-1 text-xs text-muted-foreground">Not worked out yet.</p>
              )}
              {badgesOf(seller.badges).length ? (
                <p className="mt-1.5 flex flex-wrap gap-1.5">
                  {badgesOf(seller.badges).map((b) => (
                    <Badge key={b} variant="success">
                      {DICTIONARIES.en.ratings.badges[b]}
                    </Badge>
                  ))}
                </p>
              ) : null}
            </div>
            {seller.suspended && seller.suspended_reason ? (
              <p className="mt-4 rounded-lg bg-danger-bg px-3 py-2 text-danger">Paused: {seller.suspended_reason}</p>
            ) : null}
            <div className="mt-4 rounded-lg bg-formula px-3 py-2.5">
              <p className="text-xs font-bold text-muted-foreground">Seller About</p>
              <p className="mt-0.5 whitespace-pre-line break-words">{seller.description || "Not written yet."}</p>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-bold text-muted-foreground">Areas</p>
                {seller.service_areas?.length ? (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {seller.service_areas.map((a) => (
                      <Badge key={a} variant="neutral">
                        {a}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="mt-0.5 font-extrabold">None chosen</p>
                )}
              </div>
              <div>
                <p className="text-xs font-bold text-muted-foreground">Working Hours</p>
                {hours ? (
                  <ul className="mt-1 grid grid-cols-[3rem_1fr] gap-x-2 font-bold">
                    {WEEKDAYS.map((d) => (
                      <li key={d} className="contents">
                        <span className="text-muted-foreground">{DAY[d]}</span>
                        <span>{hours[d] ? `${hours[d]!.open} to ${hours[d]!.close}` : "Closed"}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-0.5 font-extrabold">Sewa service hours, every day</p>
                )}
              </div>
            </div>
          </Card>

          <Card className="mt-3 p-[15px] text-[13px]">
            <CardHeading
              sub={
                showNicPhotos
                  ? "Photos are deleted as soon as the check is decided."
                  : "The NIC and selfie photos are deleted once the check is decided, as the Privacy Policy says."
              }
            >
              Identity Check
            </CardHeading>
            {nic ? (
              <>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Badge variant={NIC[nic.status]?.variant ?? "neutral"}>{NIC[nic.status]?.label ?? nic.status}</Badge>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <Fact label="Name on NIC">{nic.full_name || "Not given"}</Fact>
                  <Fact label="NIC Ending">{nic.nic_last4 ?? "Unknown"}</Fact>
                  <Fact label="Date of Birth">{nic.date_of_birth ? formatDay(nic.date_of_birth) : "Not given"}</Fact>
                  <Fact label="Sent">{formatDay(nic.created_at)}</Fact>
                  {nic.reviewed_at ? <Fact label="Decided">{formatDay(nic.reviewed_at)}</Fact> : null}
                  {nic.documents_deleted_at ? <Fact label="Photos Deleted">{formatDay(nic.documents_deleted_at)}</Fact> : null}
                </dl>
                {nic.rejection_reason ? (
                  <p className="mt-3 rounded-lg bg-danger-bg px-3 py-2 text-danger">{nic.rejection_reason}</p>
                ) : null}
                {nicDoc || nicSelfie ? (
                  <div className="mt-4 grid grid-cols-1 gap-[9px] sm:grid-cols-2">
                    {[
                      ["NIC Photo", nicDoc],
                      ["Selfie", nicSelfie],
                    ].map(([label, src]) =>
                      src ? (
                        <a key={label} href={src} target="_blank" rel="noreferrer" className="block">
                          <span className="mb-1 block text-xs font-bold text-muted-foreground">{label}</span>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={src} alt={label ?? ""} className="aspect-[4/3] w-full rounded-lg border border-border object-cover" />
                        </a>
                      ) : null,
                    )}
                  </div>
                ) : null}
                {nic.status === "pending" ? (
                  <Link href="/admin/nic" className="mt-4 inline-flex min-h-11 items-center gap-1.5 font-extrabold underline underline-offset-2">
                    Decide in NIC Verification <Icon name="chevron_right" className="text-[16px]" />
                  </Link>
                ) : null}
              </>
            ) : (
              <Empty>No NIC sent yet.</Empty>
            )}
          </Card>

          <Card className="mt-3 p-[15px] text-[13px]">
            <CardHeading sub="Payouts go only to an account whose name matches the NIC, once checked here or in Payouts.">
              Bank Account
            </CardHeading>
            {bank ? (
              <>
                <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Fact label="Account Name">{bank.account_name}</Fact>
                  <Fact label="Account Number">{bank.account_number}</Fact>
                  <Fact label="Bank">{bank.bank_name}</Fact>
                  <Fact label="Branch">{bank.branch || "Not given"}</Fact>
                </dl>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <span className="flex flex-wrap gap-1.5">
                    {bank.verified_at ? (
                      <Badge variant="success">Checked {formatDay(bank.verified_at)}</Badge>
                    ) : (
                      <Badge variant="warning">Not Checked</Badge>
                    )}
                    {bank.hold_until && isFuture(bank.hold_until) ? (
                      <Badge variant="warning">Changed, No Payouts Until {formatDay(bank.hold_until)}</Badge>
                    ) : null}
                  </span>
                  {!bank.verified_at ? (
                    <form action={verifyPayoutAccount}>
                      <input type="hidden" name="seller_id" value={seller.id} />
                      <input type="hidden" name="return_to" value={here} />
                      <Button
                        size="sm"
                        type="submit"
                        className={rowButton}
                        confirm={{
                          level: 2,
                          title: "Mark the Account as Checked?",
                          body: `Payouts go to ${bank.bank_name}, account ${bank.account_number}, from the next run.`,
                          sureBody: nic?.full_name
                            ? `The name on the NIC is ${nic.full_name}. Check it matches ${bank.account_name}.`
                            : "There is no name from a NIC to compare with. Check the account name carefully.",
                          confirmLabel: "Mark as Checked",
                        }}
                      >
                        Mark as Checked
                      </Button>
                    </form>
                  ) : null}
                </div>
              </>
            ) : (
              <Empty>No bank account added yet.</Empty>
            )}
          </Card>

          <Card className="mt-3 flex flex-col gap-2.5 p-[15px]">
            <ActionPanel label="Edit Seller About" icon="edit_note">
              <form action={updateSellerAbout} className="flex flex-col gap-[9px]">
                {hidden}
                <Labelled label="Seller About" className="sm:w-full">
                  <Textarea name="description" defaultValue={seller.description ?? ""} maxLength={2000} rows={5} />
                </Labelled>
                <ReasonPicker reasons={USER_EDIT} required maxLength={300} label="Reason (kept in the log)" />
                <Button
                  size="sm"
                  type="submit"
                  className={rowButton}
                  confirm={{
                    title: "Save the Seller About?",
                    body: "Customers see the new text on the seller's page straight away.",
                    confirmLabel: "Save",
                  }}
                >
                  Save
                </Button>
              </form>
            </ActionPanel>

            <ActionPanel label="Plan" icon="workspace_premium" hint="Changes the commission straight away. For support cases only.">
              <form action={setSellerPlan} className="flex flex-col gap-[9px] sm:flex-row sm:items-center">
                <input type="hidden" name="seller_id" value={seller.id} />
                <input type="hidden" name="return_to" value={here} />
                <Select name="plan_key" defaultValue={seller.plan?.key ?? "starter"} aria-label="Plan" className="w-full capitalize sm:w-48">
                  {PLAN_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </Select>
                <Button
                  size="sm"
                  variant="secondary"
                  type="submit"
                  className={rowButton}
                  confirm={{
                    level: 2,
                    title: "Change This Seller's Plan?",
                    body: "Their commission changes straight away for new jobs. They are not charged for a plan set here.",
                    sureBody: "Use this for support cases only, such as fixing a plan that did not start after payment.",
                    confirmLabel: "Set Plan",
                  }}
                >
                  Set Plan
                </Button>
              </form>
            </ActionPanel>

            <ActionPanel
              label={seller.suspended ? "Restore Seller" : "Pause Seller"}
              icon={seller.suspended ? "play_circle" : "pause_circle"}
              tone={seller.suspended ? "default" : "danger"}
              hint={
                seller.suspended
                  ? "Their ads are hidden and they cannot take jobs until you restore them."
                  : "Hides their ads and stops new jobs. They are told, and can ask Support why."
              }
            >
              <form action={setSellerSuspended} className="flex flex-col gap-[9px]">
                <input type="hidden" name="seller_id" value={seller.id} />
                <input type="hidden" name="return_to" value={here} />
                <input type="hidden" name="suspend" value={seller.suspended ? "0" : "1"} />
                {!seller.suspended ? <ReasonPicker reasons={SELLER_PAUSE} maxLength={300} label="Pause reason" /> : null}
                <Button
                  size="sm"
                  variant={seller.suspended ? "secondary" : "destructive"}
                  type="submit"
                  className={rowButton}
                  confirm={
                    seller.suspended
                      ? { title: "Restore This Seller?", body: "Their ads show again and they can take new jobs.", confirmLabel: "Restore" }
                      : {
                          level: 2,
                          tone: "danger",
                          title: "Pause This Seller?",
                          body: "Their ads are hidden and they cannot take new jobs. They are told, with the reason you chose.",
                          sureBody: "Jobs already confirmed stay as they are, so check them in Bookings.",
                          confirmLabel: "Pause Seller",
                        }
                  }
                >
                  {seller.suspended ? "Restore" : "Pause"}
                </Button>
              </form>
            </ActionPanel>
          </Card>

          {strikes.length ? (
            <Card className="mt-3 p-[15px]">
              <CardHeading sub="3 in 90 days pause a seller. Remove one only if it was given in error.">Strikes</CardHeading>
              <ul className="mt-3">
                {strikes.map((k) => (
                  <li
                    key={k.id}
                    className="flex flex-col gap-2 border-b border-border py-2.5 text-[13px] last:border-b-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <span>
                      <span className="font-bold">{formatDay(k.created_at)}</span>
                      <span className="text-muted-foreground"> · {k.reason}</span>
                    </span>
                    <form action={removeStrike}>
                      <input type="hidden" name="strike_id" value={k.id} />
                      <input type="hidden" name="return_to" value={here} />
                      <Button
                        size="sm"
                        variant="outline"
                        type="submit"
                        className={rowButton}
                        confirm={{
                          title: "Remove This Strike?",
                          body: "Only if it was given in error. Their strike count goes down by one, which can lift an automatic pause.",
                          confirmLabel: "Remove Strike",
                        }}
                      >
                        Remove Strike
                      </Button>
                    </form>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </Part>
      ) : null}

      {seller ? (
        <Part id="ads" title="Ads">
          {ads.length ? (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {ads.map((a) => {
                const photo = [...(a.photos ?? [])].sort((x, y) => x.sort_order - y.sort_order)[0];
                const state = AD_STATES[adStateOf({ review_status: a.review_status ?? "draft", status: a.status, hidden_at: a.hidden_at })];
                return (
                  <li key={a.id}>
                    <Link href={`/admin/ads/${a.id}`} className="flex gap-3 rounded-xl border border-border bg-card p-2.5 hover:bg-formula">
                      {photo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={servicePhotoUrl(photo.path)} alt="" className="h-20 w-20 flex-none rounded-lg object-cover" />
                      ) : (
                        <span className="flex h-20 w-20 flex-none items-center justify-center rounded-lg bg-surface-muted">
                          <Icon name="image" className="text-[20px]" />
                        </span>
                      )}
                      <span className="min-w-0 flex-1 text-[13px]">
                        <span className="line-clamp-2 font-extrabold">{a.title}</span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {a.category?.name ?? "Other"} · {formatLKR(Number(a.price))}
                          {a.price_unit === "hour" ? " an hour" : ""}
                        </span>
                        <span className="mt-1.5 flex flex-wrap gap-1.5">
                          <Badge variant={state.variant}>{state.label}</Badge>
                          {a.status === "paused" ? <Badge variant="neutral">Hidden by Seller</Badge> : null}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty>No ads yet.</Empty>
          )}
        </Part>
      ) : null}

      {seller && workPhotos.length ? (
        <Part id="work-photos" title="Work Photos">
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {workPhotos.map((wp) => (
              <li key={wp.id} className="rounded-xl border border-border bg-card p-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={sellerPhotoUrl(wp.path)} alt="" className="aspect-square w-full rounded-lg object-cover" />
                <p className="mt-1.5 text-xs text-muted-foreground">Added {formatDay(wp.created_at)}</p>
                <form action={removeWorkPhoto} className="mt-2 flex flex-col gap-[9px]">
                  {hidden}
                  <input type="hidden" name="photo_id" value={wp.id} />
                  <ReasonPicker reasons={PHOTO_REMOVE} required maxLength={300} label="Reason (kept in the log)" />
                  <Button
                    size="sm"
                    variant="destructive"
                    type="submit"
                    className={rowButton}
                    confirm={{
                      level: 2,
                      tone: "danger",
                      title: "Remove This Work Photo?",
                      body: "It is deleted from their profile and share card. They can add other photos.",
                      sureBody: "This cannot be undone.",
                      confirmLabel: "Remove Photo",
                    }}
                  >
                    Remove Photo
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        </Part>
      ) : null}

      {tasks.length ? (
        <Part id="tasks" title="Tasks Posted">
          <ul className="flex flex-col gap-2">
            {tasks.map((tk) => (
              <li key={tk.id}>
                <Link href={`/admin/tasks/${tk.id}`} className="block rounded-xl border border-border bg-card p-2.5 text-[13px] hover:bg-formula">
                  <span className="block font-extrabold">{tk.title}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {tk.category?.name ?? "Other"} · {formatDay(tk.created_at)}
                  </span>
                  <span className="mt-1.5 block">
                    <Badge variant={TASK_STATES[tk.status].variant}>{TASK_STATES[tk.status].label}</Badge>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Part>
      ) : null}

      <Part id="bookings" title="Bookings">
        <Card className="px-[15px] py-1">
          <p className="pt-3 text-xs font-bold text-muted-foreground">As a Customer · {buyerBookingCount ?? 0} in total</p>
          {buyerBookings.length ? (
            <ul className="[&>li:last-child>*]:border-b-0">
              {buyerBookings.map((b) => (
                <li key={b.id}>
                  <RowItem
                    href={`/admin/bookings/${b.id}`}
                    icon="event"
                    title={b.service?.title ?? "Service"}
                    meta={`${bookingRef(b.id)} · ${formatDay(b.scheduled_at)} · ${b.seller?.profile?.full_name ?? "Provider"}${
                      b.total_charged ? ` · ${formatLKR(Number(b.total_charged))}` : ""
                    }`}
                    end={<Badge variant={STATUS[b.status]?.variant ?? "neutral"}>{STATUS[b.status]?.label ?? b.status}</Badge>}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No bookings as a customer.</Empty>
          )}
        </Card>
        {seller ? (
          <Card className="mt-3 px-[15px] py-1">
            <p className="pt-3 text-xs font-bold text-muted-foreground">As a Seller · {sellerBookingCount ?? 0} in total</p>
            {sellerBookings.length ? (
              <ul className="[&>li:last-child>*]:border-b-0">
                {sellerBookings.map((b) => (
                  <li key={b.id}>
                    <RowItem
                      href={`/admin/bookings/${b.id}`}
                      icon="handyman"
                      title={b.service?.title ?? "Service"}
                      meta={`${bookingRef(b.id)} · ${formatDay(b.scheduled_at)} · ${b.buyer?.full_name ?? "Customer"}${
                        b.total_charged ? ` · ${formatLKR(Number(b.total_charged))}` : ""
                      }`}
                      end={<Badge variant={STATUS[b.status]?.variant ?? "neutral"}>{STATUS[b.status]?.label ?? b.status}</Badge>}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No jobs as a seller.</Empty>
            )}
          </Card>
        ) : null}
      </Part>

      {seller ? (
        <Part id="money" title="Payouts and Reviews">
          <Card className="px-[15px] py-1">
            <p className="pt-3 text-xs font-bold text-muted-foreground">Payouts</p>
            {payouts.length ? (
              <ul className="[&>li:last-child>*]:border-b-0">
                {payouts.map((p) => (
                  <li key={p.id}>
                    <RowItem
                      icon="payments"
                      title={formatLKR(Number(p.amount))}
                      meta={[
                        formatDay(p.processed_at ?? p.created_at),
                        p.bank_reference ? `Reference ${p.bank_reference}` : null,
                        p.failure_reason,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                      end={<Badge variant={PAYOUT[p.status]?.variant ?? "neutral"}>{PAYOUT[p.status]?.label ?? p.status}</Badge>}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No payouts yet.</Empty>
            )}
          </Card>
          <Card className="mt-3 px-[15px] py-1">
            <p className="pt-3 text-xs font-bold text-muted-foreground">Latest Reviews</p>
            {reviews.length ? (
              <ul>
                {reviews.map((r) => (
                  <li key={r.id} className="border-b border-border py-3 text-[13px] last:border-b-0">
                    <p className="flex flex-wrap items-center gap-1.5 font-extrabold">
                      <Icon name="star" className="text-[15px]" />
                      {r.rating} of 5
                      <span className="font-bold text-muted-foreground">
                        · {r.reviewer?.full_name ?? "Customer"} · {formatDay(r.created_at)}
                      </span>
                      {r.hidden_at ? (
                        <Badge variant="danger">Hidden</Badge>
                      ) : r.visible_at > nowIso ? (
                        <Badge variant="neutral">Shows {formatDay(r.visible_at)}</Badge>
                      ) : null}
                    </p>
                    {r.tags?.length ? (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {r.tags.map((tag) => DICTIONARIES.en.ratings.reviewTags[tag as ReviewTag] ?? tag).join(" · ")}
                      </p>
                    ) : null}
                    {r.comment ? <p className="mt-1 break-words">{r.comment}</p> : null}
                    {r.hidden_at && r.hidden_reason ? (
                      <p className="mt-1.5 rounded-lg bg-danger-bg px-2.5 py-1.5 text-xs text-danger">Hidden: {r.hidden_reason}</p>
                    ) : null}
                    {r.reply ? (
                      <div className="mt-2 border-l-2 border-border-strong pl-2.5">
                        <p className="text-xs font-bold text-muted-foreground">
                          Reply{r.replied_at ? ` · ${formatDay(r.replied_at)}` : ""}
                        </p>
                        <p className="break-words">{r.reply}</p>
                      </div>
                    ) : null}
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      <ActionPanel label={r.hidden_at ? "Show Again" : "Hide Review"} icon={r.hidden_at ? "visibility" : "visibility_off"}>
                        <form action={setReviewHidden} className="flex flex-col gap-[9px]">
                          {hidden}
                          <input type="hidden" name="review_id" value={r.id} />
                          <input type="hidden" name="hide" value={r.hidden_at ? "0" : "1"} />
                          <ReasonPicker reasons={r.hidden_at ? [] : REVIEW_HIDE} required maxLength={300} label="Reason (kept in the log)" />
                          <Button
                            size="sm"
                            variant={r.hidden_at ? "secondary" : "destructive"}
                            type="submit"
                            className={rowButton}
                            confirm={
                              r.hidden_at
                                ? { title: "Show This Review Again?", body: "It goes back on the public pages and counts in the rating.", confirmLabel: "Show Again" }
                                : {
                                    level: 2,
                                    tone: "danger",
                                    title: "Hide This Review?",
                                    body: "It comes off every public page and stops counting in the rating and search place. The customer is not told.",
                                    confirmLabel: "Hide Review",
                                  }
                            }
                          >
                            {r.hidden_at ? "Show Again" : "Hide Review"}
                          </Button>
                        </form>
                      </ActionPanel>
                      {r.reply ? (
                        <ActionPanel label="Remove Reply" icon="delete">
                          <form action={removeReviewReply} className="flex flex-col gap-[9px]">
                            {hidden}
                            <input type="hidden" name="review_id" value={r.id} />
                            <ReasonPicker reasons={REPLY_REMOVE} required maxLength={300} label="Reason (kept in the log)" />
                            <Button
                              size="sm"
                              variant="destructive"
                              type="submit"
                              className={rowButton}
                              confirm={{
                                level: 2,
                                tone: "danger",
                                title: "Remove This Reply?",
                                body: "The provider's reply comes off the public pages. They can write a new one.",
                                confirmLabel: "Remove Reply",
                              }}
                            >
                              Remove Reply
                            </Button>
                          </form>
                        </ActionPanel>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No reviews yet.</Empty>
            )}
          </Card>
        </Part>
      ) : null}

      <Part id="customer-ratings" title="Ratings as a Customer">
        <Card className="px-[15px] py-1">
          <p className="pt-3 text-xs font-bold text-muted-foreground">
            Private. Providers rate customers after a job; the customer never sees this.
            {buyerAverage !== null ? ` Average ${buyerAverage.toFixed(1)} from ${buyerRatings.length}.` : ""}
          </p>
          {buyerRatings.length ? (
            <ul>
              {buyerRatings.map((r) => (
                <li key={r.id} className="border-b border-border py-3 text-[13px] last:border-b-0">
                  <p className="flex flex-wrap items-center gap-1.5 font-extrabold">
                    <Icon name="star" className="text-[15px]" />
                    {r.rating} of 5
                    <span className="font-bold text-muted-foreground">
                      · {r.seller?.profile?.full_name ?? "Provider"} · {formatDay(r.created_at)}
                    </span>
                  </p>
                  {r.tags?.length ? (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {BUYER_TAGS.filter((tag) => r.tags?.includes(tag))
                        .map((tag: BuyerTag) => DICTIONARIES.en.ratings.buyerTags[tag])
                        .join(" · ")}
                    </p>
                  ) : null}
                  {r.note ? <p className="mt-1 break-words">{r.note}</p> : null}
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No ratings yet.</Empty>
          )}
        </Card>
      </Part>

      <Part id="chats" title="Chats">
        <Card className="px-[15px] py-1">
          {chats.length ? (
            <ul className="[&>li:last-child>*]:border-b-0">
              {chats.map((c) => (
                <li key={c.id}>
                  <RowItem
                    icon="chat"
                    href={`/admin/chats/${c.id}?as=${c.as}`}
                    title={`With ${c.with}`}
                    meta={`${c.role} · Last on ${formatDay(c.at)}`}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No chats yet.</Empty>
          )}
        </Card>
      </Part>

      <Part id="reports" title="Reports">
        <Card className="px-[15px] py-1">
          {[
            ["About This Person", reportsAgainst],
            ["Made by This Person", reportsBy],
          ].map(([label, list]) => (
            <div key={label as string}>
              <p className="pt-3 text-xs font-bold text-muted-foreground">{label as string}</p>
              {(list as Report[]).length ? (
                <ul className="[&>li:last-child>*]:border-b-0">
                  {(list as Report[]).map((r) => (
                    <li key={r.id}>
                      <RowItem
                        icon="flag"
                        title={r.subject || r.category}
                        meta={`${r.category} · ${formatDay(r.created_at)}`}
                        end={<Badge variant={r.status === "open" ? "warning" : "neutral"} className="capitalize">{r.status}</Badge>}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty>None.</Empty>
              )}
            </div>
          ))}
        </Card>
      </Part>

      <Part id="devices" title="Devices">
        <Card className="px-[15px] py-1">
          {devices.length ? (
            <ul className="[&>li:last-child>*]:border-b-0">
              {devices.map((d) => (
                <li key={d.label + d.first_seen_at}>
                  <RowItem
                    icon="devices"
                    title={d.label}
                    meta={[
                      [d.city, d.country].filter(Boolean).join(", ") || "Place unknown",
                      `Last used ${formatDay(d.last_seen_at)}`,
                      `First seen ${formatDay(d.first_seen_at)}`,
                    ].join(" · ")}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No devices recorded yet.</Empty>
          )}
        </Card>
      </Part>

      <Part id="log" title="Console Log">
        <Card className="px-[15px] py-1">
          {log.length ? (
            <ul>
              {log.map((l) => (
                <li key={l.id} className="border-b border-border py-3 text-[13px] last:border-b-0">
                  <p className="font-extrabold">{ACTION[l.action] ?? l.action.replace(/_/g, " ")}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {formatDay(l.created_at)} · {(l.admin_id && nameOf.get(l.admin_id)) || "Sewa"}
                  </p>
                  {l.note ? <p className="mt-1 break-words">{l.note}</p> : null}
                </li>
              ))}
            </ul>
          ) : (
            <Empty>The console has not changed this account.</Empty>
          )}
        </Card>
      </Part>

      <Part id="danger" title="Danger Zone">
        {!canBan ? (
          <p className="text-[13px] text-muted-foreground">
            {isSelf ? "This is your account." : "Admin accounts cannot be banned here."}
          </p>
        ) : u.banned_at ? (
          <Card className="p-[15px]">
            <CardHeading sub="They can sign in again. A seller pause that came with the ban is lifted too.">Lift Ban</CardHeading>
            <form action={unbanUser} className="mt-4">
              {hidden}
              <Button
                size="sm"
                variant="secondary"
                type="submit"
                className={rowButton}
                confirm={{
                  level: 2,
                  title: "Lift the Ban?",
                  body: "They can sign in again, and a seller pause that came with the ban is lifted.",
                  sureBody: "A blocked NIC stays blocked. Check the reason for the ban before you lift it.",
                  confirmLabel: "Lift Ban",
                }}
              >
                Lift Ban
              </Button>
            </form>
          </Card>
        ) : (
          <Card className="border-danger/40 p-[15px]">
            <details className="group">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
                <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-danger-bg text-danger">
                  <Icon name="block" className="text-[17px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-extrabold">Ban This Account</span>
                  <span className="block text-xs text-muted-foreground">
                    Signs them out everywhere and blocks sign-in. A seller&apos;s ads are hidden.
                  </span>
                </span>
                <Icon name="expand_more" className="flex-none text-[20px] transition-transform group-open:rotate-180" />
              </summary>
              <form action={banUser} className="mt-4 flex flex-col gap-2.5 border-t border-border pt-4">
                {hidden}
                <ReasonPicker reasons={BAN} required maxLength={300} label="Ban reason" placeholder="Or type a reason (kept in the log)" />
                <label className="flex min-h-11 items-center gap-2.5 text-[13px] font-bold">
                  <input type="checkbox" name="show_reason" value="1" className="h-[18px] w-[18px] flex-none accent-current" />
                  Show the reason to the person on their Suspended screen
                </label>
                {nic ? (
                  <label className="flex min-h-11 items-center gap-2.5 text-[13px] font-bold">
                    <input type="checkbox" name="block_nic" value="1" className="h-[18px] w-[18px] flex-none accent-current" />
                    Also block their NIC, so it cannot be used on Sewa again
                  </label>
                ) : null}
                <Button
                  size="sm"
                  variant="destructive"
                  type="submit"
                  className={rowButton}
                  confirm={{
                    level: 3,
                    word: "BAN",
                    tone: "danger",
                    title: `Ban ${u.full_name || "This Account"}?`,
                    body: "They are signed out everywhere and cannot sign in. A seller's ads are hidden. If you ticked it, their NIC is blocked for good.",
                    sureBody: "Bookings in progress are not cancelled by a ban. Check them in Bookings.",
                    confirmLabel: "Ban Account",
                  }}
                >
                  Ban Account
                </Button>
              </form>
            </details>
          </Card>
        )}
      </Part>
    </div>
  );
}
