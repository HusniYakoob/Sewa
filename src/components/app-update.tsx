"use client";

import { useState, useSyncExternalStore } from "react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";

const noSubscribe = () => () => undefined;

/** Whether the note for this version was already closed on this phone. */
function seenBefore(key: string): boolean {
  try {
    return localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}

type Update = { mode: "required" | "new"; installed: string; latest: string; storeUrl: string | null };

/**
 * Asks people on an old phone app to update (decided on the server from the
 * app's browser identity, src/lib/server/app-versions.ts). Below Minimum:
 * a screen over everything with only the Update button. Below Latest: a
 * sheet with Update and Later, shown once for each new version.
 * The store link opens in the store app (Capacitor opens other sites outside
 * the app).
 */
export function AppUpdate({ update }: { update: Update }) {
  const t = useT().phoneApp;
  const seenKey = `sewa-update-seen-${update.latest}`;
  // Read on the phone only (the server draws nothing for the note).
  const seen = useSyncExternalStore(noSubscribe, () => seenBefore(seenKey), () => true);
  const [closed, setClosed] = useState(false);
  const showSheet = update.mode === "new" && !seen && !closed;

  const open = () => {
    if (update.storeUrl) window.location.href = update.storeUrl;
  };
  const later = () => {
    try {
      localStorage.setItem(seenKey, "1");
    } catch {
      // Nothing to remember it in; it shows again next time.
    }
    setClosed(true);
  };
  const versionLine = fill(t.version, { installed: update.installed, latest: update.latest });

  if (update.mode === "required") {
    return (
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="app-update-title"
        className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-background px-8 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] text-center"
      >
        <Logo size={40} />
        <h1 id="app-update-title" className="mt-8 text-[28px] leading-tight">
          {t.requiredTitle}
        </h1>
        <p className="mt-3 max-w-[320px] text-[15px] leading-relaxed text-muted-foreground">{t.requiredBody}</p>
        {update.storeUrl ? (
          <Button size="lg" block className="mt-8 max-w-[320px]" onClick={open}>
            {t.update}
          </Button>
        ) : (
          <p className="mt-8 max-w-[320px] text-[15px] font-extrabold">{t.noLink}</p>
        )}
        <p className="mt-4 text-xs text-muted-foreground">{versionLine}</p>
      </div>
    );
  }

  if (!showSheet) return null;
  return (
    <Sheet title={t.newTitle} body={t.newBody} closeLabel={t.later} onClose={later}>
      <div className="flex flex-col gap-2.5">
        {update.storeUrl ? (
          <Button size="lg" block onClick={open}>
            {t.update}
          </Button>
        ) : (
          <p className="text-[15px] font-extrabold">{t.noLink}</p>
        )}
        <Button size="lg" block variant="secondary" onClick={later}>
          {t.later}
        </Button>
        <p className="pt-1 text-center text-xs text-muted-foreground">{versionLine}</p>
      </div>
    </Sheet>
  );
}
