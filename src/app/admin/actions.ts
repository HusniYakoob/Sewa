"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, audit, isUuid, round2 } from "@/lib/server/guards";
import type { ConsoleArea } from "@/lib/console-roles";
import { moneyView } from "@/lib/server/money";
import { notify, sellerUserId } from "@/lib/server/notify";
import type { SettingKey } from "@/lib/supabase/types";
import { compareVersions, isVersion } from "@/lib/versions";
import { APP_VERSIONS_TAG } from "@/lib/server/app-versions";

/**
 * Admin console actions. Every one:
 *   1. checks the caller is an admin (requireAdmin),
 *   2. validates its input,
 *   3. only moves a row from the state it expects (so double clicks and
 *      two admins at once cannot apply something twice),
 *   4. writes an audit log line.
 * Actions that move money or ban people need the admin to type a word.
 */

type Ctx = NonNullable<Awaited<ReturnType<typeof requireAdmin>>>;

async function ctxOrBack(area: ConsoleArea): Promise<Ctx> {
  const ctx = await requireAdmin(area);
  if (!ctx) redirect("/home");
  return ctx;
}

function str(formData: FormData, key: string, max = 500): string {
  return String(formData.get(key) ?? "").trim().slice(0, max);
}

function back(path: string, msg?: string): never {
  redirect(msg ? `${path}?msg=${encodeURIComponent(msg)}` : path);
}

/** Where a person-level action returns: their page in the console, or the list. */
function personPage(formData: FormData, fallback: string): string {
  const to = str(formData, "return_to", 60);
  return /^\/admin\/users\/[0-9a-f-]{36}$/i.test(to) ? to : fallback;
}

function confirmed(formData: FormData, word: string): boolean {
  return str(formData, "confirm", 20).toUpperCase() === word;
}

// ---------------------------------------------------------------------------
// Payouts
// ---------------------------------------------------------------------------

/** Create a payout run for every seller who can be paid now. */
export async function createPayoutRun(formData: FormData) {
  const ctx = await ctxOrBack("payouts");
  if (!confirmed(formData, "RUN")) back("/admin/payouts", "Type RUN to create the payout run.");
  const { data, error } = await ctx.admin.rpc("create_payout_run", { p_admin: ctx.adminId });
  if (error) back("/admin/payouts", "The payout run could not be created.");
  if (!data) back("/admin/payouts", "Nobody is due a payout right now.");
  await audit(ctx.admin, ctx.adminId, "created_payout_run", "payout_run", data as string);
  revalidatePath("/admin/payouts");
  back(`/admin/payouts/${data}`);
}

/** After the bank file is processed: every payout in the run is paid. */
export async function markRunPaid(formData: FormData) {
  const ctx = await ctxOrBack("payouts");
  const runId = str(formData, "run_id", 40);
  const reference = str(formData, "bank_reference", 100);
  if (!isUuid(runId)) back("/admin/payouts");
  if (!reference) back(`/admin/payouts/${runId}`, "Enter the bank reference first.");
  if (!confirmed(formData, "PAID")) back(`/admin/payouts/${runId}`, "Type PAID to confirm.");
  const now = new Date().toISOString();
  const { data: run } = await ctx.admin
    .from("payout_runs")
    .update({ status: "paid", bank_reference: reference, paid_at: now, paid_by: ctx.adminId })
    .eq("id", runId)
    .eq("status", "open")
    .select("id");
  if (!run?.length) back(`/admin/payouts/${runId}`, "This run is not open.");
  const { data: paidRows } = await ctx.admin
    .from("payouts")
    .update({ status: "completed", processed_at: now, bank_reference: reference })
    .eq("run_id", runId)
    .in("status", ["approved", "processing"])
    .select("id, seller_id, amount");
  for (const p of (paidRows ?? []) as { id: string; seller_id: string; amount: number }[]) {
    await notify(await sellerUserId(p.seller_id), "payout_paid", {
      data: { amount: Number(p.amount), reference },
      link: `/earnings/payouts/${p.id}`,
    });
  }
  await audit(ctx.admin, ctx.adminId, "paid_payout_run", "payout_run", runId, { note: reference });
  revalidatePath("/admin/payouts");
  back(`/admin/payouts/${runId}`, "Run marked paid.");
}

