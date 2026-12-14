"use client";

import { useActionState, useMemo, useState } from "react";
import { createBooking, type BookingState } from "./actions";
import { Icon } from "@/components/ui/icon";
import { AppHeader } from "@/components/nav/app-header";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, FieldLabel } from "@/components/ui/input";
import { computeFees, formatLKR, hourChoices } from "@/lib/pricing";
import {
  CalendarCard,
  DetailRow,
  ErrorLine,
  Notice,
  Panel,
  PriceRow,
  PriceTotal,
  RowList,
  SlotChips,
  Stepper,
} from "@/app/(app)/booking/[id]/booking-ui";
import { useT, useLocale } from "@/i18n/client";
import { dateTag, fill, hoursLabel, timeTag } from "@/i18n/format";

const AM_SLOTS = ["8:00 AM", "9:00 AM", "10:00 AM", "11:00 AM"];
const PM_SLOTS = ["12:00 PM", "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM"];
/** One-letter weekday names, Sunday first (4 January 2026 was a Sunday). */
function weekdayLetters(tag: string): string[] {
  return Array.from({ length: 7 }, (_, i) =>
    new Date(2026, 0, 4 + i).toLocaleDateString(tag, { weekday: "narrow" }),
  );
}

/** A slot such as "8:00 AM" written the local way. */
function slotLabel(slot: string, clock: string): string {
  const [h, m] = to24Hour(slot).split(":").map(Number);
  return new Date(2026, 0, 1, h, m).toLocaleTimeString(clock, { hour: "numeric", minute: "2-digit" });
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
  unit = "job",
  minHours = 1,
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
  /** An hourly ad: the price is per hour and the buyer chooses the hours. */
  unit?: "job" | "hour";
  minHours?: number;
  sellerName: string;
  sellerVerified: boolean;
  sellerRating: number;
  sellerReviews: number;
  companyName?: string | null;
}) {
  const t = useT();
  const w = t.booking.form;
  const locale = useLocale();
  const tag = dateTag(locale);
  const clock = timeTag(locale);
  const included = [w.included1, w.included2, w.included3];
  const firstName = sellerName.split(" ")[0];
  const [step, setStep] = useState<"schedule" | "review">("schedule");
  const [monthOffset, setMonthOffset] = useState(0);
  const [date, setDate] = useState<Date | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [location, setLocation] = useState(area ?? "");
  const [forCompany, setForCompany] = useState(Boolean(companyName));
  const hourly = unit === "hour";
  const hourSlots = useMemo(() => hourChoices(minHours).map(String), [minHours]);
  const [hours, setHours] = useState<string | null>(hourly ? String(Math.max(1, minHours)) : null);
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
  const canContinue = Boolean(date && time && location.trim() && (!hourly || hours));

  const scheduledAt = useMemo(() => {
    if (!date || !time24) return null;
    const [h, m] = time24.split(":").map(Number);
    const d = new Date(date);
    d.setHours(h, m, 0, 0);
    return d;
  }, [date, time24]);

  const fees = useMemo(() => computeFees(hourly ? price * Number(hours ?? 0) : price), [hourly, price, hours]);
  const hoursText = hourly && hours ? hoursLabel(Number(hours), t.common) : null;
  const cancelDeadline = useMemo(() => {
    if (!scheduledAt) return null;
    const d = new Date(scheduledAt);
    d.setHours(d.getHours() - 24);
    return d;
  }, [scheduledAt]);

  const sched = t.booking.ui;

  if (step === "review" && scheduledAt) {
    return (
      <form action={action} className="px-5 pb-24">
        <input type="hidden" name="service_id" value={serviceId} />
        <input type="hidden" name="package_id" value={packageId ?? ""} />
        <input type="hidden" name="date" value={isoDate} />
        <input type="hidden" name="time" value={time24} />
        <input type="hidden" name="location" value={location} />
        {hourly ? <input type="hidden" name="hours" value={hours ?? ""} /> : null}
        {companyName ? <input type="hidden" name="for_company" value={forCompany ? "on" : ""} /> : null}

        <AppHeader
          className="px-0"
          title={w.reviewTitle}
          onBack={() => setStep("schedule")}
          trailing={<StepCount>3 / 3</StepCount>}
        />

        <div className="mt-4 flex flex-col gap-[11px]">
          <Panel title={title}>
            <div className="mt-2.5 flex items-center gap-[11px]">
              <Avatar name={sellerName} />
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[15px] font-extrabold tracking-tight">
                  {sellerName}
                  {sellerVerified ? <Icon name="verified" className="text-sm" /> : null}
                </p>
                <p className="text-xs text-muted-foreground">
                  {packageName ? `${packageName} · ` : ""}
                  {sellerReviews > 0 ? (
                    <>
                      <Icon name="star" filled className="inline align-[-2px] text-xs" />{" "}
                      {Number(sellerRating).toFixed(1)} ({sellerReviews})
                    </>
                  ) : (
                    t.browse.card.newSeller
                  )}
                </p>
              </div>
            </div>
            <RowList className="mt-3">
              <DetailRow
                icon="calendar_month"
                label={sched.scheduledTime}
                sub={`${scheduledAt.toLocaleDateString(tag, {
                  weekday: "long",
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })} · ${scheduledAt.toLocaleTimeString(clock, { hour: "numeric", minute: "2-digit" })}`}
              />
              <DetailRow icon="location_on" label={sched.serviceAddress} sub={location} />
            </RowList>
          </Panel>

          <Panel title={w.whatIsIncluded}>
            <ul className="mt-2 flex flex-col gap-2">
              {included.map((it) => (
                <li key={it} className="flex items-start gap-2 text-xs leading-relaxed">
                  <Icon name="check_circle" className="mt-px flex-none text-base text-success" />
                  <span>{it}</span>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title={w.priceBreakdown}>
            <div className="mt-1.5">
              <PriceRow
                label={
                  hoursText
                    ? `${packageName ?? w.service} · ${fill(w.hoursLine, { hours: hoursText, rate: formatLKR(price) })}`
                    : (packageName ?? w.service)
                }
                value={formatLKR(fees.serviceAmount)}
              />
              <PriceRow label={w.serviceFee} value={formatLKR(fees.buyerFee)} />
              <PriceTotal label={w.total} value={formatLKR(fees.totalCharged)} />
            </div>
            {hourly ? (
              <Notice icon="schedule" className="mt-3">
                {w.hoursNote}
              </Notice>
            ) : null}
            <Notice icon="info" className="mt-3">
              {fill(w.holdNote, { name: firstName })}
            </Notice>
          </Panel>

          {cancelDeadline ? (
            <Panel title={w.cancelPolicy}>
              <div className="mt-1.5 flex flex-col">
                <PriceRow
                  label={fill(w.before, {
                    date: cancelDeadline.toLocaleDateString(tag, { weekday: "short", day: "numeric", month: "short" }),
                    time: cancelDeadline.toLocaleTimeString(clock, { hour: "numeric", minute: "2-digit" }),
                  })}
                  value={<Badge variant="success">{w.free}</Badge>}
                />
                <PriceRow label={w.within24} value={<Badge variant="warning">{w.fee25}</Badge>} />
                <PriceRow
                  label={fill(w.afterArrives, { name: firstName })}
                  value={<Badge variant="danger">{w.fee50}</Badge>}
                />
              </div>
            </Panel>
          ) : null}

          {companyName ? (
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border bg-surface p-3.5">
              <input
                type="checkbox"
                checked={forCompany}
                onChange={(e) => setForCompany(e.target.checked)}
                className="h-5 w-5 flex-none accent-[var(--control)]"
              />
              <span className="flex-1 text-[13px]">
                <span className="block font-extrabold">{fill(w.bookFor, { company: companyName })}</span>
                <span className="text-xs text-muted-foreground">{w.companyStatement}</span>
              </span>
            </label>
          ) : null}

          {state.error ? <ErrorLine text={state.error} /> : null}

          <Button type="submit" block disabled={pending} className="mt-1">
            <Icon name="lock" />
            {pending ? w.pleaseWait : fill(w.continueToPay, { amount: formatLKR(fees.totalCharged) })}
          </Button>
          <p className="text-center text-xs leading-relaxed text-muted-foreground">
            {fill(w.terms, { name: firstName })}
          </p>
        </div>
      </form>
    );
  }

  return (
    <div className="px-5 pb-24">
      <AppHeader
        className="px-0"
        title={w.pickTitle}
        backHref={`/service/${serviceId}`}
        subtitle={`${title}${packageName ? ` · ${fill(w.packageLine, { name: packageName })}` : ""}`}
        trailing={<StepCount>2 / 3</StepCount>}
      />

      <div className="mt-4 flex flex-col gap-4">
        <CalendarCard
          label={label}
          weekdays={dow}
          days={days}
          today={today}
          selected={date}
          onPick={setDate}
          onPrev={() => setMonthOffset((m) => m - 1)}
          onNext={() => setMonthOffset((m) => m + 1)}
          prevLabel={sched.prevMonth}
          nextLabel={sched.nextMonth}
        />

        <SlotChips
          label={w.morning}
          slots={AM_SLOTS}
          value={time}
          onPick={setTime}
          format={(slot) => slotLabel(slot, clock)}
        />
        <SlotChips
          label={w.afternoon}
          slots={PM_SLOTS}
          value={time}
          onPick={setTime}
          format={(slot) => slotLabel(slot, clock)}
        />

        {hourly ? (
          <Stepper
            label={w.hoursTitle}
            options={hourSlots}
            value={hours ?? hourSlots[0]}
            onChange={setHours}
            format={(h) => hoursLabel(Number(h), t.common)}
            lessLabel={w.fewerHours}
            moreLabel={w.moreHours}
          />
        ) : null}

        <div className="flex flex-col gap-1">
          <FieldLabel htmlFor="location">
            {w.address}
          </FieldLabel>
          <Input
            id="location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder={w.addressPlaceholder}
          />
        </div>

        <Button
          type="button"
          block
          disabled={!canContinue}
          onClick={() => setStep("review")}
          className="mt-1"
        >
          {w.continue}
          <Icon name="chevron_right" />
        </Button>
      </div>
    </div>
  );
}

/** Where the booking is up to ("2 / 3"), on the right of the header row. */
function StepCount({ children }: { children: React.ReactNode }) {
  return (
    <span className="flex-none rounded-full bg-surface-muted px-2.5 py-1 text-xs font-extrabold text-muted-foreground">
      {children}
    </span>
  );
}
