"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getFeed, markAllRead } from "@/app/(app)/notifications/actions";
import type {
  FeedGroup,
  FeedItem,
  FeedRange,
  FeedType,
} from "@/lib/server/notification-feed";
import { Icon } from "@/components/ui/icon";
import { Select } from "@/components/ui/input";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

/** The pills: everything, or only what is unread. The time choice sits on the same line. */
const TYPES: FeedType[] = ["all", "unread"];
const RANGES: FeedRange[] = ["any", "today", "7d", "30d"];
const GROUPS: FeedGroup[] = ["today", "yesterday", "week", "earlier"];

/**
 * The small Manage button for the top right of the list: a menu with Mark
 * All Read and the notification settings.
 */
export function ManageMenu({ onMarked }: { onMarked?: () => void }) {
  const t = useT();
  const w = t.notify.ui;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node))
        setOpen(false);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  return (
    <div ref={box} className="relative flex-none">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex min-h-9 items-center gap-1 rounded-full border border-border bg-surface px-3 text-[12px] font-extrabold hover:bg-hover"
      >
        {w.manageShort}
        <Icon
          name="expand_more"
          className={cn(
            "text-[14px] transition-transform",
            open && "rotate-180",
          )}
        />
      </button>
      {open ? (
        <div
          role="menu"
          className="fade-in absolute right-0 top-[calc(100%+6px)] z-50 w-[230px] rounded-xl border border-border bg-surface p-1.5 shadow-float"
        >
          <button
            type="button"
            role="menuitem"
            disabled={pending}
            onClick={() =>
              start(async () => {
                await markAllRead();
                setOpen(false);
                onMarked?.();
                router.refresh();
              })
            }
            className="flex min-h-11 w-full items-center rounded-lg px-2.5 text-left text-sm font-extrabold hover:bg-surface-muted disabled:opacity-60"
          >
            {w.markAllRead}
          </button>
          <Link
            href="/settings#notifications"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex min-h-11 items-center rounded-lg px-2.5 text-sm font-extrabold hover:bg-surface-muted"
          >
            {w.settings}
          </Link>
        </div>
      ) : null}
    </div>
  );
}

/**
 * The notification list with its filters: All or Unread and a time
 * choice on one line, then the notices grouped Today, Yesterday, This Week and Earlier.
 * Opening a notice marks it read (through /notifications/go/<id>). Used by
 * the Notifications page on phones and the side panel on a computer.
 */
export function NotificationFeed({
  initial,
  onNavigate,
  refreshKey = 0,
}: {
  /** Already loaded with the default filters; without it the list loads itself. */
  initial?: FeedItem[];
  /** The side panel closes when a notice opens. */
  onNavigate?: () => void;
  /** Changes when the list should load again (after Mark All Read). */
  refreshKey?: number;
}) {
  const t = useT();
  const w = t.notify.ui;
  const [type, setType] = useState<FeedType>("all");
  const [range, setRange] = useState<FeedRange>("any");
  const [items, setItems] = useState<FeedItem[] | null>(initial ?? null);
  const [loading, start] = useTransition();
  const first = useRef(Boolean(initial));

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    start(async () => {
      setItems(await getFeed(type, range));
    });
  }, [type, range, refreshKey]);

  const typeLabel: Record<FeedType, string> = {
    all: w.typeAll,
    unread: w.typeUnread,
    bookings: w.typeBookings,
    payments: w.typePayments,
    tasks: w.typeTasks,
    account: w.typeAccount,
  };
  const rangeLabel: Record<FeedRange, string> = {
    any: w.rangeAny,
    today: w.rangeToday,
    "7d": w.range7d,
    "30d": w.range30d,
  };
  const groupLabel: Record<FeedGroup, string> = {
    today: w.groupToday,
    yesterday: w.groupYesterday,
    week: w.groupWeek,
    earlier: w.groupEarlier,
  };

  return (
    <div>
      <div className="flex items-center gap-1.5">
        <div className="flex gap-1.5" role="group" aria-label={w.filters}>
          {TYPES.map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={type === k}
              onClick={() => setType(k)}
              className={cn(
                "inline-flex min-h-9 flex-none items-center rounded-full border px-3.5 text-[13px] font-extrabold transition-colors",
                type === k
                  ? "border-control bg-control text-control-foreground"
                  : "border-border bg-surface hover:bg-hover",
              )}
            >
              {typeLabel[k]}
            </button>
          ))}
        </div>
        <label htmlFor="notice-range" className="sr-only">
          {w.dateLabel}
        </label>
        <div className="ml-auto flex-none">
          <Select
            id="notice-range"
            value={range}
            onChange={(e) => setRange(e.target.value as FeedRange)}
            className="min-h-9 w-auto min-w-0 rounded-full py-1 pl-3.5 pr-9 text-[13px] font-extrabold"
          >
            {RANGES.map((r) => (
              <option key={r} value={r}>
                {rangeLabel[r]}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div
        className={cn("mt-3 transition-opacity", loading && "opacity-50")}
        aria-busy={loading}
      >
        {items === null ? (
          <p className="py-10 text-center text-sm text-muted-foreground">…</p>
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            {type === "all" && range === "any" ? w.empty : w.noMatch}
          </p>
        ) : (
          GROUPS.map((g) => {
            const list = items.filter((i) => i.group === g);
            if (!list.length) return null;
            return (
              <section key={g} className="mb-2">
                <h3 className="pb-1 pt-3 text-[13px] text-muted-foreground">
                  {groupLabel[g]}
                </h3>
                <ul className="border-t border-border">
                  {list.map((r) => (
                    <li key={r.id}>
                      <Link
                        href={`/notifications/go/${r.id}`}
                        prefetch={false}
                        onClick={onNavigate}
                        className="flex min-h-[55px] items-start gap-[11px] border-b border-border py-[11px] transition-colors hover:bg-formula"
                      >
                        <span
                          className={cn(
                            "flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg",
                            r.unread
                              ? "bg-info-bg text-info"
                              : "bg-surface-muted text-muted-foreground",
                          )}
                        >
                          <Icon name={r.icon} className="text-[17px]" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-start gap-2">
                            <span
                              className={cn(
                                "min-w-0 flex-1 leading-snug",
                                r.unread
                                  ? "font-extrabold text-foreground"
                                  : "font-semibold text-muted-foreground",
                              )}
                            >
                              {r.title}
                            </span>
                            <span className="flex flex-none items-center gap-1.5 pt-0.5 text-[11px] text-muted-foreground">
                              {r.when}
                              {r.unread ? (
                                <>
                                  <span
                                    aria-hidden
                                    className="h-2 w-2 rounded-full bg-info"
                                  />
                                  <span className="sr-only">{w.new}</span>
                                </>
                              ) : null}
                            </span>
                          </span>
                          <span
                            className={cn(
                              "mt-0.5 block text-xs leading-relaxed",
                              r.unread
                                ? "text-foreground"
                                : "text-muted-foreground",
                            )}
                          >
                            {r.body}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })
        )}
      </div>
    </div>
  );
}
