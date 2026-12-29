import * as React from "react";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { artImg } from "@/lib/art-image";
import { FIELD_CLASS } from "@/components/ui/input";

/**
 * Small Design V2 building blocks shared by the booking and payment screens
 * (book, pay, booking, bookings). Markup only: no data, no state.
 */

/** Flat card with a hairline border and a 17px title. */
export function Panel({
  title,
  action,
  className,
  children,
}: {
  title?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("rounded-xl border border-border bg-surface p-3.5", className)}>
      {title ? (
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-[17px] tracking-tight">{title}</h3>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

const NOTICE_TONES = {
  neutral: "border-border bg-surface-muted",
  success: "border-success-bg bg-success-bg",
  warning: "border-warning-bg bg-warning-bg",
  danger: "border-danger-bg bg-danger-bg",
  info: "border-info-bg bg-info-bg",
} as const;

const NOTICE_TITLE = {
  neutral: "text-foreground",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  info: "text-info",
} as const;

/** Quiet notice block: optional title, short body. */
export function Notice({
  title,
  icon,
  tone = "neutral",
  className,
  children,
}: {
  title?: React.ReactNode;
  icon?: string;
  tone?: keyof typeof NOTICE_TONES;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn("rounded-xl border p-3.5", NOTICE_TONES[tone], className)}>
      {title ? (
        <p className={cn("flex items-center gap-2 text-[17px] font-extrabold leading-tight", NOTICE_TITLE[tone])}>
          {icon ? <Icon name={icon} className="text-[18px]" /> : null}
          {title}
        </p>
      ) : null}
      {children ? (
        <div
          className={cn(
            "flex items-start gap-2 text-xs leading-relaxed",
            tone === "neutral" ? "text-muted-foreground" : "text-foreground",
            title ? "mt-1" : "",
          )}
        >
          {!title && icon ? <Icon name={icon} className="mt-px flex-none text-base" /> : null}
          <div className="min-w-0">{children}</div>
        </div>
      ) : null}
    </div>
  );
}

/** Hairline list wrapper: a top border; each row draws its own bottom border. */
export function RowList({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("mt-2 border-t border-border", className)}>{children}</div>;
}

/** List row: 37px quiet icon tile, bold label, small muted second line. */
export function DetailRow({
  icon,
  label,
  sub,
  end,
  subClassName,
}: {
  icon: string;
  label: React.ReactNode;
  sub?: React.ReactNode;
  end?: React.ReactNode;
  subClassName?: string;
}) {
  return (
    <div className="flex min-h-[55px] items-center gap-[11px] border-b border-border py-[11px]">
      <RowIcon icon={icon} />
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <p className="font-extrabold leading-snug">{label}</p>
        {sub ? (
          <p className={cn("mt-0.5 text-xs leading-snug text-muted-foreground", subClassName)}>{sub}</p>
        ) : null}
      </div>
      {end ? <div className="flex-none">{end}</div> : null}
    </div>
  );
}

export function RowIcon({ icon }: { icon: string }) {
  return (
    <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
      <Icon name={icon} className="text-[17px]" />
    </span>
  );
}

/** Price breakdown line: muted label left, amount right. */
export function PriceRow({ label, value }: { label: React.ReactNode; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-2.5 py-[5px] text-muted-foreground">
      <span className="min-w-0">{label}</span>
      <span className="max-w-[62%] flex-none text-right tabular-nums [overflow-wrap:anywhere]">{value}</span>
    </div>
  );
}

/** Total line: top hairline, 17px bold. */
export function PriceTotal({ label, value }: { label: React.ReactNode; value: React.ReactNode }) {
  return (
    <div className="mt-2 flex justify-between gap-2.5 border-t border-border pt-2.5 text-[17px] font-extrabold text-foreground">
      <span className="min-w-0">{label}</span>
      <span className="max-w-[62%] flex-none text-right tabular-nums [overflow-wrap:anywhere]">{value}</span>
    </div>
  );
}

/** Progress list: small circles, done steps ticked, the current step in ink. */
export function Timeline({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="mt-2.5 list-none p-0">
      {steps.map((label, i) => {
        const isCurrent = i === current;
        const done = i <= current;
        return (
          <li
            key={label}
            aria-current={isCurrent ? "step" : undefined}
            className={cn(
              "flex min-h-[34px] items-center gap-2 text-xs",
              isCurrent ? "font-extrabold text-foreground" : "text-muted-foreground",
            )}
          >
            <span
              className={cn(
                "grid h-[19px] w-[19px] flex-none place-items-center rounded-full",
                isCurrent ? "bg-control text-control-foreground" : "border border-border-strong",
              )}
            >
              {done ? <Icon name="check" className="text-[12px]" /> : null}
            </span>
            {label}
          </li>
        );
      })}
    </ol>
  );
}

/** A six-digit PIN drawn as six boxes; screen readers hear the digits spaced. */
export function PinBoxes({ pin, className }: { pin: string; className?: string }) {
  const digits = pin.slice(0, 6).split("");
  return (
    <div className={cn("grid grid-cols-6 gap-1.5", className)}>
      <span className="sr-only">{digits.join(" ")}</span>
      {digits.map((d, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="grid min-h-[46px] place-items-center rounded-[7px] bg-surface-muted text-xl font-extrabold tabular-nums"
        >
          {d}
        </span>
      ))}
    </div>
  );
}

/** 12px extrabold uppercase label above a group. */
export function Kicker({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <p className={cn("text-[11px] font-extrabold uppercase tracking-[.03em] text-muted-foreground", className)}>
      {children}
    </p>
  );
}

export function ErrorLine({ text, className }: { text: string; className?: string }) {
  return (
    <p role="alert" className={cn("flex items-center gap-1.5 text-sm text-danger", className)}>
      <Icon name="error" className="text-base" />
      {text}
    </p>
  );
}

/** Month calendar used by booking and rescheduling. Controlled by the form. */
export function CalendarCard({
  label,
  weekdays,
  days,
  today,
  selected,
  onPick,
  isDisabled,
  onPrev,
  onNext,
  prevLabel,
  nextLabel,
}: {
  label: string;
  weekdays: string[];
  days: (Date | null)[];
  today: Date;
  selected: Date | null;
  onPick: (d: Date) => void;
  /** Days that cannot be chosen besides past ones (the seller's days off). */
  isDisabled?: (d: Date) => boolean;
  onPrev: () => void;
  onNext: () => void;
  prevLabel: string;
  nextLabel: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-surface p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[17px] font-extrabold tracking-tight">{label}</span>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={onPrev}
            aria-label={prevLabel}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted hover:bg-hover"
          >
            <Icon name="chevron_left" className="text-lg" />
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label={nextLabel}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted hover:bg-hover"
          >
            <Icon name="chevron_right" className="text-lg" />
          </button>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-7 gap-[3px]">
        {weekdays.map((d, i) => (
          <div key={i} className="grid min-h-8 place-items-center text-[11px] text-muted-foreground">
            {d}
          </div>
        ))}
        {days.map((d, i) => {
          if (!d) return <div key={i} />;
          const disabled = d < today || Boolean(isDisabled?.(d));
          const isSelected = Boolean(selected && d.getTime() === selected.getTime());
          return (
            <button
              key={i}
              type="button"
              disabled={disabled}
              aria-pressed={isSelected}
              onClick={() => onPick(d)}
              className={cn(
                "grid min-h-11 place-items-center rounded-md text-[13px] font-extrabold tabular-nums",
                isSelected
                  ? "bg-control text-control-foreground"
                  : disabled
                    ? "text-muted-foreground/40"
                    : "text-foreground hover:bg-hover",
              )}
            >
              {d.getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** A labelled group of 41px time chips; the picked chip is ink. */
/**
 * A number chosen with minus and plus buttons (the hours on an hourly
 * booking), for a long run of steps that would be too many chips.
 */
export function Stepper({
  label,
  value,
  options,
  onChange,
  format,
  lessLabel,
  moreLabel,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  format: (value: string) => string;
  lessLabel: string;
  moreLabel: string;
}) {
  const i = Math.max(0, options.indexOf(value));
  const step =
    "inline-flex h-11 w-11 flex-none items-center justify-center rounded-full bg-surface text-foreground shadow-[0_0_0_1px_var(--border)] transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <div>
      <p className="text-[13px] font-extrabold" id="stepper-label">
        {label}
      </p>
      <div
        role="group"
        aria-labelledby="stepper-label"
        className="mt-1.5 flex items-center justify-between gap-3 rounded-full bg-surface-muted p-[5px]"
      >
        <button
          type="button"
          className={step}
          aria-label={lessLabel}
          disabled={i === 0}
          onClick={() => onChange(options[i - 1])}
        >
          <Icon name="remove" className="text-lg" />
        </button>
        <output aria-live="polite" className="text-[15px] font-extrabold tabular-nums">
          {format(options[i])}
        </output>
        <button
          type="button"
          className={step}
          aria-label={moreLabel}
          disabled={i === options.length - 1}
          onClick={() => onChange(options[i + 1])}
        >
          <Icon name="add" className="text-lg" />
        </button>
      </div>
    </div>
  );
}

export function SlotChips({
  label,
  slots,
  value,
  onPick,
  format,
  isDisabled,
}: {
  label: string;
  slots: string[];
  value: string | null;
  onPick: (slot: string) => void;
  format: (slot: string) => string;
  isDisabled?: (slot: string) => boolean;
}) {
  return (
    <div>
      <p className="text-[13px] font-extrabold">{label}</p>
      <div className="mt-1.5 flex flex-wrap gap-[7px]">
        {slots.map((slot) => {
          const on = value === slot;
          const off = Boolean(isDisabled?.(slot));
          return (
            <button
              key={slot}
              type="button"
              aria-pressed={on}
              disabled={off}
              onClick={() => onPick(slot)}
              className={cn(
                "inline-flex min-h-11 items-center justify-center rounded-full px-[13px] py-[7px] text-xs font-extrabold transition-colors",
                on
                  ? "bg-control text-control-foreground"
                  : off
                    ? "bg-surface-muted text-muted-foreground/40 line-through"
                    : "bg-surface-muted text-foreground hover:bg-hover",
              )}
            >
              {format(slot)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Field shell matching Input, for text areas. */
export const fieldClass = cn(FIELD_CLASS, "block py-3 leading-relaxed");

/**
 * Ticket card (booking confirmed and receipt): a flat card whose top is an ink
 * header block, cut across by TicketCut. Children are the ink header first,
 * then the white body parts.
 */
export function TicketCard({
  id,
  className,
  textured,
  children,
}: {
  id?: string;
  className?: string;
  /** Receipts and other money papers: the watercolour frame with the ticket on a solid plate. */
  textured?: boolean;
  children: React.ReactNode;
}) {
  if (textured) {
    return (
      <section id={id} className={cn("card-texture rounded-[22px] border border-border p-2.5", className)}>
        <div className="texture-plate relative overflow-hidden rounded-[16px]">{children}</div>
      </section>
    );
  }
  return (
    <section id={id} className={cn("relative rounded-xl border border-border bg-surface", className)}>
      {children}
    </section>
  );
}

/** The ink top of a ticket: kicker, reference, status, service tile and title. */
export function TicketHead({
  kicker,
  reference,
  badge,
  art,
  title,
  sub,
  icon,
  plain,
}: {
  kicker: React.ReactNode;
  reference: string;
  badge: React.ReactNode;
  art: string | null;
  title: React.ReactNode;
  sub?: React.ReactNode;
  /** The tile icon when there is no service picture. */
  icon?: string;
  /** On a textured card: no ink fill, the words sit on the plate. */
  plain?: boolean;
}) {
  if (plain) {
    return (
      <div className="p-4 pb-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold uppercase tracking-[.06em] text-muted-foreground">{kicker}</p>
            <p className="mt-0.5 text-[17px] font-extrabold tabular-nums">#{reference}</p>
          </div>
          <div className="min-w-0 max-w-[55%] text-right">{badge}</div>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <ServiceTile art={art} icon={icon} />
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <h2 className="text-[21px] leading-snug tracking-tight">{title}</h2>
            {sub ? <div className="mt-0.5 text-xs text-muted-foreground">{sub}</div> : null}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="relative -mx-px -mt-px overflow-hidden rounded-t-xl bg-brand p-4 text-brand-foreground">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-brand-foreground/10"
      />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold uppercase tracking-[.06em] text-brand-foreground/70">{kicker}</p>
          <p className="mt-0.5 text-[17px] font-extrabold tabular-nums">#{reference}</p>
        </div>
        <div className="min-w-0 max-w-[55%] text-right">{badge}</div>
      </div>
      <div className="relative mt-4 flex items-center gap-3">
        <ServiceTile art={art} icon={icon} />
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <h2 className="text-[17px] leading-snug tracking-tight">{title}</h2>
          {sub ? <div className="mt-0.5 text-xs text-brand-foreground/75">{sub}</div> : null}
        </div>
      </div>
    </div>
  );
}

/** Service illustration (or a plain tile with an icon when there is none). */
export function ServiceTile({ art, className, icon = "home_repair_service" }: { art: string | null; className?: string; icon?: string }) {
  return art ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      {...artImg(art, "96px")}
      alt=""
      className={cn("h-auto w-14 flex-none rounded-lg", className)}
    />
  ) : (
    <span
      className={cn(
        "flex h-14 w-14 flex-none items-center justify-center rounded-lg bg-surface-muted text-foreground",
        className,
      )}
    >
      <Icon name={icon} className="text-[22px]" />
    </span>
  );
}

/** Small uppercase label over a bold value, for the Date / Time / Paid columns. */
export function TicketField({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-extrabold uppercase tracking-[.03em] text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm font-extrabold tabular-nums [overflow-wrap:anywhere]">{value}</dd>
    </div>
  );
}

/** Dashed tear line with a round notch cut out of each side of the card. */
export function TicketCut({ plain }: { plain?: boolean } = {}) {
  if (plain) {
    return (
      <div aria-hidden="true" className="relative h-5">
        <span className="absolute inset-x-4 top-1/2 border-t border-dashed border-border-strong" />
      </div>
    );
  }
  return (
    <div aria-hidden="true" className="relative h-5">
      <span className="absolute left-[-1px] top-0 h-5 w-2.5 rounded-r-full border border-l-0 border-border bg-background" />
      <span className="absolute right-[-1px] top-0 h-5 w-2.5 rounded-l-full border border-r-0 border-border bg-background" />
      <span className="absolute inset-x-4 top-1/2 border-t border-dashed border-border-strong" />
    </div>
  );
}

/** A PIN drawn as large digit tiles; screen readers hear the digits spaced. */
export function PinTiles({ pin, className }: { pin: string; className?: string }) {
  const digits = pin.split("");
  return (
    <div
      className={cn("grid gap-2", className)}
      style={{ gridTemplateColumns: `repeat(${Math.max(digits.length, 1)}, minmax(0, 1fr))` }}
    >
      <span className="sr-only">{digits.join(" ")}</span>
      {digits.map((d, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="grid min-h-[60px] place-items-center rounded-lg bg-surface-muted text-[28px] font-extrabold tabular-nums"
        >
          {d}
        </span>
      ))}
    </div>
  );
}
