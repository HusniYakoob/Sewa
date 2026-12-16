import Link from "next/link";
import { AppHeader } from "@/components/nav/app-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { Notice } from "@/app/(app)/booking/[id]/booking-ui";
import { getAuthUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatLKR } from "@/lib/pricing";
import { TASK_NEAR_KM, kmBetween } from "@/lib/tasks";
import { cn } from "@/lib/utils";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill, formatDate } from "@/i18n/format";
import { taskWhenLabel } from "../labels";

type Row = {
  id: string;
  buyer_id: string;
  category_id: string;
  title: string;
  area_name: string;
  lat: number | null;
  lng: number | null;
  when_type: string;
  when_date: string | null;
  time_of_day: string;
  budget: number | null;
  budget_unit: "job" | "hour";
  opened_at: string | null;
  category: { name: string } | null;
  subcategory: { name: string } | null;
  offers: { seller_id: string; status: string }[];
};

/** The instant some hours before now, for a query. */
function hoursAgo(h: number): string {
  return new Date(Date.now() - h * 3600_000).toISOString();
}

/** Open tasks in the categories of the provider's live ads, near where those ads work. */
export default async function TasksNearPage() {
  const user = await getAuthUser();
  const t = await getDictionary();
  const w = t.tasks;
  const locale = await getLocale();
  const admin = createAdminClient();

  const { data: sellerRow } = await admin
    .from("seller_profiles")
    .select("id, nic_verified, suspended, profile_public, plan:plans(task_offers_per_day)")
    .eq("user_id", user?.id ?? "")
    .maybeSingle();
  const seller = sellerRow as unknown as {
    id: string;
    nic_verified: boolean;
    suspended: boolean;
    profile_public: boolean;
    plan: { task_offers_per_day: number } | null;
  } | null;

  const { data: adData } = seller
    ? await admin
        .from("services")
        .select("category_id, lat, lng")
        .eq("seller_id", seller.id)
        .eq("status", "active")
        .is("deleted_at", null)
    : { data: [] };
  const ads = (adData ?? []) as { category_id: string; lat: number | null; lng: number | null }[];
  const categories = [...new Set(ads.map((a) => a.category_id))];

  let tasks: Row[] = [];
  if (categories.length) {
    const { data } = await admin
      .from("tasks")
      .select(
        "id, buyer_id, category_id, title, area_name, lat, lng, when_type, when_date, time_of_day, budget, budget_unit, opened_at, category:categories(name), subcategory:subcategories(name), offers:task_offers!task_offers_task_id_fkey(seller_id, status)",
      )
      .eq("status", "open")
      .gt("expires_at", hoursAgo(0))
      .in("category_id", categories)
      .neq("buyer_id", user?.id ?? "")
      .order("opened_at", { ascending: false })
      .limit(100);
    tasks = ((data ?? []) as unknown as Row[]).filter((task) => {
      const points = ads.filter((a) => a.category_id === task.category_id && a.lat != null && a.lng != null);
      if (task.lat == null || task.lng == null || points.length === 0) return true;
      return points.some((a) => kmBetween({ lat: a.lat!, lng: a.lng! }, { lat: task.lat!, lng: task.lng! }) <= TASK_NEAR_KM);
    });
  }

  // Offers sent in the last 24 hours, against the plan's daily limit.
  const limit = seller?.plan?.task_offers_per_day ?? 5;
  const { count: sent } = seller
    ? await admin
        .from("task_offers")
        .select("id", { count: "exact", head: true })
        .eq("seller_id", seller.id)
        .gte("created_at", hoursAgo(24))
    : { count: 0 };
  const left = Math.max(0, limit - (sent ?? 0));
  const day = (d: string) => formatDate(`${d}T12:00:00+05:30`, locale);

  return (
    <div className="pb-24">
      <AppHeader title={w.nearTitle} subtitle={w.nearSub} backHref="/home" backLabel={t.common.back} />
      <div className="flex flex-col gap-3 px-5 pt-3 lg:max-w-[720px]">
        {seller && !seller.nic_verified ? (
          <Notice tone="warning" icon="verified">
            {w.nearNic}
            <Link href="/verify-nic" className="mt-2 block font-extrabold underline underline-offset-2">
              {t.seller.services.verifyNic}
            </Link>
          </Notice>
        ) : null}
        {seller && seller.profile_public === false ? (
          <Notice tone="warning" icon="visibility_off">
            {w.errPrivate}
            <Link href="/seller-profile" className="mt-2 block font-extrabold underline underline-offset-2">
              {t.sp.hub.title}
            </Link>
          </Notice>
        ) : null}
        {seller && categories.length > 0 ? (
          <p className="text-xs font-extrabold text-muted-foreground">{fill(w.offersLeft, { left, limit })}</p>
        ) : null}

        {!seller || categories.length === 0 ? (
          <EmptyState
            icon="briefcase"
            title={w.nearEmptyTitle}
            description={w.nearNoAds}
            action={
              <Link href="/services" className={buttonVariants({ variant: "secondary" })}>
                {t.seller.services.title}
              </Link>
            }
          />
        ) : tasks.length === 0 ? (
          <EmptyState icon="briefcase" title={w.nearEmptyTitle} description={w.nearEmptyBody} />
        ) : (
          <ul className="flex flex-col gap-[11px]">
            {tasks.map((task) => {
              const live = (task.offers ?? []).filter((o) => o.status === "active");
              const offered = live.some((o) => o.seller_id === seller.id);
              const budget = task.budget
                ? fill(task.budget_unit === "hour" ? w.budgetHour : w.budgetJob, { amount: formatLKR(task.budget) })
                : w.noBudget;
              return (
                <li key={task.id}>
                  <Link
                    href={`/tasks/${task.id}`}
                    className={cn(
                      "block rounded-xl border bg-surface p-3.5 tap active:scale-[.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      offered ? "border-success" : "border-border",
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold uppercase text-muted-foreground">{[task.category?.name, task.subcategory?.name].filter(Boolean).join(" · ")}</span>
                      {offered ? <Badge variant="success">{w.youOffered}</Badge> : null}
                    </span>
                    <span className="mt-1.5 block text-base font-extrabold leading-snug tracking-tight [overflow-wrap:anywhere]">
                      {task.title}
                    </span>
                    <span className="mt-1 flex flex-col gap-0.5 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1.5">
                        <Icon name="location_on" className="text-[0.95rem]" />
                        {task.area_name}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Icon name="calendar_month" className="text-[0.95rem]" />
                        {taskWhenLabel(task, w, day)}
                      </span>
                    </span>
                    <span className="mt-2.5 flex items-center justify-between gap-2 text-[13px] font-extrabold">
                      <span>{budget}</span>
                      <span className="text-muted-foreground">
                        {live.length === 0 ? w.noOffers : live.length === 1 ? w.offerOne : fill(w.offersCount, { count: live.length })}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