/** One transfer in a run bounced: mark it failed; the balance returns to the seller. */
export async function markPayoutFailed(formData: FormData) {
  const ctx = await ctxOrBack("payouts");
  const id = str(formData, "payout_id", 40);
  const runId = str(formData, "run_id", 40);
  const reason = str(formData, "reason", 200) || "Bank transfer failed";
  if (!isUuid(id)) back("/admin/payouts");
  const { data: failed } = await ctx.admin
    .from("payouts")
    .update({ status: "failed", failure_reason: reason })
    .eq("id", id)
    .in("status", ["approved", "processing", "completed"])
    .select("seller_id, amount")
    .maybeSingle();
  // Tell the seller by email and text, so they can fix their bank details.
  if (failed) {
    await notify(await sellerUserId(failed.seller_id as string), "payout_failed", {
      data: { amount: Number(failed.amount), reason },
      link: "/earnings/bank",
    });
  }
  await audit(ctx.admin, ctx.adminId, "failed_payout", "payout", id, { note: reason });
  revalidatePath("/admin/payouts");
  back(isUuid(runId) ? `/admin/payouts/${runId}` : "/admin/payouts", "Payout marked failed.");
}

/** The bank account name matches the NIC name: payouts may go to it. */
export async function verifyPayoutAccount(formData: FormData) {
  const ctx = await ctxOrBack("payouts");
  const page = personPage(formData, "/admin/payouts");
  const sellerId = str(formData, "seller_id", 40);
  if (!isUuid(sellerId)) back(page);
  await ctx.admin
    .from("seller_payout_accounts")
    .update({ verified_at: new Date().toISOString(), verified_by: ctx.adminId })
    .eq("seller_id", sellerId);
  await audit(ctx.admin, ctx.adminId, "verified_payout_account", "seller_profile", sellerId);
  revalidatePath("/admin/payouts");
  revalidatePath(page);
  back(page, "Account checked.");
}

// ---------------------------------------------------------------------------
// Refunds and disputes
// ---------------------------------------------------------------------------

/** A refund has been sent back through PayHere. */
export async function markRefundSent(formData: FormData) {
  const ctx = await ctxOrBack("refunds");
  const id = str(formData, "refund_id", 40);
  const reference = str(formData, "reference", 100);
  if (!isUuid(id)) back("/admin/refunds");
  if (!reference) back("/admin/refunds", "Enter the PayHere refund reference.");
  const now = new Date().toISOString();
  const { data: rows } = await ctx.admin
    .from("refunds")
    .update({
      status: "completed",
      processed_at: now,
      sent_at: now,
      sent_by: ctx.adminId,
      sent_reference: reference,
      payhere_refund_id: reference,
    })
    .eq("id", id)
    .in("status", ["approved", "processing"])
    .select("id, payment_id, amount, credit_amount, booking_id, requester_id");
  const refund = rows?.[0] as
    | { id: string; payment_id: string; amount: number; credit_amount: number; booking_id: string; requester_id: string }
    | undefined;
  if (refund) {
    // Only the card part goes through PayHere; any credit part is already back.
    await notify(refund.requester_id, "refund_sent", {
      bookingId: refund.booking_id,
      data: { amount: round2(Number(refund.amount) - Number(refund.credit_amount ?? 0)) },
      link: `/refunds/${refund.id}`,
    });
    const { data: pay } = await ctx.admin
      .from("payments")
      .select("amount")
      .eq("id", refund.payment_id)
      .maybeSingle();
    const full = Number(refund.amount) >= Number(pay?.amount ?? 0);
    await ctx.admin
      .from("payments")
      .update({ status: full ? "refunded" : "partially_refunded", escrow_status: "refunded" })
      .eq("id", refund.payment_id);
  }
  await audit(ctx.admin, ctx.adminId, "sent_refund", "refund", id, { note: reference });
  revalidatePath("/admin/refunds");
  revalidatePath("/admin");
  back("/admin/refunds", "Refund marked sent.");
}

/**
 * Decide a dispute. "Refund" approves a refund of the amount entered (full by
 * default) and takes the seller's earning back in proportion; "Reject" closes
 * it and the seller's payment is released as normal.
 */
/**
 * Put a disputed booking back to what it was before the dispute: completed
 * for a finished job, cancelled for a Customer Not Available fee.
 */
