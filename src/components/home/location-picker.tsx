"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { MarqueeText } from "@/components/ui/marquee-text";
import { PlaceChooser } from "@/components/places/place-chooser";
import { useLocale, useT } from "@/i18n/client";
import { placeName, type PlaceOption } from "@/lib/place-names";
import { cn } from "@/lib/utils";
import { Spinner } from "@/components/ui/spinner";

/** The cookie that keeps the buyer's place id (PLACE_COOKIE in src/lib/places.ts). */
const PLACE_COOKIE = "sewa-area";
const YEAR = 60 * 60 * 24 * 365;

function savePlace(id: string | null) {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = id
    ? `${PLACE_COOKIE}=${encodeURIComponent(id)}; Max-Age=${YEAR}; Path=/; SameSite=Lax${secure}`
    : `${PLACE_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax${secure}`;
}

/**
 * The Location pill (Home's top row on a phone, the top bar on bigger
 * screens): a small "Location" label over the chosen place (a long name
 * drifts like Crossed's), opening the place chooser. The choice is kept for
 * a year in the `sewa-area` cookie as the place's id, and Home then shows
 * the nearest ads first.
 */
export function LocationPicker({
  place,
  className,
  align = "left",
}: {
  place: PlaceOption | null;
  className?: string;
  /** Which edge of the pill the chooser lines up with on bigger screens. */
  align?: "left" | "right";
}) {
  const t = useT();
  const locale = useLocale();
  const th = t.browse.home;
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();
  const [chosen, setChosen] = useState<PlaceOption | null>(place);
  const [seenProp, setSeenProp] = useState(place?.id ?? null);
  // The server's value wins when it changes (another tab, a refresh).
  if (seenProp !== (place?.id ?? null)) {
    setSeenProp(place?.id ?? null);
    setChosen(place);
  }

  function choose(next: PlaceOption | null) {
    setChosen(next);
    savePlace(next?.id ?? null);
    startTransition(() => router.refresh());
  }

  return (
    <PlaceChooser
      className={className}
      popoverClassName={align === "right" ? "left-auto right-0" : undefined}
      selectedIds={[chosen?.id ?? null]}
      onChoose={choose}
      allowAll
      title={th.chooseArea}
      body={th.chooseAreaBody}
      trigger={({ ref, open, toggle }) => (
        <button
          ref={ref}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={toggle}
          className="inline-flex h-11 max-w-full items-center gap-1.5 rounded-full bg-surface-muted pl-4 pr-3 text-left hover:bg-hover tap active:scale-[.98]"
        >
          <span className="flex min-w-0 flex-col justify-center">
            <span className="text-[10px] font-bold leading-3 text-muted-foreground">{th.location}</span>
            <MarqueeText className="text-[13px] font-extrabold leading-[18px]">
              {chosen ? placeName(chosen, locale) : th.allAreas}
            </MarqueeText>
          </span>
          {refreshing ? (
            <Spinner className="mt-2.5 h-3.5 w-3.5" />
          ) : (
            <Icon
              name="expand_more"
              className={cn("mt-2.5 flex-none text-[16px] transition-transform duration-200", open && "rotate-180")}
            />
          )}
        </button>
      )}
    />
  );
}
