"use client";

import { useState, useTransition } from "react";
import { saveNotificationSetting, type NotificationSettingKey } from "./notification-actions";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/client";

const TOGGLES = [
  { key: "bookings", icon: "event_available", name: "bookingsName", desc: "bookingsDesc" },
  { key: "messages", icon: "chat", name: "messagesName", desc: "messagesDesc" },
  { key: "promo", icon: "campaign", name: "promoName", desc: "promoDesc" },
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
    <div className="overflow-hidden rounded-2xl border-[1.5px] border-border bg-surface">
      {TOGGLES.map((t) => {
        const on = state[t.key];
        return (
          <div
            key={t.key}
            className="flex items-center gap-3.5 border-b border-border p-4 last:border-b-0"
          >
            <span className="flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-surface-muted">
              <Icon name={t.icon} className="text-[19px] text-brand-text" />
            </span>
            <div className="flex-1">
              <p className="text-sm font-bold">{words[t.name]}</p>
              <p className="mt-0.5 text-[11.5px] text-muted-foreground">{words[t.desc]}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={on}
              onClick={() => toggle(t.key)}
              className={cn(
                "relative h-7 w-12 flex-none rounded-full transition-colors",
                on ? "bg-brand" : "bg-surface-muted",
              )}
            >
              <span
                className={cn(
                  "absolute top-[3px] h-[22px] w-[22px] rounded-full bg-white shadow transition-all",
                  on ? "left-[23px]" : "left-[3px]",
                )}
              />
            </button>
          </div>
        );
      })}
    </div>
  );
}
