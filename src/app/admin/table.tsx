"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Console table: 12px text, muted headers, hairline rows on a computer. On a
 * phone each row becomes a card, and every cell is labelled with its column
 * name (copied from the header row), so nothing has to scroll sideways.
 */
export function Table({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLTableElement>(null);
  useEffect(() => {
    const table = ref.current;
    if (!table) return;
    const label = () => {
      const heads = Array.from(table.querySelectorAll("thead th")).map((th) => th.textContent?.trim() ?? "");
      table.querySelectorAll("tbody tr").forEach((tr) => {
        Array.from(tr.children).forEach((cell, i) => {
          if (heads[i]) cell.setAttribute("data-label", heads[i]);
        });
      });
    };
    label();
    const watch = new MutationObserver(label);
    watch.observe(table, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, []);
  return (
    <div className="admin-table sm:overflow-x-auto">
      <table ref={ref} className={cn("w-full border-collapse text-left text-xs", className)}>
        {children}
      </table>
    </div>
  );
}
