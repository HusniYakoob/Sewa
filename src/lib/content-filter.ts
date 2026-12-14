/**
 * Words Sewa does not allow, and contact details that must stay off ads,
 * profiles and reviews. Runs on the server for every save (the source of
 * truth) and in the browser for an early warning while typing.
 *
 * Built from the Crossed list, trimmed for a home-services marketplace:
 * words with an everyday meaning here are left out ("kill" pests, "dead"
 * battery, "ball cock" valve, "hoe", "weed" the garden, "pol" coconut,
 * "kari" curry, "polla" a pole, "hukkuwa" a hook, "kimbula", "Wesak",
 * "thambi" brother, "paiya" boy, "mayir" hair). More words can be added in
 * the console; those reach the server check through `extra`.
 */

export type ContentProblem = "language" | "contact";

/** Whole words, matched after the text is normalised. */
const WORDS = [
  // English
  "fuck", "fucks", "fucked", "fucker", "fuckers", "fucking", "fuckin", "fuk", "fuking", "fck", "fcking", "fuq",
  "motherfucker", "motherfucking", "wtf", "stfu", "gtfo",
  "shit", "shits", "shitty", "shyt", "bullshit", "horseshit",
  "bitch", "bitches", "biatch", "btch",
  "asshole", "assholes", "arsehole", "ahole", "dumbass", "jackass", "dickhead",
  "bastard", "bastards", "wanker", "tosser",
  "slut", "sluts", "slutty", "whore", "whores", "thot", "skank",
  "cunt", "cunts", "twat", "pussy", "tits", "titties", "boobs", "dildo",
  "porn", "porno", "nudes", "horny", "milf", "dilf", "xxx",
  "blowjob", "handjob", "rimjob", "cumshot", "jizz", "orgasm", "masturbate", "masturbating",
  "sexting", "fwb", "onenightstand",
  "rape", "raped", "raping", "rapist", "molest", "molested", "molester", "pedo", "pedophile", "paedo", "paedophile",
  "kys", "kms",
  // Slurs
  "nigger", "niggers", "nigga", "niggas", "niga", "faggot", "faggots", "tranny", "retard", "retarded", "spaz",
  "chink", "gook", "kike", "wetback", "beaner", "paki", "raghead",
  // Drugs offered for sale
  "cocaine", "heroin", "meth", "methamphetamine", "marijuana", "ganja", "lsd", "mdma", "ecstasy", "opium", "hashish", "shrooms",
  // Sinhala, romanised (Singlish)
  "huththa", "huththo", "huththi", "hutta", "hutto", "hutthi", "hutha", "hutho", "huththige", "huththage",
  "hukanna", "hukanawa", "hukannda", "hukapan", "hukahan", "huken", "hukala", "hukapu", "hukaganin",
  "pakaya", "pakayo", "pako", "ammapako", "ammapaka", "ammapakaya", "ammapakayo", "thopepako",
  "ponnaya", "ponnayo", "ponnayage", "ponnai",
  "balli", "ballige", "balliputha", "balliyo",
  "wesi", "wesige", "wesiya", "wesiyo", "wesiputha", "wesawa", "wesawi",
  "kariya", "kariyo", "kariyage",
  "puka", "pukata", "kimba", "kimbata",
  "lauda", "lavda", "lawda", "lowda", "lavde", "lawde",
  "thambiya", "hambaya", "hambayo", "marakkalaya", "marakkalayo", "parademala",
  // Tamil, romanised
  "pundai", "punda", "pundamavane", "sunniya", "oombu", "oomba", "oombi",
  "koodhi", "koothi", "thevidiya", "thevdiya", "thevudiya", "thevidiyapaya", "mayiru",
  "otha", "ottha", "ommala",
];

/** Words that only ever start an offensive word, so any ending is caught too. */
const STEMS = [
  "fuck", "motherfuck", "cunt", "nigger", "nigga", "faggot", "bullshit", "dickhead", "asshole", "bitch",
  "whore", "porn", "rapist", "paedophil", "pedophil",
  "huthth", "hutth", "hukan", "hukap", "hukah", "pakay", "ponnay", "ballig", "ballip", "wesig", "wesip", "wesiy",
  "kariyag", "thevidiy", "thevdiy", "pundai", "sunniy", "ommal",
  // Sinhala script
  "හුත්ත", "හුත්ති", "හුත්තෝ", "හුකන", "හුකප", "හුකා", "හුකහ", "පකය", "පකයා", "පොන්නය", "පොන්නයා",
  "වේසි", "වෙසි", "බැල්ලි", "කැරිය", "කැරියා", "තම්බිය", "තම්බියා", "හම්බයා", "මරක්කලය", "පරදෙමළ", "අම්මාපක", "අම්මපක",
  // Tamil script
  "புண்டை", "புண்டா", "சுன்னி", "தேவடியா", "தேவிடியா", "தேவுடியா", "கூதி", "ஓத்தா", "ஓம்பு", "ஓம்மால", "மயிரு",
];

/** Exact Sinhala-script words, where the stem alone would hit an innocent word. */
const SCRIPT_WORDS = ["පුක", "පුකේ", "පුකට", "පුකෙ", "කිම්බ", "කිම්බට", "කිම්බෙ", "පකෝ"];

/** Two-word phrases, matched on the normalised text. */
const PHRASES = ["para demala", "para hambaya", "පර දෙමළ"];

