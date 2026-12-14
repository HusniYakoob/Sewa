import "server-only";
import { cookies } from "next/headers";
import data from "@/data/lk-places.json";
import { PLACE_ID, type PlaceOption } from "@/lib/place-names";

export { placeName, districtName, type PlaceOption } from "@/lib/place-names";

/**
 * Sri Lankan places (GeoNames, CC BY 4.0, plus Colombo 01 to 15), shared by
 * the buyer's Location pill, the seller's ad location and Browse.
 * The list (about 18,000 places in `src/data/lk-places.json`, rebuilt with
 * `scripts/build-places.py`) stays on the server: browsers ask
 * `/api/places` for a few matches at a time. A buyer's chosen place id lives
 * in the `sewa-area` cookie.
 */
export type Place = {
  id: string; // stable, e.g. "gn-1234567" or "colombo-03"
  name: string; // English display name, e.g. "Nugegoda"
  nameSi?: string;
  nameTa?: string;
  district: string; // e.g. "Colombo"
  districtSi?: string;
  districtTa?: string;
  lat: number;
  lng: number;
};

export const PLACE_COOKIE = "sewa-area";

/** Sri Lanka's bounding box (with a little sea around it). */
export const SRI_LANKA = { latMin: 5.7, latMax: 10.0, lngMin: 79.4, lngMax: 82.1 } as const;

type Row = [string, string, string, string, number, number, number, number, string];

type Entry = {
  place: Place;
  rank: number;
  /** Folded names: the display name first, then aliases, Sinhala and Tamil. */
  keys: string[];
  /** The same without spaces, so "jaela" finds "Ja Ela". */
  tight: string[];
};

/**
 * Lower case, no accents, no joiners, and a number's leading zeros dropped,
 * so "Colombo 03" and "colombo 3" read the same.
 */
export function foldPlaceText(s: string): string {
  return s
    .normalize("NFD")
    .toLowerCase()
    .replace(/[̀-ͯ‌‍]/g, "")
    .replace(/(^|[^0-9])0+(?=[0-9])/g, "$1")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
}

const COLOMBO_CITY = "gn-1248991";

let cache: { list: Entry[]; byId: Map<string, Entry> } | null = null;

function index() {
  if (cache) return cache;
  const districts = data.districts as [string, string, string][];
  const list: Entry[] = [];
  const byId = new Map<string, Entry>();
  for (const r of data.places as Row[]) {
    const [id, name, si, ta, d, lat, lng, rank, aliases] = r;
    const [district, districtSi, districtTa] = districts[d] ?? ["", "", ""];
    const place: Place = {
      id,
      name,
      ...(si ? { nameSi: si } : {}),
      ...(ta ? { nameTa: ta } : {}),
      district,
      ...(districtSi ? { districtSi } : {}),
      ...(districtTa ? { districtTa } : {}),
      lat,
      lng,
    };
    const keys = [name, ...(aliases ? aliases.split("|") : []), si, ta].filter(Boolean).map(foldPlaceText);
    const entry: Entry = { place, rank, keys, tight: keys.map((k) => k.replace(/ /g, "")) };
    list.push(entry);
    byId.set(id, entry);
  }
  cache = { list, byId };
  return cache;
}

/**
 * Ids from the old hand-typed list (`sewa-area` cookies set before the
 * places list) and the place each now means. Colombo zones kept their ids.
 */
const LEGACY_IDS: Record<string, string> = {
  dehiwala: "gn-1248423",
  "mount-lavinia": "gn-11985160",
  nugegoda: "gn-1232807",
  maharagama: "gn-1236854",
  kotte: "gn-1238992",
  rajagiriya: "gn-1229106",
  battaramulla: "gn-1250164",
  kaduwela: "gn-1242511",
  malabe: "gn-1236571",
  kottawa: "gn-1238999",
  piliyandala: "gn-1230224",
  moratuwa: "gn-1234633",
  panadura: "gn-1231410",
  wattala: "gn-1224085",
  negombo: "gn-1233369",
  "ja-ela": "gn-1242835",
  kelaniya: "gn-1240622",
  kadawatha: "gn-11610999",
  gampaha: "gn-1246007",
  kandy: "gn-1241622",
  galle: "gn-1246294",
  kurunegala: "gn-1237980",
  jaffna: "gn-1242833",
  matara: "gn-1235846",
  anuradhapura: "gn-1251081",
  ratnapura: "gn-1228730",
  batticaloa: "gn-1250161",
  trincomalee: "gn-1226260",
};

/** One place by id (also an old area id from before the places list), or null. */
export async function getPlace(id: string | null | undefined): Promise<Place | null> {
  return placeById(id);
}

