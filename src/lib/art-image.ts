import { getImageProps } from "next/image";
import dimensions from "./art-dimensions.json";
import { ART_VERSION_QUERY } from "./art-version";

const imageSizes: Readonly<Record<string, readonly [number, number] | number[]>> = dimensions;

/** Intrinsic proportions let artwork fill its own frame without losing edges. */
export function artAspect(src: string | null | undefined): string | undefined {
  const size = src && imageSizes[src];
  return size ? `${size[0]} / ${size[1]}` : undefined;
}

export const ART_SIZES = {
  category: "(min-width: 1280px) 280px, (min-width: 1024px) 24vw, (min-width: 640px) 268px, 46vw",
  homeTile: "(min-width: 1280px) 172px, (min-width: 1024px) 14vw, (min-width: 640px) 128px, 22vw",
  card: "(min-width: 1280px) 392px, (min-width: 1024px) 31vw, (min-width: 640px) 268px, 94vw",
  campaign: "(min-width: 1280px) 566px, (min-width: 1024px) 46vw, (min-width: 640px) 536px, 94vw",
  detail: "(min-width: 1280px) 824px, (min-width: 1024px) 67vw, (min-width: 640px) 536px, 94vw",
} as const;

/** Request screen-sized artwork at higher quality and disclose its natural aspect ratio. */
export function artImg(src: string | null | undefined, sizes: string) {
  if (!src) return {};
  if (!src.startsWith("/media/")) return { src };
  const size = imageSizes[src];
  const { props } = getImageProps({
    // Next caches by source URL, so a refreshed bundled photo needs a new key.
    src: size && (src.endsWith(".webp") || src.startsWith("/media/empty/")) ? `${src}${ART_VERSION_QUERY}` : src,
    alt: "",
    sizes,
    quality: src.startsWith("/media/empty/") ? 82 : 90,
    ...(size ? { width: size[0], height: size[1] } : { fill: true as const }),
  });
  return { src: props.src, srcSet: props.srcSet, sizes: props.sizes, width: props.width, height: props.height };
}
