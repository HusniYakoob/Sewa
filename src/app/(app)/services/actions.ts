"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { districtByName, placeById } from "@/lib/places";
import { MIN_HOURS_OPTIONS, serviceLimitFor } from "@/lib/pricing";
import { allow, tooMany } from "@/lib/server/rate-limit";
import { maintenanceMessage } from "@/lib/server/settings";
import { textProblem } from "@/lib/server/content-check";
import { getDictionary } from "@/i18n/server";
import { fill } from "@/i18n/format";
import { MAX_AREAS, MIN_DESCRIPTION, OTHER, type AdArea, type AdStep } from "./ad-shared";

export interface ServiceFormState {
  error?: string;
  /** The step to open so the seller sees the problem. */
  step?: AdStep;
  /** The ad's id once it exists (photos are sent next, one by one). */
  serviceId?: string;
  /** What was saved. */
  saved?: "draft" | "review" | "changes";
  /** True when the seller's NIC is not verified yet, so the ad cannot go live on its own. */
  waitingNic?: boolean;
}

const TIERS = ["basic", "standard", "premium"] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Row = { tier: (typeof TIERS)[number]; name: string; description: string; price: number };
type AreaRow = { place_id: string | null; district: string | null; name: string; lat: number; lng: number };

/** Areas from the form: places from the list and whole districts, checked against the server's list. */
function readAreas(raw: FormDataEntryValue | null): AreaRow[] {
  let list: AdArea[] = [];
  try {
    const parsed = JSON.parse(String(raw ?? "[]"));
    if (Array.isArray(parsed)) list = parsed as AdArea[];
  } catch {
    list = [];
  }
  const out: AreaRow[] = [];
  const seen = new Set<string>();
  for (const a of list.slice(0, MAX_AREAS)) {
    if (a?.kind === "district") {
      const d = districtByName(a.name);
      if (!d || seen.has(`d:${d.name}`)) continue;
      seen.add(`d:${d.name}`);
      out.push({ place_id: null, district: d.name, name: `All of ${d.name} District`, lat: d.lat, lng: d.lng });
    } else if (a?.kind === "place") {
      const p = placeById(a.id);
      if (!p || seen.has(`p:${p.id}`)) continue;
      seen.add(`p:${p.id}`);
      out.push({ place_id: p.id, district: p.district || null, name: p.name, lat: p.lat, lng: p.lng });
    }
  }
  return out;
}