async function endDispute(admin: Ctx["admin"], bookingId: string) {
  const { data } = await admin
    .from("bookings")
    .select("status_before_dispute")
    .eq("id", bookingId)
    .maybeSingle();
  const before = (data as { status_before_dispute: string | null } | null)?.status_before_dispute;
  await admin
    .from("bookings")
    .update({ status: before === "cancelled" ? "cancelled" : "completed" })
    .eq("id", bookingId)
    .eq("status", "disputed");
}

export async function decideDispute(formData: FormData) {
  const ctx = await ctxOrBack("disputes");
  const id = str(formData, "refund_id", 40);
  const decision = str(formData, "decision", 10);
  const note = str(formData, "note", 500);
  if (!isUuid(id)) back("/admin/refunds");

  const { data: rRow } = await ctx.admin
    .from("refunds")
    .select("id, amount, payment_id, booking_id, status, requester_id")
    .eq("id", id)
    .maybeSingle();
  const refund = rRow as {
    amount: number;
    payment_id: string;
    booking_id: string;
    status: string;
    requester_id: string;
  } | null;
  if (!refund || refund.status !== "pending") back("/admin/refunds", "This dispute is already decided.");

  const now = new Date().toISOString();
  if (decision === "reject") {
    await ctx.admin
      .from("refunds")
      .update({ status: "rejected", approved_by: ctx.adminId, approved_at: now, approval_notes: note || null })
      .eq("id", id)
      .eq("status", "pending");
    await endDispute(ctx.admin, refund.booking_id);
    const { data: bkRow } = await ctx.admin.from("bookings").select("seller_id").eq("id", refund.booking_id).maybeSingle();
    await notify(refund.requester_id, "dispute_closed", { bookingId: refund.booking_id });
    await notify(await sellerUserId(bkRow?.seller_id), "dispute_closed_seller", { bookingId: refund.booking_id });
    await audit(ctx.admin, ctx.adminId, "rejected_dispute", "refund", id, { note });
    revalidatePath("/admin/refunds");
    back("/admin/refunds", "Dispute closed without a refund.");
  }

  const requested = Number(str(formData, "amount", 20) || refund.amount);
  const amount = round2(Math.min(Math.max(requested, 0), Number(refund.amount)));
  if (!(amount > 0)) back("/admin/refunds", "Enter a refund amount.");

  const { data: bk } = await ctx.admin
    .from("bookings")
    .select("seller_id, total_charged, seller_net, final_seller_net, unused_refund")
    .eq("id", refund.booking_id)
    .maybeSingle();
  const booking = bk as {
    seller_id: string;
    total_charged: number;
    seller_net: number;
    final_seller_net: number | null;
    unused_refund: number | null;
  } | null;
  // What the customer paid in all and what the seller earned, with more time
  // and extras paid on the day and unused hours returned (0022).
  const { data: chargeRows } = await ctx.admin
    .from("booking_charges")
    .select("total, seller_net")
    .eq("booking_id", refund.booking_id)
    .eq("status", "paid");
  const paidCharges = (chargeRows ?? []) as { total: number; seller_net: number }[];
  const paidTotal = booking
    ? Number(booking.total_charged) +
      paidCharges.reduce((n, c) => n + Number(c.total), 0) -
      Number(booking.unused_refund ?? 0)
    : 0;
  const sellerEarned = booking
    ? booking.final_seller_net !== null
      ? Number(booking.final_seller_net)
      : Number(booking.seller_net) + paidCharges.reduce((n, c) => n + Number(c.seller_net), 0)
    : 0;

  await ctx.admin
    .from("refunds")
    .update({ status: "approved", amount, approved_by: ctx.adminId, approved_at: now, approval_notes: note || null })
    .eq("id", id)
    .eq("status", "pending");

  // Take back the seller's share in proportion to the refund.
  if (booking) {
    const { data: earning } = await ctx.admin
      .from("wallet_entries")
      .select("id")
      .eq("booking_id", refund.booking_id)
      .eq("type", "earning")
      .maybeSingle();
    if (earning) {
      const share = paidTotal > 0 ? round2(Math.min(sellerEarned, sellerEarned * (amount / paidTotal))) : 0;
      if (share > 0) {
        await ctx.admin.from("wallet_entries").insert({
          seller_id: booking.seller_id,
          booking_id: refund.booking_id,
          type: "refund_clawback",
          amount: share,
          status: "available",
          available_at: now,
          note: "Refund after a dispute",
        });
      }
    }
  }
  await endDispute(ctx.admin, refund.booking_id);
  await notify(refund.requester_id, "dispute_refunded", { bookingId: refund.booking_id, data: { amount } });
  await notify(await sellerUserId(booking?.seller_id), "dispute_refunded_seller", {
    bookingId: refund.booking_id,
    data: { amount },
  });
  await audit(ctx.admin, ctx.adminId, "approved_dispute", "refund", id, { changes: { amount }, note });
  revalidatePath("/admin/refunds");
  back("/admin/refunds", "Refund approved. Send it in PayHere, then mark it sent.");
}

