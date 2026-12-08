import { getImageProps } from "next/image";

/**
 * Responsive props for an illustration in /public/media: a srcset served by
 * Vercel's image resizing, so each screen downloads a size that fits it
 * (small on phone cards, large on a desktop hero) while the stored file stays
 * high resolution. `sizes` says how wide the image shows, as in CSS
 * ("(min-width: 1024px) 25vw, 50vw"). Other images (seller photos from
 * Supabase) pass through untouched.
 */
export function artImg(
  src: string | null | undefined,
  sizes: string,
): { src?: string; srcSet?: string; sizes?: string } {
  if (!src) return {};
  if (!src.startsWith("/media/")) return { src };
  const { props } = getImageProps({ src, alt: "", fill: true, sizes, quality: 82 });
  return { src: props.src, srcSet: props.srcSet, sizes: props.sizes };
}
