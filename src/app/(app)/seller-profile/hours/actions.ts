"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { allow, tooMany } from "@/lib/server/rate-limit";
import { isUuid } from "@/lib/server/guards";
import { getDictionary } from "@/i18n/server";
import { textProblem } from "@/lib/server/content-check";
import { validWorkingHours, type WorkingHours } from "@/lib/service-hours";

export interface HoursState {
  error?: string;
  saved?: boolean;
}

const MAX_BREAKS = 20;
const MAX_LENGTH_DAYS = 90;
const MAX_AHEAD_DAYS = 365;

/** The signed-in user's seller profile id, or null. */
async function mySellerId(): Promise<{ userId: string; sellerId: string } | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("seller_profiles").select("id").eq("user_id", user.id).maybeSingle();
  return data ? { userId: user.id, sellerId: data.id } : null;
}

/** Today in Sri Lanka, as "2026-12-20". */
function slToday(): string {
  return new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
}

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/**
 * Save the seller's weekly hours. The form sends `on_<day>`, `open_<day>`
 * and `close_<day>` for each weekday ("0" Sunday to "6" Saturday). Bookings
 * already made keep their times.
 */
export async function saveWorkingHours(_prev: HoursState, formData: FormData): Promise<HoursState> {
  const t = await getDictionary();
  const w = t.seller.hours;
  const me = await mySellerId();
  if (!me) return { error: t.common.signedOut };
  if (!(await allow(`seller-hours:${me.userId}`, 30, 3600))) return { error: await tooMany() };

  const hours: WorkingHours = {};
  for (const d of ["0", "1", "2", "3", "4", "5", "6"]) {
    hours[d] =
      formData.get(`on_${d}`) === "on"
        ? { open: String(formData.get(`open_${d}`) ?? ""), close: String(formData.get(`close_${d}`) ?? "") }
        : null;
  }
  if (!validWorkingHours(hours)) return { error: w.errHours };
  if (Object.values(hours).every((h) => h === null)) return { error: w.errNoDays };

  const { error } = await createAdminClient()
    .from("seller_profiles")
    .update({ working_hours: hours })
    .eq("id", me.sellerId);
  if (error) return { error: error.message.includes("working_hours") ? w.errHours : t.common.genericError };

  revalidatePath("/seller-profile/hours");
  return { saved: true };
}

/** Add days away. Refused when a live booking falls on them. */
export async function addHoliday(_prev: HoursState, formData: FormData): Promise<HoursState> {
  const t = await getDictionary();
  const w = t.seller.hours;
  const startsOn = String(formData.get("starts_on") ?? "");
  const endsOn = String(formData.get("ends_on") ?? "") || startsOn;
  const note = String(formData.get("note") ?? "").trim();
  const today = slToday();
  const date = /^\d{4}-\d{2}-\d{2}$/;
  if (
    !date.test(startsOn) ||
    !date.test(endsOn) ||
    startsOn < today ||
    endsOn < startsOn ||
    endsOn > addDays(today, MAX_AHEAD_DAYS) ||
    endsOn > addDays(startsOn, MAX_LENGTH_DAYS)
  ) {
    return { error: w.errAwayDates };
  }
  if (note.length > 80) return { error: t.seller.profile.errTooLong };
  const noteProblem = await textProblem([note]);
  if (noteProblem) return { error: noteProblem };

  const me = await mySellerId();
  if (!me) return { error: t.common.signedOut };
  if (!(await allow(`seller-holiday:${me.userId}`, 30, 3600))) return { error: await tooMany() };

  const admin = createAdminClient();
  const { count } = await admin
    .from("seller_holidays")
    .select("id", { count: "exact", head: true })
    .eq("seller_id", me.sellerId)
    .gte("ends_on", today);
  if ((count ?? 0) >= MAX_BREAKS) return { error: w.errAwayMany };

  // A booking already agreed for those days must be moved or cancelled first.
  const { data: clash } = await admin
    .from("bookings")
    .select("id")
    .eq("seller_id", me.sellerId)
    .in("status", ["pending", "accepted", "arrived", "in_progress"])
    .not("paid_at", "is", null)
    .gte("scheduled_at", `${startsOn}T00:00:00+05:30`)
    .lt("scheduled_at", `${addDays(endsOn, 1)}T00:00:00+05:30`)
    .limit(1)
    .maybeSingle();
  if (clash) return { error: w.errAwayBooking };

  const { error } = await admin
    .from("seller_holidays")
    .insert({ seller_id: me.sellerId, starts_on: startsOn, ends_on: endsOn, note: note || null });
  if (error) return { error: t.common.genericError };

  revalidatePath("/seller-profile/hours");
  return { saved: true };
}

export async function removeHoliday(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  if (!isUuid(id)) return;
  const me = await mySellerId();
  if (!me) return;
  await createAdminClient().from("seller_holidays").delete().eq("id", id).eq("seller_id", me.sellerId);
  revalidatePath("/seller-profile/hours");
}