// ---------------------------------------------------------------------------
// Money
// ---------------------------------------------------------------------------

/** Record profit moved from the Half Motion account to the owner. */
/** Run the nightly money check now, for example after fixing something it found. */
export async function runMoneyCheckNow() {
  const ctx = await ctxOrBack("money");
  const { data, error } = await ctx.admin.rpc("run_money_check");
  if (error) back("/admin/money", "The money check could not run. Please try again.");
  const found = Array.isArray(data) ? data.length : 0;
  await audit(ctx.admin, ctx.adminId, "ran_money_check", "money_check", null, { note: `${found} problem types` });
  revalidatePath("/admin/money");
  back("/admin/money", found ? "Money check found problems. See the list below." : "Money check found nothing wrong.");
}

export async function recordProfitTransfer(formData: FormData) {
  const ctx = await ctxOrBack("money");
  const amount = round2(Number(str(formData, "amount", 20)));
  const reference = str(formData, "bank_reference", 100);
  const note = str(formData, "note", 200);
  if (!(amount > 0)) back("/admin/money", "Enter an amount.");
  if (!confirmed(formData, "MOVE")) back("/admin/money", "Type MOVE to confirm.");
  const view = await moneyView(ctx.admin);
  if (amount > view.profitReady) {
    back("/admin/money", "That is more than the profit ready to move.");
  }
  const { data } = await ctx.admin
    .from("profit_transfers")
    .insert({ amount, bank_reference: reference || null, note: note || null, created_by: ctx.adminId })
    .select("id")
    .single();
  await audit(ctx.admin, ctx.adminId, "recorded_profit_transfer", "profit_transfer", data?.id ?? null, {
    changes: { amount },
    note: reference,
  });
  revalidatePath("/admin/money");
  back("/admin/money", "Transfer recorded.");
}

// ---------------------------------------------------------------------------
// NIC
// ---------------------------------------------------------------------------

async function deleteNicPhotos(ctx: Ctx, userId: string) {
  const { data } = await ctx.admin
    .from("nic_verifications")
    .select("document_url, selfie_url")
    .eq("user_id", userId)
    .maybeSingle();
  const paths = [data?.document_url, data?.selfie_url].filter(Boolean) as string[];
  if (paths.length) await ctx.admin.storage.from("nic-documents").remove(paths);
  await ctx.admin
    .from("nic_verifications")
    .update({ document_url: null, selfie_url: null, documents_deleted_at: new Date().toISOString() })
    .eq("user_id", userId);
}

/** Approve a NIC: the seller is verified and the photos are deleted. */
export async function approveNic(formData: FormData) {
  const ctx = await ctxOrBack("nic");
  const userId = str(formData, "user_id", 40);
  if (!isUuid(userId)) back("/admin/nic");
  const now = new Date().toISOString();
  const { data: rows } = await ctx.admin
    .from("nic_verifications")
    .update({ status: "approved", reviewed_by: ctx.adminId, reviewed_at: now, rejection_reason: null })
    .eq("user_id", userId)
    .eq("status", "pending")
    .select("user_id");
  if (!rows?.length) back("/admin/nic", "This submission was already reviewed.");
  const { data: sp } = await ctx.admin
    .from("seller_profiles")
    .update({ nic_verified: true, nic_verified_at: now })
    .eq("user_id", userId)
    .select("id");
  if (sp?.[0]) await ctx.admin.rpc("refresh_seller_rank", { p_seller: sp[0].id });
  await deleteNicPhotos(ctx, userId);
  await notify(userId, "nic_approved", { link: "/services" });
  await audit(ctx.admin, ctx.adminId, "approved_nic", "profile", userId);
  revalidatePath("/admin/nic");
  back("/admin/nic", "Approved. The photos have been deleted.");
}

