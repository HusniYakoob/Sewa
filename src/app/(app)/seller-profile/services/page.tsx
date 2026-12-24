import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentSellerProfile } from "@/lib/auth";
import { AppHeader } from "@/components/nav/app-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getDictionary } from "@/i18n/server";
import { formatLKR } from "@/lib/pricing";
import { ServiceSwitch } from "./service-switch";
import { MarqueeText } from "@/components/ui/marquee-text";

type Row = {
  id: string;
  title: string;
  price: number;
  status: string;
  review_status: string;
  hidden_at: string | null;
};

/**
 * Show or Hide Services: every ad with a switch. Live ads can be hidden
 * (paused) and shown again; ads in review, drafts and ads hidden by Sewa
 * show their state and a link to edit instead.
 */
export default async function SellerServicesPage() {
  const [seller, t] = await Promise.all([getCurrentSellerProfile(), getDictionary()]);
  if (!seller) redirect("/account");
  const w = t.sp.services;
  const supabase = await createClient();
  const { data } = await supabase
    .from("services")
    .select("id, title, price, status, review_status, hidden_at")
    .eq("seller_id", seller.id)
    .neq("review_status", "removed")
    .order("created_at", { ascending: false });
  const rows = (data ?? []) as Row[];

  return (
    <div className="pb-24">
      <AppHeader title={w.title} subtitle={w.intro} backHref="/seller-profile" backLabel={t.sp.hub.title} />
      <div className="px-5 pt-5">
        {rows.length === 0 ? (
          <EmptyState
            icon="storefront"
            title={w.none}
            description={w.noneBody}
            action={
              <Link href="/services/new" className={buttonVariants({})}>
                {w.create}
              </Link>
            }
          />
        ) : (
          <ul className="overflow-hidden rounded-xl border border-border">
            {rows.map((r) => {
              const blocked = Boolean(r.hidden_at);
              const toggle = !blocked && r.review_status === "approved";
              const label = blocked
                ? w.blocked
                : r.review_status === "pending"
                  ? w.inReview
                  : r.review_status === "changes_needed"
                    ? w.changes
                    : r.review_status === "draft"
                      ? w.draft
                      : r.status === "active"
                        ? w.live
                        : w.hidden;
              const tone = blocked ? "danger" : r.status === "active" && toggle ? "success" : "neutral";
              return (
                <li key={r.id} className="flex min-h-[68px] items-center gap-3 border-b border-border px-4 py-3 last:border-b-0">
                  <div className="min-w-0 flex-1">
                    <MarqueeText className="font-extrabold">{r.title}</MarqueeText>
                    <p className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                      <Badge variant={tone}>{label}</Badge>
                      <span>{formatLKR(r.price)}</span>
                    </p>
                  </div>
                  {toggle ? (
                    <ServiceSwitch id={r.id} shown={r.status === "active"} title={r.title} />
                  ) : (
                    <Link
                      href={`/services/${r.id}/edit`}
                      className="flex-none rounded-full border border-border-strong px-3.5 py-1.5 text-[13px] font-extrabold hover:bg-hover"
                    >
                      {w.edit}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <Link href="/services" className={buttonVariants({ variant: "outline", block: true, className: "mt-4" })}>
          {w.manageAll}
        </Link>
      </div>
    </div>
  );
}
