import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { formatLKR } from "@/lib/pricing";
import { cn } from "@/lib/utils";

/** The result line an action leaves in the address (?msg=...). */
export function Notice({ msg }: { msg?: string }) {
  if (!msg) return null;
  return (
    <p
      role="status"
      className="mb-5 flex items-center gap-2.5 rounded-xl border border-border bg-surface-muted px-3.5 py-3 text-[13px] font-bold"
    >
      <Icon name="info" className="flex-none text-[17px]" />
      {msg}
    </p>
  );
}

/** Back link to the console home, used on the inner admin pages. */
export const ADMIN_HOME = { href: "/admin", label: "Admin Home" };

/** Page header: optional back link, big title and a muted line under it. */
export function PageTitle({
  children,
  sub,
  back,
}: {
  children: React.ReactNode;
  sub?: string;
  back?: { href: string; label: string };
}) {
  return (
    <div className="mb-6">
      {back ? (
        <Link href={back.href} aria-label={back.label}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted transition-colors hover:bg-hover active:scale-95">
          <Icon name="arrow_back" className="text-[20px]" />
        </Link>
      ) : null}
      <h1 className="text-[31px] sm:text-[36px]">{children}</h1>
      {sub ? <p className="mt-2 max-w-2xl text-muted-foreground">{sub}</p> : null}
    </div>
  );
}

/** Section title between groups on a page. */
export function SectionTitle({ children, first }: { children: React.ReactNode; first?: boolean }) {
  return <h2 className={cn("mb-3 text-[23px]", first ? "mt-0" : "mt-9")}>{children}</h2>;
}

/** Card title inside a bordered card (17px). */
export function CardHeading({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-[17px]">{children}</h3>
      {sub ? <p className="mt-1 text-[13px] text-muted-foreground">{sub}</p> : null}
    </div>
  );
}

/** A metric card for any value (counts, money already formatted). */
export function Metric({
  label,
  value,
  hint,
  strong,
  tone,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  strong?: boolean;
  tone?: "success" | "warning";
}) {
  return (
    <div className={cn("rounded-xl p-3.5", strong ? "bg-accent text-accent-foreground" : "bg-surface-muted")}>
      <p className={cn("text-[11px] font-bold", strong ? "text-accent-foreground/80" : "text-muted-foreground")}>
        {label}
      </p>
      <p
        className={cn(
          "mt-1 font-extrabold leading-tight tracking-[-0.05em] tabular-nums",
          strong ? "text-[28px]" : "text-[22px]",
          tone === "success" && "text-success",
          tone === "warning" && "text-warning",
        )}
      >
        {value}
      </p>
      {hint ? (
        <p className={cn("mt-1.5 text-xs", strong ? "text-accent-foreground/80" : "text-muted-foreground")}>{hint}</p>
      ) : null}
    </div>
  );
}

/**
 * A money metric card. Quiet fill by default; `strong` puts it on the moss
 * panel (used once, for the profit that is ready to move).
 */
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
  return <Metric label={label} value={formatLKR(value)} hint={hint} strong={strong} tone={strong ? undefined : tone} />;
}

/** Quiet filled field (inputs and selects), 44px tall, 8px corners. */
export const field =
  "min-h-11 rounded-lg border border-border bg-surface-muted px-3 text-sm font-semibold text-foreground placeholder:font-medium placeholder:text-muted-foreground transition-colors focus-visible:border-foreground focus-visible:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30";

/** Buttons beside fields in a row match the 44px field height. */
export const rowButton = "min-h-11";

/** A text box the admin must fill with a word before a dangerous action. */
export function TypedConfirm({ word }: { word: string }) {
  return (
    <input
      name="confirm"
      required
      autoComplete="off"
      placeholder={`Type ${word}`}
      aria-label={`Type ${word} to confirm`}
      className={cn(field, "w-32 font-extrabold uppercase placeholder:normal-case")}
    />
  );
}

/** A small label above a form field (12px extrabold), wrapping the field. */
export function Labelled({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={cn("flex flex-col gap-1.5", className)}>
      <span className="text-xs font-extrabold">{label}</span>
      {children}
    </label>
  );
}

/** Design V2 table: 12px text, muted headers, hairline rows. */
export function Table({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className={cn("w-full border-collapse text-left text-xs", className)}>{children}</table>
    </div>
  );
}

export const th = "whitespace-nowrap border-b border-border px-[7px] py-2.5 font-bold text-muted-foreground";
export const td = "border-b border-border px-[7px] py-2.5 align-top";

/** A list row: icon tile, bold label, muted second line, something at the end. */
export function RowItem({
  icon,
  title,
  meta,
  end,
  href,
  children,
}: {
  icon: string;
  title: React.ReactNode;
  meta?: React.ReactNode;
  end?: React.ReactNode;
  href?: string;
  children?: React.ReactNode;
}) {
  const body = (
    <>
      <div className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
        <Icon name={icon} className="text-[17px]" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-extrabold">{title}</p>
        {meta ? <p className="mt-0.5 text-xs text-muted-foreground">{meta}</p> : null}
        {children}
      </div>
      {end}
      {href ? <Icon name="chevron_right" className="flex-none text-[17px]" /> : null}
    </>
  );
  const cls = "flex min-h-[55px] w-full items-center gap-[11px] border-b border-border py-[11px]";
  return href ? (
    <Link href={href} className={cn(cls, "hover:bg-formula")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
