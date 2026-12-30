"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, audit, isUuid } from "@/lib/server/guards";
import { textProblem } from "@/lib/server/content-check";
import { emailLayout, sendEmail } from "@/lib/server/email";
import { DICTIONARIES, isLocale } from "@/i18n/dictionaries";
import { fill } from "@/i18n/format";
import { sendSoon } from "@/lib/server/notify";
import { canUse } from "@/lib/console-roles";

const NOT_YOURS = "Your console role does not include that. Ask an owner if you need it.";

/*
 * Console edits to one person's account. Every change:
 *   1. checks the caller is an admin, and that the target is not another admin,
 *   2. needs a reason, which goes into the audit log with the before and after,
 *   3. returns to the person's page with a short message.
 * Sign-in details (email and phone) change in Supabase Auth first, so the
 * profile never shows an address the person cannot sign in with.
 */

type Ctx = NonNullable<Awaited<ReturnType<typeof requireAdmin>>>;
type Target = {
  id: string;
  role: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  bio: string | null;
  locale: string | null;
  avatar_url: string | null;
};

const LK_MOBILE = /^\+947\d{8}$/;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i;

function str(formData: FormData, key: string, max = 500): string {
  return String(formData.get(key) ?? "").trim().slice(0, max);
}

function back(path: string, msg?: string): never {
  redirect(msg ? `${path}?msg=${encodeURIComponent(msg)}` : path);
}

function confirmed(formData: FormData, word: string): boolean {
  return str(formData, "confirm", 20).toUpperCase() === word;
}

/** The admin, the person and their page, or back to the list. */
async function load(formData: FormData): Promise<{ ctx: Ctx; u: Target; page: string; reason: string }> {
  const ctx = await requireAdmin("people");
  if (!ctx) redirect("/home");
  const id = str(formData, "user_id", 40);
  if (!isUuid(id)) back("/admin/users");
  const page = `/admin/users/${id}`;
  const { data } = await ctx.admin
    .from("profiles")
    .select("id, role, full_name, email, phone, bio, locale, avatar_url")
    .eq("id", id)
    .maybeSingle();
  const u = data as Target | null;
  if (!u) back("/admin/users", "Account not found.");
  if (u.role === "admin" && u.id !== ctx.adminId) back(page, "Admin accounts cannot be changed here.");
  const reason = str(formData, "reason", 300);
  if (!reason) back(page, "Enter a reason. It is kept in the log.");
  return { ctx, u, page, reason };
}

function done(page: string, msg: string): never {
  revalidatePath(page);
  revalidatePath("/admin/users");
  back(page, msg);
}

/** Name, About and language: what the person can change themselves. */
export async function updateUserDetails(formData: FormData) {
  const { ctx, u, page, reason } = await load(formData);
  const fullName = str(formData, "full_name", 200).replace(/\s+/g, " ");
  const bio = str(formData, "bio", 1000);
  const locale = str(formData, "locale", 5);
  if (!fullName) back(page, "Enter a name.");
  if (fullName.length > 80) back(page, "The name is too long. Use 80 letters or fewer.");
  if (bio.length > 500) back(page, "The About text is too long. Use 500 letters or fewer.");
  if (!isLocale(locale)) back(page, "Choose a language.");
  const problem = await textProblem([fullName, bio], { contacts: true });
  if (problem) back(page, problem);

  const next = { full_name: fullName, bio: bio || null, locale };
  const before = { full_name: u.full_name, bio: u.bio, locale: u.locale };
  const changed = Object.fromEntries(
    Object.entries(next).filter(([k, v]) => (before as Record<string, unknown>)[k] !== v),
  );
  if (!Object.keys(changed).length) back(page, "Nothing was changed.");
  const { error } = await ctx.admin.from("profiles").update(next).eq("id", u.id);
  if (error) back(page, "The details were not saved. Please try again.");
  await audit(ctx.admin, ctx.adminId, "edited_user", "profile", u.id, {
    note: reason,
    changes: Object.fromEntries(Object.keys(changed).map((k) => [k, { from: (before as Record<string, unknown>)[k], to: changed[k] }])),
  });
  done(page, "Details saved.");
}

/** A seller's About text, for example to take out a phone number. */
export async function updateSellerAbout(formData: FormData) {
  const { ctx, u, page, reason } = await load(formData);
  const description = str(formData, "description", 2100);
  if (description.length > 2000) back(page, "The text is too long. Use 2,000 letters or fewer.");
  const problem = await textProblem([description], { contacts: true });
  if (problem) back(page, problem);
  const { data: seller } = await ctx.admin
    .from("seller_profiles")
    .select("id, description")
    .eq("user_id", u.id)
    .maybeSingle();
  if (!seller) back(page, "This person has no seller profile.");
  const { error } = await ctx.admin
    .from("seller_profiles")
    .update({ description: description || null })
    .eq("id", seller.id);
  if (error) back(page, "The text was not saved. Please try again.");
  await audit(ctx.admin, ctx.adminId, "edited_seller_about", "seller_profile", seller.id, {
    note: reason,
    changes: { description: { from: seller.description, to: description || null } },
  });
  done(page, "Seller About saved.");
}

