import { redirect } from "next/navigation";
import { getCurrentSellerProfile } from "@/lib/auth";
import { AppHeader } from "@/components/nav/app-header";
import { ShareButtons, ShareCard } from "@/components/seller/share-card";
import { loadSellerCard } from "@/lib/server/seller-card";
import { profilePath, siteUrl } from "@/lib/seller-page";
import { getDictionary } from "@/i18n/server";
import { HandleForm, VisibilityForm } from "./share-forms";

/** Profile Link and Card: the share card, its link, the address and Public or Private. */
export default async function SellerSharePage() {
  const [seller, t] = await Promise.all([getCurrentSellerProfile(), getDictionary()]);
  if (!seller) redirect("/account");
  const card = await loadSellerCard({ id: seller.id });
  if (!card) redirect("/account");
  const w = t.sp.share;
  const base = siteUrl();
  const url = base + profilePath(card.handle, card.id);
  const host = base.replace(/^https?:\/\//, "");
  return (
    <div className="pb-24">
      <AppHeader title={w.title} subtitle={w.intro} backHref="/seller-profile" backLabel={t.sp.hub.title} />
      <div className="mx-auto px-5 pt-6 lg:max-w-[560px]">
        <h2 className="sr-only">{w.preview}</h2>
        <ShareCard
          data={{
            name: card.name || t.browse.common.sewaPro,
            avatarUrl: card.avatarUrl,
            headline: card.headline,
            verified: card.verified,
            isPro: card.isPro,
            rating: card.rating,
            reviews: card.reviews,
            jobs: card.jobs,
            areas: card.areas,
            since: card.since,
            link: url.replace(/^https?:\/\//, ""),
          }}
        />
        <p className="mt-3 text-center text-xs text-muted-foreground">{t.sp.card.hint}</p>

        <section className="mt-6">
          <h2 className="text-[17px]">{w.link}</h2>
          <p className="mt-1 break-all rounded-xl bg-surface-muted px-3.5 py-3 text-sm font-extrabold">{url}</p>
          <ShareButtons url={url} title={card.name} className="mt-3" />
        </section>

        <section className="mt-8">
          <HandleForm handle={card.handle ?? ""} base={host} />
        </section>

        <section id="visibility" className="mt-8 scroll-mt-24">
          <h2 className="text-[17px]">{w.visibility}</h2>
          <div className="mt-3">
            <VisibilityForm isPublic={card.isPublic} />
          </div>
        </section>
      </div>
    </div>
  );
}
