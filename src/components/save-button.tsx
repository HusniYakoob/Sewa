"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { signInHref, useGuest } from "@/components/nav/guest";
import { toggleSaved } from "@/app/(app)/saved/actions";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/client";

export function SaveButton({
  serviceId,
  initialSaved,
  variant = "overlay",
}: {
  serviceId: string;
  initialSaved: boolean;
  variant?: "overlay" | "solid" | "hero";
}) {
  const t = useT();
  const [saved, setSaved] = useState(initialSaved);
  const [pending, startTransition] = useTransition();
  const guest = useGuest();
  const router = useRouter();
  const path = usePathname() || "/";

  return (
    <button
      type="button"
      aria-label={saved ? t.browse.saveButton.remove : t.browse.saveButton.save}
      aria-pressed={saved}
      disabled={pending}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        // A visitor signs in first and comes back to this page.
        if (guest) return router.push(signInHref(path));
        const next = !saved;
        setSaved(next);
        startTransition(async () => {
          const res = await toggleSaved(serviceId, saved);
          if (res.error) setSaved(!next);
        });
      }}
      className={cn(
        "flex h-11 w-11 flex-none items-center justify-center rounded-full transition active:scale-90 disabled:opacity-100",
        variant === "solid"
          ? "bg-surface-muted hover:bg-hover"
          : "bg-surface text-foreground shadow-[0_3px_10px_rgb(0_0_0/0.07)]",
      )}
    >
      <Icon
        name="favorite"
        filled={saved}
        className={cn("text-[19px]", saved ? "text-[#b94653]" : "text-foreground")}
      />
    </button>
  );
}
