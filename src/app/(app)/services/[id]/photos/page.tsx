import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentSellerProfile } from "@/lib/auth";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { buttonVariants } from "@/components/ui/button";
import { getDictionary } from "@/i18n/server";
import { servicePhotoUrl } from "../../photo-url";
import { PhotoManager } from "./photo-manager";

/** Ad Photos: the seller adds or removes the portfolio photos of one of their ads. */
export default async function ServicePhotosPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ added?: string }>;
}) {
  const [{ id }, { added }] = await Promise.all([params, searchParams]);
  const t = await getDictionary();
  const p = t.seller.photos;
  const seller = await getCurrentSellerProfile();
  if (!seller) notFound();

  const supabase = await createClient();
  const { data: service } = await supabase
    .from("services")
    .select("id, title, status")
    .eq("id", id)
    .eq("seller_id", seller.id)
    .maybeSingle();
  if (!service) notFound();

  const { data: rows } = await supabase
    .from("service_photos")
    .select("id, path")
    .eq("service_id", id)
    .order("sort_order")
    .order("created_at");
  const photos = ((rows ?? []) as { id: string; path: string }[]).map((r) => ({
    id: r.id,
    url: servicePhotoUrl(r.path),
  }));

  return (
    <div className="pb-6">
      <AppHeader title={p.title} subtitle={service.title} backHref="/services" backLabel={t.seller.services.title} />
      <div className="px-5">
        {added === "partial" ? (
          <p role="status" className="mt-4 flex items-start gap-2 rounded-xl bg-warning-bg p-3 text-sm text-warning">
            <Icon name="warning" className="mt-px flex-none text-base" />
            {p.someFailed}
          </p>
        ) : null}
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{p.body}</p>
        <section className="mt-4 rounded-xl border border-border bg-surface p-3.5">
          <PhotoManager serviceId={service.id} initial={photos} />
        </section>
        <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
          <Icon name="lock" className="mt-px flex-none text-[14px]" />
          {p.privacy}
        </p>
        <div className="mt-5 flex flex-col gap-2">
          {service.status === "active" ? (
            <Link href={`/service/${service.id}`} className={buttonVariants({ variant: "primary", block: true })}>
              {p.viewAd}
            </Link>
          ) : null}
          <Link href="/services" className={buttonVariants({ variant: "outline", block: true })}>
            {p.done}
          </Link>
        </div>
      </div>
    </div>
  );
}
