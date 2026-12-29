/**
 * Does a bank account name belong to the person on the NIC? Sri Lankan bank
 * accounts often use initials ("K.A.M. Perera") where the NIC has the full
 * name ("Kankanamge Ama Malini Perera"), so initials count when every one of
 * them stands for a word in the other name and at least one whole word
 * matches.
 *
 *  match     the same words, in any order
 *  close     initials and words that fit the other name
 *  different words that do not fit
 *  unknown   one of the names is empty or not in English letters
 */
export type NameMatch = "match" | "close" | "different" | "unknown";

const TITLES = new Set(["MR", "MRS", "MISS", "MS", "DR", "REV", "PROF", "MASTER"]);

function words(name: string): string[] | null {
  const s = name.normalize("NFKD").toUpperCase();
  if (/[^\x00-\x7F]/.test(s.replace(/[\u0300-\u036f]/g, ""))) return null;
  return s
    .replace(/[^A-Z]+/g, " ")
    .trim()
    .split(" ")
    .filter((w) => w && !TITLES.has(w));
}

/** Every token of `a` fits an unused word of `b`, as a whole word or an initial. */
function fits(a: string[], b: string[]): boolean {
  const used = new Array(b.length).fill(false);
  let whole = 0;
  // Whole words first, so they are not taken by an initial.
  const initials: string[] = [];
  for (const w of a) {
    const i = b.findIndex((x, k) => !used[k] && x === w);
    if (i >= 0) {
      used[i] = true;
      whole++;
    } else if (w.length <= 4) {
      initials.push(...w.split(""));
    } else {
      return false;
    }
  }
  for (const letter of initials) {
    const i = b.findIndex((x, k) => !used[k] && x.startsWith(letter));
    if (i < 0) return false;
    used[i] = true;
  }
  return whole > 0;
}

export function nameMatch(accountName: string, nicName: string): NameMatch {
  const a = words(accountName);
  const b = words(nicName);
  if (!a || !b || a.length === 0 || b.length === 0) return "unknown";
  const sa = [...a].sort().join(" ");
  const sb = [...b].sort().join(" ");
  if (sa === sb) return "match";
  return fits(a, b) || fits(b, a) ? "close" : "different";
}
