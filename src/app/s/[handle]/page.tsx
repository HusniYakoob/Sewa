/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { PublicShell } from "@/components/legal/legal-page";
import { ShareButtons, ShareCard } from "@/components/seller/share-card";
import { buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { getCurrentProfile } from "@/lib/auth";
import { HANDLE_RE, siteUrl } from "@/lib/seller-page";
import { loadSellerCard } from "@/lib/server/seller-card";
import { getDictionary } from "@/i18n/server";
import { fill } from "@/i18n/format";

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
 * then tilts), their work photos and live services, and a way into Sewa.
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
      <PublicShell>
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

  const url = `${siteUrl()}/s/${card.handle}`;
  const more = card.serviceCount - card.services.length;
  return (
    <PublicShell>
      <div className="mx-auto max-w-xl px-5 pb-16 pt-8">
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
            link: url.replace(/^https?:\/\//, ""),
          }}
        />
        <p className="mt-3 text-center text-xs text-muted-foreground">{c.hint}</p>

        <div className="mt-6 flex flex-col gap-2">
          <Link href={`/seller/${card.id}`} className={buttonVariants({ block: true })}>
            {c.seeProfile}
          </Link>
          <ShareButtons url={url} title={card.name} />
        </div>

        {card.bio ? <p className="mt-8 whitespace-pre-line leading-relaxed">{card.bio}</p> : null}

        {card.photos.length ? (
          <section className="mt-8">
            <h2 className="text-[19px]">{c.workPhotos}</h2>
            <ul className="mt-3 grid grid-cols-3 gap-2">
              {card.photos.map((p, i) => (
                <li key={p.id} className="aspect-square overflow-hidden rounded-lg bg-surface-muted">
                  <img
                    src={p.url}
                    alt={p.caption || `${c.workPhotos} ${i + 1}`}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {card.services.length ? (
          <section className="mt-8">
            <h2 className="text-[19px]">{c.services}</h2>
            <ul className="mt-2 border-t border-border">
              {card.services.map((s) => (
                <li key={s.id}>
                  <Link
                    href={`/service/${s.id}`}
                    className="flex min-h-[52px] items-center gap-3 border-b border-border py-2.5 hover:bg-formula"
                  >
                    <span className="min-w-0 flex-1 truncate font-extrabold">{s.title}</span>
                    <Icon name="chevron_right" className="text-[15px]" />
                  </Link>
                </li>
              ))}
            </ul>
            {more > 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">{fill(c.moreServices, { count: more })}</p>
            ) : null}
          </section>
        ) : null}

        <p className="mt-10 text-center text-sm text-muted-foreground">{c.tagline}</p>
      </div>
    </PublicShell>
  );
}
