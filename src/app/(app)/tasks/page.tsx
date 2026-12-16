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
import { TASK_BADGE, type TaskStatus } from "@/lib/tasks";
import { cn } from "@/lib/utils";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill, formatDate } from "@/i18n/format";
import { taskStateLabel } from "./labels";

type Row = {
  id: string;
  title: string;
  status: TaskStatus;
  area_name: string;
  budget: number | null;
  budget_unit: "job" | "hour";
  created_at: string;
  category: { name: string } | null;
  offers: { status: string }[];
};

export default async function MyTasksPage() {
  const profile = await getCurrentProfile();
  if (profile?.active_context === "seller") redirect("/tasks/near");
  const user = await getAuthUser();
  const t = await getDictionary();
  const w = t.tasks;
  const locale = await getLocale();

  const admin = createAdminClient();
  const { data } = await admin
    .from("tasks")
    .select("id, title, status, area_name, budget, budget_unit, created_at, category:categories(name), offers:task_offers!task_offers_task_id_fkey(status)")
    .eq("buyer_id", user?.id ?? "")
    .order("created_at", { ascending: false })
    .limit(50);
  const tasks = (data ?? []) as unknown as Row[];

  return (
    <div className="pb-24">
      <AppHeader title={w.myTitle} subtitle={w.mySub} backHref="/home" backLabel={t.common.back} />
      <div className="px-5 pt-3 lg:max-w-[720px]">
        <Link href="/tasks/new" className={cn(buttonVariants({ block: true }), "mb-4")}>
          <Icon name="add" /> {w.post}
        </Link>

        {tasks.length === 0 ? (
          <EmptyState icon="briefcase" title={w.emptyTitle} description={w.emptyBody} />
        ) : (
          <ul className="flex flex-col gap-[11px]">
            {tasks.map((task) => {
              const live = (task.offers ?? []).filter((o) => o.status === "active" || o.status === "accepted").length;
              const budget = task.budget
                ? fill(task.budget_unit === "hour" ? w.budgetHour : w.budgetJob, { amount: formatLKR(task.budget) })
                : w.noBudget;
              return (
                <li key={task.id}>
                  <Link
                    href={`/tasks/${task.id}`}
                    className="block rounded-xl border border-border bg-surface p-3.5 tap active:scale-[.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <Badge variant={TASK_BADGE[task.status]}>{taskStateLabel(task.status, w)}</Badge>
                      <span className="text-[11px] font-semibold text-muted-foreground">
                        {fill(w.postedAgo, { date: formatDate(task.created_at, locale) })}
                      </span>
                    </span>
                    <span className="mt-2.5 block text-base font-extrabold leading-snug tracking-tight [overflow-wrap:anywhere]">
                      {task.title}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {[task.category?.name, task.area_name, budget].filter(Boolean).join(" · ")}
                    </span>
                    {task.status === "open" || task.status === "assigned" ? (
                      <span className="mt-2.5 flex items-center gap-1.5 text-[13px] font-extrabold">
                        <Icon name="chat" className="text-[1rem]" />
                        {live === 0 ? w.noOffers : live === 1 ? w.offerOne : fill(w.offersCount, { count: live })}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
