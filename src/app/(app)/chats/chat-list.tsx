"use client";

import { StateNote } from "@/components/ui/state-artwork";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";
import { MarqueeText } from "@/components/ui/marquee-text";

export interface ChatRow {
  id: string;
  name: string;
  avatarUrl: string | null;
  /** The other person is a seller with a checked NIC. */
  verified: boolean;
  preview: string;
  previewIcon: string | null;
  /** Messages from the other person since I last read the chat. */
  unread: number;
  when: string;
}

/**
 * Chats list with a search box that filters by the other person's name, on the
 * phone. On a computer the same list is the left pane beside the open chat
 * (pane), with the open chat marked.
 */
export function ChatList({
  rows,
  safety,
  pane = false,
}: {
  rows: ChatRow[];
  safety: React.ReactNode;
  pane?: boolean;
}) {
  const t = useT();
  const pathname = usePathname();
  const w = t.account.chats;
  const [query, setQuery] = useState("");
  const q = query.trim().toLocaleLowerCase();
  const shown = q ? rows.filter((r) => r.name.toLocaleLowerCase().includes(q)) : rows;

  return (
    <>
      <div role="search" className="mb-3">
        <label htmlFor={pane ? "chat-search-pane" : "chat-search"} className="sr-only">
          {w.search}
        </label>
        <div className="flex min-h-[49px] items-center gap-[9px] rounded-xl border border-border bg-surface-muted px-3 focus-within:border-foreground focus-within:bg-surface focus-within:ring-2 focus-within:ring-ring/30">
          <Icon name="search" className="text-lg text-muted-foreground" />
          <input
            id={pane ? "chat-search-pane" : "chat-search"}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={w.search}
            autoComplete="off"
            className="min-h-[47px] w-full min-w-0 flex-1 bg-transparent text-sm font-semibold text-foreground placeholder:font-medium placeholder:text-muted-foreground/55 focus:outline-none"
          />
        </div>
      </div>

      {safety}

      {shown.length === 0 ? (
        <StateNote artwork="search"><p role="status">{w.noMatches}</p></StateNote>
      ) : (
        <ul>
          {shown.map((c) => {
            const unread = c.unread > 0;
            const open = pathname === `/chats/${c.id}` || pathname.startsWith(`/chats/${c.id}/`);
            return (
              <li key={c.id}>
                <Link
                  href={`/chats/${c.id}`}
                  aria-current={open ? "page" : undefined}
                  className={cn(
                    "flex min-h-[76px] items-center gap-3.5 border-b border-border py-3 tap hover:bg-hover active:scale-[.98]",
                    pane && "rounded-lg border-transparent px-2.5 active:scale-100",
                    pane && open && "bg-surface-muted",
                  )}
                >
                  <Avatar
                    avatarUrl={c.avatarUrl}
                    name={c.name}
                    className="h-[52px] w-[52px] text-base"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex min-w-0 items-center gap-1">
                      <MarqueeText className="text-base font-extrabold leading-snug">{c.name}</MarqueeText>
                      {c.verified ? (
                        <Icon name="verified" label={w.verified} className="flex-none text-[15px] text-success" />
                      ) : null}
                    </span>
                    <span
                      className={cn(
                        "mt-0.5 flex items-center gap-1 text-sm leading-snug",
                        unread ? "font-extrabold text-foreground" : "text-muted-foreground",
                      )}
                    >
                      {c.previewIcon ? <Icon name={c.previewIcon} className="text-[14px]" /> : null}
                      <MarqueeText>{c.preview}</MarqueeText>
                    </span>
                  </span>
                  <span className="flex flex-none flex-col items-end gap-1.5 self-start pt-1">
                    <span className={cn("text-xs", unread ? "font-extrabold text-foreground" : "text-muted-foreground")}>
                      {c.when}
                    </span>
                    {unread ? (
                      <span className="inline-flex min-w-[22px] items-center justify-center rounded-full bg-control px-[7px] py-[2px] text-[11px] font-extrabold leading-tight text-control-foreground tabular-nums">
                        <span aria-hidden>{c.unread > 99 ? "99+" : c.unread}</span>
                        <span className="sr-only">{fill(w.unread, { count: c.unread })}</span>
                      </span>
                    ) : null}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