/** Take down a profile photo that breaks the rules. They can add a new one. */
export async function removeUserPhoto(formData: FormData) {
  const { ctx, u, page, reason } = await load(formData);
  if (!u.avatar_url) back(page, "There is no photo to remove.");
  await ctx.admin.storage.from("avatars").remove([`${u.id}/avatar.jpg`]);
  const { error } = await ctx.admin.from("profiles").update({ avatar_url: null }).eq("id", u.id);
  if (error) back(page, "The photo was not removed. Please try again.");
  await audit(ctx.admin, ctx.adminId, "removed_user_photo", "profile", u.id, { note: reason });
  done(page, "Photo removed.");
}

/** Take down one work photo from a seller's public page. They can add others. */
export async function removeWorkPhoto(formData: FormData) {
  const { ctx, u, page, reason } = await load(formData);
  const photoId = str(formData, "photo_id", 40);
  if (!isUuid(photoId)) back(page, "Photo not found.");
  const { data } = await ctx.admin
    .from("seller_photos")
    .select("id, path, seller:seller_profiles!inner(user_id)")
    .eq("id", photoId)
    .maybeSingle();
  const row = data as unknown as { id: string; path: string; seller: { user_id: string } } | null;
  if (!row || row.seller.user_id !== u.id) back(page, "Photo not found.");
  const { error } = await ctx.admin.from("seller_photos").delete().eq("id", row.id);
  if (error) back(page, "The photo was not removed. Please try again.");
  await ctx.admin.storage.from("seller-photos").remove([row.path]);
  await audit(ctx.admin, ctx.adminId, "removed_work_photo", "profile", u.id, { note: reason });
  done(page, "Work photo removed.");
}

/**
 * Change the sign-in email, for someone who has lost the old one. The new
 * address counts as confirmed, and the old one is told, so a change nobody
 * asked for is noticed.
 */
export async function changeUserEmail(formData: FormData) {
  const { ctx, u, page, reason } = await load(formData);
  const email = str(formData, "email", 260).toLowerCase();
  if (!EMAIL.test(email)) back(page, "Enter a valid email address.");
  if (!confirmed(formData, "CHANGE")) back(page, "Type CHANGE to confirm.");
  if (email === (u.email ?? "").toLowerCase()) back(page, "That is already their email.");
  const { data: taken } = await ctx.admin.from("profiles").select("id").ilike("email", email).neq("id", u.id).limit(1);
  if (taken?.length) back(page, "Another account uses that email.");

  const { error: authError } = await ctx.admin.auth.admin.updateUserById(u.id, { email, email_confirm: true });
  if (authError) back(page, "Supabase Auth did not accept that email. Nothing was changed.");
  const { error } = await ctx.admin.from("profiles").update({ email }).eq("id", u.id);
  await audit(ctx.admin, ctx.adminId, "changed_user_email", "profile", u.id, {
    note: reason,
    changes: { email: { from: u.email, to: email } },
  });

  if (u.email && process.env.RESEND_API_KEY) {
    const t = DICTIONARIES[isLocale(u.locale) ? u.locale : "en"];
    const w = t.auth.emailSettings;
    const site = (process.env.NEXT_PUBLIC_SITE_URL || "https://sewa-two.vercel.app").replace(/\/$/, "");
    const { html, text } = emailLayout({
      lang: isLocale(u.locale) ? u.locale : "en",
      hello: fill(t.notify.ui.hello, { name: u.full_name || "" }).replace(" ,", ","),
      title: w.changedTitle,
      body: fill(w.changedBody, { email }),
      buttonLabel: w.changedButton,
      buttonUrl: `${site}/support`,
      footer: "",
      banner: "verification",
    });
    await sendEmail({ to: u.email, subject: w.changedTitle, html, text });
  }
  done(
    page,
    error
      ? "Sign-in email changed, but the profile copy was not saved. Please try again."
      : "Email changed. The old address was told.",
  );
}

/** Change the mobile number, for someone who has lost the old SIM. */
export async function changeUserPhone(formData: FormData) {
  const { ctx, u, page, reason } = await load(formData);
  const raw = str(formData, "phone", 20).replace(/[\s-]/g, "");
  const phone = /^0\d{9}$/.test(raw) ? `+94${raw.slice(1)}` : /^94\d{9}$/.test(raw) ? `+${raw}` : raw;
  if (!LK_MOBILE.test(phone)) back(page, "Enter a Sri Lankan mobile number, such as 077 123 4567.");
  if (!confirmed(formData, "CHANGE")) back(page, "Type CHANGE to confirm.");
  if (phone === u.phone) back(page, "That is already their number.");
  const { data: taken } = await ctx.admin.from("profiles").select("id").eq("phone", phone).neq("id", u.id).limit(1);
  if (taken?.length) back(page, "Another account uses that number.");

  const { error: authError } = await ctx.admin.auth.admin.updateUserById(u.id, {
    phone: phone.slice(1),
    phone_confirm: true,
  });
  if (authError) back(page, "Supabase Auth did not accept that number. Nothing was changed.");
  const { error } = await ctx.admin.from("profiles").update({ phone, phone_verified: true }).eq("id", u.id);
  await audit(ctx.admin, ctx.adminId, "changed_user_phone", "profile", u.id, {
    note: reason,
    changes: { phone: { from: u.phone, to: phone } },
  });
  done(page, error ? "Sign-in number changed, but the profile copy was not saved. Please try again." : "Mobile number changed.");
}

