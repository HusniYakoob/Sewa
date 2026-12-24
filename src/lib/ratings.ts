/** Two-way reviews, badges and the provider's profile score: shared lists and helpers. */

export const REVIEW_TAGS = ["on_time", "friendly", "tidy", "great_work", "good_value", "kept_me_updated"] as const;
export type ReviewTag = (typeof REVIEW_TAGS)[number];

export const BUYER_TAGS = ["ready_on_time", "clear_instructions", "respectful", "easy_to_find"] as const;
export type BuyerTag = (typeof BUYER_TAGS)[number];

export const BADGES = ["top_rated", "quick_reply", "reliable", "repeat_favourite"] as const;
export type Badge = (typeof BADGES)[number];

export const BADGE_ICON: Record<Badge, string> = {
  top_rated: "workspace_premium",
  quick_reply: "bolt",
  reliable: "event_available",
  repeat_favourite: "repeat",
};

/** Badges in a fixed order, unknown values dropped. */
export function badgesOf(v: unknown): Badge[] {
  const list = Array.isArray(v) ? v : [];
  return BADGES.filter((b) => list.includes(b));
}

export function cleanTags<T extends string>(raw: FormDataEntryValue[], allowed: readonly T[]): T[] {
  const set = new Set(raw.map(String));
  return allowed.filter((t) => set.has(t));
}

/** The parts of the score the database keeps on the provider. */
export type RankParts = {
  quality: number;
  reliability: number;
  response: number;
  profile: number;
  score: number;
  asked30: number;
  quick30: number;
  photo: boolean;
  about: boolean;
  work_photos: boolean;
  areas: boolean;
  bank: boolean;
};

export type ProfileStep = "photo" | "about" | "work_photos" | "areas" | "bank" | "reply" | "faster" | "done";

export const STEP_HREF: Record<ProfileStep, string | null> = {
  photo: "/account/edit",
  about: "/seller-profile/about",
  work_photos: "/seller-profile/photos",
  areas: "/seller-profile/areas",
  bank: "/earnings/bank",
  reply: "/seller-profile/reviews",
  faster: "/bookings",
  done: null,
};

/** The single most useful thing a provider can do next for their score. */
export function nextStep(p: RankParts | null, unanswered: number): ProfileStep {
  if (!p) return "photo";
  if (!p.photo) return "photo";
  if (!p.about) return "about";
  if (!p.work_photos) return "work_photos";
  if (!p.areas) return "areas";
  if (!p.bank) return "bank";
  if (unanswered > 0) return "reply";
  if (p.asked30 >= 3 && p.quick30 / p.asked30 < 0.9) return "faster";
  return "done";
}

/** Read the score parts the database wrote, or null before the first run. */
export function readRankParts(v: unknown): (RankParts & { lift: number; penalty: number; done90: number }) | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const n = (k: string) => Number(o[k] ?? 0) || 0;
  const b = (k: string) => o[k] === true;
  return {
    quality: n("quality"),
    reliability: n("reliability"),
    response: n("response"),
    profile: n("profile"),
    score: n("score"),
    lift: n("lift") || 1,
    penalty: o.penalty === undefined ? 1 : n("penalty"),
    asked30: n("asked30"),
    quick30: n("quick30"),
    done90: n("done90"),
    photo: b("photo"),
    about: b("about"),
    work_photos: b("work_photos"),
    areas: b("areas"),
    bank: b("bank"),
  };
}

/** The score a provider sees, 0 to 100: their own record, before the new-provider lift. */
export function shownScore(p: RankParts): number {
  return Math.round(Math.min(1, 0.4 * p.quality + 0.3 * p.reliability + 0.15 * p.response + 0.15 * p.profile) * 100);
}
