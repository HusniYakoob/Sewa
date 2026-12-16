/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/nav/app-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { getAuthUser, getCurrentProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatLKR } from "@/lib/pricing";
import { MAX_OPEN_TASKS, TASK_BADGE, offerTotal, taskPhotoUrl, type TaskStatus } from "@/lib/tasks";
import { cn } from "@/lib/utils";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill, formatDate, formatDateTime } from "@/i18n/format";
import { taskStateLabel, taskWhenLabel } from "./labels";

type Row = {
  id: string;
  title: string;
  status: TaskStatus;
  area_name: string;
  budget: number | null;
  budget_unit: "job" | "hour";
  when_type: string;
  when_date: string | null;
  time_of_day: string;
  review_note: string | null;
  expires_at: string | null;
  booking_id: string | null;
  created_at: string;
  category: { name: string } | null;
  subcategory: { name: string } | null;
  photos: { path: string; sort_order: number }[];
  offers: { status: string; price_unit: string; amount: number; hours: number | null }[];
};

const ACTIVE: TaskStatus[] = ["review", "changes", "open", "assigned"];

/**
 * My Tasks: every task the buyer posted, to follow and manage. Active
 * (waiting, changes asked, open, booked) and Past are separate tabs. Each
 * card shows its state, what Sewa asked, the offers so far and the next step.
 */
