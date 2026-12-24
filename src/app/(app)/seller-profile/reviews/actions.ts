"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getDictionary } from "@/i18n/server";
import { textProblem } from "@/lib/server/content-check";
import { isUuid } from "@/lib/server/guards";
import { allow, tooMany } from "@/lib/server/rate-limit";

export interface ReplyState {
  error?: string;
  ok?: boolean;
}

/** A provider's one public reply to a review. */
export async function replyToReview(_prev: ReplyState, formData: FormData): Promise<ReplyState> {
  const reviewId = String(formData.get("review_id") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  const t = await getDictionary();
  if (!isUuid(reviewId)) return { error: t.common.genericError };
  if (!body) return { error: t.ratings.writeReply };
  if (body.length > 1000) return { error: t.ratings.replyTooLong };
  const problem = await textProblem([body], { contacts: true });
  if (problem) return { error: problem };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: t.common.signedOut };
  if (!(await allow(`review-reply:${auth.user.id}`, 30, 3600))) return { error: await tooMany() };

  const { error } = await supabase.rpc("reply_to_review", { p_review: reviewId, p_body: body });
  if (error) return { error: t.common.genericError };
  revalidatePath("/seller-profile/reviews");
  return { ok: true };
}
