/**
 * Service areas a buyer can pick on Home (the Location pill). The choice is
 * kept in the `sewa-area` cookie as the area's id, so the server can show ads
 * from that area first. Place names are proper nouns and stay as sellers type
 * them (in English), which is also what ads' `location_area` holds.
 *
 * Shared by the server (Home's query) and the browser (the chooser), so it
 * has no "use client" and no server-only imports.
 */

export const AREA_COOKIE = "sewa-area";

export type Area = { id: string; name: string };

const COLOMBO: [number, string][] = [
  [1, "Fort"],
  [2, "Slave Island"],
  [3, "Kollupitiya"],
  [4, "Bambalapitiya"],
  [5, "Havelock Town"],
  [6, "Wellawatte"],
  [7, "Cinnamon Gardens"],
  [8, "Borella"],
  [9, "Dematagoda"],
  [10, "Maradana"],
  [11, "Pettah"],
  [12, "Hulftsdorp"],
  [13, "Kotahena"],
  [14, "Grandpass"],
  [15, "Mattakkuliya"],
];

const TOWNS = [
  "Dehiwala",
  "Mount Lavinia",
  "Nugegoda",
  "Maharagama",
  "Kotte",
  "Rajagiriya",
  "Battaramulla",
  "Kaduwela",
  "Malabe",
  "Kottawa",
  "Piliyandala",
  "Moratuwa",
  "Panadura",
  "Wattala",
  "Negombo",
  "Ja-Ela",
  "Kelaniya",
  "Kadawatha",
  "Gampaha",
  "Kandy",
  "Galle",
  "Kurunegala",
  "Jaffna",
  "Matara",
  "Anuradhapura",
  "Ratnapura",
  "Batticaloa",
  "Trincomalee",
];

const pad = (n: number) => String(n).padStart(2, "0");
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");

export const AREAS: Area[] = [
  ...COLOMBO.map(([n, place]) => ({ id: `colombo-${pad(n)}`, name: `Colombo ${pad(n)}, ${place}` })),
  ...TOWNS.map((name) => ({ id: slug(name), name })),
];

/** The chosen area from the cookie's value, or null for All of Sri Lanka. */
export function areaById(id: string | null | undefined): Area | null {
  if (!id) return null;
  return AREAS.find((a) => a.id === id) ?? null;
}

/**
 * The PostgREST `or` filter that finds ads in an area: the place name, and
 * for Colombo zones the zone written either way ("Colombo 03" or
 * "Colombo 3"), without "Colombo 1" also catching "Colombo 10".
 * Values come only from the list above, so nothing typed by a person ever
 * reaches the filter.
 */
export function areaFilter(area: Area, column = "location_area"): string {
  const m = /^Colombo (\d\d), (.+)$/.exec(area.name);
  const like = (pattern: string) => `${column}.ilike."${pattern}"`;
  if (!m) {
    // "Ja-Ela" is also typed "Ja Ela" or "JaEla".
    const loose = area.name.replace(/[-\s]+/g, "%");
    return like(`%${loose}%`);
  }
  const [, zone, place] = m;
  const n = String(Number(zone));
  const parts = [like(`%${place}%`), like(`%Colombo ${zone}%`)];
  if (n.length === 1) {
    parts.push(like(`%Colombo ${n}`), like(`%Colombo ${n},%`), like(`%Colombo ${n} %`));
  }
  return parts.join(",");
}

/** For the chooser's search: case and a zone's leading zero do not matter. */
export function normaliseArea(s: string): string {
  return s
    .toLowerCase()
    .replace(/\b0(\d)\b/g, "$1")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
