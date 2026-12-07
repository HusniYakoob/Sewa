/** Most portfolio photos an ad may have. The database enforces the same number (0016). */
export const MAX_SERVICE_PHOTOS = 6;

/** Public link of a photo in the service-photos bucket (path is "<service id>/<file>"). */
export function servicePhotoUrl(path: string): string {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const safe = path.split("/").map(encodeURIComponent).join("/");
  return `${base}/storage/v1/object/public/service-photos/${safe}`;
}
