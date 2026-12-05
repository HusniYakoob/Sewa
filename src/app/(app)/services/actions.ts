"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { serviceLimitFor } from "@/lib/pricing";
import { allow, TOO_MANY } from "@/lib/server/rate-limit";
import { maintenanceMessage } from "@/lib/server/settings";

export interface ServiceFormState {
  error?: string;
}

/** Create a gig ad with Basic/Standard/Premium packages for the signed-in seller. */
export async function createService(
  _prev: ServiceFormState,
  formData: FormData,
): Promise<ServiceFormState> {
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const categoryId = String(formData.get("category_id") ?? "");
  const subcategoryId = String(formData.get("subcategory_id") ?? "") || null;
  const locationArea = String(formData.get("location_area") ?? "").trim();
  const publish = formData.get("publish") === "on";

  const tiers = ["basic", "standard", "premium"] as const;
  const packages = tiers.map((tier) => ({
    tier,
    name: String(formData.get(`${tier}_name`) ?? "").trim() || tier,
    description: String(formData.get(`${tier}_description`) ?? "").trim(),
    price: Number(formData.get(`${tier}_price`)),
  }));

  if (!title || !categoryId) {
    return { error: "Title and category are required." };
  }
  if (packages.some((p) => !Number.isFinite(p.price) || p.price <= 0 || p.price >= 10_000_000)) {
    return { error: "Enter a valid price for every package." };
  }
  if (title.length < 3 || title.length > 120) return { error: "Use a title of 3 to 120 characters." };
  if (description.length > 5000 || locationArea.length > 80) {
    return { error: "Please shorten the description or area." };
  }
  if (packages.some((p) => p.name.length > 60 || p.description.length > 1000)) {
    return { error: "Please shorten the package details." };
  }
  const paused = await maintenanceMessage();
  if (paused) return { error: paused };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You are signed out." };
  if (!(await allow(`ad:${user.id}`, 20, 86400))) return { error: TOO_MANY };

  const { data: sellerData } = await supabase
    .from("seller_profiles")
    .select("id, plan:plans(ad_limit)")
    .eq("user_id", user.id)
    .maybeSingle();
  const seller = sellerData as unknown as { id: string; plan: { ad_limit: number } | null } | null;
  if (!seller) return { error: "Seller profile not found." };

  const { count } = await supabase
    .from("services")
    .select("id", { count: "exact", head: true })
    .eq("seller_id", seller.id);
  const limit = seller.plan?.ad_limit ?? serviceLimitFor(false);
  if ((count ?? 0) >= limit) {
    return {
      error: `You've reached your plan's limit of ${limit} service ads. Upgrade for more.`,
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
      price_unit: "job",
      location_area: locationArea || null,
      status: publish ? "active" : "draft",
    })
    .select("id")
    .single();
  if (error || !service) return { error: error?.message ?? "Could not create the ad." };

  const { error: pkgError } = await supabase.from("service_packages").insert(
    packages.map((p, i) => ({
      service_id: service.id,
      tier: p.tier,
      name: p.name,
      description: p.description,
      price: p.price,
      price_unit: "job",
      sort_order: i + 1,
    })),
  );
  if (pkgError) return { error: pkgError.message };

  redirect("/services");
}
