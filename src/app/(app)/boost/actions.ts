"use server";

import { redirect } from "next/navigation";
import { getCurrentSellerProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { blockedBy } from "@/lib/server/settings";
import { isUuid } from "@/lib/server/guards";
import { allow } from "@/lib/server/rate-limit";

/**
 * Start a boost for one of the seller's active ads. The price and length come
 * from the admin's boost options; the server writes the pending boost, and
 * the PayHere webhook switches it on once paid.
 */
export async function startBoost(formData: FormData): Promise<void> {
  const serviceId = String(formData.get("service_id") ?? "");
  const optionId = String(formData.get("option_id") ?? "");
  if (!isUuid(serviceId) || !isUuid(optionId)) redirect("/services");
  if (await blockedBy("boosts")) redirect("/services");

  const seller = await getCurrentSellerProfile();
  if (!seller || seller.suspended) redirect("/services");
  if (!(await allow(`boost:${seller.id}`, 10, 3600))) redirect(`/boost/${serviceId}?busy=1`);

  const admin = createAdminClient();
  const [{ data: service }, { data: option }] = await Promise.all([
    admin.from("services").select("id, seller_id, status").eq("id", serviceId).maybeSingle(),
    admin.from("boost_options").select("id, days, price_lkr, active").eq("id", optionId).maybeSingle(),
  ]);
  if (!service || service.seller_id !== seller.id || service.status !== "active") redirect("/services");
  if (!option || !option.active) redirect(`/boost/${serviceId}`);

  const { data: boost } = await admin
    .from("boosts")
    .insert({
      service_id: serviceId,
      seller_id: seller.id,
      option_id: option.id,
      days: option.days,
      amount: option.price_lkr,
      status: "pending",
    })
    .select("id")
    .single();
  if (!boost) redirect(`/boost/${serviceId}`);
  redirect(`/boost/pay/${boost.id}`);
}
