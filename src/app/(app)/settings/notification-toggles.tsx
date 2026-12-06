"use client";

import { useState, useTransition } from "react";
import { saveNotificationSetting, type NotificationSettingKey } from "./notification-actions";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/client";

const TOGGLES = [
  { key: "bookings", name: "bookingsName", desc: "bookingsDesc" },
  { key: "messages", name: "messagesName", desc: "messagesDesc" },
  { key: "promo", name: "promoName", desc: "promoDesc" },
] as const;

/**
 * Notification switches, saved to notification_settings. Bookings controls
 * booking and payment emails and texts; Messages controls the email about an
 * unread chat message; news and offers are not sent yet. Account notices
 * (verification, payouts, refunds) are always sent.
 */
export function NotificationToggles({ initial }: { initial: Record<NotificationSettingKey, boolean> }) {
  const words = useT().account.settings;
  const [state, setState] = useState<Record<string, boolean>>(initial);
  const [, startTransition] = useTransition();

  function toggle(key: NotificationSettingKey) {
    const next = !state[key];
    setState((s) => ({ ...s, [key]: next }));
    startTransition(async () => {
      const ok = await saveNotificationSetting(key, next);
      if (!ok) setState((s) => ({ ...s, [key]: !next }));
    });
  }

  return (
    <div>
      {TOGGLES.map((t) => {
        const on = state[t.key];
        return (
          <button
            key={t.key}
            type="button"
            role="switch"
            aria-checked={on}
            onClick={() => toggle(t.key)}
            className="flex min-h-14 w-full items-center justify-between gap-3 border-b border-border py-2 text-left transition-colors hover:bg-formula"
          >
            <span className="min-w-0 flex-1">
              <span className="block font-extrabold leading-snug">{words[t.name]}</span>
              <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                {words[t.desc]}
              </span>
            </span>
            <span
              aria-hidden
              className={cn(
                "inline-flex h-[27px] w-12 flex-none items-center rounded-full border p-[3px] transition-colors motion-reduce:transition-none",
                on ? "border-accent bg-accent" : "border-border bg-surface-muted",
              )}
            >
              <span
                className={cn(
                  "h-[19px] w-[19px] rounded-full transition-transform duration-200 motion-reduce:transition-none",
                  on ? "translate-x-5 bg-accent-foreground" : "translate-x-0 bg-foreground",
                )}
              />
            </span>
          </button>
        );
      })}
    </div>
  );
}
