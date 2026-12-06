"use client";

import { useActionState, useState } from "react";
import { fileReport, type ReportState } from "./actions";
import { AppHeader } from "@/components/nav/app-header";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/client";

const CATEGORIES = [
  { value: "payment", icon: "payments" },
  { value: "quality", icon: "cleaning_services" },
  { value: "safety", icon: "shield" },
  { value: "no_show", icon: "event_busy" },
  { value: "other", icon: "more_horiz" },
] as const;

export function ReportForm({ bookingId }: { bookingId: string | null }) {
  const t = useT();
  const [state, action, pending] = useActionState<ReportState, FormData>(fileReport, {});
  const [category, setCategory] = useState<string>("");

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

        <fieldset>
          <legend className="mb-2 text-xs font-extrabold">{t.account.report.category}</legend>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => {
              const selected = category === c.value;
              return (
                <label
                  key={c.value}
                  className={cn(
                    "inline-flex min-h-[41px] cursor-pointer items-center gap-1.5 rounded-full px-4 text-[13px] font-extrabold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background",
                    selected ? "bg-brand text-brand-foreground" : "bg-surface-muted text-foreground hover:bg-hover",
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

        <label htmlFor="report-subject" className="mb-1.5 mt-5 block text-xs font-extrabold">
          {t.account.report.subject}
        </label>
        <Input id="report-subject" name="subject" placeholder={t.account.report.subjectPlaceholder} />

        <label htmlFor="report-details" className="mb-1.5 mt-3.5 block text-xs font-extrabold">
          {t.account.report.details}
        </label>
        <textarea
          id="report-details"
          name="details"
          rows={4}
          placeholder={t.account.report.detailsPlaceholder}
          className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2.5 text-sm font-semibold text-foreground placeholder:font-medium placeholder:text-muted-foreground transition-colors focus-visible:border-foreground focus-visible:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
        />

        {state.error ? (
          <p role="alert" className="mt-3 flex items-center gap-1.5 text-sm text-danger">
            <Icon name="error" className="text-base" />
            {state.error}
          </p>
        ) : null}

        <Button type="submit" block disabled={pending} className="mt-5">
          {pending ? t.account.report.sending : t.account.report.submit}
        </Button>
      </form>
    </div>
  );
}
