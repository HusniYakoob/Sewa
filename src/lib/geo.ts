/** Sri Lanka, with a little room around the coast. The database checks the same box. */
export const SL_BOX = { minLat: 5.5, maxLat: 10.2, minLng: 79.3, maxLng: 82.2 };

export type Spot = { lat: number; lng: number; accuracy: number };

export function inSriLanka(lat: number, lng: number): boolean {
  return lat >= SL_BOX.minLat && lat <= SL_BOX.maxLat && lng >= SL_BOX.minLng && lng <= SL_BOX.maxLng;
}

/** A spot sent in a form (lat, lng and accuracy fields), or null if missing or outside Sri Lanka. */
export function spotFromForm(formData: FormData, prefix = ""): Spot | null {
  const lat = Number(formData.get(`${prefix}lat`));
  const lng = Number(formData.get(`${prefix}lng`));
  const accuracy = Math.round(Number(formData.get(`${prefix}accuracy`) ?? 0));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !formData.get(`${prefix}lat`)) return null;
  if (!inSriLanka(lat, lng)) return null;
  return { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6, accuracy: Number.isFinite(accuracy) ? Math.max(0, Math.min(accuracy, 100000)) : 0 };
}

/** Distance in metres between two points (haversine). */
export function metresBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

/** A link that opens the spot in the phone's maps app (Google Maps on the web). */
export function mapsLink(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

/** An OpenStreetMap view of the spot with a marker, for an iframe. */
export function mapEmbed(lat: number, lng: number): string {
  const d = 0.004;
  const bbox = [lng - d, lat - d, lng + d, lat + d].map((n) => n.toFixed(6)).join(",");
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`;
}
