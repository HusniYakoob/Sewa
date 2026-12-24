"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getDictionary } from "@/i18n/server";
import { textProblem } from "@/lib/server/content-check";
import { BUYER_TAGS, REVIEW_TAGS, cleanTags } from "@/lib/ratings";
import { isUuid } from "@/lib/server/guards";

export interface ReviewState {
  error?: string;
  ok?: boolean;
}

/**
 * Customer reviews a finished job. The database takes the provider and the ad
 * from the booking, so they cannot be swapped.
 */
export async function createReview(_prev: ReviewState, formData: FormData): Promise<ReviewState> {
  const bookingId = String(formData.get("booking_id") ?? "");
  const rating = Number(formData.get("rating") ?? 0);
  const comment = String(formData.get("comment") ?? "").trim().slice(0, 2000);
  const tags = cleanTags(formData.getAll("tags"), REVIEW_TAGS);
  const t = await getDictionary();

  if (!isUuid(bookingId)) return { error: t.common.genericError };
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: t.booking.review.pickRating };
  const commentProblem = await textProblem([comment], { contacts: true });
  if (commentProblem) return { error: commentProblem };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: t.common.signedOut };

  const { error } = await supabase.rpc("leave_review", {
    p_booking: bookingId,
    p_rating: rating,
    p_comment: comment || null,
    p_tags: tags,
  });
  if (error) {
    if (error.message.includes("too_late")) return { error: t.ratings.tooLate };
    if (error.message.includes("already_reviewed")) return { error: t.ratings.alreadyReviewed };
    return { error: t.common.genericError };
  }
  revalidatePath(`/booking/${bookingId}`);
  return { ok: true };
}

/** Provider rates the customer, in private. */
export async function rateCustomer(_prev: ReviewState, formData: FormData): Promise<ReviewState> {
  const bookingId = String(formData.get("booking_id") ?? "");
  const rating = Number(formData.get("rating") ?? 0);
  const note = String(formData.get("note") ?? "").trim().slice(0, 500);
  const tags = cleanTags(formData.getAll("tags"), BUYER_TAGS);
  const t = await getDictionary();

  if (!isUuid(bookingId)) return { error: t.common.genericError };
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: t.ratings.pickStars };
  const noteProblem = await textProblem([note]);
  if (noteProblem) return { error: noteProblem };

  const supabase = await createClient();
  const { error } = await supabase.rpc("rate_buyer", {
    p_booking: bookingId,
    p_rating: rating,
    p_tags: tags,
    p_note: note || null,
  });
  if (error) {
    if (error.message.includes("too_late")) return { error: t.ratings.tooLate };
    if (error.message.includes("already_rated")) return { error: t.ratings.alreadyRated };
    return { error: t.common.genericError };
  }
  revalidatePath(`/booking/${bookingId}`);
  return { ok: true };
}
