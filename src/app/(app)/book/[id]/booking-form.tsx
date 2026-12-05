"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { createBooking, type BookingState } from "./actions";
import { Icon } from "@/components/ui/icon";
import { formatLKR } from "@/lib/pricing";
import { computeFees } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import { useT, useLocale } from "@/i18n/client";
import { dateTag, fill } from "@/i18n/format";

const AM_SLOTS = ["8:00 AM", "9:00 AM", "10:00 AM", "11:00 AM"];
const PM_SLOTS = ["12:00 PM", "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM"];
/** One-letter weekday names, Sunday first (4 January 2026 was a Sunday). */
function weekdayLetters(tag: string): string[] {
  return Array.from({ length: 7 }, (_, i) =>
    new Date(2026, 0, 4 + i).toLocaleDateString(tag, { weekday: "narrow" }),
  );
}

/** A slot such as "8:00 AM" written the local way. */
function slotLabel(slot: string, tag: string): string {
  const [h, m] = to24Hour(slot).split(":").map(Number);
  return new Date(2026, 0, 1, h, m).toLocaleTimeString(tag, { hour: "numeric", minute: "2-digit" });
}

function buildMonth(monthOffset: number, tag: string) {
  const base = new Date();
  const first = new Date(base.getFullYear(), base.getMonth() + monthOffset, 1);
  const days: (Date | null)[] = [];
  for (let i = 0; i < first.getDay(); i++) days.push(null);
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  for (let d = 1; d <= daysInMonth; d++) {
    days.push(new Date(first.getFullYear(), first.getMonth(), d));
  }
  return { label: first.toLocaleDateString(tag, { month: "long", year: "numeric" }), days };
}