/** Reject a NIC with a reason; the photos are deleted and the seller may resubmit. */
export async function rejectNic(formData: FormData) {
  const ctx = await ctxOrBack("nic");
  const userId = str(formData, "user_id", 40);
  const reason = str(formData, "reason", 300) || "The photos could not be verified.";
  if (!isUuid(userId)) back("/admin/nic");
  const { data: rows } = await ctx.admin
    .from("nic_verifications")
    .update({
      status: "rejected",
      reviewed_by: ctx.adminId,
      reviewed_at: new Date().toISOString(),
      rejection_reason: reason,
    })
    .eq("user_id", userId)
    .eq("status", "pending")
    .select("user_id");
  if (!rows?.length) back("/admin/nic", "This submission was already reviewed.");
  await ctx.admin.from("seller_profiles").update({ nic_verified: false }).eq("user_id", userId);
  await deleteNicPhotos(ctx, userId);
  await notify(userId, "nic_rejected", { data: { reason }, link: "/verify-nic" });
  await audit(ctx.admin, ctx.adminId, "rejected_nic", "profile", userId, { note: reason });
  revalidatePath("/admin/nic");
  back("/admin/nic", "Rejected. The photos have been deleted.");
}

// ---------------------------------------------------------------------------
// Sellers
// ---------------------------------------------------------------------------

/** Set a seller's plan directly (support overrides). */
export async function setSellerPlan(formData: FormData) {
  const ctx = await ctxOrBack("plans");
  const page = personPage(formData, "/admin/sellers");
  const sellerId = str(formData, "seller_id", 40);
  const planKey = str(formData, "plan_key", 20);
  if (!isUuid(sellerId)) back(page);
  const { data: plan } = await ctx.admin
    .from("plans")
    .select("id, commission_rate")
    .eq("key", planKey)
    .maybeSingle();
  if (!plan) back(page);
  await ctx.admin
    .from("seller_profiles")
    .update({ plan_id: plan.id, commission_rate: plan.commission_rate, is_pro: planKey !== "starter" })
    .eq("id", sellerId);
  await audit(ctx.admin, ctx.adminId, "set_plan", "seller_profile", sellerId, { changes: { plan: planKey } });
  revalidatePath(page);
  revalidatePath("/admin/sellers");
  back(page, "Plan updated.");
}

/** Pause or restore a seller. Paused sellers' ads are hidden and they cannot accept jobs. */
export async function setSellerSuspended(formData: FormData) {
  const ctx = await ctxOrBack("enforce");
  const page = personPage(formData, "/admin/sellers");
  const sellerId = str(formData, "seller_id", 40);
  const suspend = str(formData, "suspend", 5) === "1";
  const reason = str(formData, "reason", 300);
  if (!isUuid(sellerId)) back(page);
  await ctx.admin
    .from("seller_profiles")
    .update({ suspended: suspend, suspended_reason: suspend ? reason || "Paused by Sewa" : null })
    .eq("id", sellerId);
  if (suspend) {
    await notify(await sellerUserId(sellerId), "seller_paused", { data: { reason }, link: "/help" });
  }
  await audit(ctx.admin, ctx.adminId, suspend ? "suspended_seller" : "restored_seller", "seller_profile", sellerId, {
    note: reason,
  });
  revalidatePath(page);
  revalidatePath("/admin/sellers");
  back(page, suspend ? "Seller paused." : "Seller restored.");
}

/** Remove a strike given in error. */
export async function removeStrike(formData: FormData) {
  const ctx = await ctxOrBack("enforce");
  const page = personPage(formData, "/admin/sellers");
  const strikeId = str(formData, "strike_id", 40);
  const note = str(formData, "note", 300) || "Removed by admin";
  if (!isUuid(strikeId)) back(page);
  const { data } = await ctx.admin
    .from("seller_strikes")
    .update({ removed_at: new Date().toISOString(), removed_by: ctx.adminId, removed_note: note })
    .eq("id", strikeId)
    .is("removed_at", null)
    .select("seller_id");
  if (data?.[0]) await ctx.admin.rpc("recount_seller_strikes", { p_seller: data[0].seller_id });
  await audit(ctx.admin, ctx.adminId, "removed_strike", "seller_strike", strikeId, { note });
  revalidatePath(page);
  revalidatePath("/admin/sellers");
  back(page, "Strike removed.");
}

