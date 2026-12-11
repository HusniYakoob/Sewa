import { categoryArt } from "@/lib/category-art";
import catalog from "@/lib/service-art-catalog.json";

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
      [entry.slug, entry.name, ...entry.aliases].map((label) => [normalize(label), entry.art] as const),
    )),
  ]),
);

const OTHER_ART = "/media/subservices/other.webp";

/** Match within a parent category so related services and shared slugs stay distinct. */
export function subcategoryArt(category: string, ...labels: (string | null | undefined)[]) {
  const parent = categoryByLabel.get(normalize(category));
  const artwork = parent && subcategoryByLabel.get(parent.slug);
  for (const label of labels) {
    if (!label) continue;
    const key = normalize(label);
    if (key === "other" || key.startsWith("other-") || key.endsWith("-other")) return OTHER_ART;
    const match = artwork?.get(key);
    if (match) return `/media/subservices/${match}.webp`;
  }
  return categoryArt(category) ?? OTHER_ART;
}