function to24Hour(slot: string): string {
  const [time, meridiem] = slot.split(" ");
  const [h, m] = time.split(":").map(Number);
  let hour = h % 12;
  if (meridiem === "PM") hour += 12;
  return `${String(hour).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function BookingForm({
  serviceId,
  title,
  area,
  packageId,
  packageName,
  price,
  sellerName,
  sellerVerified,
  sellerRating,
  sellerReviews,
  companyName = null,
}: {
  serviceId: string;
  title: string;
  area: string | null;
  packageId: string | null;
  packageName: string | null;
  price: number;
  sellerName: string;
  sellerVerified: boolean;
  sellerRating: number;
  sellerReviews: number;
  companyName?: string | null;
}) {
  const t = useT();
  const w = t.booking.form;
  const tag = dateTag(useLocale());
  const included = [w.included1, w.included2, w.included3];
  const firstName = sellerName.split(" ")[0];
  const [step, setStep] = useState<"schedule" | "review">("schedule");
  const [monthOffset, setMonthOffset] = useState(0);
  const [date, setDate] = useState<Date | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [location, setLocation] = useState(area ?? "");
  const [forCompany, setForCompany] = useState(Boolean(companyName));
  const [state, action, pending] = useActionState<BookingState, FormData>(
    createBooking,
    {},
  );

  const { label, days } = useMemo(() => buildMonth(monthOffset, tag), [monthOffset, tag]);
  const dow = useMemo(() => weekdayLetters(tag), [tag]);
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const isoDate = date
    ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
    : "";
  const time24 = time ? to24Hour(time) : "";
  const canContinue = Boolean(date && time && location.trim());

  const scheduledAt = useMemo(() => {
    if (!date || !time24) return null;
    const [h, m] = time24.split(":").map(Number);
    const d = new Date(date);
    d.setHours(h, m, 0, 0);
    return d;
  }, [date, time24]);

  const fees = useMemo(() => computeFees(price), [price]);
  const cancelDeadline = useMemo(() => {
    if (!scheduledAt) return null;
    const d = new Date(scheduledAt);
    d.setHours(d.getHours() - 24);
    return d;
  }, [scheduledAt]);

  if (step === "review" && scheduledAt) {
    return (
      <form action={action} className="flex min-h-dvh flex-col px-[22px] pb-24 pt-3">
        <input type="hidden" name="service_id" value={serviceId} />
        <input type="hidden" name="package_id" value={packageId ?? ""} />
        <input type="hidden" name="date" value={isoDate} />
        <input type="hidden" name="time" value={time24} />
        <input type="hidden" name="location" value={location} />
        {companyName ? <input type="hidden" name="for_company" value={forCompany ? "on" : ""} /> : null}

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setStep("schedule")}
            aria-label={t.common.back}
            className="flex h-[42px] w-[42px] flex-none items-center justify-center rounded-full border border-border bg-surface"
          >
            <Icon name="arrow_back" />
          </button>
          <p className="flex-1 text-[17px] font-extrabold">{w.reviewTitle}</p>
          <span className="text-xs font-extrabold text-brand-text">3 / 3</span>
        </div>

        <div className="mt-4 flex-1 overflow-y-auto">
          <div className="rounded-2xl border-[1.5px] border-border bg-surface p-4">
            <div className="flex items-center gap-3">
              <span className="h-[46px] w-[46px] flex-none rounded-2xl bg-brand-tint" />
              <div className="flex-1">
                <p className="flex items-center gap-1.5 text-sm font-extrabold">
                  {sellerName}
                  {sellerVerified ? (
                    <Icon name="verified" filled className="text-sm text-brand-text" />
                  ) : null}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {title}
                  {packageName ? ` · ${packageName}` : ""} · {sellerRating.toFixed(1)}{" "}
                  <Icon name="star" filled className="inline text-xs text-[#EAB308]" /> (
                  {sellerReviews})
                </p>
              </div>
            </div>
            <div className="my-3.5 h-px bg-border" />
            <div className="flex flex-col gap-2">
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <Icon name="calendar_month" className="text-base" />
                {scheduledAt.toLocaleDateString(tag, {
                  weekday: "long",
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}{" "}
                ·{" "}
                {scheduledAt.toLocaleTimeString(tag, { hour: "numeric", minute: "2-digit" })}
              </p>
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <Icon name="location_on" className="text-base" />
                {location}
              </p>
            </div>
          </div>

          <div className="mt-3 rounded-2xl border-[1.5px] border-border bg-surface p-4">
            <p className="mb-2.5 text-[11px] font-extrabold uppercase tracking-wide text-muted-foreground">
              {w.whatIsIncluded}
            </p>
            <div className="flex flex-col gap-2">
              {included.map((it) => (
                <div key={it} className="flex items-start gap-2">
                  <Icon name="check_circle" filled className="mt-0.5 text-base text-success" />
                  <span className="text-xs leading-relaxed">{it}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-3 rounded-2xl border-[1.5px] border-border bg-surface p-4">
            <p className="mb-2.5 text-[11px] font-extrabold uppercase tracking-wide text-muted-foreground">
              {w.priceBreakdown}
            </p>
            <div className="flex justify-between py-1 text-[13.5px]">
              <span className="text-muted-foreground">
                {packageName ?? w.service}
              </span>
              <span className="font-bold">{formatLKR(fees.serviceAmount)}</span>
            </div>
            <div className="flex justify-between py-1 text-[13.5px]">
              <span className="text-muted-foreground">{w.serviceFee}</span>
              <span className="font-bold">{formatLKR(fees.buyerFee)}</span>
            </div>
            <div className="my-2.5 h-px bg-border" />
            <div className="flex items-center justify-between">
              <span className="text-[15px] font-extrabold">{w.total}</span>
              <span className="text-lg font-extrabold text-brand-text">
                {formatLKR(fees.totalCharged)}
              </span>
            </div>
            <div className="mt-3 flex items-start gap-2 rounded-xl bg-brand-tint p-3">
              <Icon name="info" filled className="mt-0.5 text-base text-brand-text" />
              <span className="text-xs leading-relaxed">
                {fill(w.holdNote, { name: firstName })}
              </span>
            </div>
          </div>

          {cancelDeadline ? (
            <div className="mt-3 rounded-2xl border-[1.5px] border-border bg-surface p-4">
              <p className="flex items-center gap-2 text-[13px] font-extrabold">
                <Icon name="event_busy" className="text-base text-muted-foreground" />
                {w.cancelPolicy}
              </p>
              <div className="mt-2.5 flex flex-col gap-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">
                    {fill(w.before, {
                      date: cancelDeadline.toLocaleDateString(tag, { weekday: "short", day: "numeric", month: "short" }),
                      time: cancelDeadline.toLocaleTimeString(tag, { hour: "numeric", minute: "2-digit" }),
                    })}
                  </span>
                  <span className="font-extrabold text-success">{w.free}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">{w.within24}</span>
                  <span className="font-extrabold text-warning">{w.fee25}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">{fill(w.afterArrives, { name: firstName })}</span>
                  <span className="font-extrabold text-danger">{w.fee50}</span>
                </div>
              </div>
            </div>
          ) : null}

          {companyName ? (
            <label className="mt-3 flex cursor-pointer items-center gap-3 rounded-2xl border-[1.5px] border-border bg-surface p-4">
              <input
                type="checkbox"
                checked={forCompany}
                onChange={(e) => setForCompany(e.target.checked)}
                className="h-5 w-5 accent-[var(--brand)]"
              />
              <span className="flex-1 text-[13px]">
                <span className="block font-extrabold">{fill(w.bookFor, { company: companyName })}</span>
                <span className="text-xs text-muted-foreground">{w.companyStatement}</span>
              </span>
            </label>
          ) : null}

          {state.error ? (
            <p className="mt-3 flex items-center gap-1.5 text-sm text-danger">
              <Icon name="error" className="text-base" />
              {state.error}
            </p>
          ) : null}
        </div>

        <div className="pt-3">
          <button
            type="submit"
            disabled={pending}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand py-4 text-[15.5px] font-extrabold text-white shadow-[0_12px_26px_rgba(131,77,251,.35)] transition active:scale-[.97] disabled:opacity-60"
          >
            <Icon name="lock" className="text-lg" />
            {pending ? w.pleaseWait : fill(w.continueToPay, { amount: formatLKR(fees.totalCharged) })}
          </button>
          <p className="mt-3 text-center text-[11px] leading-relaxed text-muted-foreground">
            {fill(w.terms, { name: firstName })}
          </p>
        </div>
      </form>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col px-[22px] pb-24 pt-3">
      <div className="flex items-center gap-3">
        <Link
          href={`/service/${serviceId}`}
          aria-label={t.common.back}
          className="flex h-[42px] w-[42px] flex-none items-center justify-center rounded-full border border-border bg-surface"
        >
          <Icon name="arrow_back" />
        </Link>
        <p className="flex-1 text-[17px] font-extrabold">{w.pickTitle}</p>
        <span className="text-xs font-extrabold text-brand-text">2 / 3</span>
      </div>
      <div className="mt-3.5 flex gap-1.5">
        <span className="h-1 flex-1 rounded-full bg-brand" />
        <span className="h-1 flex-1 rounded-full bg-brand" />
        <span className="h-1 flex-1 rounded-full bg-border" />
      </div>

      <p className="mt-4 text-xs text-muted-foreground">
        {title}
        {packageName ? ` · ${fill(w.packageLine, { name: packageName })}` : ""}
      </p>

      <div className="mt-3 rounded-[22px] border-[1.5px] border-border bg-surface p-4.5 shadow-[0_6px_20px_-14px_rgba(131,77,251,.5)]">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setMonthOffset((m) => m - 1)}
            className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-surface-muted"
          >
            <Icon name="chevron_left" />
          </button>
          <span className="text-[15px] font-extrabold">{label}</span>
          <button
            type="button"
            onClick={() => setMonthOffset((m) => m + 1)}
            className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-surface-muted"
          >
            <Icon name="chevron_right" />
          </button>
        </div>
        <div className="mt-3.5 grid grid-cols-7 gap-0.5">
          {dow.map((d, i) => (
            <div key={i} className="py-1 text-center text-[11px] font-extrabold text-muted-foreground/60">
              {d}
            </div>
          ))}
          {days.map((d, i) => {
            const disabled = !d || d < today;
            const selected = d && date && d.getTime() === date.getTime();
            return (
              <div key={i} className="flex items-center justify-center py-0.5">
                {d ? (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => setDate(d)}
                    className={cn(
                      "flex h-[38px] w-[38px] items-center justify-center rounded-full text-[13.5px] font-bold",
                      selected
                        ? "bg-brand text-white"
                        : disabled
                          ? "text-muted-foreground/30"
                          : "text-foreground hover:bg-brand-tint",
                    )}
                  >
                    {d.getDate()}
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      <h2 className="mt-5 text-[15px] font-extrabold">{w.morning}</h2>
      <div className="mt-2 flex flex-wrap gap-2">
        {AM_SLOTS.map((slot) => (
          <button
            key={slot}
            type="button"
            onClick={() => setTime(slot)}
            className={cn(
              "rounded-xl border-[1.5px] px-4 py-2.5 text-[13.5px] font-extrabold transition active:scale-95",
              time === slot
                ? "border-brand bg-brand text-white"
                : "border-border bg-surface text-foreground",
            )}
          >
            {slotLabel(slot, tag)}
          </button>
        ))}
      </div>
      <h2 className="mt-4 text-[15px] font-extrabold">{w.afternoon}</h2>
      <div className="mt-2 flex flex-wrap gap-2">
        {PM_SLOTS.map((slot) => (
          <button
            key={slot}
            type="button"
            onClick={() => setTime(slot)}
            className={cn(
              "rounded-xl border-[1.5px] px-4 py-2.5 text-[13.5px] font-extrabold transition active:scale-95",
              time === slot
                ? "border-brand bg-brand text-white"
                : "border-border bg-surface text-foreground",
            )}
          >
            {slotLabel(slot, tag)}
          </button>
        ))}
      </div>

      <div className="mt-5">
        <label htmlFor="location" className="text-[13px] font-bold text-foreground">
          {w.address}
        </label>
        <input
          id="location"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder={w.addressPlaceholder}
          className="mt-1.5 h-12 w-full rounded-xl border-[1.5px] border-border bg-surface px-4 text-sm font-semibold placeholder:font-normal placeholder:text-muted-foreground focus-visible:border-brand focus-visible:outline-none"
        />
      </div>

      <div className="flex-1" />
      <div className="py-6">
        <button
          type="button"
          disabled={!canContinue}
          onClick={() => setStep("review")}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand py-4 text-[15.5px] font-extrabold text-white shadow-[0_12px_26px_rgba(131,77,251,.35)] transition active:scale-[.97] disabled:opacity-40"
        >
          {w.continue}
          <Icon name="arrow_forward" className="text-xl" />
        </button>
      </div>
    </div>
  );
}
