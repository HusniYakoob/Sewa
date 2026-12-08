import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile, getCurrentSellerProfile } from "@/lib/auth";
import { Icon } from "@/components/ui/icon";
import { AppHeader } from "@/components/nav/app-header";
import { Badge } from "@/components/ui/badge";
import { ServiceTile } from "@/app/(app)/booking/[id]/booking-ui";
import { WithdrawButton } from "@/app/(app)/booking/[id]/requested/withdraw-button";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { categoryArt } from "@/lib/category-art";
import { formatLKR } from "@/lib/pricing";
import type { BookingStatus } from "@/lib/supabase/types";
import { cn } from "@/lib/utils";
import { getDictionary, getLocale } from "@/i18n/server";
import { dateTag, fill } from "@/i18n/format";
import type { Dictionary } from "@/i18n/dictionaries";

type BookingRow = {
  id: string;
  status: BookingStatus;
  scheduled_at: string;
  total_charged: number;
  paid_at: string | null;
  seller_id: string;
  service: { title: string; category: { name: string; slug: string } | null } | null;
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
      "id, status, scheduled_at, total_charged, paid_at, seller_id, service:services(title, category:categories(name, slug)), seller:seller_profiles(profile:profiles(full_name)), buyer:profiles(full_name)",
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

  const tabs = [
    { href: "/bookings", label: w.upcoming, on: !isCompleted },
    { href: "/bookings?tab=completed", label: w.completed, on: isCompleted },
  ];

  return (
    <div className="pb-24">
      <AppHeader title={isSeller ? t.nav.jobs : t.nav.bookings} />

      {/* Segmented control: two links, the current one raised on a white tile. */}
      <nav
        aria-label={w.tabsLabel}
        className="mx-5 mt-4 grid grid-cols-2 gap-1 rounded-xl bg-surface-muted p-1 lg:mt-8 lg:max-w-[420px]"
      >
        {tabs.map((tb) => (
          <Link
            key={tb.href}
            href={tb.href}
            aria-current={tb.on ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center justify-center rounded-lg px-3 text-center text-[13px] font-extrabold tap active:scale-[.98]",
              tb.on
                ? "border border-border bg-surface text-foreground shadow-sm"
                : "text-muted-foreground hover:bg-hover hover:text-foreground",
            )}
          >
            {tb.label}
          </Link>
        ))}
      </nav>

      <div className="px-5 pt-3 lg:pt-5">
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
          <ul className="flex flex-col gap-[11px]">
            {bookings.map((b) => {
              const info = statusInfo(b.status, Boolean(b.paid_at), t);
              const showPay = !isCompleted && !isSeller && b.status === "pending" && !b.paid_at;
              const showChange = !isCompleted && !isSeller && b.status === "accepted";
              const awaiting = !isCompleted && !isSeller && b.status === "pending" && Boolean(b.paid_at);
              const live = b.status === "in_progress";
              const other = isSeller ? b.buyer?.full_name : b.seller?.profile?.full_name;
              const sellerFirst = b.seller?.profile?.full_name?.split(" ")[0] ?? t.booking.requested.yourPro;
              const when = new Date(b.scheduled_at).toLocaleString(tag, {
                weekday: "short",
                day: "numeric",
                month: "short",
                hour: "numeric",
                minute: "2-digit",
              });
              const [fundsBefore, fundsAfter] = t.booking.detail.fundsRelease.split("{pin}");
              return (
                <li
                  key={b.id}
                  className={cn(
                    "rounded-xl border p-3.5",
                    live ? "border-brand bg-brand text-brand-foreground" : "border-border bg-surface",
                  )}
                >
                  <Link
                    href={isCompleted ? `/bookings/${b.id}/receipt` : `/booking/${b.id}`}
                    className="-m-1.5 block rounded-lg p-1.5 tap active:scale-[.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <Badge variant={info.variant}>
                        <Icon name={info.icon} />
                        {info.label}
                      </Badge>
                      <span
                        className={cn(
                          "text-[11px] font-semibold tabular-nums",
                          live ? "text-brand-foreground/70" : "text-muted-foreground",
                        )}
                      >
                        #SW-{b.id.slice(0, 5).toUpperCase()}
                      </span>
                    </span>
                    <span className="mt-3 flex items-center gap-[11px]">
                      <ServiceTile
                        art={categoryArt(b.service?.category?.slug, b.service?.category?.name, b.service?.title)}
                        className="h-12 w-12"
                      />
                      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                        <span className="block text-base font-extrabold leading-snug tracking-tight">
                          {b.service?.title ?? t.booking.form.service}
                        </span>
                        <span
                          className={cn(
                            "mt-0.5 block text-xs leading-snug",
                            live ? "text-brand-foreground/75" : "text-muted-foreground",
                          )}
                        >
                          {other ? `${other} · ` : ""}
                          {when}
                        </span>
                      </span>
                      {isCompleted ? (
                        <span className="flex-none text-sm font-extrabold tabular-nums">
                          {formatLKR(b.total_charged)}
                        </span>
                      ) : null}
                      <Icon
                        name="chevron_right"
                        className={cn(
                          "flex-none text-[15px]",
                          live ? "text-brand-foreground/70" : "text-muted-foreground",
                        )}
                      />
                    </span>
                  </Link>

                  {live && !isSeller ? (
                    <p className="mt-3 flex items-start gap-2 rounded-lg bg-brand-foreground/10 p-2.5 text-xs leading-relaxed text-brand-foreground/85">
                      <Icon name="lock" className="mt-px flex-none text-sm" />
                      <span>
                        {fundsBefore}
                        <b className="text-brand-foreground">{t.booking.detail.endPinWord}</b>
                        {fundsAfter}
                      </span>
                    </p>
                  ) : null}

                  {awaiting ? (
                    <p className="mt-3 flex items-start gap-2 rounded-lg bg-surface-muted p-2.5 text-xs leading-relaxed text-muted-foreground">
                      <Icon name="info" className="mt-px flex-none text-sm" />
                      <span>{fill(w.awaitingNote, { name: sellerFirst })}</span>
                    </p>
                  ) : null}

                  {showPay ? (
                    <div className="mt-3">
                      <Link href={`/pay/${b.id}`} className={buttonVariants({ size: "sm", block: true })}>
                        <Icon name="lock" /> {w.payNow}
                      </Link>
                    </div>
                  ) : null}
                  {showChange ? (
                    <div className="mt-3 flex gap-2">
                      <Link
                        href={`/bookings/${b.id}/reschedule`}
                        className={cn(buttonVariants({ variant: "outline", size: "sm", block: true }), "flex-1")}
                      >
                        {w.reschedule}
                      </Link>
                      <Link
                        href={`/booking/${b.id}`}
                        className={cn(
                          buttonVariants({ variant: "outline", size: "sm", block: true }),
                          "flex-1 text-danger",
                        )}
                      >
                        {w.cancel}
                      </Link>
                    </div>
                  ) : null}
                  {awaiting ? (
                    <div className="mt-3 flex items-start gap-2">
                      <Link
                        href={`/chats/start?seller=${b.seller_id}`}
                        className={cn(buttonVariants({ variant: "outline", size: "sm", block: true }), "flex-1")}
                      >
                        <Icon name="chat_bubble" />
                        {w.message}
                      </Link>
                      <WithdrawButton bookingId={b.id} compact />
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