/** The area line shown on cards: up to three names, then "+2". */
function areaLine(areas: { name: string }[]): string {
  if (!areas.length) return "";
  const shown = areas.slice(0, 3).map((a) => a.name).join(", ");
  return areas.length > 3 ? `${shown} +${areas.length - 3}` : shown;
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

async function sellerOf(supabase: Supabase, userId: string) {
  const { data } = await supabase
    .from("seller_profiles")
    .select("id, nic_verified, suspended, plan:plans(ad_limit)")
    .eq("user_id", userId)
    .maybeSingle();
  return data as unknown as {
    id: string;
    nic_verified: boolean;
    suspended: boolean;
    plan: { ad_limit: number } | null;
  } | null;
}

/**
 * Save an ad from the wizard: a new one or an edit. `intent` is "draft"
 * (keep it to finish later; only a title and category are needed) or
 * "submit" (send it to Sewa for review; everything is checked). Editing an
 * ad that is already approved saves the changes and keeps it live; the
 * console sees that it was edited.
 */
export async function saveAd(_prev: ServiceFormState, formData: FormData): Promise<ServiceFormState> {
  const t = await getDictionary();
  const e = t.seller.services;
  const intent = formData.get("intent") === "submit" ? "submit" : "draft";
  const serviceId = String(formData.get("service_id") ?? "");
  const editing = UUID.test(serviceId);

  const title = String(formData.get("title") ?? "").replace(/\s+/g, " ").trim();
  const description = String(formData.get("description") ?? "").trim();
  const categoryId = String(formData.get("category_id") ?? "");
  const subcategoryRaw = String(formData.get("subcategory_id") ?? "");
  const customCategory = String(formData.get("custom_category") ?? "").replace(/\s+/g, " ").trim();
  const customSubcategory = String(formData.get("custom_subcategory") ?? "").replace(/\s+/g, " ").trim();
  const areas = readAreas(formData.get("areas"));
  const unit = formData.get("price_unit") === "hour" ? "hour" : "job";
  const minHours = unit === "hour" ? Number(formData.get("min_hours")) : null;
  const packages: Row[] = TIERS.map((tier) => ({
    tier,
    name: tier[0].toUpperCase() + tier.slice(1),
    description: String(formData.get(`${tier}_description`) ?? "").trim().slice(0, 1000),
    price: Number(String(formData.get(`${tier}_price`) ?? "").replace(/,/g, "")),
  }));

  // What every save needs.
  if (title.length < 3 || title.length > 120) return { error: e.errTitleLength, step: "basics" };
  if (!UUID.test(categoryId)) return { error: e.errTitleCategory, step: "basics" };
  if (description.length > 5000) return { error: e.errShortenDescription, step: "basics" };
  if (customCategory.length > 60 || customSubcategory.length > 60) return { error: e.errOtherLength, step: "basics" };
  if (packages.some((p) => p.price && (!Number.isFinite(p.price) || p.price < 0 || p.price >= 10_000_000))) {
    return { error: e.errPrice, step: "pricing" };
  }

  const supabase = await createClient();
  const { data: cats } = await supabase
    .from("categories")
    .select("id, slug, subcategories(id)")
    .eq("id", categoryId)
    .eq("is_active", true)
    .maybeSingle();
  const category = cats as { id: string; slug: string; subcategories: { id: string }[] } | null;
  if (!category) return { error: e.errTitleCategory, step: "basics" };
  const otherCategory = category.slug === "other";
  const otherSub = subcategoryRaw === OTHER;
  const subcategoryId =
    UUID.test(subcategoryRaw) && category.subcategories.some((s) => s.id === subcategoryRaw) ? subcategoryRaw : null;

  // What sending for review needs as well (and every save of an ad that is
  // already with Sewa or live, so it never loses its prices or areas).
  const incomplete = (): ServiceFormState | null => {
    if (otherCategory && customCategory.length < 2) return { error: e.errOtherCategory, step: "basics" };
    if (otherSub && customSubcategory.length < 2) return { error: e.errOtherSubcategory, step: "basics" };
    if (description.length < MIN_DESCRIPTION) {
      return { error: fill(e.errDescriptionShort, { count: MIN_DESCRIPTION }), step: "basics" };
    }
    if (!areas.length) return { error: e.errPlace, step: "areas" };
    if (unit === "hour" && !(MIN_HOURS_OPTIONS as readonly number[]).includes(minHours ?? 0)) {
      return { error: e.errMinHours, step: "pricing" };
    }
    if (packages.some((p) => !(p.price > 0))) return { error: e.errPrice, step: "pricing" };
    return null;
  };
  if (intent === "submit") {
    const missing = incomplete();
    if (missing) return missing;
  }

  // Rude words anywhere, and contact details: buyers reach sellers through Sewa.
  const problem = await textProblem(
    [title, description, customCategory, customSubcategory, ...packages.map((p) => p.description)],
    { contacts: true },
  );
  if (problem) return { error: problem, step: "basics" };

  const paused = await maintenanceMessage();
  if (paused) return { error: paused };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: t.common.signedOut };
  if (!(await allow(`ad-save:${user.id}`, 60, 3600))) return { error: await tooMany() };
  const seller = await sellerOf(supabase, user.id);
  if (!seller) return { error: t.seller.shared.sellerNotFound };

  const fields = {
    title,
    description,
    category_id: category.id,
    subcategory_id: otherSub ? null : subcategoryId,
    custom_category: otherCategory && customCategory.length >= 2 ? customCategory : null,
    custom_subcategory: otherSub && customSubcategory.length >= 2 ? customSubcategory : null,
    price: packages[0].price > 0 ? packages[0].price : 0,
    price_unit: unit,
    min_hours: unit === "hour" && (MIN_HOURS_OPTIONS as readonly number[]).includes(minHours ?? 0) ? minHours : null,
    location_area: areaLine(areas) || null,
  };

  const admin = createAdminClient();
  let id = serviceId;
  let reviewStatus = "draft";
  let status = "draft";

  if (editing) {
    const { data: current } = await supabase
      .from("services")
      .select("id, review_status, status, deleted_at")
      .eq("id", serviceId)
      .eq("seller_id", seller.id)
      .maybeSingle();
    const ad = current as { id: string; review_status: string; status: string; deleted_at: string | null } | null;
    if (!ad || ad.deleted_at) return { error: e.errNotFound };
    if (ad.review_status === "removed") return { error: e.errRemoved };
    if (intent === "draft" && (ad.review_status === "pending" || ad.review_status === "approved")) {
      const missing = incomplete();
      if (missing) return missing;
    }
    status = ad.status;
    // A draft or a returned ad goes for review when the seller sends it; an
    // ad already waiting keeps waiting; an approved ad stays approved.
    const next =
      intent === "submit" && (ad.review_status === "draft" || ad.review_status === "changes_needed")
        ? "pending"
        : ad.review_status;
    const { error } = await supabase
      .from("services")
      .update({ ...fields, review_status: next })
      .eq("id", serviceId)
      .eq("seller_id", seller.id);
    if (error) return { error: e.errSave };
    reviewStatus = next;
  } else {
    const { count } = await supabase
      .from("services")
      .select("id", { count: "exact", head: true })
      .eq("seller_id", seller.id)
      .is("deleted_at", null);
    const limit = seller.plan?.ad_limit ?? serviceLimitFor(false);
    if ((count ?? 0) >= limit) return { error: fill(e.errLimit, { limit }) };
    reviewStatus = intent === "submit" ? "pending" : "draft";
    const { data: created, error } = await supabase
      .from("services")
      .insert({ ...fields, seller_id: seller.id, status: "draft", review_status: reviewStatus })
      .select("id")
      .single();
    if (error || !created) return { error: e.errCreate };
    id = created.id as string;
  }

  // Packages: one row per tier, updated in place so old bookings keep theirs.
  const rows = packages
    .filter((p) => p.price > 0)
    .map((p, i) => ({
      service_id: id,
      tier: p.tier,
      name: p.name,
      description: p.description,
      price: p.price,
      price_unit: unit,
      sort_order: i + 1,
    }));
  const { data: oldPackages } = await admin.from("service_packages").select("tier, price, description").eq("service_id", id);
  const priceKey = (list: { tier: string; price: number; description: string }[]) =>
    list.map((p) => `${p.tier}:${Number(p.price)}:${p.description}`).sort().join("|");
  const pricesChanged = priceKey((oldPackages ?? []) as Row[]) !== priceKey(rows);
  if (rows.length && pricesChanged) {
    const { error: pkgError } = await supabase.from("service_packages").upsert(rows, { onConflict: "service_id,tier" });
    if (pkgError) return { error: e.errSave, serviceId: id };
  }

  // Areas and the ad's own point (the first area): written by the server
  // after checking each one against the places list above.
  const { data: oldAreas } = await admin.from("service_areas").select("place_id, district").eq("service_id", id);
  const areaKey = (a: { place_id: string | null; district: string | null }) => a.place_id ?? `d:${a.district}`;
  const before = ((oldAreas ?? []) as { place_id: string | null; district: string | null }[]).map(areaKey).sort().join("|");
  const after = areas.map(areaKey).sort().join("|");
  if (before !== after) {
    await admin.from("service_areas").delete().eq("service_id", id);
    if (areas.length) {
      await admin.from("service_areas").insert(areas.map((a, i) => ({ ...a, service_id: id, sort_order: i })));
    }
  }
  const first = areas[0];
  await admin
    .from("services")
    .update({
      place_id: first?.place_id ?? null,
      lat: first?.lat ?? null,
      lng: first?.lng ?? null,
      // Changed prices or areas of an approved ad are shown to the console too.
      ...(editing && reviewStatus === "approved" && (before !== after || pricesChanged)
        ? { edited_at: new Date().toISOString() }
        : {}),
    })
    .eq("id", id)
    .eq("seller_id", seller.id);

  revalidatePath("/services");
  revalidatePath(`/service/${id}`);
  revalidatePath("/admin/ads");

  if (intent === "draft") return { serviceId: id, saved: "draft" };
  if (reviewStatus === "approved") {
    return { serviceId: id, saved: "changes", waitingNic: status === "draft" && !seller.nic_verified };
  }
  return { serviceId: id, saved: "review", waitingNic: !seller.nic_verified };
}