/**
 * Block a person's NIC for good, so it cannot be used to sign up or verify
 * again, and pause their seller account and ads. False when no NIC is on record.
 */
async function blockNic(
  ctx: Ctx,
  userId: string,
  reason: string,
): Promise<boolean> {
  const { data: nic } = await ctx.admin
    .from("nic_verifications")
    .select("nic_hash")
    .eq("user_id", userId)
    .maybeSingle();
  if (!nic?.nic_hash) return false;
  await ctx.admin
    .from("banned_nics")
    .upsert({ nic_hash: nic.nic_hash, reason, banned_by: ctx.adminId }, { onConflict: "nic_hash" });
  const { data: sellers } = await ctx.admin
    .from("seller_profiles")
    .update({ suspended: true, suspended_reason: "Banned" })
    .eq("user_id", userId)
    .select("id");
  const ids = (sellers ?? []).map((r: { id: string }) => r.id);
  if (ids.length) await ctx.admin.from("services").update({ status: "paused" }).in("seller_id", ids);
  await audit(ctx.admin, ctx.adminId, "banned_nic", "profile", userId, { note: reason });
  return true;
}

// ---------------------------------------------------------------------------
// Switches, prices, boosts, companies
// ---------------------------------------------------------------------------

const SETTING_KEYS: SettingKey[] = [
  "signups",
  "bookings",
  "payments",
  "boosts",
  "pro_plans",
  "corporate",
  "maintenance",
  "sms_alerts",
];

export async function setSwitch(formData: FormData) {
  const ctx = await ctxOrBack("setup");
  const key = str(formData, "key", 20) as SettingKey;
  const enabled = str(formData, "enabled", 5) === "1";
  if (!SETTING_KEYS.includes(key)) back("/admin/settings");
  if (key === "maintenance" && enabled && !confirmed(formData, "PAUSE")) {
    back("/admin/settings", "Type PAUSE to turn on maintenance.");
  }
  await ctx.admin
    .from("app_settings")
    .upsert({ key, enabled, updated_at: new Date().toISOString(), updated_by: ctx.adminId }, { onConflict: "key" });
  await audit(ctx.admin, ctx.adminId, `switch_${key}_${enabled ? "on" : "off"}`, "app_setting", null);
  revalidatePath("/", "layout");
  back("/admin/settings", "Saved.");
}

/** Latest and Minimum for one phone app (migration 0048, docs/PHONE_APPS.md). */
export async function saveAppVersion(formData: FormData) {
  const ctx = await ctxOrBack("setup");
  const platform = str(formData, "platform", 10);
  const latest = str(formData, "latest", 24);
  const minimum = str(formData, "minimum", 24);
  const storeUrl = str(formData, "store_url", 300);
  if (platform !== "android" && platform !== "ios") back("/admin/settings");
  if (!isVersion(latest) || !isVersion(minimum)) {
    back("/admin/settings", "Versions are numbers with dots, such as 1.0.2.");
  }
  if (compareVersions(minimum, latest) > 0) back("/admin/settings", "Minimum cannot be newer than Latest.");
  const host = platform === "android" ? "https://play.google.com/" : "https://apps.apple.com/";
  if (storeUrl && !storeUrl.startsWith(host)) {
    back("/admin/settings", `The store link must start with ${host}`);
  }
  const { error } = await ctx.admin
    .from("app_versions")
    .update({ latest, minimum, store_url: storeUrl || null, updated_at: new Date().toISOString(), updated_by: ctx.adminId })
    .eq("platform", platform);
  if (error) back("/admin/settings", "Could not save. Check the versions and try again.");
  await audit(ctx.admin, ctx.adminId, "saved_app_version", "app_version", null, {
    changes: { platform, latest, minimum, storeUrl: storeUrl || null },
  });
  revalidateTag(APP_VERSIONS_TAG, "max");
  revalidatePath("/admin/settings");
  back("/admin/settings", "Saved.");
}

