import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { StateNote } from "@/components/ui/state-artwork";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill, formatDate } from "@/i18n/format";

type Row = {
  id: string;
  booking_id: string;
  months: 1 | 2 | 3 | 6 | 12;
  remind_on: string;
  status: "waiting" | "sent";
  sent_at: string | null;
  booking: { service: { title: string } | null } | null;
};

/** Reminders: what the customer asked Sewa to remind them to book again. */
export default async function RemindersPage() {
  const [t, locale] = await Promise.all([getDictionary(), getLocale()]);
  const c = t.credit;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data } = await supabase
    .from("reminders")
    .select("id, booking_id, months, remind_on, status, sent_at, booking:bookings(service:services(title))")
    .eq("user_id", user.id)
    .neq("status", "cancelled")
    .order("remind_on", { ascending: true })
    .limit(100);
  const rows = (data ?? []) as unknown as Row[];
  const day = (iso: string) => formatDate(iso, locale, { day: "numeric", month: "short", year: "numeric" });

  return (
    <div className="pb-24">
      <AppHeader title={c.remindersTitle} subtitle={c.remindersSub} backHref="/account" />
      <div className="mx-auto flex flex-col gap-2.5 px-5 pt-4 lg:max-w-[720px]">
        {rows.length === 0 ? (
          <StateNote artwork="bookings" className="rounded-xl border border-border">
            <p className="font-extrabold text-foreground">{c.noReminders}</p>
            <p>{c.noRemindersBody}</p>
          </StateNote>
        ) : (
          <ul className="overflow-hidden rounded-xl border border-border bg-surface">
            {rows.map((r) => (
              <li key={r.id} className="border-b border-border last:border-b-0">
                <Link
                  href={r.status === "sent" ? `/reminders/${r.id}` : `/booking/${r.booking_id}`}
                  className="flex min-h-[64px] items-center gap-3 px-3.5 py-3 hover:bg-hover"
                >
                  <span className="grid size-9 flex-none place-items-center rounded-lg bg-surface-muted">
                    <Icon name="repeat" className="text-[17px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="block text-sm font-extrabold leading-snug [overflow-wrap:anywhere]">
                      {r.booking?.service?.title ?? t.booking.form.service}
                    </b>
                    <span className="block text-[11px] text-muted-foreground">
                      {r.status === "sent" && r.sent_at
                        ? fill(c.sentOn, { date: day(r.sent_at) })
                        : fill(c.dueOn, { date: day(r.remind_on) })}
                      {` · ${c.months[r.months]}`}
                    </span>
                  </span>
                  <span
                    className={`flex-none rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                      r.status === "sent" ? "bg-brand-tint text-brand-tint-foreground" : "bg-surface-muted text-muted-foreground"
                    }`}
                  >
                    {r.status === "sent" ? c.statusSent : c.statusWaiting}
                  </span>
                  <Icon name="chevron_right" className="flex-none text-[15px] text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
