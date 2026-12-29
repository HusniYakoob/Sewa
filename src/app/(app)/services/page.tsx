import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { isOn } from "@/lib/server/settings";
import { getCurrentSellerProfile } from "@/lib/auth";
import { getSetup } from "@/lib/server/setup";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { formatLKR, serviceLimitFor } from "@/lib/pricing";
import { listingArt } from "@/lib/subcategory-art";
import { cn } from "@/lib/utils";
import type { ServiceStatus } from "@/lib/supabase/types";
import { getDictionary } from "@/i18n/server";
import { fill } from "@/i18n/format";
import { AdOptions, type AdState } from "./ad-options";
import { servicePhotoUrl } from "./photo-url";

type Row = {
  id: string;
  title: string;
  price: number;
  status: ServiceStatus;
  review_status: string;
  review_note: string | null;
  hidden_at: string | null;
  hidden_reason: string | null;
  total_bookings: number;
  category: { slug: string; name: string } | null;
  subcategory: { slug: string; name: string; image_url?: string | null } | null;
  custom_subcategory: string | null;
};

/** One state for the list, from the ad's visibility and its review. */
function stateOf(row: Row): AdState {
  if (row.hidden_at && row.review_status !== "removed") return "hidden";
  switch (row.review_status) {
    case "removed":
      return "removed";
    case "changes_needed":
      return "changes";
    case "pending":
      return "review";
    case "draft":
      return "draft";
    default:
      return row.status === "active" ? "live" : row.status === "paused" ? "paused" : "waiting";
  }
}

const BADGE: Record<AdState, "success" | "neutral" | "warning" | "danger" | "brand"> = {
  live: "success",
  review: "brand",
  draft: "neutral",
  changes: "warning",
  waiting: "warning",
  paused: "neutral",
  hidden: "danger",
  removed: "danger",
};

