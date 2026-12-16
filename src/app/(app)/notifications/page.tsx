import Link from "next/link";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getDictionary, getLocale } from "@/i18n/server";
import { formatDateTime } from "@/i18n/format";
import { renderNotice } from "@/lib/server/notify";
import { AppHeader } from "@/components/nav/app-header";
import { buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";

const ICON: Record<string, string> = {
  booking_request: "event_available",
  new_sign_in: "shield",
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
  ad_hidden: "visibility_off",
  ad_restored: "visibility",
  task_approved: "check_circle",
  task_changes: "edit",
  task_removed: "report",
  task_expired: "event_busy",
  task_offer: "payments",
  task_question: "help",
  task_answer: "chat",
  task_match: "work",
  task_won: "task_alt",
  task_taken: "work",
  task_closed: "event_busy",
  task_offer_removed: "report",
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
    <div>
      <AppHeader
        title={t.notify.ui.title}
        subtitle={t.notify.ui.intro}
        backHref="/home"
        backLabel={t.nav.home}
      />
      <div className="px-5 pt-4">
        {rows.length === 0 ? (
          <EmptyState icon="notifications" title={t.notify.ui.empty} />
        ) : (
          <ul className="border-t border-border">
            {rows.map((r) => {
              const words = renderNotice(locale, r.kind, r.data);
              if (!words) return null;
              const unread = !r.read_at;
              const when = formatDateTime(r.created_at, locale, { day: "numeric", month: "short" });
              return (
                <li key={r.id}>
                  <Link
                    href={r.link ?? "/home"}
                    className="flex min-h-[55px] items-start gap-[11px] border-b border-border py-[11px] transition-colors hover:bg-formula"
                  >
                    <span
                      className={cn(
                        "flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg",
                        unread ? "bg-info-bg text-info" : "bg-surface-muted text-muted-foreground",
                      )}
                    >
                      <Icon name={ICON[r.kind] ?? "notifications"} className="text-[17px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start gap-2">
                        <span
                          className={cn(
                            "min-w-0 flex-1 leading-snug",
                            unread ? "font-extrabold text-foreground" : "font-semibold text-muted-foreground",
                          )}
                        >
                          {words.title}
                        </span>
                        {unread ? (
                          <span className="flex flex-none items-center gap-1.5 pt-1">
                            <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-info" />
                            <span className="sr-only">{t.notify.ui.new}</span>
                          </span>
                        ) : null}
                      </span>
                      <span
                        className={cn(
                          "mt-0.5 block text-xs leading-relaxed",
                          unread ? "text-foreground" : "text-muted-foreground",
                        )}
                      >
                        {words.body}
                      </span>
                      <span className="mt-1 block text-[11px] text-muted-foreground">{when}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        <Link href="/settings" className={buttonVariants({ variant: "outline", className: "mt-4" })}>
          <Icon name="tune" />
          {t.notify.ui.manage}
        </Link>
      </div>
    </div>
  );
}