// Sri Lankan phone numbers (07X XXX XXXX, +94 7X..., landlines 0XX XXX XXXX)
// with any spaces, dots, dashes or brackets between the digits, and any run
// of nine or more digits written together.
const PHONE = /(?:\+\s*9\s*4|\b9\s*4|\b0)[\s.()-]*[1-9](?:[\s.()-]*\d){8}(?!\d)|\d{9,}/;
const EMAIL = /[a-z0-9._%+-]+\s*(?:@|\(at\)|\[at\])\s*[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/i;
const LINK = /\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]{2,}\.(?:com|lk|net|org|app|io|co|me|info|biz|store|shop|site|online|xyz|page|link|ly)\b/i;
const APPS = /\b(?:whats\s*app|whatsapp|wtsapp|watsapp|wa\.me|viber|telegram|t\.me|facebook|fb\.com|messenger|instagram|insta|tiktok|tik\s*tok|snapchat|imo\.im|wechat|skype)\b|වට්ස්\s*ඇප්|වට්සැප්|වයිබර්|ෆේස්බුක්|வாட்ஸ்\s*அப்|வாட்ஸ்அப்|வைபர்|பேஸ்புக்/i;

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "@": "a", "$": "s", "!": "i" };

/** Collapse a letter repeated three or more times to two ("fuuuck" to "fuuck"). */
function collapse(s: string): string {
  return s.replace(/(\p{L})\1{2,}/gu, "$1$1");
}

/** Collapse every repeated letter to one ("fuuck" to "fuck"). */
function squeeze(s: string): string {
  return s.replace(/(\p{L})\1+/gu, "$1");
}

/** Lower case, unify look-alike characters and remove invisible ones. */
function normalise(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[​‌‍⁠﻿­]/g, "");
}

/** Split into words, undoing tricks such as "f u c k", "f.u.c.k", "sh1t" and "f*ck". */
function tokens(text: string): string[] {
  const raw = text.split(/[^\p{L}\p{M}\p{N}*@$!]+/u).filter(Boolean);
  const out: string[] = [];
  let letters = "";
  // Single letters in a row ("a f u c k i n g") are joined and marked with a
  // leading space, so the check looks for a blocked word anywhere inside.
  const flush = () => {
    if (letters.length >= 3) out.push(` ${letters}`);
    letters = "";
  };
  for (let word of raw) {
    // Letters mixed with digits or symbols are read as leetspeak.
    if (/[0-9@$!]/.test(word) && /\p{L}/u.test(word)) {
      word = word.replace(/[0-9@$!]/g, (c) => LEET[c] ?? c);
    }
    word = word.replace(/[@$!]/g, "");
    if (!word) continue;
    out.push(word);
    if (/^\p{L}$/u.test(word)) letters += word;
    else flush();
  }
  flush();
  return out;
}

const WORD_SET = new Set([...WORDS, ...SCRIPT_WORDS].map((w) => normalise(w)));
// "balli" squeezes to "bali" (the island), so that form is left out.
const SQUEEZED = new Set(
  WORDS.map((w) => squeeze(normalise(w))).filter((w) => w.length >= 4 && w !== "bali"),
);
const STEM_LIST = STEMS.map(normalise);

function wordProblem(token: string, extra: Set<string>): boolean {
  if (token.startsWith(" ")) {
    const run = token.slice(1);
    return [...WORD_SET, ...extra].some((w) => w.length >= 4 && run.includes(w)) || STEM_LIST.some((st) => run.includes(st));
  }
  const t = collapse(token);
  if (WORD_SET.has(t) || extra.has(t)) return true;
  if (SQUEEZED.has(squeeze(t))) return true;
  if (STEM_LIST.some((s) => t.startsWith(s))) return true;
  // "f*ck", "sh*t": a star stands for one letter.
  if (t.includes("*") && t.replace(/\*/g, "").length >= 2) {
    const re = new RegExp(`^${t.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "\\p{L}")}$`, "u");
    for (const w of WORD_SET) if (re.test(w)) return true;
  }
  return false;
}

export interface FilterOptions {
  /** Also refuse phone numbers, email addresses, links and chat-app names. */
  contacts?: boolean;
  /** Extra whole words added in the console. */
  extra?: readonly string[];
}

/** The first problem found in the text, or null when it is fine. */
export function findProblem(text: string, options: FilterOptions = {}): ContentProblem | null {
  if (!text || !text.trim()) return null;
  const norm = normalise(text);
  const extra = new Set((options.extra ?? []).map((w) => normalise(w.trim())).filter(Boolean));

  for (const token of tokens(norm)) {
    if (wordProblem(token, extra)) return "language";
  }
  const spaced = ` ${norm.split(/[^\p{L}\p{M}]+/u).filter(Boolean).join(" ")} `;
  if (PHRASES.some((p) => spaced.includes(` ${normalise(p)} `))) return "language";
  for (const w of extra) {
    if (w.includes(" ") && spaced.includes(` ${w} `)) return "language";
  }

  if (options.contacts) {
    if (PHONE.test(norm) || EMAIL.test(norm) || LINK.test(norm) || APPS.test(norm)) return "contact";
  }
  return null;
}

/** The first problem across several texts. */
export function findProblemIn(texts: readonly string[], options: FilterOptions = {}): ContentProblem | null {
  for (const text of texts) {
    const problem = findProblem(text, options);
    if (problem) return problem;
  }
  return null;
}