/** The synchronous form of getPlace. */
export function placeById(id: string | null | undefined): Place | null {
  if (typeof id !== "string" || id.length > 24 || !PLACE_ID.test(id)) return null;
  const { byId } = index();
  return (byId.get(id) ?? byId.get(LEGACY_IDS[id] ?? ""))?.place ?? null;
}

/**
 * How well a place matches: 0 one of its names exactly, 1 the name starts
 * with it, 2 a word of the name starts with it, 3 another name (alias,
 * Sinhala, Tamil) starts with it or has a word that does, 4 any name
 * contains it. Null when nothing matches.
 */
function quality(e: Entry, q: string, qt: string): number | null {
  const name = e.keys[0];
  if (e.keys.includes(q)) return 0;
  if (name.startsWith(q)) return 1;
  if (name.includes(` ${q}`)) return 2;
  let contains = name.includes(q);
  for (let i = 1; i < e.keys.length; i++) {
    const k = e.keys[i];
    if (k.startsWith(q) || k.includes(` ${q}`)) return 3;
    if (!contains && k.includes(q)) contains = true;
  }
  if (contains) return 4;
  if (qt.length >= 3 && e.tight.some((k) => k.includes(qt))) return 4;
  return null;
}

/** Places matching what someone typed (English, Sinhala or Tamil), best first. */
export async function searchPlaces(query: string, limit = 20): Promise<Place[]> {
  return searchPlacesNow(query, limit);
}

/** The synchronous form of searchPlaces. An empty query gives the popular places. */
export function searchPlacesNow(query: string, limit = 20): Place[] {
  const q = foldPlaceText(String(query ?? "").slice(0, 60));
  const n = Math.max(1, Math.min(50, Math.floor(limit) || 20));
  if (!q) return popularPlaces().slice(0, n);
  const qt = q.replace(/ /g, "");
  const hits: { e: Entry; m: number }[] = [];
  for (const e of index().list) {
    const m = quality(e, q, qt);
    if (m !== null) hits.push({ e, m });
  }
  hits.sort((a, b) => a.m - b.m || b.e.rank - a.e.rank || a.e.place.name.length - b.e.place.name.length);
  return hits.slice(0, n).map((h) => h.e.place);
}

/** The biggest towns people look for, after Colombo's zones. */
const POPULAR_TOWNS = [
  "gn-1234569", // Dehiwala-Mount Lavinia
  "gn-1232807", // Nugegoda
  "gn-1236854", // Maharagama
  "gn-1238992", // Sri Jayewardenepura Kotte
  "gn-1250164", // Battaramulla
  "gn-1234633", // Moratuwa
  "gn-1233369", // Negombo
  "gn-1246007", // Gampaha
  "gn-1241622", // Kandy
  "gn-1246294", // Galle
  "gn-1237980", // Kurunegala
  "gn-1242833", // Jaffna
  "gn-1235846", // Matara
];

let popular: Place[] | null = null;

/** What the chooser shows before anything is typed: Colombo 01 to 15, then the biggest towns. */
export function popularPlaces(): Place[] {
  if (popular) return popular;
  const { list, byId } = index();
  const zones = list.filter((e) => e.place.id.startsWith("colombo-")).map((e) => e.place);
  const towns = POPULAR_TOWNS.map((id) => byId.get(id)?.place).filter((p): p is Place => Boolean(p));
  popular = [...zones, ...towns];
  return popular;
}

/** Distance in kilometres between two points (haversine). */
export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLng = (lng2 - lng1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function inSriLanka(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= SRI_LANKA.latMin &&
    lat <= SRI_LANKA.latMax &&
    lng >= SRI_LANKA.lngMin &&
    lng <= SRI_LANKA.lngMax
  );
}

/**
 * The nearest place to a point (Use My Location). A Colombo zone or a town
 * with a known population gets a 1 km head start over a hamlet, so people
 * see a name they know. Nothing about the point is kept.
 */
export async function nearestPlace(lat: number, lng: number): Promise<Place | null> {
  if (!inSriLanka(lat, lng)) return null;
  let best: Entry | null = null;
  let bestScore = Infinity;
  for (const e of index().list) {
    // A cheap box test first (about 30 km), then the real distance.
    if (Math.abs(e.place.lat - lat) > 0.3 || Math.abs(e.place.lng - lng) > 0.3) continue;
    const d = distanceKm(lat, lng, e.place.lat, e.place.lng);
    const known = e.place.id.startsWith("colombo-") || (e.rank >= 100 && e.place.id !== COLOMBO_CITY);
    const score = d - (known ? 1 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = e;
    }
  }
  return best?.place ?? null;
}

