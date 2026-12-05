/**
 * Category illustrations (Design V2, public/media). Each category or service
 * is matched by keywords in its slug or name; anything without a matching
 * illustration gets null and shows a plain tile with an icon instead, so a
 * picture never suggests the wrong kind of work.
 */
const ART: { file: string; words: string[] }[] = [
  { file: "cleaning", words: ["clean", "maid", "housekeep", "laundry", "wash"] },
  { file: "plumbing", words: ["plumb", "pipe", "leak", "tap", "drain", "water"] },
  { file: "electrical", words: ["electr", "wiring", "light", "fixture", "power"] },
  { file: "painting", words: ["paint", "decorat", "wall"] },
  { file: "cooling", words: ["air con", "aircon", "a/c", "ac ", "ac-", "cooling", "fridge", "refriger"] },
  { file: "garden", words: ["garden", "lawn", "landscap", "plant", "tree"] },
  { file: "moving", words: ["mov", "shift", "relocat", "transport", "pack"] },
];

export const CAMPAIGN_ART = {
  weekend: "/media/weekend.webp",
  guest: "/media/guest.webp",
} as const;

export function categoryArt(...hints: (string | null | undefined)[]): string | null {
  const text = ` ${hints.filter(Boolean).join(" ").toLowerCase()} `;
  for (const a of ART) {
    if (a.words.some((w) => text.includes(w))) return `/media/${a.file}.webp`;
  }
  return null;
}
