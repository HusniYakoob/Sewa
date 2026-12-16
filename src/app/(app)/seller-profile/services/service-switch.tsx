"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ButtonBase } from "@/components/ui/button-base";
import { toast } from "@/components/ui/toast";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { setAdPaused } from "../../services/actions";

/** Show or Hide one service: a switch that asks first, then pauses or resumes the ad. */
export function ServiceSwitch({ id, shown, title }: { id: string; shown: boolean; title: string }) {
  const t = useT();
  const w = t.sp.services;
  const router = useRouter();
  const [on, setOn] = useState(shown);
  const [busy, setBusy] = useState(false);
  const [, start] = useTransition();
  return (
    <ButtonBase
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={`${on ? w.hide : w.show}: ${title}`}
      loading={busy}
      confirm={
        on
          ? { title: w.askHideTitle, body: w.askHideBody, confirmLabel: w.hide }
          : { title: w.askShowTitle, body: w.askShowBody, confirmLabel: w.show }
      }
      onClick={async () => {
        setBusy(true);
        const res = await setAdPaused(id, on);
        setBusy(false);
        if (res.error) {
          toast(res.error);
          return;
        }
        setOn(!on);
        start(() => router.refresh());
      }}
      className={cn(
        "relative inline-flex h-8 w-[52px] flex-none items-center rounded-full border transition-colors",
        on ? "border-control bg-control" : "border-border-strong bg-surface-muted",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "absolute top-1/2 h-6 w-6 -translate-y-1/2 rounded-full bg-surface shadow-sm transition-[left] duration-200",
          on ? "left-[24px]" : "left-[3px]",
        )}
      />
    </ButtonBase>
  );
}