/** The signed-in seller's ad, checked to be theirs and not deleted. */
async function ownAd(serviceId: string) {
  if (!UUID.test(serviceId)) return null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const seller = await sellerOf(supabase, user.id);
  if (!seller) return null;
  const { data } = await supabase
    .from("services")
    .select("id, status, review_status, hidden_at, deleted_at")
    .eq("id", serviceId)
    .eq("seller_id", seller.id)
    .maybeSingle();
  const ad = data as { id: string; status: string; review_status: string; hidden_at: string | null; deleted_at: string | null } | null;
  if (!ad || ad.deleted_at) return null;
  return { supabase, userId: user.id, seller, ad };
}

export interface AdActionState {
  error?: string;
  ok?: boolean;
}

/** Pause a live ad (buyers stop seeing it) or put a paused ad back live. */
export async function setAdPaused(serviceId: string, pause: boolean): Promise<AdActionState> {
  const t = await getDictionary();
  const e = t.seller.services;
  const own = await ownAd(serviceId);
  if (!own) return { error: e.errNotFound };
  if (!(await allow(`ad-pause:${own.userId}`, 60, 3600))) return { error: await tooMany() };
  const { ad, supabase } = own;
  if (pause && ad.status !== "active") return { ok: true };
  if (!pause) {
    if (ad.review_status !== "approved") return { error: e.errNotApproved };
    if (ad.hidden_at) return { error: e.errHidden };
    if (!own.seller.nic_verified) return { error: t.common.nicFirst };
  }
  const { error } = await supabase
    .from("services")
    .update({ status: pause ? "paused" : "active" })
    .eq("id", ad.id);
  if (error) {
    const setupLeft = error.code === "P0001" && /setup steps/i.test(error.message ?? "");
    return { error: setupLeft ? t.setup.errSetup : error.code === "P0001" ? t.common.nicFirst : error.code === "P0003" ? e.errHidden : e.errSave };
  }
  revalidatePath("/services");
  revalidatePath(`/service/${ad.id}`);
  return { ok: true };
}

