import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { allDistricts } from "@/lib/places";
import type { SellerProfile } from "@/lib/supabase/types";
import type { NicState } from "./new/ad-wizard";

/**
 * What the ad wizard needs, for a new ad and an edit alike: the categories
 * (Other Services last), price guides, districts and where the seller's NIC is.
 */
export async function loadWizardData(supabase: SupabaseClient, seller: SellerProfile | null) {
  const [{ data: categories }, { data: guides }, { data: nicRow }] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, slug, subcategories(*)")
      .eq("is_active", true)
      .order("sort_order"),
    supabase.from("price_guides").select("category_id, subcategory_id, low, high"),
    seller?.user_id
      ? supabase.from("nic_verifications").select("status").eq("user_id", seller.user_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  type Sub = { id: string; name: string; slug: string; category_id: string; sort_order: number; is_active: boolean; image_url?: string | null };
  const list = ((categories ?? []) as { id: string; name: string; slug: string; subcategories: Sub[] }[]).map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    subcategories: (c.subcategories ?? [])
      .filter((s) => s.is_active)
      .sort((a, b) => a.sort_order - b.sort_order)
      .map(({ id, name, slug, category_id, image_url }) => ({ id, name, slug, category_id, image_url })),
  }));
  // "Other Services" always comes last, whatever its sort order.
  list.sort((a, b) => Number(a.slug === "other") - Number(b.slug === "other"));
  const nicStatus = (nicRow as { status?: string } | null)?.status;
  const nic: NicState = seller?.nic_verified
    ? "approved"
    : nicStatus === "pending"
      ? "pending"
      : nicStatus === "rejected"
        ? "rejected"
        : "none";
  // Every setup step done (photo, phone, NIC, bank): an approved ad goes live at once.
  const { data: missing } = seller
    ? await supabase.rpc("seller_setup_missing", { p_seller: seller.id })
    : { data: null };
  const setupDone = Array.isArray(missing) && missing.length === 0;
  return {
    categories: list,
    guides: (guides ?? []) as { category_id: string; subcategory_id: string | null; low: number; high: number }[],
    districts: allDistricts().map(({ name, nameSi, nameTa }) => ({ name, nameSi, nameTa })),
    nic,
    setupDone,
  };
}
