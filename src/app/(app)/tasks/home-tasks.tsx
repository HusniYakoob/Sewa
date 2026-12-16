import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { createAdminClient } from "@/lib/supabase/admin";
import { TASK_BADGE, type TaskStatus } from "@/lib/tasks";
import type { Dictionary } from "@/i18n/dictionaries";
import { fill } from "@/i18n/format";
import { taskStateLabel } from "./labels";

type Row = {
  id: string;
  title: string;
  status: TaskStatus;
  area_name: string;
  offers: { status: string }[];
};

/**
 * Post a Task on the buyer's Home. With tasks on the go: the latest two,
 * each with its state and offers, and a link to manage them all. Without:
 * a short card that says what it is in three steps, with one button.
 */
export async function HomeTasks({ userId, t }: { userId: string; t: Dictionary }) {
  const w = t.tasks;
  const admin = createAdminClient();
  const { data, count } = await admin
    .from("tasks")
    .select("id, title, status, area_name, offers:task_offers!task_offers_task_id_fkey(status)", { count: "exact" })
    .eq("buyer_id", userId)
    .in("status", ["review", "changes", "open", "assigned"])
    .order("created_at", { ascending: false })
    .limit(2);
  const tasks = (data ?? []) as unknown as Row[];

  if (tasks.length === 0) {
    const steps = [w.homeStep1, w.homeStep2, w.homeStep3];
    return (
      <section aria-labelledby="home-tasks" className="mt-[22px] rounded-xl border border-border bg-surface p-4 lg:mt-10 lg:p-6">
        <h2 id="home-tasks" className="text-[20px] lg:text-[24px]">
          {w.homeTitle}
        </h2>
        <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground lg:max-w-[560px] lg:text-sm">{w.homeBody}</p>
        <ol className="mt-3.5 grid grid-cols-3 gap-2">
          {steps.map((s, i) => (
            <li key={s} className="flex flex-col gap-1.5 rounded-lg bg-surface-muted p-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand text-[12px] font-extrabold text-brand-foreground">
                {i + 1}
              </span>
              <span className="text-[12px] font-extrabold leading-snug">{s}</span>
            </li>
          ))}
        </ol>
        <div className="mt-3.5 flex flex-col gap-2 sm:flex-row">
          <Link href="/tasks/new" className={buttonVariants({ block: true, className: "sm:w-auto" })}>
            <Icon name="add" /> {w.post}
          </Link>
          <Link href="/tasks" className={buttonVariants({ variant: "outline", block: true, className: "sm:w-auto" })}>
            {w.myTitle}
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="home-tasks" className="mt-[22px] lg:mt-10">
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <h2 id="home-tasks" className="text-[20px] lg:text-[24px]">
          {w.homeYours}
        </h2>
        <Link href="/tasks" className="inline-flex min-h-10 items-center gap-0.5 text-[13px] font-extrabold hover:underline">
          {(count ?? 0) > tasks.length ? `${w.seeAll} (${count})` : w.myTitle}
          <Icon name="chevron_right" className="text-[16px]" />
        </Link>
      </div>
      <ul className="flex flex-col gap-2 lg:grid lg:grid-cols-2 lg:gap-3">
        {tasks.map((task) => {
          const live = (task.offers ?? []).filter((o) => o.status === "active" || o.status === "accepted").length;
          return (
            <li key={task.id}>
              <Link
                href={`/tasks/${task.id}`}
                className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3 hover:border-border-strong"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <Badge variant={TASK_BADGE[task.status]}>{taskStateLabel(task.status, w)}</Badge>
                    {task.status === "open" ? (
                      <span className="text-[12px] font-extrabold">
                        {live === 0 ? w.noOffers : live === 1 ? w.offerOne : fill(w.offersCount, { count: live })}
                      </span>
                    ) : null}
                  </span>
                  <span className="font-title mt-1.5 block truncate text-[15px]">{task.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{task.area_name}</span>
                </span>
                <Icon name="chevron_right" className="flex-none text-lg text-muted-foreground" />
              </Link>
            </li>
          );
        })}
        <li className="lg:col-span-2">
          <Link href="/tasks/new" className={buttonVariants({ variant: "outline", block: true })}>
            <Icon name="add" /> {w.post}
          </Link>
        </li>
      </ul>
    </section>
  );
}
