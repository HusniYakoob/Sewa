/**
 * A place as the browser gets it from `/api/places` (no coordinates), and
 * its name in the reader's language. Shared by the server and the browser,
 * so nothing here is server-only; the places list itself is in
 * `src/lib/places.ts`.
 */
export type PlaceOption = {
  id: string;
  name: string;
  nameSi?: string;
  nameTa?: string;
  district: string;
  districtSi?: string;
  districtTa?: string;
};

/** The place's name in the reader's language (English when there is none). */
export function placeName(p: Pick<PlaceOption, "name" | "nameSi" | "nameTa">, locale: string): string {
  return (locale === "si" ? p.nameSi : locale === "ta" ? p.nameTa : null) || p.name;
}

/** The place's district in the reader's language. */
export function districtName(p: Pick<PlaceOption, "district" | "districtSi" | "districtTa">, locale: string): string {
  return (locale === "si" ? p.districtSi : locale === "ta" ? p.districtTa : null) || p.district;
}

/** Place ids look like "gn-1234567" or "colombo-03" (old area ids are plain words). */
export const PLACE_ID = /^(gn-\d{1,10}|colombo-(0[1-9]|1[0-5])|[a-z-]{2,20})$/;