export default async function MyTasksPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const profile = await getCurrentProfile();
  if (profile?.active_context === "seller") redirect("/tasks/near");
  const user = await getAuthUser();
  const [t, locale, { view }] = await Promise.all([getDictionary(), getLocale(), searchParams]);
  const w = t.tasks;
  const past = view === "past";

  const admin = createAdminClient();
  const { data } = await admin
    .from("tasks")
    .select(
      "id, title, status, area_name, budget, budget_unit, when_type, when_date, time_of_day, review_note, expires_at, booking_id, created_at, category:categories(name), subcategory:subcategories(name), photos:task_photos(path, sort_order), offers:task_offers!task_offers_task_id_fkey(status, price_unit, amount, hours)",
    )
    .eq("buyer_id", user?.id ?? "")
    .order("created_at", { ascending: false })
    .limit(80);
  const all = (data ?? []) as unknown as Row[];
  const active = all.filter((x) => ACTIVE.includes(x.status));
  const done = all.filter((x) => !ACTIVE.includes(x.status));
  const list = past ? done : active;
  // Booked tasks no longer count towards the limit of open ones.
  const used = all.filter((x) => x.status === "review" || x.status === "changes" || x.status === "open").length;
  const full = used >= MAX_OPEN_TASKS;
  const day = (d: string) => formatDate(`${d}T12:00:00+05:30`, locale);

  const tab = (on: boolean) =>
    cn(
      "flex min-h-10 flex-1 items-center justify-center rounded-full px-3 text-[13px] font-extrabold",
      on ? "bg-surface text-foreground shadow-card" : "text-muted-foreground hover:text-foreground",
    );

  return (
    <div className="pb-24">
      <AppHeader title={w.myTitle} subtitle={w.mySub} backHref="/home" backLabel={t.nav.home} />
      <div className="px-5 pt-4 lg:max-w-[760px]">
        {full ? (
          <p className="flex items-center justify-center gap-1.5 rounded-xl bg-surface-muted px-3 py-3 text-center text-xs font-semibold text-muted-foreground">
            <Icon name="info" className="flex-none text-[15px]" />
            {fill(w.slotsUsed, { used, max: MAX_OPEN_TASKS })}
          </p>
        ) : (
          <>
            <Link href="/tasks/new" className={buttonVariants({ block: true })}>
              <Icon name="add" /> {w.post}
            </Link>
            <p className="mt-2 text-center text-[11px] text-muted-foreground">
              {used > 0 ? fill(w.slotsUsed, { used, max: MAX_OPEN_TASKS }) : fill(w.slotsFree, { max: MAX_OPEN_TASKS })}
            </p>
          </>
        )}

        <nav aria-label={w.myTitle} className="mt-5 flex gap-1 rounded-full bg-surface-muted p-1">
          <Link href="/tasks" replace aria-current={past ? undefined : "page"} className={tab(!past)}>
            {fill(w.tabActive, { count: active.length })}
          </Link>
          <Link href="/tasks?view=past" replace aria-current={past ? "page" : undefined} className={tab(past)}>
            {fill(w.tabPast, { count: done.length })}
          </Link>
        </nav>

        {list.length === 0 ? (
          past ? (
            <p className="mt-6 text-center text-sm text-muted-foreground">{w.pastEmpty}</p>
          ) : (
            <EmptyState icon="briefcase" artwork="listings" title={w.emptyTitle} description={w.emptyBody} className="mt-4" />
          )
        ) : (
          <ul className="mt-4 flex flex-col gap-3">
            {list.map((task) => {
              const live = (task.offers ?? []).filter((o) => o.status === "active" || o.status === "accepted");
              const lowest = live.length ? Math.min(...live.map((o) => offerTotal(o))) : null;
              const cover = [...(task.photos ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0];
              const budget = task.budget
                ? fill(task.budget_unit === "hour" ? w.budgetHour : w.budgetJob, { amount: formatLKR(task.budget) })
                : w.noBudget;
              const href = `/tasks/${task.id}`;
              const next =
                task.status === "open"
                  ? { href, label: w.viewOffers, icon: "chat", primary: live.length > 0 }
                  : task.status === "review" || task.status === "changes"
                    ? { href: `${href}/edit`, label: w.editTask, icon: "edit", primary: task.status === "changes" }
                    : task.status === "assigned" && task.booking_id
                      ? { href: `/booking/${task.booking_id}`, label: w.viewBooking, icon: "event", primary: true }
                      : task.status === "expired" || task.status === "closed"
                        ? { href: "/tasks/new", label: w.postAgain, icon: "add", primary: false }
                        : null;
              return (
                <li key={task.id} className="rounded-xl border border-border bg-surface">
                  <Link href={href} className="flex gap-3 rounded-t-xl p-3.5 pb-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <Badge variant={TASK_BADGE[task.status]}>{taskStateLabel(task.status, w)}</Badge>
                        <span className="text-[11px] font-semibold text-muted-foreground">
                          {task.status === "open" && task.expires_at
                            ? fill(w.openUntil, { date: formatDateTime(task.expires_at, locale) })
                            : fill(w.postedAgo, { date: formatDate(task.created_at, locale) })}
                        </span>
                      </span>
                      <span className="font-title mt-2 block text-[17px] leading-snug [overflow-wrap:anywhere]">{task.title}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {[task.subcategory?.name ?? task.category?.name, task.area_name].filter(Boolean).join(" · ")}
                      </span>
                      <span className="mt-2 flex flex-col gap-1 text-xs">
                        <span className="flex items-center gap-1.5">
                          <Icon name="calendar_month" className="flex-none text-[14px] text-muted-foreground" />
                          {taskWhenLabel(task, w, day)}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Icon name="payments" className="flex-none text-[14px] text-muted-foreground" />
                          {budget}
                        </span>
                      </span>
                    </span>
                    {cover ? (
                      <img
                        src={taskPhotoUrl(cover.path)}
                        alt=""
                        loading="lazy"
                        className="h-[76px] w-[76px] flex-none rounded-lg bg-surface-muted object-cover"
                      />
                    ) : null}
                  </Link>

                  {task.status === "changes" && task.review_note ? (
                    <p className="mx-3.5 mb-3 rounded-lg bg-warning-bg px-3 py-2 text-xs leading-relaxed text-warning-foreground">
                      {fill(w.noteChanges, { note: task.review_note })}
                    </p>
                  ) : null}

                  <div className="flex items-center gap-2 border-t border-border px-3.5 py-2.5">
                    <span className="min-w-0 flex-1 text-[13px] font-extrabold">
                      {task.status === "open" || task.status === "assigned" ? (
                        <>
                          {live.length === 0 ? w.noOffers : live.length === 1 ? w.offerOne : fill(w.offersCount, { count: live.length })}
                          {lowest !== null ? (
                            <span className="font-semibold text-muted-foreground">
                              {" · "}
                              {fill(w.lowest, { amount: formatLKR(lowest).replace(/\.00$/, "") })}
                            </span>
                          ) : null}
                        </>
                      ) : task.status === "review" ? (
                        <span className="font-semibold text-muted-foreground">{w.noteReviewShort}</span>
                      ) : null}
                    </span>
                    {next ? (
                      <Link
                        href={next.href}
                        className={buttonVariants({ size: "sm", variant: next.primary ? "primary" : "outline", className: "flex-none" })}
                      >
                        <Icon name={next.icon} /> {next.label}
                      </Link>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
