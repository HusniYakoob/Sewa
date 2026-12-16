"use client";

import { StateArtwork } from "@/components/ui/state-artwork";
import { useActionState, useState } from "react";
import { fileReport, type ReportState } from "./actions";
import { AppHeader } from "@/components/nav/app-header";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Input, FieldLabel, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/client";

const CATEGORIES = [
  { value: "payment", icon: "payments" },
  { value: "quality", icon: "cleaning_services" },
  { value: "safety", icon: "shield" },
  { value: "no_show", icon: "event_busy" },
  { value: "other", icon: "more_horiz" },
] as const;

export function ReportForm({ bookingId, about = null }: { bookingId: string | null; about?: "email" | null }) {
  const t = useT();
  const [state, action, pending] = useActionState<ReportState, FormData>(fileReport, {});
  // Opened from Settings, Email Address: a request to change the locked email.
  const [category, setCategory] = useState<string>(about === "email" ? "other" : "");

  return (
    <div>
      <AppHeader
        title={t.account.report.title}
        subtitle={bookingId ? t.account.report.introBooking : t.account.report.intro}
        backHref="/help"
        backLabel={t.account.help.title}
      />

      <form action={action} className="px-5 pt-5">
        <input type="hidden" name="booking_id" value={bookingId ?? ""} />

        <StateArtwork name="report" size={64} className="mb-3" />
        <fieldset>
          <legend className="mb-1.5 text-[13px] font-extrabold">{t.account.report.category}</legend>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => {
              const selected = category === c.value;
              return (
                <label
                  key={c.value}
                  className={cn(
                    "inline-flex min-h-[41px] cursor-pointer items-center gap-1.5 rounded-full px-4 text-[13px] font-extrabold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background",
                    selected ? "bg-control text-control-foreground" : "bg-surface-muted text-foreground hover:bg-hover",
                  )}
                >
                  <input
                    type="radio"
                    name="category"
                    value={c.value}
                    checked={selected}
                    onChange={() => setCategory(c.value)}
                    className="sr-only"
                  />
                  <Icon name={c.icon} className="text-base" />
                  {t.account.report[c.value]}
                </label>
              );
            })}
          </div>
        </fieldset>

        <FieldLabel htmlFor="report-subject" className="mt-5">
          {t.account.report.subject}
        </FieldLabel>
        <Input
          id="report-subject"
          name="subject"
          placeholder={t.account.report.subjectPlaceholder}
          defaultValue={about === "email" ? t.account.report.emailSubject : undefined}
        />

        <FieldLabel htmlFor="report-details" className="mt-3.5">
          {t.account.report.details}
        </FieldLabel>
        <Textarea
          id="report-details"
          name="details"
          rows={4}
          placeholder={t.account.report.detailsPlaceholder}
          defaultValue={about === "email" ? t.account.report.emailDetails : undefined}
        />

        {state.error ? (
          <p role="alert" className="mt-3 flex items-center gap-1.5 text-sm text-danger">
            <Icon name="error" className="text-base" />
            {state.error}
          </p>
        ) : null}

        <Button
          type="submit"
          block
          disabled={pending}
          className="mt-5"
          confirm={{ title: t.ask.report.title, body: t.ask.report.body, confirmLabel: t.account.report.submit }}
        >
          {pending ? t.account.report.sending : t.account.report.submit}
        </Button>
      </form>
    </div>
  );
}