/** End every session, for example after a stolen phone. They can sign in again. */
export async function signOutUserEverywhere(formData: FormData) {
  const { ctx, u, page, reason } = await load(formData);
  const { error } = await ctx.admin.rpc("end_user_sessions", { p_user: u.id });
  if (error) back(page, "The sessions could not be ended. Please try again.");
  await audit(ctx.admin, ctx.adminId, "signed_out_user", "profile", u.id, { note: reason });
  done(page, "Signed out on every device.");
}

/** One of this provider's reviews, or back with a note. */
async function ownReview(ctx: Ctx, u: Target, page: string, formData: FormData) {
  const reviewId = str(formData, "review_id", 40);
  if (!isUuid(reviewId)) back(page, "Review not found.");
  const { data } = await ctx.admin
    .from("reviews")
    .select("id, hidden_at, reply, seller:seller_profiles!inner(user_id)")
    .eq("id", reviewId)
    .maybeSingle();
  const row = data as unknown as { id: string; hidden_at: string | null; reply: string | null; seller: { user_id: string } } | null;
  if (!row || row.seller.user_id !== u.id) back(page, "Review not found.");
  return row;
}

/**
 * Hide a review from every public page, or show it again. The provider's
 * rating and search place are worked out again straight away.
 */
export async function setReviewHidden(formData: FormData) {
  const { ctx, u, page, reason } = await load(formData);
  if (!canUse(ctx.roles, "enforce")) back(page, NOT_YOURS);
  const row = await ownReview(ctx, u, page, formData);
  const hide = formData.get("hide") === "1";
  const { error } = await ctx.admin
    .from("reviews")
    .update(
      hide
        ? { hidden_at: new Date().toISOString(), hidden_by: ctx.adminId, hidden_reason: reason }
        : { hidden_at: null, hidden_by: null, hidden_reason: null },
    )
    .eq("id", row.id);
  if (error) back(page, "The review was not changed. Please try again.");
  await audit(ctx.admin, ctx.adminId, hide ? "hid_review" : "showed_review", "profile", u.id, {
    note: `${reason} (review ${row.id.slice(0, 8)})`,
  });
  done(page, hide ? "Review hidden. The rating is worked out again." : "Review shown again.");
}

/** Take down the provider's public reply. They may write a new one. */
export async function removeReviewReply(formData: FormData) {
  const { ctx, u, page, reason } = await load(formData);
  if (!canUse(ctx.roles, "enforce")) back(page, NOT_YOURS);
  const row = await ownReview(ctx, u, page, formData);
  if (!row.reply) back(page, "That review has no reply.");
  const { error } = await ctx.admin.from("reviews").update({ reply: null, replied_at: null }).eq("id", row.id);
  if (error) back(page, "The reply was not removed. Please try again.");
  await audit(ctx.admin, ctx.adminId, "removed_review_reply", "profile", u.id, {
    note: `${reason} (review ${row.id.slice(0, 8)})`,
  });
  done(page, "Reply removed.");
}

/**
 * Add or take away Sewa Credit. The note is kept on the entry and shown to the
 * person, and the change is in the audit log. Credit is never paid out as
 * cash, so this cannot move money out of Sewa.
 */
export async function adjustUserCredit(formData: FormData) {
  const { ctx, u, page, reason } = await load(formData);
  if (!canUse(ctx.roles, "money")) back(page, NOT_YOURS);
  const sign = formData.get("direction") === "remove" ? -1 : 1;
  const amount = Math.round(Number(str(formData, "amount", 12)) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) back(page, "Enter an amount above zero.");
  if (amount > 100000) back(page, "The most at one time is LKR 100,000.");
  const { data, error } = await ctx.admin.rpc("admin_adjust_credit", {
    p_user: u.id,
    p_amount: sign * amount,
    p_note: reason,
    p_admin: ctx.adminId,
  });
  const res = (data ?? {}) as { ok?: boolean; error?: string; balance?: number };
  if (error || !res.ok) {
    back(
      page,
      res.error === "not_enough"
        ? `They only have LKR ${Number(res.balance ?? 0).toLocaleString("en-LK")} of credit.`
        : "The credit could not be changed. Please try again.",
    );
  }
  await audit(ctx.admin, ctx.adminId, sign > 0 ? "added_credit" : "removed_credit", "profile", u.id, {
    note: reason,
    changes: { amount, balance: res.balance },
  });
  if (sign > 0) sendSoon();
  done(page, sign > 0 ? "Credit added." : "Credit removed.");
}
