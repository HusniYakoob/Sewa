"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, audit, isUuid } from "@/lib/server/guards";
import { notify } from "@/lib/server/notify";

/**
 * Console: ad review. Every new ad waits here before it can go live; live
 * ads edited by their seller come back here to be looked at again.
 */

type Ctx = NonNullable<Awaited<ReturnType<typeof requireAdmin>>>;
type Ad = {
  id: string;
  title: string;
  status: string;
  review_status: string;
  category_id: string;
  seller: { user_id: string; nic_verified: boolean; suspended: boolean } | null;
};

async function ctxOrBack(): Promise<Ctx> {
  const ctx = await requireAdmin();
  if (!ctx) redirect("/home");
  return ctx;
}

function str(formData: FormData, key: string, max = 500): string {
  return String(formData.get(key) ?? "").trim().slice(0, max);
}

function back(path: string, msg?: string): never {
  redirect(msg ? `${path}?msg=${encodeURIComponent(msg)}` : path);
}

function backTo(formData: FormData): string {
  return str(formData, "view", 20) === "edited" ? "/admin/ads?view=edited" : "/admin/ads";
}

async function loadAd(ctx: Ctx, id: string): Promise<Ad | null> {
  const { data } = await ctx.admin
    .from("services")
    .select("id, title, status, review_status, category_id, seller:seller_profiles(user_id, nic_verified, suspended)")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  return data as unknown as Ad | null;
}

function refresh(id: string) {
  revalidatePath("/admin/ads");
  revalidatePath("/services");
  revalidatePath(`/service/${id}`);
  revalidatePath("/browse");
  revalidatePath("/home");
}

/**
 * Approve an ad: it goes live at once if its seller is verified, otherwise
 * it waits and goes live the moment the NIC is approved. An ad in Other
 * Services can be moved to a better category at the same time.
 */
export async function approveAd(formData: FormData) {
  const ctx = await ctxOrBack();
  const path = backTo(formData);
  const id = str(formData, "id", 40);
  if (!isUuid(id)) back(path);
  const ad = await loadAd(ctx, id);
  if (!ad || ad.review_status === "removed") back(path, "This ad is no longer there.");
  const moveTo = str(formData, "category_id", 40);
  const move = isUuid(moveTo) && moveTo !== ad.category_id;
  const firstApproval = ad.review_status !== "approved";
  const verified = Boolean(ad.seller?.nic_verified && !ad.seller?.suspended);
  const status = verified ? (ad.status === "paused" ? "paused" : "active") : "draft";
  const { error } = await ctx.admin
    .from("services")
    .update({
      review_status: "approved",
      review_note: null,
      reviewed_at: new Date().toISOString(),
      reviewed_by: ctx.adminId,
      edited_at: null,
      status,
      ...(move ? { category_id: moveTo, subcategory_id: null, custom_category: null } : {}),
    })
    .eq("id", id);
  if (error) back(path, "The ad could not be approved. Please try again.");
  if (firstApproval) {
    await notify(ad.seller?.user_id, verified ? "ad_approved" : "ad_approved_nic", {
      data: { service: ad.title },
      link: verified ? `/service/${id}` : "/verify-nic",
    });
  }
  await audit(ctx.admin, ctx.adminId, firstApproval ? "approved_ad" : "checked_ad_edit", "service", id, {
    note: move ? "moved to another category" : undefined,
  });
  refresh(id);
  back(path, firstApproval ? (verified ? "Approved. The ad is live." : "Approved. It goes live when the NIC is verified.") : "Marked as checked.");
}

/** Send an ad back with what to change. A live ad goes offline until it is sent again. */
export async function requestAdChanges(formData: FormData) {
  const ctx = await ctxOrBack();
  const path = backTo(formData);
  const id = str(formData, "id", 40);
  const reason = str(formData, "reason", 500);
  if (!isUuid(id)) back(path);
  if (reason.length < 5) back(path, "Write what the seller should change.");
  const ad = await loadAd(ctx, id);
  if (!ad || ad.review_status === "removed") back(path, "This ad is no longer there.");
  const { error } = await ctx.admin
    .from("services")
    .update({
      review_status: "changes_needed",
      review_note: reason,
      reviewed_at: new Date().toISOString(),
      reviewed_by: ctx.adminId,
      edited_at: null,
      status: "draft",
    })
    .eq("id", id);
  if (error) back(path, "The ad could not be updated. Please try again.");
  await notify(ad.seller?.user_id, "ad_changes", {
    data: { service: ad.title, reason },
    link: `/services/${id}/edit`,
  });
  await audit(ctx.admin, ctx.adminId, "asked_ad_changes", "service", id, { note: reason });
  refresh(id);
  back(path, "Sent back to the seller with your note.");
}

/** Remove an ad that breaks the rules. The seller cannot send it again. */
export async function removeAdByConsole(formData: FormData) {
  const ctx = await ctxOrBack();
  const path = backTo(formData);
  const id = str(formData, "id", 40);
  const reason = str(formData, "reason", 500);
  if (!isUuid(id)) back(path);
  if (reason.length < 5) back(path, "Write why the ad is removed.");
  if (str(formData, "confirm", 20).toUpperCase() !== "REMOVE") back(path, "Type REMOVE to confirm.");
  const ad = await loadAd(ctx, id);
  if (!ad) back(path, "This ad is no longer there.");
  const { error } = await ctx.admin
    .from("services")
    .update({
      review_status: "removed",
      review_note: reason,
      reviewed_at: new Date().toISOString(),
      reviewed_by: ctx.adminId,
      edited_at: null,
      status: "draft",
    })
    .eq("id", id);
  if (error) back(path, "The ad could not be removed. Please try again.");
  await notify(ad.seller?.user_id, "ad_removed", { data: { service: ad.title, reason }, link: "/services" });
  await audit(ctx.admin, ctx.adminId, "removed_ad", "service", id, { note: reason });
  refresh(id);
  back(path, "Removed. The seller has been told why.");
}

// ---------------------------------------------------------------------------
// Blocked words
// ---------------------------------------------------------------------------

/** Add a word or short phrase to the filter, on top of the built-in list. */
export async function addBlockedWord(formData: FormData) {
  const ctx = await ctxOrBack();
  const word = str(formData, "word", 80).normalize("NFKC").toLowerCase().replace(/\s+/g, " ");
  if (word.length < 2 || word.length > 60) back("/admin/words", "Use 2 to 60 characters.");
  const { error } = await ctx.admin.from("blocked_words").upsert({ word, added_by: ctx.adminId }, { onConflict: "word" });
  if (error) back("/admin/words", "The word could not be added. Please try again.");
  await audit(ctx.admin, ctx.adminId, "added_blocked_word", "blocked_word", null, { note: word });
  revalidatePath("/admin/words");
  back("/admin/words", `Added "${word}".`);
}

/** Take a word off the console's list. */
export async function removeBlockedWord(formData: FormData) {
  const ctx = await ctxOrBack();
  const word = str(formData, "word", 80);
  if (!word) back("/admin/words");
  await ctx.admin.from("blocked_words").delete().eq("word", word);
  await audit(ctx.admin, ctx.adminId, "removed_blocked_word", "blocked_word", null, { note: word });
  revalidatePath("/admin/words");
  back("/admin/words", `Removed "${word}".`);
}
