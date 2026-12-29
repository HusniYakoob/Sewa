"use server";

import { timeProblemFromError, timeProblemText, type TimeProblem } from "@/lib/service-hours";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { computeFees, hourChoices } from "@/lib/pricing";
import { allow, tooMany } from "@/lib/server/rate-limit";
import { blockedBy } from "@/lib/server/settings";
import { isUuid } from "@/lib/server/guards";
import { getMyCompany } from "@/lib/server/company";
import { getDictionary } from "@/i18n/server";
import { fill } from "@/i18n/format";
import { textProblem } from "@/lib/server/content-check";

export interface BookingState {
  error?: string;
}

const MAX_DAYS_AHEAD = 90;

/**
 * Create a booking from a chosen package, then send the buyer to pay.
 * Fees are computed here from the package price and the seller's commission
 * in the database; nothing about money is taken from the form. The row is
 * written with the service role because browsers may not insert bookings.
 * The seller sees the request only once it is paid (see the PayHere webhook).
 */
export async function createBooking(
  _prev: BookingState,
  formData: FormData,
): Promise<BookingState> {
  const serviceId = String(formData.get("service_id") ?? "");
  const packageId = String(formData.get("package_id") ?? "");
  const date = String(formData.get("date") ?? "");
  const time = String(formData.get("time") ?? "");
  const location = String(formData.get("location") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();
  const forCompany = formData.get("for_company") === "on";
  const t = await getDictionary();
  const w = t.booking.create;

  if (
    !isUuid(serviceId) ||
    !isUuid(packageId) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !/^\d{2}:\d{2}$/.test(time) ||
    !location
  ) {
    return { error: w.pickDateTime };
  }
  if (location.length > 300 || notes.length > 1000) {
    return { error: w.shorten };
  }
  // Contact details stay off the request: the seller sees the buyer's
  // number only once they accept, and chat opens only then.
  const notesProblem = (await textProblem([location])) ?? (await textProblem([notes], { contacts: true }));
  if (notesProblem) return { error: notesProblem };
  const scheduledAt = new Date(`${date}T${time}:00+05:30`);
  const ms = scheduledAt.getTime();
  if (Number.isNaN(ms) || ms < Date.now() + 30 * 60_000) {
    return { error: w.tooSoon };
  }
  if (ms > Date.now() + MAX_DAYS_AHEAD * 24 * 3600_000) {
    return { error: fill(w.tooFar, { days: MAX_DAYS_AHEAD }) };
  }

  const paused = await blockedBy("bookings");
  if (paused) return { error: paused };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: t.common.signedOut };
  if (!(await allow(`booking:${user.id}`, 10, 3600))) return { error: await tooMany() };

  const admin = createAdminClient();
  const { data: svc } = await admin
    .from("services")
    .select("id, seller_id, status, price_unit, min_hours, seller:seller_profiles(user_id, commission_rate, suspended, nic_verified, profile_public)")
    .eq("id", serviceId)
    .maybeSingle();
  const service = svc as unknown as {
    seller_id: string;
    status: string;
    price_unit: "job" | "hour";
    min_hours: number | null;
    seller: { user_id: string; commission_rate: number; suspended: boolean; nic_verified: boolean; profile_public: boolean } | null;
  } | null;
  if (
    !service ||
    service.status !== "active" ||
    !service.seller ||
    service.seller.suspended ||
    service.seller.profile_public === false
  ) {
    return { error: w.notAvailable };
  }
  if (service.seller.user_id === user.id) {
    return { error: w.ownService };
  }

  const { data: block } = await admin
    .from("blocks")
    .select("blocker_id")
    .or(
      `and(blocker_id.eq.${user.id},blocked_id.eq.${service.seller.user_id}),and(blocker_id.eq.${service.seller.user_id},blocked_id.eq.${user.id})`,
    )
    .limit(1)
    .maybeSingle();
  if (block) return { error: w.notAvailable };

  const { data: pkg } = await admin
    .from("service_packages")
    .select("id, price, price_unit")
    .eq("id", packageId)
    .eq("service_id", serviceId)
    .maybeSingle();
  if (!pkg || pkg.price_unit !== service.price_unit) return { error: w.choosePackage };

  // An hourly ad: the buyer pays for the hours chosen, from the seller's
  // shortest booking up to 12, in half hours.
  const hourly = service.price_unit === "hour";
  const minHours = Number(service.min_hours ?? 1);
  const hours = hourly ? Number(formData.get("hours")) : null;
  if (hourly && !hourChoices(minHours).includes(hours ?? 0)) return { error: w.chooseHours };

  // Sewa's service hours and the seller's own days, hours and holidays
  // (the database checks the same again when the booking is written).
  const { data: problem } = await admin.rpc("booking_time_problem", {
    p_seller: service.seller_id,
    p_start: scheduledAt.toISOString(),
    p_hours: hours ?? 1,
  });
  if (problem) return { error: timeProblemText(problem as TimeProblem, w) };

  let companyId: string | null = null;
  if (forCompany) {
    const company = await getMyCompany();
    if (!company || company.status !== "approved") {
      return { error: w.companyInactive };
    }
    if ((await blockedBy("corporate")) !== null) {
      return { error: w.companyPaused };
    }
    companyId = company.id;
  }

  const commissionRate = Number(service.seller.commission_rate ?? 0.1);
  const fees = computeFees(Number(pkg.price) * (hours ?? 1), commissionRate);

  // A saved address pinned on the map: the booking keeps the pin for the provider.
  // RLS keeps the lookup to the buyer's own addresses.
  const savedPick = String(formData.get("saved_id") ?? "");
  const { data: pinned } = isUuid(savedPick)
    ? await supabase.from("saved_addresses").select("lat, lng").eq("id", savedPick).maybeSingle()
    : { data: null };
  const { data: booking, error } = await admin
    .from("bookings")
    .insert({
      buyer_id: user.id,
      seller_id: service.seller_id,
      service_id: serviceId,
      package_id: packageId,
      status: "pending",
      scheduled_at: scheduledAt.toISOString(),
      duration_hours: hours ?? 1,
      price_unit: service.price_unit,
      hourly_rate: hourly ? Number(pkg.price) : null,
      min_hours: hourly ? minHours : null,
      paid_hours: hours,
      commission_rate: commissionRate,
      location,
      location_lat: pinned?.lat ?? null,
      location_lng: pinned?.lng ?? null,
      notes: notes || null,
      company_id: companyId,
      service_amount: fees.serviceAmount,
      buyer_fee: fees.buyerFee,
      total_charged: fees.totalCharged,
      seller_commission: fees.sellerCommission,
      guarantee_reserve: fees.guaranteeReserve,
      seller_net: fees.sellerNet,
      platform_net: fees.platformNet,
    })
    .select("id")
    .single();
  if (error || !booking) {
    const late = timeProblemFromError(error?.message);
    return { error: late ? timeProblemText(late, w) : w.createFailed };
  }
  // Saved addresses (0034): keep a new one when asked, or mark the one used.
  // A full list or a failed write never stops the booking.
  const savedId = String(formData.get("saved_id") ?? "");
  if (isUuid(savedId)) {
    await supabase.from("saved_addresses").update({ last_used_at: new Date().toISOString() }).eq("id", savedId);
  } else if (formData.get("save_address") === "on" && location.length >= 3) {
    const label = String(formData.get("address_label") ?? "").trim().slice(0, 40);
    const labelOk = !label || !(await textProblem([label]));
    await supabase.from("saved_addresses").insert({
      user_id: user.id,
      label: labelOk ? label : "",
      address: location,
      notes: notes.slice(0, 500),
    });
  }
  redirect(`/pay/${(booking as { id: string }).id}`);
}
