import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentSellerProfile } from "@/lib/auth";
import { placeById, toOption, districtByName } from "@/lib/places";
import { AppHeader } from "@/components/nav/app-header";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { AdWizard, type AdInitial, type AreaChoice, type Arrived } from "../../new/ad-wizard";
import { loadWizardData } from "../../ad-data";
import { OTHER } from "../../ad-shared";
import { servicePhotoUrl } from "../../photo-url";
import { getDictionary } from "@/i18n/server";
import type { PriceUnit } from "@/lib/supabase/types";

type Ad = {
  id: string;
  title: string;
  description: string;
  category_id: string;
  subcategory_id: string | null;
  custom_category: string | null;
  custom_subcategory: string | null;
  price_unit: PriceUnit;
  min_hours: number | null;
  status: AdInitial["status"];
  review_status: AdInitial["reviewStatus"];
  review_note: string | null;
  place_id: string | null;
  deleted_at: string | null;
};

/** Edit a service ad: the same wizard as a new ad, filled in. */
export default async function EditServicePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ step?: string; done?: string; nic?: string; draft?: string; photos?: string }>;
}) {
  const { id } = await params;
  const q = await searchParams;
  const t = await getDictionary();
  const seller = await getCurrentSellerProfile();
  if (!seller || !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();

  const { data } = await supabase
    .from("services")
    .select(
      "id, title, description, category_id, subcategory_id, custom_category, custom_subcategory, price_unit, min_hours, status, review_status, review_note, place_id, deleted_at",
    )
    .eq("id", id)
    .eq("seller_id", seller.id)
    .maybeSingle();
  const ad = data as Ad | null;
  if (!ad || ad.deleted_at) notFound();

  if (ad.review_status === "removed") {
    return (
      <div className="pb-24">
        <AppHeader title={t.seller.wizard.titleEdit} backHref="/services" backLabel={t.seller.services.title} />
        <div className="px-5 pt-2">
          <EmptyState
            icon="delete"
            artwork="delete"
            title={t.seller.wizard.removedTitle}
            description={ad.review_note ? `${t.seller.wizard.removedBody} ${ad.review_note}` : t.seller.wizard.removedBody}
            action={
              <Link href="/services" className={buttonVariants({ variant: "primary" })}>
                {t.seller.wizard.viewMyAds}
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const [{ data: packages }, { data: areaRows }, { data: photoRows }, wizard] = await Promise.all([
    supabase.from("service_packages").select("tier, price, description").eq("service_id", id),
    supabase.from("service_areas").select("place_id, district").eq("service_id", id).order("sort_order"),
    supabase.from("service_photos").select("id, path").eq("service_id", id).order("sort_order").order("created_at"),
    loadWizardData(supabase, seller),
  ]);

  const pk = new Map(((packages ?? []) as { tier: string; price: number; description: string }[]).map((p) => [p.tier, p]));
  const price = (tier: string) => (pk.get(tier) && Number(pk.get(tier)?.price) > 0 ? String(Number(pk.get(tier)?.price)) : "");
  const areas: AreaChoice[] = [];
  const rows = (areaRows ?? []) as { place_id: string | null; district: string | null }[];
  // Ads from before areas existed have only their own place.
  for (const r of rows.length ? rows : ad.place_id ? [{ place_id: ad.place_id, district: null }] : []) {
    if (r.place_id) {
      const p = placeById(r.place_id);
      if (p) areas.push({ kind: "place", place: toOption(p) });
    } else if (r.district) {
      const d = districtByName(r.district);
      if (d) areas.push({ kind: "district", district: { name: d.name, nameSi: d.nameSi, nameTa: d.nameTa } });
    }
  }

  const initial: AdInitial = {
    id: ad.id,
    reviewStatus: ad.review_status,
    status: ad.status,
    reviewNote: ad.review_note,
    title: ad.title,
    description: ad.description ?? "",
    categoryId: ad.category_id,
    subcategoryId: ad.custom_subcategory ? OTHER : (ad.subcategory_id ?? ""),
    customCategory: ad.custom_category ?? "",
    customSubcategory: ad.custom_subcategory ?? "",
    unit: ad.price_unit === "hour" ? "hour" : "job",
    minHours: Number(ad.min_hours ?? 1),
    prices: { basic: price("basic"), standard: price("standard"), premium: price("premium") },
    included: {
      basic: pk.get("basic")?.description ?? "",
      standard: pk.get("standard")?.description ?? "",
      premium: pk.get("premium")?.description ?? "",
    },
    areas,
    photos: ((photoRows ?? []) as { id: string; path: string }[]).map((r) => ({ id: r.id, url: servicePhotoUrl(r.path) })),
  };

  // Set by the wizard when a new ad's first save moves it to this page.
  const step = Math.min(4, Math.max(0, Number(q.step) || 0));
  const done = q.done === "review" || q.done === "changes" || q.done === "draft" ? q.done : null;
  const draftAt = Number(q.draft) > 0 ? Number(q.draft) : null;
  const arrived: Arrived | undefined =
    q.step || done || draftAt || q.photos
      ? { step, done: done ? { saved: done, waitingNic: q.nic === "1" } : null, draftAt, photosFailed: q.photos === "failed" }
      : undefined;

  return <AdWizard {...wizard} initial={initial} arrived={arrived} />;
}
