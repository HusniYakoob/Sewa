/**
 * One state for an ad in the console, from its review, whether the seller
 * paused it and whether Sewa hid it. Used by the ad list, the ad page and
 * the person page, so they always agree.
 */
export type AdStateKey = "live" | "review" | "changes" | "draft" | "waiting_nic" | "paused" | "hidden" | "removed";

export const AD_STATES: Record<AdStateKey, { label: string; variant: "neutral" | "success" | "warning" | "danger" | "brand" }> = {
  live: { label: "Live", variant: "success" },
  review: { label: "Waiting for Review", variant: "brand" },
  changes: { label: "Changes Needed", variant: "warning" },
  draft: { label: "Draft", variant: "neutral" },
  waiting_nic: { label: "Waiting for NIC", variant: "warning" },
  paused: { label: "Paused by Seller", variant: "neutral" },
  hidden: { label: "Hidden by Sewa", variant: "danger" },
  removed: { label: "Removed", variant: "danger" },
};

export function adStateOf(ad: { review_status: string; status: string; hidden_at?: string | null }): AdStateKey {
  if (ad.review_status === "removed") return "removed";
  if (ad.hidden_at) return "hidden";
  switch (ad.review_status) {
    case "pending":
      return "review";
    case "changes_needed":
      return "changes";
    case "draft":
      return "draft";
    default:
      return ad.status === "active" ? "live" : ad.status === "paused" ? "paused" : "waiting_nic";
  }
}