/** The place the signed-in buyer chose with the Location pill, or null (all of Sri Lanka). */
export async function getBuyerPlace(): Promise<Place | null> {
  return placeById((await cookies()).get(PLACE_COOKIE)?.value);
}

/** A place as the browser needs it: id, names and district, no coordinates. */
export function toOption(p: Place): PlaceOption {
  const { id, name, nameSi, nameTa, district, districtSi, districtTa } = p;
  return {
    id,
    name,
    ...(nameSi ? { nameSi } : {}),
    ...(nameTa ? { nameTa } : {}),
    district,
    ...(districtSi ? { districtSi } : {}),
    ...(districtTa ? { districtTa } : {}),
  };
}

/**
 * The PostgREST `or` filter that finds ads whose typed area names a place:
 * for ads saved before places had coordinates (or before migration 0019).
 * A Colombo zone also matches the zone written either way ("Colombo 03" or
 * "Colombo 3") without "Colombo 1" catching "Colombo 10". Names come only
 * from the places list, and are cut down to letters, digits, spaces,
 * hyphens, apostrophes and dots before they reach the filter.
 */
export function placeAreaFilter(place: Place, column = "location_area"): string {
  const safe = (s: string) => s.replace(/[^\p{L}\p{M}\p{N} '.-]/gu, "").trim();
  const like = (pattern: string) => `${column}.ilike."${pattern}"`;
  const zone = /^colombo-(\d\d)$/.exec(place.id);
  if (!zone) {
    // "Ja Ela" is also typed "Ja-Ela" or "JaEla".
    return like(`%${safe(place.name).replace(/[-\s]+/g, "%")}%`);
  }
  const zz = zone[1];
  const n = String(Number(zz));
  const area = safe(place.name.split(", ")[1] ?? "");
  const parts = [like(`%Colombo ${zz}%`)];
  if (area) parts.push(like(`%${area}%`));
  if (n.length === 1) parts.push(like(`%Colombo ${n}`), like(`%Colombo ${n},%`), like(`%Colombo ${n} %`));
  return parts.join(",");
}

/**
 * The place an area typed before the places list most likely means, or null
 * (for the one-off backfill of old ads). "Colombo 3" and "Colombo 03" give
 * the zone; otherwise the whole text, then each part split at commas or
 * slashes, must be one of a place's names exactly (its own name before
 * other spellings), and the best known such place wins.
 */
export function matchPlaceText(text: string | null | undefined): Place | null {
  const raw = String(text ?? "").slice(0, 120);
  const zone = /\bcolombo\s*-?\s*0?([1-9]|1[0-5])\b/i.exec(raw);
  if (zone) return placeById(`colombo-${zone[1].padStart(2, "0")}`);
  for (const part of [raw, ...raw.split(/[,/;|&]+|\band\b/i)]) {
    const q = foldPlaceText(part);
    if (!q) continue;
    // A place's own name first, then its other names.
    for (const own of [true, false]) {
      let best: Entry | null = null;
      for (const e of index().list) {
        const hit = own ? e.keys[0] === q : e.keys.includes(q);
        if (hit && (!best || e.rank > best.rank)) best = e;
      }
      if (best) return best.place;
    }
  }
  return null;
}

/** A whole district an ad can cover, with its main town as its point. */
export type District = { name: string; nameSi?: string; nameTa?: string; lat: number; lng: number };

let districtList: District[] | null = null;

/** The 25 districts, Colombo first and then A to Z, each placed at its best-known town. */
export function allDistricts(): District[] {
  if (districtList) return districtList;
  const best = new Map<string, Entry>();
  for (const e of index().list) {
    const d = e.place.district;
    if (!d) continue;
    const cur = best.get(d);
    if (!cur || e.rank > cur.rank) best.set(d, e);
  }
  districtList = [...best.entries()]
    .map(([name, e]) => ({
      name,
      ...(e.place.districtSi ? { nameSi: e.place.districtSi } : {}),
      ...(e.place.districtTa ? { nameTa: e.place.districtTa } : {}),
      lat: e.place.lat,
      lng: e.place.lng,
    }))
    .sort((a, b) => (a.name === "Colombo" ? -1 : b.name === "Colombo" ? 1 : a.name.localeCompare(b.name)));
  return districtList;
}

/** One district by its English name, or null. */
export function districtByName(name: string | null | undefined): District | null {
  if (typeof name !== "string") return null;
  return allDistricts().find((d) => d.name === name) ?? null;
}
