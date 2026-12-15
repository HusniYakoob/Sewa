import "server-only";
import sharp from "sharp";
import { getDictionary } from "@/i18n/server";

/**
 * Every photo a person uploads passes through here before it is stored.
 * Decoding and re-encoding the image:
 *   - proves the file really is an image (a renamed script or web page fails),
 *   - removes all metadata, including GPS location and camera details,
 *   - turns the photo the right way up, then shrinks it to a sensible size.
 * The output is always a JPEG, which is the only type the buckets accept.
 */
const ACCEPTED = new Set(["jpeg", "png", "webp", "gif", "avif", "heif"]);
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

export type ImageResult = { ok: true; data: Buffer } | { ok: false; error: string };

export async function cleanImage(file: unknown, maxSide: number): Promise<ImageResult> {
  const words = (await getDictionary()).common.photo;
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: words.choose };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, error: words.tooLarge };
  }
  try {
    const input = Buffer.from(await file.arrayBuffer());
    const meta = await sharp(input, { limitInputPixels: 50_000_000 }).metadata();
    if (!meta.format || !ACCEPTED.has(meta.format)) {
      return { ok: false, error: words.wrongType };
    }
    const data = await sharp(input, { limitInputPixels: 50_000_000, animated: false })
      .rotate()
      .resize({ width: maxSide, height: maxSide, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
    return { ok: true, data };
  } catch {
    return { ok: false, error: words.unreadable };
  }
}

/**
 * A console picture for a category or service type: cleaned like any upload,
 * then cropped to a square from the centre and stored as WebP, the same shape
 * as Sewa's own artwork, so tiles line up whichever one they show.
 */
export async function cleanSquareArt(file: unknown, side: number): Promise<ImageResult> {
  const words = (await getDictionary()).common.photo;
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: words.choose };
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: words.tooLarge };
  try {
    const input = Buffer.from(await file.arrayBuffer());
    const meta = await sharp(input, { limitInputPixels: 50_000_000 }).metadata();
    if (!meta.format || !ACCEPTED.has(meta.format)) return { ok: false, error: words.wrongType };
    const data = await sharp(input, { limitInputPixels: 50_000_000, animated: false })
      .rotate()
      .resize({ width: side, height: side, fit: "cover", position: "attention" })
      .flatten({ background: "#ffffff" })
      .webp({ quality: 86 })
      .toBuffer();
    return { ok: true, data };
  } catch {
    return { ok: false, error: words.unreadable };
  }
}
