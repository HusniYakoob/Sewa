import { categoryArt } from "@/lib/category-art";
import catalog from "@/lib/service-art-catalog.json";

type ArtworkSubservice = (typeof catalog)[number]["subcategories"][number];
type ActiveSubservice = { slug: string; name: string };

const OTHER_ART = "/media/subservices/other.webp";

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
  if (isOtherSubservice(...labels)) return entries.get("other");
  for (const label of labels) {
    const match = entries.get(normalize(label));
    if (match) return match;
  }
}

/** Match within a parent category so shared names and slugs stay distinct. */
export function subcategoryArt(category: string, ...labels: (string | null | undefined)[]) {
  const keys = labels.filter((label): label is string => Boolean(label));
  const file = findArtwork(category, keys)?.art;
  return file ? `/media/subservices/${file}.webp` : OTHER_ART;
}

export type ListingArtworkSource = {
  category: ActiveSubservice | null;
  subcategory?: ActiveSubservice | null;
  title: string;
};

/** Prefer a listing's precise subservice when it has no seller-uploaded image. */
export function listingArt(listing: ListingArtworkSource | null | undefined) {
  if (!listing) return null;
  const { category, subcategory, title } = listing;
  if (subcategory) return subcategoryArt(category?.slug ?? "", subcategory.slug, subcategory.name);

  // Older listings may have the precise service name but no subcategory record.
  const legacyMatch = category && findArtwork(category.slug, [title]);
  if (legacyMatch) return `/media/subservices/${legacyMatch.art}.webp`;
  return categoryArt(category?.slug, category?.name, title) ?? OTHER_ART;
}

/** A catalog record links to its exact filter. The additional illustrated tiles use a category-scoped search. */
export function subserviceCards(category: string, active: ActiveSubservice[], otherLabel: string) {
  const entries = categoryByLabel.get(normalize(category))?.subcategories ?? [];
  const claimed = new Set(active.map(({ slug, name }) => findArtwork(category, [slug, name])?.slug));
  const rows = active
    .filter((entry) => !isOtherSubservice(entry.slug, entry.name))
    .map((entry) => ({
      name: entry.name,
      art: subcategoryArt(category, entry.slug, entry.name),
      href: `/browse?${new URLSearchParams({ category, subcategory: entry.slug })}`,
    }));
  const extra = entries
    .filter((entry) => entry.slug !== "other" && !claimed.has(entry.slug))
    .map((entry) => ({
      name: entry.name,
      art: `/media/subservices/${entry.art}.webp`,
      href: `/browse?${new URLSearchParams({ category, q: entry.name })}`,
    }));
  const other = active.find((entry) => isOtherSubservice(entry.slug, entry.name));
  return [...rows, ...extra, {
    name: otherLabel,
    art: OTHER_ART,
    href: `/browse?${new URLSearchParams({ category, subcategory: other?.slug ?? "other" })}`,
  }];
}
