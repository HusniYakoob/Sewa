"use client";

import Link from "next/link";
import { useFormStatus } from "react-dom";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { setActiveContext } from "./actions";
import { BusyIcon } from "@/components/ui/busy-icon";

type Mode = "buyer" | "seller";

const SEGMENT =
  "flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-full px-3 text-[13px] font-extrabold leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * Buying | Selling, always as two halves, for every account. The half in use
 * is shown filled; the other half switches. Without a seller account the
 * Selling half opens seller setup instead, so nobody sees a lone button.
 */
export function ModeSwitch({
  mode,
  hasSeller,
  labels,
}: {
  mode: Mode;
  hasSeller: boolean;
  labels: { group: string; buying: string; selling: string };
}) {
  const options: { value: Mode; icon: string; label: string }[] = [
    { value: "buyer", icon: "home", label: labels.buying },
    { value: "seller", icon: "work", label: labels.selling },
  ];

  return (
    <form action={setActiveContext}>
      <div
        role="group"
        aria-label={labels.group}
        className="grid grid-cols-2 gap-[3px] rounded-full border border-border bg-surface-muted p-[3px]"
      >
        {options.map((o) =>
          o.value === mode ? (
            <span
              key={o.value}
              aria-current="true"
              className={cn(SEGMENT, "bg-surface text-foreground shadow-sm")}
            >
              <Icon name={o.icon} className="text-[15px]" />
              <span className="truncate">{o.label}</span>
            </span>
          ) : o.value === "seller" && !hasSeller ? (
            <Link
              key={o.value}
              href="/become-seller"
              className={cn(SEGMENT, "text-muted-foreground hover:text-foreground")}
            >
              <Icon name={o.icon} className="text-[15px]" />
              <span className="truncate">{o.label}</span>
            </Link>
          ) : (
            <SwitchButton key={o.value} value={o.value} icon={o.icon} label={o.label} />
          ),
        )}
      </div>
    </form>
  );
}

function SwitchButton({ value, icon, label }: { value: Mode; icon: string; label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      name="context"
      value={value}
      disabled={pending}
      aria-busy={pending}
      className={cn(SEGMENT, "cursor-pointer text-muted-foreground hover:text-foreground disabled:cursor-wait disabled:opacity-60")}
    >
      <BusyIcon name="context" value={value} className="h-[15px] w-[15px]">
        <Icon name={icon} className="text-[15px]" />
      </BusyIcon>
      <span className="truncate">{label}</span>
    </button>
  );
}
