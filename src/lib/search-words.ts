/**
 * Forgiving search words, shared by the Services page, Browse and Home.
 *
 * - Word endings: "plumber" also finds "Plumbing", "electrician" finds
 *   "Electrical", "cleaner" finds "Cleaning" (searchTerms).
 * - Everyday names: "ac" finds air conditioning, "maid" finds cleaning
 *   (SYNONYMS).
 * - Spelling: "plumbng" or "electrican" is corrected to the closest word
 *   Sewa knows (correctQuery), so a typo still finds services.
 */

/** Lower case, letters and digits only (any script). */
export function normalise(word: string): string {
  return word.toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

/** Everyday words for services, to what Sewa calls them. */
const SYNONYMS: Record<string, string[]> = {
  ac: ["air", "conditioning", "aircon"],
  aircon: ["air", "conditioning"],
  maid: ["cleaning", "housekeeping"],
  housemaid: ["cleaning", "housekeeping"],
  cleaner: ["cleaning"],
  plumber: ["plumbing"],
  electrician: ["electrical"],
  wiring: ["electrical"],
  painter: ["painting"],
  carpenter: ["carpentry"],
  mover: ["moving"],
  movers: ["moving"],
  shifting: ["moving"],
  gardener: ["gardening"],
  mechanic: ["repair"],
  fridge: ["refrigerator"],
  tv: ["television"],
  cctv: ["camera"],
  tutor: ["tuition"],
  pest: ["pest", "termite"],
};

const ENDINGS = ["ians", "ian", "ers", "er", "ing", "ings", "ical", "ry", "es", "s"];

/** The word without a common ending, when at least 4 letters stay ("plumbing" to "plumb"). */
export function stem(word: string): string {
  const w = normalise(word);
  for (const end of ENDINGS) {
    if (w.endsWith(end) && w.length - end.length >= 4) return w.slice(0, -end.length);
  }
  return w;
}

/** What to look for for one typed word: the word, its stem and any everyday synonyms. */
export function searchTerms(word: string): string[] {
  const w = normalise(word);
  if (!w) return [];
  const out = new Set([w]);
  const s = stem(w);
  if (s.length >= 4) out.add(s);
  for (const extra of SYNONYMS[w] ?? []) out.add(extra);
  return [...out];
}

/** Edits between two words (insert, delete, change, swap two letters next to each other). */
export function editDistance(a: string, b: string): number {
  const A = Array.from(a);
  const B = Array.from(b);
  const d: number[][] = Array.from({ length: A.length + 1 }, (_, i) => [i, ...Array(B.length).fill(0)]);
  for (let j = 1; j <= B.length; j++) d[0][j] = j;
  for (let i = 1; i <= A.length; i++) {
    for (let j = 1; j <= B.length; j++) {
      const cost = A[i - 1] === B[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && A[i - 1] === B[j - 2] && A[i - 2] === B[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[A.length][B.length];
}

/** How many mistakes a word of this length may have. */
function allowed(length: number): number {
  if (length <= 3) return 0;
  if (length <= 5) return 1;
  if (length <= 8) return 2;
  return 3;
}

/** The words Sewa knows, from category, service and ad names. */
export function vocabulary(texts: Iterable<string>): Map<string, number> {
  const words = new Map<string, number>();
  for (const text of texts) {
    for (const part of text.split(/\s+/)) {
      const w = normalise(part);
      if (w.length >= 3) words.set(w, (words.get(w) ?? 0) + 1);
    }
  }
  for (const key of Object.keys(SYNONYMS)) words.set(key, (words.get(key) ?? 0) + 1);
  return words;
}

/** The closest known word, or null when the word is known already or nothing is close. */
function correctWord(word: string, words: Map<string, number>): string | null {
  const w = normalise(word);
  if (w.length < 4 || words.has(w)) return null;
  // A word that starts a known one ("clean" for "cleaning") is not a mistake.
  for (const known of words.keys()) if (known.startsWith(w)) return null;
  let best: string | null = null;
  let bestDistance = allowed(w.length) + 1;
  let bestCount = 0;
  for (const [known, count] of words) {
    if (Math.abs(known.length - w.length) > bestDistance) continue;
    const d = editDistance(w, known);
    if (d < bestDistance || (d === bestDistance && count > bestCount)) {
      best = known;
      bestDistance = d;
      bestCount = count;
    }
  }
  return bestDistance <= allowed(w.length) ? best : null;
}

/** The search with each misspelt word corrected, or null when nothing needed correcting. */
export function correctQuery(q: string, words: Map<string, number>): string | null {
  let changed = false;
  const out = q.split(" ").map((part) => {
    const fixed = correctWord(part, words);
    if (fixed) changed = true;
    return fixed ?? part;
  });
  return changed ? out.join(" ") : null;
}

/** True when a name matches every typed word (by word, stem, synonym or a small typo). */
export function nameMatches(name: string, q: string): boolean {
  const nameWords = name.split(/\s+/).map(normalise).filter(Boolean);
  const whole = normalise(name);
  const typed = q.split(" ").map(normalise).filter((w) => w.length >= 2);
  if (!typed.length) return false;
  return typed.every((word) =>
    searchTerms(word).some(
      (term) =>
        whole.includes(term) ||
        nameWords.some((n) => n.startsWith(term) || (term.length >= 4 && editDistance(term, n) <= allowed(term.length))),
    ),
  );
}
