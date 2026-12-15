import { categoryArt, OTHER_SERVICE_ART } from "@/lib/category-art";
import catalog from "@/lib/service-art-catalog.json";

type ArtworkSubservice = (typeof catalog)[number]["subcategories"][number];
type ActiveSubservice = { slug: string; name: string; image_url?: string | null };

function normalize(label: string) {
  return label.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

const categoryByLabel = new Map(
  catalog.flatMap((category) =>
    [category.slug, category.name, ...category.aliases].map((label) => [normalize(label), category] as const),
  ),
);

const subcategoryByLabel = new Map(
  catalog.map((category) => [
    category.slug,
    new Map(category.subcategories.flatMap((entry) =>
      [entry.slug, entry.name, ...entry.aliases].map((label) => [normalize(label), entry] as const),
    )),
  ]),
);

export function isOtherSubservice(...labels: string[]): boolean {
  return labels.some((label) => {
    const key = normalize(label);
    return key === "other" || key.startsWith("other-") || key.endsWith("-other");
  });
}

function findArtwork(category: string, labels: string[]): ArtworkSubservice | undefined {
  const parent = categoryByLabel.get(normalize(category));
  const entries = parent && subcategoryByLabel.get(parent.slug);
  if (!entries) return undefined;
  for (const label of labels) {
    const match = entries.get(normalize(label));
    if (match) return match;
  }
}

/** Match within a parent category so shared names and slugs stay distinct. */
export function subcategoryArt(category: string, ...labels: (string | null | undefined)[]) {
  const keys = labels.filter((label): label is string => Boolean(label));
  if (isOtherSubservice(...keys)) return OTHER_SERVICE_ART;
  const file = findArtwork(category, keys)?.art;
  return file && file !== "other" ? `/media/subservices/${file}.webp` : OTHER_SERVICE_ART;
}

export type ListingArtworkSource = {
  category: ActiveSubservice | null;
  subcategory?: ActiveSubservice | null;
  custom_subcategory?: string | null;
  title: string;
};

/** Prefer a listing's precise subservice when it has no seller-uploaded image. */
export function listingArt(listing: ListingArtworkSource | null | undefined) {
  if (!listing) return null;
  const { category, subcategory, title } = listing;
  if (subcategory) {
    if (isOtherSubservice(subcategory.slug, subcategory.name)) return OTHER_SERVICE_ART;
    return subcategory.image_url || subcategoryArt(category?.slug ?? "", subcategory.slug, subcategory.name);
  }
  if (listing.custom_subcategory || category?.slug === "other") return OTHER_SERVICE_ART;

  // Older listings may have the precise service name but no subcategory record.
  const legacyMatch = category && findArtwork(category.slug, [title]);
  if (legacyMatch && legacyMatch.slug !== "other") return `/media/subservices/${legacyMatch.art}.webp`;
  return categoryArt(category?.slug, category?.name, title) ?? OTHER_SERVICE_ART;
}

/**
 * The service type tiles of a category: exactly the shown service types the
 * console keeps (each links to its filter), then Other. The artwork catalog
 * only lends pictures; it never adds tiles of its own, so hiding a service
 * type in the console removes it here too.
 */
export function subserviceCards(category: string, active: ActiveSubservice[], otherLabel: string) {
  const rows = active
    .filter((entry) => !isOtherSubservice(entry.slug, entry.name))
    .map((entry) => ({
      name: entry.name,
      art: entry.image_url || subcategoryArt(category, entry.slug, entry.name),
      href: `/browse?${new URLSearchParams({ category, subcategory: entry.slug })}`,
    }));
  const other = active.find((entry) => isOtherSubservice(entry.slug, entry.name));
  return [...rows, {
    name: otherLabel,
    art: OTHER_SERVICE_ART,
    href: `/browse?${new URLSearchParams({ category, subcategory: other?.slug ?? "other" })}`,
  }];
}
