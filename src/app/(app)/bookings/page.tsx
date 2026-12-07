import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile, getCurrentSellerProfile } from "@/lib/auth";
import { Icon } from "@/components/ui/icon";
import { AppHeader } from "@/components/nav/app-header";
import { Badge } from "@/components/ui/badge";
import { RowIcon } from "@/app/(app)/booking/[id]/booking-ui";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { formatLKR } from "@/lib/pricing";
import type { BookingStatus } from "@/lib/supabase/types";
import { cn } from "@/lib/utils";
import { getDictionary, getLocale } from "@/i18n/server";
import { dateTag } from "@/i18n/format";
import type { Dictionary } from "@/i18n/dictionaries";

type BookingRow = {
  id: string;
  status: BookingStatus;
  scheduled_at: string;
  total_charged: number;
  paid_at: string | null;
  seller_id: string;
  service: { title: string } | null;
  seller: { profile: { full_name: string } | null } | null;
  buyer: { full_name: string } | null;
};

const UPCOMING_STATUSES: BookingStatus[] = ["pending", "accepted", "arrived", "in_progress"];

export default async function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  const isCompleted = tab === "completed";
  const profile = await getCurrentProfile();
  const isSeller = profile?.active_context === "seller";
  const t = await getDictionary();
  const w = t.booking.list;
  const tag = dateTag(await getLocale());

  const supabase = await createClient();
  const { data } = await supabase
    .from("bookings")
    .select(
      "id, status, scheduled_at, total_charged, paid_at, seller_id, service:services(title), seller:seller_profiles(profile:profiles(full_name)), buyer:profiles(full_name)",
    )
    .order("scheduled_at", { ascending: false });

  const seller = isSeller ? await getCurrentSellerProfile() : null;
  // Sellers see their own jobs, and requests only once the customer has paid.
  const all = ((data ?? []) as unknown as BookingRow[]).filter((b) =>
    isSeller ? b.seller_id === seller?.id && (b.status !== "pending" || Boolean(b.paid_at)) : true,
  );
  const bookings = all.filter((b) =>
    isCompleted
      ? b.status === "completed"
      : UPCOMING_STATUSES.includes(b.status),
  );

  const completedTotal = all
    .filter((b) => b.status === "completed")
    .reduce((sum, b) => sum + Number(b.total_charged), 0);

  return (
    <div className="pb-24">
      <AppHeader title={isSeller ? t.nav.jobs : t.nav.bookings} />

      <nav className="mt-4 flex gap-[7px] px-5">
        <Link
          href="/bookings"
          aria-current={!isCompleted ? "page" : undefined}
          className={cn(
            "inline-flex min-h-[41px] items-center rounded-full px-[13px] py-[7px] text-xs font-extrabold transition-colors",
            !isCompleted ? "bg-brand text-brand-foreground" : "bg-surface-muted text-foreground hover:bg-hover",
          )}
        >
          {w.upcoming}
        </Link>
        <Link
          href="/bookings?tab=completed"
          aria-current={isCompleted ? "page" : undefined}
          className={cn(
            "inline-flex min-h-[41px] items-center rounded-full px-[13px] py-[7px] text-xs font-extrabold transition-colors",
            isCompleted ? "bg-brand text-brand-foreground" : "bg-surface-muted text-foreground hover:bg-hover",
          )}
        >
          {w.completed}
        </Link>
      </nav>

      <div className="px-5 pt-3">
        {isCompleted && bookings.length > 0 ? (
          <div className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3.5">
            <span className="text-xs font-extrabold text-muted-foreground">{w.totalSpent}</span>
            <span className="text-[17px] font-extrabold tabular-nums">{formatLKR(completedTotal)}</span>
          </div>
        ) : null}

        {bookings.length === 0 ? (
          <EmptyState
            icon={isCompleted ? "task_alt" : "event_busy"}
            title={isCompleted ? w.emptyCompletedTitle : w.emptyTitle}
            description={isCompleted ? w.emptyCompletedBody : w.emptyBody}
            action={
              !isCompleted ? (
                <Link href="/categories" className={buttonVariants({ variant: "secondary" })}>
                  {w.browse}
                </Link>
              ) : undefined
            }
          />
        ) : (
          <ul className="border-t border-border">
            {bookings.map((b) => {
              const info = statusInfo(b.status, Boolean(b.paid_at), t);
              const showPay = !isCompleted && !isSeller && b.status === "pending" && !b.paid_at;
              const showChange = !isCompleted && !isSeller && b.status === "accepted";
              return (
                <li key={b.id} className="border-b border-border">
                  <Link
                    href={isCompleted ? `/bookings/${b.id}/receipt` : `/booking/${b.id}`}
                    className="flex min-h-[55px] items-center gap-[11px] py-[11px] hover:bg-formula"
                  >
                    <RowIcon icon={info.icon} />
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                      <span className="block font-extrabold leading-snug">
                        {b.service?.title ?? t.booking.form.service}
                      </span>
                      <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                        {isSeller ? b.buyer?.full_name : b.seller?.profile?.full_name} ·{" "}
                        {new Date(b.scheduled_at).toLocaleString(tag, {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <Badge variant={info.variant}>{info.label}</Badge>
                        <span className="text-[11px] text-muted-foreground tabular-nums">
                          #SW-{b.id.slice(0, 5).toUpperCase()}
                        </span>
                      </span>
                    </span>
                    {isCompleted ? (
                      <span className="flex-none text-xs font-extrabold tabular-nums">
                        {formatLKR(b.total_charged)}
                      </span>
                    ) : (
                      <Icon name="chevron_right" className="flex-none text-[15px]" />
                    )}
                  </Link>
                  {showPay ? (
                    <div className="pb-3">
                      <Link href={`/pay/${b.id}`} className={buttonVariants({ size: "sm", block: true })}>
                        <Icon name="lock" /> {w.payNow}
                      </Link>
                    </div>
                  ) : null}
                  {showChange ? (
                    <div className="flex gap-2 pb-3">
                      <Link
                        href={`/bookings/${b.id}/reschedule`}
                        className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "flex-1 rounded-xl")}
                      >
                        {w.reschedule}
                      </Link>
                      <Link
                        href={`/booking/${b.id}`}
                        className={cn(buttonVariants({ variant: "outline", size: "sm" }), "flex-1 rounded-xl text-danger")}
                      >
                        {w.cancel}
                      </Link>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function statusInfo(
  status: BookingStatus,
  paid: boolean,
  t: Dictionary,
): { label: string; icon: string; variant: "neutral" | "success" | "warning" | "danger" | "info" } {
  const w = t.booking.list;
  const map: Partial<Record<BookingStatus, { label: string; icon: string; variant: "neutral" | "success" | "warning" | "danger" | "info" }>> = {
    pending: paid
      ? { label: w.chipAwaiting, icon: "schedule_send", variant: "info" }
      : { label: w.chipNotPaid, icon: "lock_open", variant: "warning" },
    accepted: { label: w.chipHeld, icon: "lock", variant: "success" },
    arrived: { label: t.status.arrived, icon: "location_on", variant: "info" },
    in_progress: { label: t.status.in_progress, icon: "bolt", variant: "info" },
    completed: { label: t.status.completed, icon: "check", variant: "success" },
  };
  return map[status] ?? { label: t.status[status], icon: "info", variant: "neutral" };
}
