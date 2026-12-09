/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { SaveButton } from "@/components/save-button";
import { formatLKR } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import { artImg } from "@/lib/art-image";

/**
 * Service card (Design V2 "market card"), used on Home, Browse, categories
 * and Saved. Phones show one per row, so the picture is wide (16:9) and the
 * title, seller, price and rating read at a glance. Shows only real data: the category illustration (or a plain
 * tile), the seller, title, starting price and rating when there are reviews.
 * Verified and Sponsored come from real flags; no invented availability.
 */
export function ServiceCard({
  id,
  title,
  subtitle,
  price,
  perHour = false,
  rating,
  reviews,
  sellerName,
  sellerArea,
  sellerAvatar,
  verified,
  sponsored,
  pro,
  art,
  saved,
  labels,
  className,
}: {
  id: string;
  title: string;
  subtitle?: string | null;
  price: number;
  /** An hourly ad shows its rate with "/ hour". */
  perHour?: boolean;
  rating?: number | null;
  reviews?: number | null;
  sellerName?: string | null;
  sellerArea?: string | null;
  sellerAvatar?: string | null;
  verified?: boolean;
  sponsored?: boolean;
  pro?: boolean;
  art?: string | null;
  saved?: boolean | null;
  labels: { sponsored: string; verified: string; from: string; pro?: string; perHour?: string };
  className?: string;
}) {
  const hasRating = Boolean(reviews && reviews > 0 && rating);
  return (
    <article
      className={cn(
        "relative min-w-0 overflow-hidden rounded-xl border border-border bg-surface tap hover:border-border-strong hover:shadow-card [&:has(>a:active)]:scale-[.98]",
        className,
      )}
    >
      <Link href={`/service/${id}`} className="block">
        {/* Wide picture: one card per row on a phone, two or four per row on larger screens. */}
        <div className="relative aspect-video bg-surface-muted">
          {art ? (
            <img
              {...artImg(art, "(min-width: 1024px) 300px, (min-width: 640px) 50vw, 100vw")}
              alt=""
              className="h-full w-full object-cover"
              style={{ objectPosition: "center 32%" }}
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center">
              <Icon name="home_repair_service" className="text-[34px] text-muted-foreground" />
            </span>
          )}
          {sponsored ? (
            <span className="absolute bottom-2.5 left-2.5 rounded-full bg-dock px-2 py-1 text-[10px] font-extrabold leading-none">
              {labels.sponsored}
            </span>
          ) : null}
          {pro && labels.pro ? (
            <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-accent px-2 py-1 text-[10px] font-extrabold leading-none text-accent-foreground">
              <Icon name="crown" className="text-[11px]" />
              {labels.pro}
            </span>
          ) : null}
        </div>
        <div className="p-3.5 lg:p-3">
          <h3 className="line-clamp-2 text-[18px] leading-snug sm:text-[16px] lg:text-[17px]">{title}</h3>
          {subtitle ? <span className="mt-0.5 block truncate text-xs text-muted-foreground">{subtitle}</span> : null}
          <div className="mt-3 flex min-w-0 items-center gap-2">
            <Avatar avatarUrl={sellerAvatar} name={sellerName} size="sm" className="h-7 w-7 text-[10px]" />
            <span className="min-w-0 flex-1 truncate text-[13px] leading-tight sm:text-xs lg:text-[13px]">
              <b>{sellerName}</b>
              {sellerArea ? <span className="font-semibold text-muted-foreground"> · {sellerArea}</span> : null}
            </span>
            {verified ? <Icon name="verified" label={labels.verified} className="flex-none text-[15px] text-success" /> : null}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-border pt-3">
            <span className="flex items-baseline gap-1.5">
              <span className="text-[11px] font-bold text-muted-foreground">{labels.from}</span>
              <strong className="text-[16px] font-extrabold tracking-tight sm:text-[15px]">
                {formatLKR(price).replace(/\.00$/, "")}
              </strong>
              {perHour && labels.perHour ? (
                <span className="text-[11px] font-bold text-muted-foreground">{labels.perHour}</span>
              ) : null}
            </span>
            {hasRating ? (
              <span className="inline-flex items-center gap-1 whitespace-nowrap text-[13px] sm:text-xs lg:text-[13px]">
                <Icon name="star" filled className="text-[14px]" />
                {Number(rating).toFixed(1)} <span className="text-muted-foreground">({reviews})</span>
              </span>
            ) : null}
          </div>
        </div>
      </Link>
      {saved !== null && saved !== undefined ? (
        <span className="absolute right-2 top-2">
          <SaveButton serviceId={id} initialSaved={saved} />
        </span>
      ) : null}
    </article>
  );
}
