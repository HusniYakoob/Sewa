import Link from "next/link";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getDictionary, getLocale } from "@/i18n/server";
import { dateTag } from "@/i18n/format";
import { renderNotice } from "@/lib/server/notify";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";

const ICON: Record<string, string> = {
  booking_request: "event_available",
  request_expiring: "timer",
  request_missed: "event_busy",
  booking_accepted: "check_circle",
  booking_declined: "event_busy",
  booking_expired: "event_busy",
  cancelled_by_buyer: "event_busy",
  cancelled_by_seller: "event_busy",
  job_reminder: "schedule",
  seller_arrived: "location_on",
  job_completed: "task_alt",
  job_completed_seller: "task_alt",
  refund_sent: "currency_exchange",
  payout_paid: "account_balance",
  dispute_opened: "report",
  dispute_refunded: "currency_exchange",
  dispute_refunded_seller: "report",
  dispute_closed: "gavel",
  dispute_closed_seller: "gavel",
  nic_approved: "verified_user",
  nic_rejected: "gpp_bad",
  strike_added: "warning",
  seller_paused: "pause_circle",
  company_approved: "apartment",
  company_rejected: "apartment",
};

/** The notification list. Opening it marks everything read (after the page is sent). */
export default async function NotificationsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/welcome");
  const [t, locale] = await Promise.all([getDictionary(), getLocale()]);

  const { data } = await supabase
    .from("notifications")
    .select("id, kind, data, link, read_at, created_at")
    .order("created_at", { ascending: false })
    .limit(60);
  const rows = (data ?? []) as {
    id: string;
    kind: string;
    data: Record<string, unknown>;
    link: string | null;
    read_at: string | null;
    created_at: string;
  }[];

  if (rows.some((r) => !r.read_at)) {
    after(async () => {
      await supabase
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("user_id", user.id)
        .is("read_at", null);
    });
  }

  return (
    <div className="pb-24">
      <AppHeader title={t.notify.ui.title} backHref="/home" />
      {rows.length === 0 ? (
        <EmptyState icon="notifications" title={t.notify.ui.empty} />
      ) : (
        <ul className="flex flex-col px-[22px]">
          {rows.map((r) => {
            const words = renderNotice(locale, r.kind, r.data);
            if (!words) return null;
            const when = new Date(r.created_at).toLocaleString(dateTag(locale), {
              day: "numeric",
              month: "short",
              hour: "numeric",
              minute: "2-digit",
              timeZone: "Asia/Colombo",
            });
            return (
              <li key={r.id} className="border-b border-border last:border-b-0">
                <Link href={r.link ?? "/home"} className="flex items-start gap-3 py-3.5">
                  <span
                    className={cn(
                      "flex h-10 w-10 flex-none items-center justify-center rounded-xl",
                      r.read_at ? "bg-surface-muted" : "bg-brand-tint",
                    )}
                  >
                    <Icon
                      name={ICON[r.kind] ?? "notifications"}
                      className={cn("text-[19px]", r.read_at ? "text-muted-foreground" : "text-brand-text")}
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="text-[13.5px] font-extrabold">{words.title}</span>
                      {!r.read_at ? <span className="h-2 w-2 flex-none rounded-full bg-brand" /> : null}
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{words.body}</span>
                    <span className="mt-1 block text-[11px] text-muted-foreground/80">{when}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
