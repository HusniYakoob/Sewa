"use client";

/* eslint-disable @next/next/no-img-element */
import { Icon } from "@/components/ui/icon";
import { Badge } from "@/components/ui/badge";
import { ButtonBase } from "@/components/ui/button-base";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";
import { MAX_SERVICE_PHOTOS } from "./photo-url";

export type GridPhoto = { key: string; src: string; busy?: boolean; /** A short label for a photo that may look blurry. */ warn?: string };

/**
 * Portfolio photo grid: three square tiles a row, the first marked as the
 * cover, a remove button on each and an "Add Photo" tile while there is room.
 * Used by the ad wizard (photos kept in the browser until the ad exists) and
 * by the Ad Photos page (photos already stored).
 */
export function PhotoGrid({
  photos,
  onAdd,
  onRemove,
  disabled = false,
  error,
  max = MAX_SERVICE_PHOTOS,
  cover = true,
}: {
  photos: GridPhoto[];
  onAdd: (files: File[]) => void;
  onRemove: (key: string) => void;
  disabled?: boolean;
  error?: string | null;
  /** Most photos allowed; ads use their own limit. */
  max?: number;
  /** Mark the first photo as the cover (ads); off for work photos. */
  cover?: boolean;
}) {
  const t = useT();
  const p = t.seller.photos;
  const room = max - photos.length;

  return (
    <div>
      <p className="text-[11px] font-extrabold uppercase text-muted-foreground" aria-live="polite">
        {fill(p.count, { count: photos.length, max })}
      </p>
      <ul className="mt-2 grid grid-cols-3 gap-2">
        {photos.map((photo, i) => (
          <li key={photo.key} className="relative aspect-square overflow-hidden rounded-lg bg-surface-muted">
            <img
              src={photo.src}
              alt={fill(p.photoN, { n: i + 1 })}
              className={cn("h-full w-full", cover ? "object-contain" : "object-cover", photo.busy && "opacity-50")}
            />
            {cover && i === 0 ? (
              <Badge variant="solid" className="absolute bottom-1.5 left-1.5">
                {p.cover}
              </Badge>
            ) : null}
            {photo.warn ? (
              <Badge variant="warning" className="absolute left-1.5 top-1.5 gap-0.5">
                <Icon name="warning" className="text-[12px]" />
                {photo.warn}
              </Badge>
            ) : null}
            {photo.busy ? (
              <span className="absolute inset-0 flex items-center justify-center">
                <span className="rounded-full bg-dock px-2 py-1 text-[11px] font-extrabold">{p.uploading}</span>
              </span>
            ) : (
              <ButtonBase
                type="button"
                onClick={() => onRemove(photo.key)}
                disabled={disabled}
                aria-label={fill(p.removeN, { n: i + 1 })}
                className="group absolute right-0 top-0 flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-none"
                confirm={{
                  tone: "danger",
                  title: t.ask.photoRemove.title,
                  body: t.ask.photoRemove.body,
                  confirmLabel: t.ask.photoRemove.ok,
                }}
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-dock text-foreground shadow-card tap group-active:scale-95 group-focus-visible:ring-2 group-focus-visible:ring-ring">
                  <Icon name="close" className="text-[15px]" />
                </span>
              </ButtonBase>
            )}
          </li>
        ))}
        {room > 0 ? (
          <li>
            <label
              className={cn(
                "flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border-strong bg-surface text-center text-xs font-extrabold tap hover:bg-hover active:scale-[.98] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                disabled && "pointer-events-none opacity-60",
              )}
            >
              <Icon name="add" className="text-[22px]" />
              {p.add}
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={disabled}
                className="sr-only"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []).slice(0, room);
                  e.target.value = "";
                  if (files.length) onAdd(files);
                }}
              />
            </label>
          </li>
        ) : null}
      </ul>
      {error ? (
        <p role="alert" className="mt-2 flex items-center gap-1.5 text-sm text-danger">
          <Icon name="error" className="text-base" />
          {error}
        </p>
      ) : null}
    </div>
  );
}
