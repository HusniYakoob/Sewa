/**
 * Category artwork first follows the marketplace slug. Text hints support
 * imported listings with loose labels, while unknown services keep their icon.
 */
const ART = [
  { slug: "appliance-repair", file: "appliance-repair", hints: ["appliance repair", "washer repair", "fridge repair", "oven repair"] },
  { slug: "laundry", file: "laundry", hints: ["laundry", "ironing", "dry cleaning"] },
  { slug: "car-wash", file: "car-wash", hints: ["car wash", "detailing"] },
  { slug: "cleaning", file: "cleaning", hints: ["cleaning", "cleaner", "maid", "housekeeping"] },
  { slug: "plumbing", file: "plumbing", hints: ["plumbing", "plumber", "pipe", "leak", "tap", "drain"] },
  { slug: "electrical", file: "electrical", hints: ["electrical", "electrician", "wiring", "socket", "fixture"] },
  { slug: "painting", file: "painting", hints: ["painting", "painter", "repainting"] },
  { slug: "ac-repair", file: "cooling", hints: ["ac", "air conditioning", "aircon", "cooling"] },
  { slug: "gardening", file: "garden", hints: ["garden", "gardening", "gardener", "landscaping", "lawn"] },
  { slug: "moving", file: "moving", hints: ["moving", "movers", "relocation", "packers"] },
  { slug: "carpentry", file: "carpentry", hints: ["carpentry", "carpenter", "woodwork"] },
  { slug: "pest-control", file: "pest-control", hints: ["pest control", "termite treatment"] },
  { slug: "tutoring", file: "tutoring", hints: ["tutoring", "tutor", "tuition"] },
  { slug: "beauty", file: "beauty", hints: ["salon", "stylist", "beauty", "haircut"] },
  { slug: "cooking", file: "cooking", hints: ["cooking", "chef", "catering"] },
  { slug: "photography", file: "photography", hints: ["photography", "photographer", "videography"] },
  { slug: "events", file: "events", hints: ["event help", "event setup", "events"] },
  { slug: "elderly-care", file: "elderly-care", hints: ["elderly care", "senior care", "elder care"] },
  { slug: "baby-care", file: "baby-care", hints: ["baby care", "child care", "babysitting", "nanny"] },
  { slug: "pet-care", file: "pet-care", hints: ["pet care", "pet sitting", "dog walking"] },
  { slug: "masonry", file: "masonry", hints: ["masonry", "tiling", "plastering"] },
  { slug: "welding", file: "welding", hints: ["welding", "welder", "metalwork"] },
  { slug: "security", file: "security", hints: ["security", "cctv", "alarm installation"] },
  { slug: "internet", file: "internet", hints: ["internet", "wifi", "wi fi", "network setup"] },
  { slug: "handyman", file: "handyman", hints: ["handyman", "handywoman", "odd jobs"] },
  { slug: "device-repair", file: "device-repair", hints: ["device repair", "phone repair", "laptop repair", "computer repair"] },
  { slug: "auto-repair", file: "auto-repair", hints: ["auto repair", "vehicle diagnostics", "car mechanic"] },
  { slug: "tailoring", file: "tailoring", hints: ["tailoring", "alterations", "zipper repair"] },
  { slug: "home-organization", file: "home-organization", hints: ["home organization", "home organisation", "organizing", "organising", "decluttering"] },
  { slug: "solar", file: "solar", hints: ["solar", "solar panel", "solar services"] },
] as const;

export const OTHER_SERVICE_ART = "/media/subservices/other.webp";

const BY_SLUG = new Map<string, string>(ART.map(({ slug, file }) => [slug, file]));

export const CAMPAIGN_ART = {
  marketplace: "/media/campaign-marketplace.webp",
  repair: "/media/campaign-repair.webp",
  guest: "/media/guest.webp",
  seller: "/media/campaign-seller.webp",
  trusted: "/media/campaign-trusted.webp",
  payment: "/media/campaign-payment.webp",
} as const;

export const CAMPAIGN_DESKTOP_ART = {
  marketplace: "/media/campaign-marketplace-wide.webp",
  repair: "/media/campaign-repair-wide.webp",
  payment: "/media/campaign-payment-wide.webp",
  trusted: "/media/campaign-trusted-wide.webp",
  seller: "/media/campaign-seller-wide.webp",
} as const;

export function categoryArt(...hints: (string | null | undefined)[]): string | null {
  for (const hint of hints) {
    const slug = hint?.trim().toLowerCase();
    if (slug === "other") return OTHER_SERVICE_ART;
    const file = slug && BY_SLUG.get(slug);
    if (file) return `/media/${file}.webp`;
  }
  for (const hint of hints) {
    if (!hint) continue;
    const text = ` ${hint.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
    const match = ART.find((item) => item.hints.some((word) => text.includes(` ${word} `)));
    if (match) return `/media/${match.file}.webp`;
  }
  return null;
}

/**
 * The picture buyers see for a category: the one set in the console when there
 * is one, else Sewa's artwork, else null (the tile shows the icon).
 */
export function categoryImage(c: { slug: string; name: string; image_url?: string | null }): string | null {
  return c.image_url || categoryArt(c.slug, c.name);
}