export async function savePriceGuide(formData: FormData) {
  const ctx = await ctxOrBack("setup");
  const categoryId = str(formData, "category_id", 40);
  const subRaw = str(formData, "subcategory_id", 40);
  const subcategoryId = isUuid(subRaw) ? subRaw : null;
  const low = round2(Number(str(formData, "low", 20)));
  const high = round2(Number(str(formData, "high", 20)));
  if (!isUuid(categoryId)) back("/admin/prices");
  if (!(low > 0) || !(high > low)) back("/admin/prices", "High must be more than Low, and both above zero.");

  let q = ctx.admin.from("price_guides").select("id").eq("category_id", categoryId);
  q = subcategoryId ? q.eq("subcategory_id", subcategoryId) : q.is("subcategory_id", null);
  const { data: existing } = await q.maybeSingle();
  const row = { category_id: categoryId, subcategory_id: subcategoryId, low, high, updated_by: ctx.adminId, updated_at: new Date().toISOString() };
  if (existing) await ctx.admin.from("price_guides").update(row).eq("id", existing.id);
  else await ctx.admin.from("price_guides").insert(row);
  await audit(ctx.admin, ctx.adminId, "saved_price_guide", "category", categoryId, { changes: { low, high, subcategoryId } });
  revalidatePath("/admin/prices");
  back("/admin/prices", "Saved.");
}

export async function saveBoostOption(formData: FormData) {
  const ctx = await ctxOrBack("plans");
  const id = str(formData, "id", 40);
  const days = Math.round(Number(str(formData, "days", 5)));
  const price = round2(Number(str(formData, "price_lkr", 20)));
  const active = str(formData, "active", 5) === "1";
  if (!(days >= 1 && days <= 60) || !(price > 0)) back("/admin/boosts", "Enter 1 to 60 days and a price.");
  if (isUuid(id)) {
    await ctx.admin.from("boost_options").update({ days, price_lkr: price, active }).eq("id", id);
  } else {
    await ctx.admin.from("boost_options").insert({ days, price_lkr: price, active, sort_order: days });
  }
  await audit(ctx.admin, ctx.adminId, "saved_boost_option", "boost_option", isUuid(id) ? id : null, {
    changes: { days, price, active },
  });
  revalidatePath("/admin/boosts");
  back("/admin/boosts", "Saved.");
}

