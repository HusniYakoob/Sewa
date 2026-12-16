import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { PublicShell } from "@/components/legal/legal-page";
import { ShareCard } from "@/components/seller/share-card";
import { buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { getCurrentProfile } from "@/lib/auth";
import { HANDLE_RE, siteUrl } from "@/lib/seller-page";
import { loadSellerCard } from "@/lib/server/seller-card";
import { getDictionary } from "@/i18n/server";

const load = cache(async (handle: string) => (HANDLE_RE.test(handle) ? loadSellerCard({ handle }) : null));

export async function generateMetadata({ params }: { params: Promise<{ handle: string }> }): Promise<Metadata> {
  const { handle } = await params;
  const card = await load(handle.toLowerCase());
  if (!card || !card.isPublic || card.suspended) return { title: "Sewa", robots: { index: false } };
  const title = `${card.name} on Sewa`;
  const description = card.headline || "Book trusted local services in Sri Lanka.";
  return {
    title,
    description,
    openGraph: { title, description, images: card.avatarUrl ? [card.avatarUrl] : undefined, url: `${siteUrl()}/s/${card.handle}` },
  };
}

/**
 * A seller's own link, like a business card: the share card (it turns once,
 * then tilts) and one button to their full profile, where the bio, work
 * photos and services are.
 * Open to everyone, signed in or not. A private or paused seller shows a
 * short note instead; the seller still sees their own card.
 */
export default async function SellerLinkPage({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const [t, card, me] = await Promise.all([getDictionary(), load(handle.toLowerCase()), getCurrentProfile()]);
  const c = t.sp.card;
  const own = Boolean(card && me && card.userId === me.id);

  if (!card || ((!card.isPublic || card.suspended) && !own && me?.role !== "admin")) {
    const hiddenSeller = Boolean(card);
    return (
      <PublicShell simple>
        <div className="mx-auto max-w-md px-5 py-16 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-surface-muted">
            <Icon name={hiddenSeller ? "lock" : "search"} className="text-[22px]" />
          </span>
          <h1 className="mt-4 text-[26px]">{hiddenSeller ? c.privateTitle : c.notFoundTitle}</h1>
          <p className="mt-2 text-muted-foreground">{hiddenSeller ? c.privateBody : c.notFoundBody}</p>
          <Link href="/" className={buttonVariants({ className: "mt-6" })}>
            {c.bookOn}
          </Link>
        </div>
      </PublicShell>
    );
  }

  return (
    <PublicShell simple>
      <div className="flex flex-1 flex-col justify-center px-5 py-8 sm:py-12">
        <div className="mx-auto w-full max-w-[340px]">
        {own && !card.isPublic ? (
          <p className="mb-5 flex items-start gap-2 rounded-xl bg-surface-muted p-3 text-[13px]">
            <Icon name="lock" className="mt-0.5 flex-none text-[15px]" />
            {t.sp.photos.privateNote}
          </p>
        ) : null}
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
          }}
        />
        <Link href={`/seller/${card.id}`} className={buttonVariants({ block: true, className: "mt-6" })}>
          {c.seeProfile}
        </Link>
        </div>
      </div>
    </PublicShell>
  );
}
