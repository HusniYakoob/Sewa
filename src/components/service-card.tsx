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
 * and Saved. Shows only real data: the category illustration (or a plain
 * tile), the seller, title, starting price and rating when there are reviews.
 * Verified and Sponsored come from real flags; no invented availability.
 */
export function ServiceCard({
  id,
  title,
  subtitle,
  price,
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
  labels: { sponsored: string; verified: string; from: string; pro?: string };
  className?: string;
}) {
  const hasRating = Boolean(reviews && reviews > 0 && rating);
  return (
    <article
      className={cn(
        "relative min-w-0 overflow-hidden rounded-xl border border-border bg-surface transition-[border-color,box-shadow] duration-200 hover:border-border-strong hover:shadow-card",
        className,
      )}
    >
      <Link href={`/service/${id}`} className="block">
        <div className="relative h-[114px] bg-surface-muted lg:h-[168px]">
          {art ? (
            <img {...artImg(art, "(min-width: 1024px) 300px, 50vw")} alt="" className="h-full w-full object-cover" style={{ objectPosition: "center 29%" }} />
          ) : (
            <span className="flex h-full w-full items-center justify-center">
              <Icon name="home_repair_service" className="text-[30px] text-muted-foreground" />
            </span>
          )}
          {sponsored ? (
            <span className="absolute bottom-[7px] left-2 rounded-full bg-dock px-1.5 py-[3px] text-[9px] font-extrabold">
              {labels.sponsored}
            </span>
          ) : null}
          {pro && labels.pro ? (
            <span className="absolute left-2 top-2 rounded-full bg-accent px-1.5 py-[3px] text-[9px] font-extrabold text-accent-foreground">
              {labels.pro}
            </span>
          ) : null}
        </div>
        <div className="p-[9px] lg:p-3">
          <div className="flex items-center gap-1.5 border-b border-border pb-[7px]">
            <Avatar avatarUrl={sellerAvatar} name={sellerName} size="sm" className="h-[29px] w-[29px] text-[10px]" />
            <span className="min-w-0 flex-1">
              <b className="block break-words text-[11px] leading-tight lg:text-[12px]">{sellerName}</b>
              {sellerArea ? <small className="block text-[9px] leading-snug text-muted-foreground lg:text-[11px]">{sellerArea}</small> : null}
            </span>
            {verified ? <Icon name="verified" label={labels.verified} className="text-[14px] text-success" /> : null}
          </div>
          <div className="min-h-[53px] pt-2">
            <h3 className="text-[16px] lg:text-[17px]">{title}</h3>
            {subtitle ? <span className="block text-[10px] text-muted-foreground lg:mt-0.5 lg:text-[12px]">{subtitle}</span> : null}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] lg:text-[12px]">
            <strong className="text-[13px] lg:text-[15px]">
              <span className="sr-only">{labels.from} </span>
              {formatLKR(price).replace(/\.00$/, "")}
            </strong>
            {hasRating ? (
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <Icon name="star" filled className="text-[13px]" />
                {Number(rating).toFixed(1)} <span className="text-muted-foreground">({reviews})</span>
              </span>
            ) : null}
          </div>
        </div>
      </Link>
      {saved !== null && saved !== undefined ? (
        <span className="absolute right-1.5 top-1.5">
          <SaveButton serviceId={id} initialSaved={saved} />
        </span>
      ) : null}
    </article>
  );
}