/** Take an ad that is waiting for review back to a draft, to change it. */
export async function withdrawAd(serviceId: string): Promise<AdActionState> {
  const t = await getDictionary();
  const own = await ownAd(serviceId);
  if (!own) return { error: t.seller.services.errNotFound };
  if (own.ad.review_status !== "pending") return { ok: true };
  const { error } = await own.supabase.from("services").update({ review_status: "draft" }).eq("id", own.ad.id);
  if (error) return { error: t.seller.services.errSave };
  revalidatePath("/services");
  revalidatePath("/admin/ads");
  return { ok: true };
}

/**
 * Delete an ad. One that was never booked or reviewed is removed with its
 * photos; one with bookings is hidden instead, so receipts, reviews and the
 * booking history keep their ad.
 */
export async function deleteAd(serviceId: string): Promise<AdActionState> {
  const t = await getDictionary();
  const e = t.seller.services;
  const own = await ownAd(serviceId);
  if (!own) return { error: e.errNotFound };
  if (!(await allow(`ad-delete:${own.userId}`, 30, 3600))) return { error: await tooMany() };
  const admin = createAdminClient();
  const id = own.ad.id;
  const [{ count: bookings }, { count: reviews }] = await Promise.all([
    admin.from("bookings").select("id", { count: "exact", head: true }).eq("service_id", id),
    admin.from("reviews").select("id", { count: "exact", head: true }).eq("service_id", id),
  ]);
  if ((bookings ?? 0) > 0 || (reviews ?? 0) > 0) {
    const { error } = await admin
      .from("services")
      .update({ deleted_at: new Date().toISOString(), status: "draft" })
      .eq("id", id);
    if (error) return { error: e.errSave };
  } else {
    const { data: photos } = await admin.from("service_photos").select("path").eq("service_id", id);
    const paths = ((photos ?? []) as { path: string }[]).map((p) => p.path);
    const { error } = await admin.from("services").delete().eq("id", id);
    if (error) return { error: e.errSave };
    if (paths.length) await admin.storage.from("service-photos").remove(paths);
  }
  revalidatePath("/services");
  revalidatePath(`/service/${id}`);
  revalidatePath("/admin/ads");
  return { ok: true };
}