export default async function ServicesPage() {
  const t = await getDictionary();
  const s = t.seller.services;
  const seller = await getCurrentSellerProfile();
  const setupLeft = (await getSetup())?.missing.length ?? 0;
  const supabase = await createClient();
  const [{ data }, { data: planData }, boostsOn] = await Promise.all([
    supabase
      .from("services")
      .select("id, title, price, status, review_status, review_note, hidden_at, hidden_reason, total_bookings, custom_subcategory, category:categories(slug, name), subcategory:subcategories(*)")
      .eq("seller_id", seller?.id ?? "")
      .is("deleted_at", null)
      .order("created_at", { ascending: false }),
    seller?.plan_id
      ? supabase.from("plans").select("ad_limit, key").eq("id", seller.plan_id).maybeSingle()
      : Promise.resolve({ data: null }),
    isOn("boosts"),
  ]);

  const services = (data ?? []) as unknown as Row[];
  const { data: photoRows } = services.length
    ? await supabase
        .from("service_photos")
        .select("service_id, path, sort_order")
        .in("service_id", services.map((r) => r.id))
        .order("sort_order")
    : { data: [] };
  const covers = new Map<string, string>();
  for (const p of (photoRows ?? []) as { service_id: string; path: string }[]) {
    if (!covers.has(p.service_id)) covers.set(p.service_id, servicePhotoUrl(p.path));
  }

  const plan = planData as { ad_limit?: number; key?: string } | null;
  const limit = plan?.ad_limit ?? serviceLimitFor(false);
  const isFree = !plan?.key || plan.key === "starter";
  const atLimit = services.length >= limit;
  const used = fill(s.adsUsed, { used: services.length, limit });
  const LABEL: Record<AdState, string> = {
    live: s.statusLive,
    review: s.statusReview,
    draft: s.statusDraft,
    changes: s.statusChanges,
    waiting: setupLeft > 0 && seller?.nic_verified ? t.setup.statusWaiting : s.statusWaitingNic,
    paused: s.statusPaused,
    hidden: s.statusHidden,
    removed: s.statusRemoved,
  };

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

        {/* Setup steps come first: ads cannot go live without them */}
        {seller && setupLeft > 0 ? (
          <Link
            href="/setup"
            className="mt-5 flex items-start gap-3 rounded-xl bg-surface-muted p-3.5 hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Icon name="badge" className="mt-px flex-none text-[20px]" />
            <span className="min-w-0 flex-1">
              <b className="block text-sm font-extrabold">{t.setup.cardTitle}</b>
              <small className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                {setupLeft === 1 ? t.setup.cardBodyOne : fill(t.setup.cardBody, { count: setupLeft })}
              </small>
            </span>
            <Icon name="chevron_right" className="mt-0.5 flex-none text-[15px]" />
          </Link>
        ) : null}

        {/* Plan usage */}
        <section className="mt-5 rounded-xl border border-border bg-surface p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold uppercase text-muted-foreground">{s.yourPlan}</p>
              <h2 className="mt-1 text-[17px]">{used}</h2>
            </div>
            <Badge variant={isFree ? "neutral" : "brand"} className="flex-none capitalize">
              {isFree ? s.freePlan : (plan?.key ?? "Pro")}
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
            <div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, (services.length / limit) * 100)}%` }} />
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
            {services.map((svc) => {
              const state = stateOf(svc);
              const cover =
                covers.get(svc.id) ??
                listingArt(svc);
              const note =
                state === "review"
                  ? s.noteReview
                  : state === "changes"
                    ? fill(s.noteChanges, { note: svc.review_note ?? "" })
                    : state === "waiting"
                      ? seller?.nic_verified ? t.setup.noteWaiting : s.noteWaitingNic
                      : state === "removed"
                        ? fill(s.noteRemoved, { note: svc.review_note ?? "" })
                        : state === "hidden"
                          ? fill(s.noteHidden, { note: svc.hidden_reason ?? "" })
                        : state === "draft"
                          ? s.noteDraft
                          : state === "paused"
                            ? s.notePaused
                            : null;
              const next =
                state === "draft"
                  ? { href: `/services/${svc.id}/edit`, label: s.continueDraft }
                  : state === "changes"
                    ? { href: `/services/${svc.id}/edit`, label: s.editAndSend }
                    : state === "live"
                      ? { href: `/service/${svc.id}`, label: s.viewAd }
                      : state === "hidden"
                        ? { href: "/support", label: s.contactSupport }
                        : null;
              return (
                <li key={svc.id} className="border-b border-border py-3">
                  <div className="flex items-start gap-3">
                    <span className="h-14 w-14 flex-none overflow-hidden rounded-lg bg-surface-muted">
                      {cover ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={cover} alt="" className="h-full w-full object-cover" loading="lazy" />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center">
                          <Icon name="work" className="text-[19px]" />
                        </span>
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <Badge variant={BADGE[state]}>{LABEL[state]}</Badge>
                      <p className="mt-1 break-words font-extrabold leading-snug">{svc.title}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {Number(svc.price) > 0 ? `${fill(s.fromPrice, { price: formatLKR(svc.price) })} · ` : ""}
                        {svc.total_bookings === 1 ? s.bookingOne : fill(s.bookingMany, { count: svc.total_bookings })}
                      </p>
                    </div>
                    <div className="-mr-2 -mt-1.5">
                      <AdOptions id={svc.id} title={svc.title} state={state} boost={boostsOn} />
                    </div>
                  </div>
                  {note ? (
                    <p
                      className={cn(
                        "mt-2.5 flex items-start gap-1.5 rounded-lg px-3 py-2 text-xs leading-relaxed",
                        state === "changes" || state === "waiting"
                          ? "bg-warning-bg text-warning"
                          : state === "removed" || state === "hidden"
                            ? "bg-danger-bg text-danger"
                            : "bg-surface-muted text-muted-foreground",
                      )}
                    >
                      <Icon
                        name={state === "review" ? "hourglass_top" : state === "draft" ? "edit_note" : state === "paused" ? "pause_circle" : state === "hidden" ? "visibility_off" : "info"}
                        className="mt-px flex-none text-[14px]"
                      />
                      <span className="min-w-0 whitespace-pre-line break-words">{note}</span>
                    </p>
                  ) : null}
                  {next ? (
                    <Link
                      href={next.href}
                      className="-mb-1 mt-1 inline-flex min-h-11 items-center gap-1 text-[13px] font-extrabold underline-offset-2 hover:underline"
                    >
                      {next.label}
                      <Icon name="chevron_right" className="text-[15px]" />
                    </Link>
                  ) : null}
                </li>
              );
            })}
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
