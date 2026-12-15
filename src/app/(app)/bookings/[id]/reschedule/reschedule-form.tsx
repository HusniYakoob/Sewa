"use client";

import { StateArtwork } from "@/components/ui/state-artwork";
import { useActionState } from "react";
import { requestReschedule, type RescheduleState } from "./actions";
import { AppHeader } from "@/components/nav/app-header";
import { Button } from "@/components/ui/button";
import { DetailRow, ErrorLine, RowList, fieldClass } from "@/app/(app)/booking/[id]/booking-ui";
import { ServiceTimePicker, useServiceTime } from "@/app/(app)/booking/[id]/service-time-picker";
import type { Holiday, WorkingHours } from "@/lib/service-hours";
import { cn } from "@/lib/utils";
import { useT, useLocale } from "@/i18n/client";
import { formatDateTime } from "@/i18n/format";
import { FieldLabel } from "@/components/ui/input";

export function RescheduleForm({
  bookingId,
  title,
  originalTime,
  hours,
  workingHours,
  holidays,
}: {
  bookingId: string;
  title: string;
  originalTime: string;
  /** How long the job is booked for, so it still ends by closing time. */
  hours: number;
  workingHours: WorkingHours | null;
  holidays: Holiday[];
}) {
  const t = useT();
  const w = t.booking.reschedule;
  const locale = useLocale();
  const picker = useServiceTime({ hours, workingHours, holidays, leadMinutes: 120 });
  const { date, time, isoDate } = picker;
  const [state, action, pending] = useActionState<RescheduleState, FormData>(
    requestReschedule,
    {},
  );

  const original = formatDateTime(originalTime, locale);

  return (
    <form action={action} className="pb-24">
      <input type="hidden" name="booking_id" value={bookingId} />
      <input type="hidden" name="date" value={isoDate} />
      <input type="hidden" name="time" value={time ?? ""} />

      <AppHeader title={w.title} subtitle={title} backHref="/bookings" />

      <div className="mt-4 flex flex-col gap-4 px-5">
        <StateArtwork name="reschedule" size={64} />
        <RowList className="mt-0">
          <DetailRow
            icon="schedule"
            label={w.originalTime}
            sub={<span className="line-through">{original}</span>}
          />
        </RowList>

        <ServiceTimePicker {...picker} />

        <div className="flex flex-col gap-1">
          <FieldLabel htmlFor="note">
            {w.noteLabel}
          </FieldLabel>
          <textarea
            id="note"
            name="note"
            rows={2}
            placeholder={w.notePlaceholder}
            className={cn(fieldClass, "min-h-[85px]")}
          />
        </div>

        {state.error ? <ErrorLine text={state.error} /> : null}

        <Button
          type="submit"
          block
          disabled={!date || !time || pending}
          className="mt-1"
          confirm={{ title: t.ask.reschedule.title, body: t.ask.reschedule.body, confirmLabel: w.send }}
        >
          {pending ? w.sending : w.send}
        </Button>
      </div>
    </form>
  );
}
