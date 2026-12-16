import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSellerProfile } from "@/lib/auth";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { loadSellerCard } from "@/lib/server/seller-card";
import { getDictionary } from "@/i18n/server";
import { fill } from "@/i18n/format";
import { WorkPhotos } from "./work-photos";

/** Work Photos: the seller's portfolio of past jobs, limited by plan. */
export default async function SellerPhotosPage() {
  const [seller, t] = await Promise.all([getCurrentSellerProfile(), getDictionary()]);
  if (!seller) redirect("/account");
  const card = await loadSellerCard({ id: seller.id });
  if (!card) redirect("/account");
  const w = t.sp.photos;
  return (
    <div className="pb-24">
      <AppHeader title={w.title} subtitle={w.intro} backHref="/seller-profile" backLabel={t.sp.hub.title} />
      <div className="px-5 pt-5">
        {!card.isPublic ? (
          <p className="mb-4 flex items-start gap-2 rounded-xl bg-surface-muted p-3 text-[13px]">
            <Icon name="lock" className="mt-0.5 flex-none text-[15px]" />
            {w.privateNote}
          </p>
        ) : null}
        <WorkPhotos initial={card.photos.map((p) => ({ id: p.id, url: p.url }))} max={card.photoLimit} />
        <div className="mt-5 flex items-center gap-3 rounded-xl border border-border p-3.5">
          <Icon name="workspace_premium" className="flex-none text-[18px]" />
          <p className="min-w-0 flex-1 text-[13px]">{fill(w.plan, { max: card.photoLimit })}</p>
          {card.isPro ? null : (
            <Link href="/plans" className="flex-none text-[13px] font-extrabold underline underline-offset-4">
              {w.planMore}
            </Link>
          )}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{w.rules}</p>
      </div>
    </div>
  );
}
