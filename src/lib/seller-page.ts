/**
 * The seller's public page: profile address (handle), work photo links and
 * how many work photos each plan keeps. The database holds the same rules
 * (0030): the handle shape, and plans.portfolio_limit for the photo limit.
 */

/** 3 to 30 lowercase letters, numbers or hyphens, starting and ending with a letter or number. */
export const HANDLE_RE = /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/;

/** Work photos each plan keeps (plans.portfolio_limit). Used when the plan row is not to hand. */
export const PORTFOLIO_LIMITS: Record<string, number> = { starter: 4, pro: 20, business: 40 };

export function portfolioLimit(planKey: string | null | undefined, fromPlan?: number | null): number {
  if (typeof fromPlan === "number" && fromPlan >= 0) return fromPlan;
  return PORTFOLIO_LIMITS[planKey ?? "starter"] ?? PORTFOLIO_LIMITS.starter;
}

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://sewa-two.vercel.app").replace(/\/$/, "");
}

/** The seller's own link: /s/<handle>, or their profile page while they have no handle. */
export function profilePath(handle: string | null | undefined, sellerId: string): string {
  return handle ? `/s/${handle}` : `/seller/${sellerId}`;
}

/** Public link of a work photo in the seller-photos bucket ("<seller id>/<file>"). */
export function sellerPhotoUrl(path: string): string {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const safe = path.split("/").map(encodeURIComponent).join("/");
  return `${base}/storage/v1/object/public/seller-photos/${safe}`;
}
