import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { formatLKR } from "@/lib/pricing";
import { cn } from "@/lib/utils";

/** The result line an action leaves in the address (?msg=...). */
export function Notice({ msg }: { msg?: string }) {
  if (!msg) return null;
  return (
    <p className="mb-4 flex items-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm font-semibold">
      <Icon name="info" className="text-brand-text" />
      {msg}
    </p>
  );
}

export function PageTitle({ children, sub }: { children: React.ReactNode; sub?: string }) {
  return (
    <div className="mb-4">
      <h1 className="text-xl font-bold tracking-tight">{children}</h1>
      {sub ? <p className="mt-1 text-sm text-muted-foreground">{sub}</p> : null}
    </div>
  );
}

export function Money({
  label,
  value,
  hint,
  strong,
  tone,
}: {
  label: string;
  value: number;
  hint?: string;
  strong?: boolean;
  tone?: "success" | "warning";
}) {
  return (
    <Card className={cn(strong && "border-brand")}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p
        className={cn(
          "mt-1 font-mono text-xl font-bold tabular-nums",
          tone === "success" && "text-success",
          tone === "warning" && "text-warning",
        )}
      >
        {formatLKR(value)}
      </p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </Card>
  );
}

/** A text box the admin must fill with a word before a dangerous action. */
export function TypedConfirm({ word }: { word: string }) {
  return (
    <input
      name="confirm"
      required
      autoComplete="off"
      placeholder={`Type ${word}`}
      aria-label={`Type ${word} to confirm`}
      className="h-9 w-28 rounded-md border border-border bg-surface px-2 text-xs uppercase"
    />
  );
}

export const field =
  "h-9 rounded-md border border-border bg-surface px-2.5 text-sm focus-visible:border-brand focus-visible:outline-none";
