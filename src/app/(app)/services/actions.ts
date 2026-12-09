"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPlace } from "@/lib/places";
import { MIN_HOURS_OPTIONS, serviceLimitFor } from "@/lib/pricing";
import { allow, tooMany } from "@/lib/server/rate-limit";
import { maintenanceMessage } from "@/lib/server/settings";
import { getDictionary } from "@/i18n/server";
import { fill } from "@/i18n/format";

export interface ServiceFormState {
  error?: string;
  /** Set instead of redirecting when the wizard still has photos to upload for the new ad. */
  serviceId?: string;
}

/** Create a gig ad with Basic/Standard/Premium packages for the signed-in seller. */
export async function createService(
  _prev: ServiceFormState,
  formData: FormData,
): Promise<ServiceFormState> {
  const t = await getDictionary();
  const e = t.seller.services;
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const categoryId = String(formData.get("category_id") ?? "");
  const subcategoryId = String(formData.get("subcategory_id") ?? "") || null;
  // The area is a place from the places list, chosen in the wizard; its
  // name is kept as the ad's area and its centre is written below.
  const place = await getPlace(String(formData.get("place_id") ?? "").slice(0, 24));
  const publish = formData.get("publish") === "on";
  // By the job, or by the hour with the shortest booking the seller takes.
  const unit = formData.get("price_unit") === "hour" ? "hour" : "job";
  const minHours = unit === "hour" ? Number(formData.get("min_hours")) : null;
  // The wizard uploads its chosen photos one by one once the ad exists.
  const photosPending = formData.get("photos_pending") === "1";

  const tiers = ["basic", "standard", "premium"] as const;
  const packages = tiers.map((tier) => ({
    tier,
    name: String(formData.get(`${tier}_name`) ?? "").trim() || tier,
    description: String(formData.get(`${tier}_description`) ?? "").trim(),
    price: Number(formData.get(`${tier}_price`)),
  }));

  if (!title || !categoryId) {
    return { error: e.errTitleCategory };
  }
  if (!place) return { error: e.errPlace };
  if (unit === "hour" && !(MIN_HOURS_OPTIONS as readonly number[]).includes(minHours ?? 0)) {
    return { error: e.errMinHours };
  }
  if (packages.some((p) => !Number.isFinite(p.price) || p.price <= 0 || p.price >= 10_000_000)) {
    return { error: e.errPrice };
  }
  if (title.length < 3 || title.length > 120) return { error: e.errTitleLength };
  if (description.length > 5000) {
    return { error: e.errShortenDescription };
  }
  if (packages.some((p) => p.name.length > 60 || p.description.length > 1000)) {
    return { error: e.errShortenPackages };
  }
  const paused = await maintenanceMessage();
  if (paused) return { error: paused };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: t.common.signedOut };
  if (!(await allow(`ad:${user.id}`, 20, 86400))) return { error: await tooMany() };

  const { data: sellerData } = await supabase
    .from("seller_profiles")
    .select("id, plan:plans(ad_limit)")
    .eq("user_id", user.id)
    .maybeSingle();
  const seller = sellerData as unknown as { id: string; plan: { ad_limit: number } | null } | null;
  if (!seller) return { error: t.seller.shared.sellerNotFound };

  const { count } = await supabase
    .from("services")
    .select("id", { count: "exact", head: true })
    .eq("seller_id", seller.id);
  const limit = seller.plan?.ad_limit ?? serviceLimitFor(false);
  if ((count ?? 0) >= limit) {
    return {
      error: fill(e.errLimit, { limit }),
    };
  }

  const basicPrice = packages[0].price;
  const { data: service, error } = await supabase
    .from("services")
    .insert({
      seller_id: seller.id,
      category_id: categoryId,
      subcategory_id: subcategoryId,
      title,
      description,
      price: basicPrice,
      price_unit: unit,
      min_hours: minHours,
      location_area: place.name,
      status: publish ? "active" : "draft",
    })
    .select("id")
    .single();
  if (error || !service) {
    // The database refuses to publish for a seller whose NIC is not verified yet.
    return { error: error?.code === "P0001" ? t.common.nicFirst : e.errCreate };
  }

  // The place and its coordinates: browsers cannot set these (migration
  // 0019), so the server writes them after checking the place id above.
  // Before 0019 runs this update fails quietly and the ad keeps its area name.
  await createAdminClient()
    .from("services")
    .update({ place_id: place.id, lat: place.lat, lng: place.lng })
    .eq("id", service.id)
    .eq("seller_id", seller.id);

  const { error: pkgError } = await supabase.from("service_packages").insert(
    packages.map((p, i) => ({
      service_id: service.id,
      tier: p.tier,
      name: p.name,
      description: p.description,
      price: p.price,
      price_unit: unit,
      sort_order: i + 1,
    })),
  );
  if (pkgError) return { error: e.errCreate };

  if (photosPending) return { serviceId: service.id as string };
  redirect("/services");
}
