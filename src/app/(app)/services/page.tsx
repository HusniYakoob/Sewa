import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { isOn } from "@/lib/server/settings";
import { getCurrentSellerProfile } from "@/lib/auth";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { formatLKR, serviceLimitFor } from "@/lib/pricing";
import type { ServiceStatus } from "@/lib/supabase/types";
import { getDictionary } from "@/i18n/server";
import { fill } from "@/i18n/format";

type Row = {
  id: string;
  title: string;
  price: number;
  status: ServiceStatus;
  total_bookings: number;
};

const STATUS_BADGE: Record<ServiceStatus, "success" | "neutral" | "warning"> = {
  active: "success",
  draft: "neutral",
  paused: "warning",
};

export default async function ServicesPage() {
  const t = await getDictionary();
  const s = t.seller.services;
  const STATUS_LABEL: Record<ServiceStatus, string> = {
    active: s.statusActive,
    draft: s.statusDraft,
    paused: s.statusPaused,
  };
  const seller = await getCurrentSellerProfile();
  const supabase = await createClient();
  const [{ data }, { data: planData }] = await Promise.all([
    supabase
      .from("services")
      .select("id, title, price, status, total_bookings")
      .eq("seller_id", seller?.id ?? "")
      .order("created_at", { ascending: false }),
    seller?.plan_id
      ? supabase.from("plans").select("ad_limit, key").eq("id", seller.plan_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const services = (data ?? []) as unknown as Row[];
  const boostsOn = await isOn("boosts");
  const limit = planData?.ad_limit ?? serviceLimitFor(false);
  const isFree = !planData?.key || planData.key === "starter";
  const atLimit = services.length >= limit;
  const used = fill(s.adsUsed, { used: services.length, limit });

  return (
    <div className="pb-24">
      <AppHeader title={s.title} subtitle={s.subtitle} />

      <div className="px-5">
        <div className="mt-4 flex flex-wrap gap-2">
          {!atLimit ? (
            <Link href="/services/new" className={buttonVariants({ variant: "primary" })}>
              <Icon name="add" /> {s.createAd}
            </Link>
          ) : null}
          <Link href="/seller-profile" className={buttonVariants({ variant: "outline" })}>
            {s.editProfile}
          </Link>
        </div>

        {/* Plan usage */}
        <section className="mt-5 rounded-xl border border-border bg-surface p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold uppercase text-muted-foreground">{s.yourPlan}</p>
              <h2 className="mt-1 text-[17px]">{used}</h2>
            </div>
            <Badge variant={isFree ? "neutral" : "brand"} className="flex-none capitalize">
              {isFree ? s.freePlan : (planData?.key ?? "Pro")}
            </Badge>
          </div>
          <div
            className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-muted"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={limit}
            aria-valuenow={services.length}
            aria-label={used}
          >
            <div
              className="h-full rounded-full bg-brand"
              style={{ width: `${Math.min(100, (services.length / limit) * 100)}%` }}
            />
          </div>
          {isFree ? (
            <Link
              href="/plans"
              className="mt-1.5 inline-flex min-h-11 items-center gap-1 text-[13px] font-extrabold underline-offset-2 hover:underline"
            >
              {s.upgrade}
              <Icon name="chevron_right" className="text-[15px]" />
            </Link>
          ) : null}
        </section>

        {/* Listings */}
        <section className="mt-6">
          <h2 className="text-[23px]">{s.yourAds}</h2>
          {services.length === 0 ? (
            <EmptyState
              icon="campaign"
              title={s.emptyTitle}
              description={s.emptyBody}
              action={
                <Link href="/services/new" className={buttonVariants({ variant: "primary" })}>
                  {s.createAd}
                </Link>
              }
            />
          ) : null}
          <ul className="mt-2 border-t border-border">
            {services.map((svc) => (
              <li
                key={svc.id}
                className="flex min-h-[55px] items-center gap-[11px] border-b border-border py-[11px]"
              >
                <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
                  <Icon name="work" className="text-[17px]" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="break-words font-extrabold leading-snug">{svc.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {fill(s.fromPrice, { price: formatLKR(svc.price) })} ·{" "}
                    {svc.total_bookings === 1
                      ? s.bookingOne
                      : fill(s.bookingMany, { count: svc.total_bookings })}
                  </p>
                </div>
                <div className="flex flex-none flex-col items-end">
                  <Badge variant={STATUS_BADGE[svc.status]}>{STATUS_LABEL[svc.status]}</Badge>
                  <div className="-mb-2 flex items-center gap-3">
                    <Link
                      href={`/services/${svc.id}/photos`}
                      aria-label={fill(t.seller.photos.manageFor, { title: svc.title })}
                      className="inline-flex min-h-11 items-center gap-1 text-xs font-extrabold underline-offset-2 hover:underline"
                    >
                      <Icon name="photo_camera" className="text-[14px]" />
                      {t.seller.photos.manage}
                    </Link>
                    {boostsOn && svc.status === "active" ? (
                      <Link
                        href={`/boost/${svc.id}`}
                        className="inline-flex min-h-11 items-center gap-1 text-xs font-extrabold underline-offset-2 hover:underline"
                      >
                        <Icon name="bolt" className="text-[14px]" />
                        {s.boost}
                      </Link>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
            <li>
              <Link
                href="/plans"
                className="flex min-h-[55px] items-center gap-[11px] border-b border-border py-[11px] hover:bg-formula"
              >
                <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
                  <Icon name="layers" className="text-[17px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block font-extrabold leading-snug">{s.sellerPlans}</b>
                  <small className="mt-0.5 block text-xs text-muted-foreground">{s.sellerPlansSub}</small>
                </span>
                <Icon name="chevron_right" className="text-[15px]" />
              </Link>
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
