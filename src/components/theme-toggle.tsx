"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/client";

/**
 * Segmented Light / Dark / System control for the Settings screen.
 * No option shows as chosen until mounted, to avoid a hydration mismatch.
 */
export function ThemeToggle() {
  const t = useT();
  const { theme, setTheme } = useTheme();
  // True only in the browser after hydration, without setting state in an effect.
  const mounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const options = [
    { value: "light", label: t.account.settings.themeLight, icon: "light_mode" },
    { value: "dark", label: t.account.settings.themeDark, icon: "dark_mode" },
    { value: "system", label: t.account.settings.themeSystem, icon: "contrast" },
  ] as const;

  return (
    <div
      role="group"
      aria-label={t.account.settings.appearance}
      className="inline-flex max-w-full items-center gap-[3px] rounded-[10px] border border-border bg-surface-muted p-[3px]"
    >
      {options.map((opt) => {
        const active = mounted && theme === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => setTheme(opt.value)}
            aria-pressed={active}
            className={cn(
              "flex min-h-11 items-center justify-center gap-[5px] rounded-[7px] px-3 text-xs font-extrabold transition-colors",
              active ? "bg-surface text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon name={opt.icon} className="text-[15px]" />
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