export async function decideCompany(formData: FormData) {
  const ctx = await ctxOrBack("companies");
  const id = str(formData, "company_id", 40);
  const decision = str(formData, "decision", 10);
  const reason = str(formData, "reason", 300);
  if (!isUuid(id)) back("/admin/companies");
  const status =
    decision === "approve" ? "approved" : decision === "suspend" ? "suspended" : "rejected";
  await ctx.admin
    .from("companies")
    .update({
      status,
      rejection_reason: status === "approved" ? null : reason || null,
      reviewed_by: ctx.adminId,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", id);
  const { data: co } = await ctx.admin.from("companies").select("name, created_by").eq("id", id).maybeSingle();
  if (co && status !== "suspended") {
    await notify(co.created_by, status === "approved" ? "company_approved" : "company_rejected", {
      data: { company: co.name, reason },
      link: "/company",
    });
  }
  await audit(ctx.admin, ctx.adminId, `company_${status}`, "company", id, { note: reason });
  revalidatePath("/admin/companies");
  back("/admin/companies", "Saved.");
}

// ---------------------------------------------------------------------------
// Users: ban and lift bans (any account except admins and yourself)
// ---------------------------------------------------------------------------

/** The seller pause reason a ban sets, so lifting the ban lifts only that pause. */
const BAN_PAUSE_REASON = "Account banned";

/** Supabase Auth's longest practical ban (100 years); "none" lifts it. */
const BAN_FOREVER = "876000h";

/**
 * Ban an account: Supabase Auth refuses its sign-in and token refresh, its
 * sessions end, the profile is flagged (the app shows /banned), and a
 * seller's account is paused so their ads disappear.
 */
export async function banUser(formData: FormData) {
  const ctx = await ctxOrBack("enforce");
  const page = personPage(formData, "/admin/users");
  const userId = str(formData, "user_id", 40);
  const reason = str(formData, "reason", 300);
  const showReason = str(formData, "show_reason", 5) === "1";
  const alsoNic = str(formData, "block_nic", 5) === "1";
  if (!isUuid(userId)) back(page);
  if (!reason) back(page, "Enter a reason for the ban.");
  if (!confirmed(formData, "BAN")) back(page, "Type BAN to confirm.");
  if (userId === ctx.adminId) back(page, "You cannot ban your own account.");
  const { data: target } = await ctx.admin.from("profiles").select("role").eq("id", userId).maybeSingle();
  if (!target) back(page, "Account not found.");
  if (target.role === "admin") back(page, "Admin accounts cannot be banned here.");

  const { error: authError } = await ctx.admin.auth.admin.updateUserById(userId, { ban_duration: BAN_FOREVER });
  if (authError) back(page, "Supabase Auth did not accept the ban. Nothing was changed.");
  const { error: flagError } = await ctx.admin
    .from("profiles")
    .update({ banned_at: new Date().toISOString(), banned_reason: reason, banned_reason_public: showReason })
    .eq("id", userId);
  await ctx.admin.rpc("end_user_sessions", { p_user: userId });
  await ctx.admin
    .from("seller_profiles")
    .update({ suspended: true, suspended_reason: BAN_PAUSE_REASON })
    .eq("user_id", userId)
    .eq("suspended", false);
  await audit(ctx.admin, ctx.adminId, "banned_user", "profile", userId, {
    note: reason,
    changes: { show_reason: showReason, block_nic: alsoNic },
  });
  const nicBlocked = alsoNic ? await blockNic(ctx, userId, reason) : false;
  revalidatePath(page);
  revalidatePath("/admin/users");
  back(
    page,
    flagError
      ? "Sign-in is blocked, but the profile flag was not saved. Please try again."
      : alsoNic && !nicBlocked
        ? "Account banned and signed out. There was no NIC on record to block."
        : alsoNic
          ? "Account banned, signed out and NIC blocked."
          : "Account banned and signed out.",
  );
}

/** Lift a ban: sign-in works again, and a pause the ban set is lifted. */
export async function unbanUser(formData: FormData) {
  const ctx = await ctxOrBack("enforce");
  const page = personPage(formData, "/admin/users");
  const userId = str(formData, "user_id", 40);
  if (!isUuid(userId)) back(page);
  const { error: authError } = await ctx.admin.auth.admin.updateUserById(userId, { ban_duration: "none" });
  if (authError) back(page, "Supabase Auth did not lift the ban. Nothing was changed.");
  await ctx.admin
    .from("profiles")
    .update({ banned_at: null, banned_reason: null, banned_reason_public: false })
    .eq("id", userId);
  await ctx.admin
    .from("seller_profiles")
    .update({ suspended: false, suspended_reason: null })
    .eq("user_id", userId)
    .eq("suspended_reason", BAN_PAUSE_REASON);
  await audit(ctx.admin, ctx.adminId, "unbanned_user", "profile", userId);
  revalidatePath(page);
  revalidatePath("/admin/users");
  back(page, "Ban lifted.");
}

/** Invite Friends rules: on or off, the two amounts, the smallest first job, the yearly cap and the window. */
export async function saveReferralRules(formData: FormData) {
  const ctx = await ctxOrBack("invites");
  const page = "/admin/invites";
  const num = (k: string) => Number(str(formData, k, 12));
  const rules = {
    enabled: str(formData, "enabled", 2) === "1",
    referrer_amount: round2(num("referrer_amount")),
    friend_amount: round2(num("friend_amount")),
    min_cash: round2(num("min_cash")),
    yearly_cap: Math.round(num("yearly_cap")),
    window_days: Math.round(num("window_days")),
  };
  const okMoney = (n: number) => Number.isFinite(n) && n >= 0 && n <= 20000;
  if (
    !okMoney(rules.referrer_amount) ||
    !okMoney(rules.friend_amount) ||
    !(rules.min_cash >= 0 && rules.min_cash <= 200000) ||
    !(rules.yearly_cap >= 1 && rules.yearly_cap <= 100) ||
    !(rules.window_days >= 7 && rules.window_days <= 365)
  ) {
    back(page, "Check the amounts: up to LKR 20,000 each, a cap of 1 to 100 and 7 to 365 days.");
  }
  const { error } = await ctx.admin
    .from("referral_rules")
    .update({ ...rules, updated_at: new Date().toISOString(), updated_by: ctx.adminId })
    .eq("id", 1);
  if (error) back(page, "The rules could not be saved. Please try again.");
  await audit(ctx.admin, ctx.adminId, "saved_referral_rules", "referral_rules", null, { changes: rules });
  revalidatePath(page);
  revalidatePath("/invite");
  back(page, "Saved. New invites use these rules; waiting ones keep their amounts.");
}
