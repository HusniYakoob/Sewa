"use client";

import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { hidesBottomNav } from "./bottom-nav";

/** Pages that use the full website width on a computer (card grids, two panes). */
const WIDE = [/^\/home$/, /^\/browse$/, /^\/categories(\/|$)/, /^\/saved$/, /^\/service\//, /^\/chats(\/|$)/];

/** Pages with columns of their own (account menu, wallet, plans): a little narrower. */
const MEDIUM = [/^\/account$/, /^\/earnings$/, /^\/plans$/];

/**
 * The column every signed-in page sits in. Phones and tablets: the app
 * column, with room at the bottom for the floating tab bar (when shown). Computers (lg and
 * up): a centred website container, wide for browsing pages and narrower for
 * reading and forms (lists, bookings, receipts, settings), so lines of text
 * never stretch across the screen.
 */
export function PageFrame({ children, noTabBar = false }: { children: React.ReactNode; noTabBar?: boolean }) {
  const pathname = usePathname();
  const width = WIDE.some((r) => r.test(pathname))
    ? "lg:max-w-[1280px]"
    : MEDIUM.some((r) => r.test(pathname))
      ? "lg:max-w-[1104px]"
      : "lg:max-w-[864px]";

  return (
    <div
      className={cn(
        "mx-auto w-full max-w-md flex-1 pb-[calc(76px+max(12px,env(safe-area-inset-bottom))+20px)] sm:max-w-xl lg:px-8 lg:pb-16",
        // No tab bar on this screen (an open chat): no room to keep for it.
        (noTabBar || hidesBottomNav(pathname)) && "pb-0",
        width,
      )}
    >
      {children}
    </div>
  );
}
