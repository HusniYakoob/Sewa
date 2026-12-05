"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { computeFees } from "@/lib/pricing";
import { allow, TOO_MANY } from "@/lib/server/rate-limit";
import { blockedBy } from "@/lib/server/settings";
import { isUuid } from "@/lib/server/guards";
import { getMyCompany } from "@/lib/server/company";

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

  if (
    !isUuid(serviceId) ||
    !isUuid(packageId) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !/^\d{2}:\d{2}$/.test(time) ||
    !location
  ) {
    return { error: "Pick a date, time and address." };
  }
  if (location.length > 300 || notes.length > 1000) {
    return { error: "Please shorten the address or notes." };
  }
  const scheduledAt = new Date(`${date}T${time}:00+05:30`);
  const ms = scheduledAt.getTime();
  if (Number.isNaN(ms) || ms < Date.now() + 30 * 60_000) {
    return { error: "Choose a time at least 30 minutes from now." };
  }
  if (ms > Date.now() + MAX_DAYS_AHEAD * 24 * 3600_000) {
    return { error: `Choose a date within the next ${MAX_DAYS_AHEAD} days.` };
  }

  const paused = await blockedBy("bookings");
  if (paused) return { error: paused };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You are signed out." };
  if (!(await allow(`booking:${user.id}`, 10, 3600))) return { error: TOO_MANY };

  const admin = createAdminClient();
  const { data: svc } = await admin
    .from("services")
    .select("id, seller_id, status, seller:seller_profiles(user_id, commission_rate, suspended, nic_verified)")
    .eq("id", serviceId)
    .maybeSingle();
  const service = svc as unknown as {
    seller_id: string;
    status: string;
    seller: { user_id: string; commission_rate: number; suspended: boolean; nic_verified: boolean } | null;
  } | null;
  if (!service || service.status !== "active" || !service.seller || service.seller.suspended) {
    return { error: "This service is not available." };
  }
  if (service.seller.user_id === user.id) {
    return { error: "You cannot book your own service." };
  }

  const { data: block } = await admin
    .from("blocks")
    .select("blocker_id")
    .or(
      `and(blocker_id.eq.${user.id},blocked_id.eq.${service.seller.user_id}),and(blocker_id.eq.${service.seller.user_id},blocked_id.eq.${user.id})`,
    )
    .limit(1)
    .maybeSingle();
  if (block) return { error: "This service is not available." };

  const { data: pkg } = await admin
    .from("service_packages")
    .select("id, price")
    .eq("id", packageId)
    .eq("service_id", serviceId)
    .maybeSingle();
  if (!pkg) return { error: "Choose a package." };

  let companyId: string | null = null;
  if (forCompany) {
    const company = await getMyCompany();
    if (!company || company.status !== "approved") {
      return { error: "Your company account is not active." };
    }
    if ((await blockedBy("corporate")) !== null) {
      return { error: "Company bookings are paused for now." };
    }
    companyId = company.id;
  }

  const fees = computeFees(Number(pkg.price), Number(service.seller.commission_rate ?? 0.1));

  const { data: booking, error } = await admin
    .from("bookings")
    .insert({
      buyer_id: user.id,
      seller_id: service.seller_id,
      service_id: serviceId,
      package_id: packageId,
      status: "pending",
      scheduled_at: scheduledAt.toISOString(),
      duration_hours: 1,
      location,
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
  if (error || !booking) return { error: "The booking could not be created. Please try again." };
  redirect(`/pay/${(booking as { id: string }).id}`);
}
