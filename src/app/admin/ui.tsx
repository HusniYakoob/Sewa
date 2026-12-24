import Link from "next/link";
import { BackLink } from "@/components/nav/nav-history";
import { Icon } from "@/components/ui/icon";
import { formatLKR } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import { backButtonClass, headerSubClass, headerTextClass, headerTitleClass } from "@/components/nav/header-classes";
import { MarqueeText } from "@/components/ui/marquee-text";
export { Table } from "./table";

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

/**
 * Page header, as in the app: one row with the round back button and the
 * title beside it, a muted line right under the title in the same box. Inner pages go back to Admin Home
 * unless they say otherwise; the home page passes `back={null}`.
 */
export function PageTitle({
  children,
  sub,
  back = ADMIN_HOME,
  action,
}: {
  children: React.ReactNode;
  sub?: React.ReactNode;
  back?: { href: string; label: string } | null;
  /** The page's main button, at the right of the title (for example Add Category). */
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6">
      <div className="flex items-start gap-3 lg:gap-4">
        {back ? (
          <BackLink href={back.href} label={back.label} className={backButtonClass}>
            <Icon name="arrow_back" className="text-[20px]" />
          </BackLink>
        ) : null}
        <div className={headerTextClass}>
          <h1 className={headerTitleClass}>{children}</h1>
          {sub ? <p className={headerSubClass}>{sub}</p> : null}
        </div>
        {action ? <div className="flex min-h-11 flex-none items-center">{action}</div> : null}
      </div>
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
    <div className={cn("rounded-xl", strong ? "card-texture p-2" : "bg-surface-muted p-3.5")}>
      <div className={cn(strong && "texture-plate p-3")}>
      <p className="text-[11px] font-bold text-muted-foreground">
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
        <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>
      ) : null}
      </div>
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

import { field } from "./field-class";
export { field };

/** Buttons beside fields in a row match the 44px field height; full width on phones. */
export const rowButton = "min-h-11 w-full sm:w-auto";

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
    <label className={cn("flex w-full flex-col gap-1.5 sm:w-auto", className)}>
      <span className="text-[13px] font-extrabold">{label}</span>
      {children}
    </label>
  );
}

export const th = "whitespace-nowrap border-b border-border px-[7px] py-2.5 font-bold text-muted-foreground";
export const td = "border-b border-border px-[7px] py-2.5 align-top";

/** A list row: icon tile, bold label, muted second line, something at the end. */
export function RowItem({
  icon,
  image,
  thumb,
  title,
  meta,
  end,
  href,
  verified,
  children,
}: {
  icon: string;
  /** The NIC is checked: a verified mark right after the name. */
  verified?: boolean;
  /** A round photo in place of the icon tile, for people. */
  image?: string | null;
  /** A square photo in place of the icon tile, for ads. */
  thumb?: string | null;
  title: React.ReactNode;
  meta?: React.ReactNode;
  end?: React.ReactNode;
  href?: string;
  children?: React.ReactNode;
}) {
  const body = (
    <>
      {thumb ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={thumb} alt="" className="h-12 w-12 flex-none rounded-lg border border-border object-cover" />
      ) : image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className="h-[37px] w-[37px] flex-none rounded-full border border-border object-cover" />
      ) : (
        <div className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
          <Icon name={icon} className="text-[17px]" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 items-center gap-1 font-extrabold">
          <MarqueeText className="min-w-0">{title}</MarqueeText>
          {verified ? <Icon name="verified" label="NIC verified" className="flex-none text-[15px] text-success" /> : null}
        </p>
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

/**
 * Console search, as in the app: the text field, and the round lime search
 * button beside it on the right. `keep` carries other filters along.
 */
export function AdminSearch({
  value,
  label,
  keep,
  className,
}: {
  value?: string;
  label: string;
  keep?: Record<string, string | undefined>;
  className?: string;
}) {
  return (
    <form role="search" className={cn("mb-5 flex items-center gap-2", className)}>
      {Object.entries(keep ?? {}).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      <input
        type="search"
        name="q"
        defaultValue={value}
        placeholder={label}
        aria-label={label}
        className={cn(field, "min-h-12 min-w-0 flex-1 px-4")}
      />
      <button
        type="submit"
        aria-label="Search"
        className="flex h-12 w-12 flex-none items-center justify-center rounded-full bg-brand text-brand-foreground tap hover:bg-brand-hover active:scale-95"
      >
        <Icon name="search" className="text-[19px]" />
      </button>
    </form>
  );
}

/**
 * A row of filter chips (All 12, Shown 9, Hidden 3), each a link, with room
 * for one button at the end (for example Change Order).
 */
export function FilterChips({
  items,
  end,
}: {
  items: { label: string; count?: number; href: string; current: boolean }[];
  end?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      {items.map((i) => (
        <Link
          key={i.label}
          href={i.href}
          aria-current={i.current ? "page" : undefined}
          className={cn(
            "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-extrabold tap",
            i.current ? "border-foreground bg-control text-control-foreground" : "border-border bg-surface hover:bg-formula",
          )}
        >
          {i.label}
          {i.count !== undefined ? <span className="tabular-nums opacity-70">{i.count}</span> : null}
        </Link>
      ))}
      {end ? <span className="ml-auto">{end}</span> : null}
    </div>
  );
}

/**
 * A button that opens its own small panel (a reason to pick, fields to fill)
 * instead of keeping every field open on the page. Danger actions start
 * closed, so a stray tap never lands on them. Built on <details>, so it works
 * without JavaScript and keeps keyboard and screen reader behaviour.
 */
export function ActionPanel({
  label,
  icon,
  tone = "default",
  hint,
  children,
  className,
}: {
  label: React.ReactNode;
  icon?: string;
  tone?: "default" | "danger";
  hint?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <details className={cn("group rounded-xl border", tone === "danger" ? "border-danger/35" : "border-border-strong", className)}>
      <summary
        className={cn(
          "flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-3.5 text-[13px] font-extrabold tap hover:bg-formula [&::-webkit-details-marker]:hidden",
          tone === "danger" && "text-danger",
        )}
      >
        {icon ? <Icon name={icon} className="text-[17px]" /> : null}
        <span className="min-w-0 flex-1">
          {label}
          {hint ? <span className="block text-xs font-semibold text-muted-foreground">{hint}</span> : null}
        </span>
        <Icon name="expand_more" className="flex-none text-[18px] transition-transform group-open:rotate-180" />
      </summary>
      <div className="flex flex-col gap-[9px] border-t border-border px-3.5 pb-3.5 pt-3">{children}</div>
    </details>
  );
}
