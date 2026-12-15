import { sellingModeBlock } from "@/components/buying-only";
import Link from "next/link";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { AppHeader } from "@/components/nav/app-header";
import { ServiceCard } from "@/components/service-card";
import { listingArt } from "@/lib/subcategory-art";
import { coverPhotos } from "@/lib/server/service-covers";
import { getDictionary } from "@/i18n/server";

export default async function SavedPage() {
  const blocked = await sellingModeBlock();
  if (blocked) return blocked;
  const profile = await getCurrentProfile();
  const supabase = await createClient();
  const t = await getDictionary();
  const tsv = t.browse.saved;

  const { data } = profile
    ? await supabase
        .from("saved_services")
        .select(
          "service_id, service:services(id, title, price, price_unit, location_area, custom_subcategory, category:categories(name, slug), subcategory:subcategories(*), seller:seller_profiles(rating, total_reviews, nic_verified, plan:plans(key), profile:profiles(full_name, avatar_url)))",
        )
        .eq("buyer_id", profile.id)
        .order("created_at", { ascending: false })
    : { data: null };

  const saved = (data ?? []) as unknown as {
    service_id: string;
    service: {
      id: string;
      title: string;
      price: number;
      price_unit: string;
      location_area: string | null;
      category: { name: string; slug: string } | null;
      subcategory: { name: string; slug: string; image_url?: string | null } | null;
      custom_subcategory: string | null;
      seller: {
        rating: number;
        total_reviews: number;
        nic_verified: boolean;
        plan: { key: string } | null;
        profile: { full_name: string; avatar_url: string | null } | null;
      } | null;
    } | null;
  }[];
  const services = saved.flatMap(({ service }) => (service ? [service] : []));
  const covers = await coverPhotos(supabase, services.map((s) => s.id));
  const cardLabels = { ...t.browse.card, sponsored: t.browse.common.sponsored };

  return (
    <div>
      <AppHeader title={tsv.title} subtitle={tsv.subtitle} backHref="/account" backLabel={t.nav.account} />

      <div className="px-5 pb-6 pt-[18px] lg:pt-8">
        {services.length === 0 ? (
          <EmptyState
            icon="favorite"
            title={tsv.emptyTitle}
            description={tsv.emptyBody}
            action={
              <Link href="/browse" className={buttonVariants({ variant: "secondary" })}>
                {tsv.browseAction}
              </Link>
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-[13px] lg:grid-cols-4 lg:gap-5">
              {services.map((s) => (
                <ServiceCard
                  key={s.id}
                  id={s.id}
                  title={s.title}
                  subtitle={s.category?.name}
                  price={s.price}
                  perHour={s.price_unit === "hour"}
                  rating={s.seller?.rating}
                  reviews={s.seller?.total_reviews}
                  sellerName={s.seller?.profile?.full_name ?? t.browse.common.sewaPro}
                  sellerArea={s.location_area}
                  sellerAvatar={s.seller?.profile?.avatar_url}
                  verified={Boolean(s.seller?.nic_verified)}
                  pro={Boolean(s.seller?.plan?.key && s.seller.plan.key !== "starter")}
                  art={covers.get(s.id) ?? listingArt(s)}
                  saved
                  labels={cardLabels}
                />
              ))}
            </div>
            <p className="mt-4 px-1 text-center text-xs leading-relaxed text-muted-foreground lg:mt-8">{tsv.footer}</p>
          </>
        )}
      </div>
    </div>
  );
}
