/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireAdmin, isUuid } from "@/lib/server/guards";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { StateNote } from "@/components/ui/state-artwork";
import { formatLKR } from "@/lib/pricing";
import { formatDay } from "@/lib/server/money";
import { offerTotal, taskPhotoUrl, type TaskStatus } from "@/lib/tasks";
import { ReasonPicker } from "@/app/admin/reason-picker";
import { OFFER_REMOVE, QUESTION_HIDE, TASK_CHANGES, TASK_CLOSE, TASK_REMOVE } from "@/app/admin/reasons";
import { ActionPanel, CardHeading, Notice, PageTitle, RowItem, SectionTitle, rowButton } from "../../ui";
import { approveTask, closeTaskByConsole, hideQuestion, removeOffer, removeTask, sendTaskBack } from "../actions";
import { TASK_STATES } from "../state";

type Task = {
  id: string;
  buyer_id: string;
  title: string;
  details: string;
  status: TaskStatus;
  area_name: string;
  district: string | null;
  when_type: string;
  when_date: string | null;
  time_of_day: string;
  budget: number | null;
  budget_unit: string;
  review_note: string | null;
  reviewed_at: string | null;
  submitted_at: string | null;
  opened_at: string | null;
  expires_at: string | null;
  closed_at: string | null;
  booking_id: string | null;
  created_at: string;
  category: { name: string } | null;
  buyer: { full_name: string | null; avatar_url: string | null } | null;
  photos: { path: string; sort_order: number }[];
};

type Offer = {
  id: string;
  status: string;
  price_unit: string;
  amount: number;
  hours: number | null;
  message: string;
  start_at: string;
  low_price: boolean;
  removed_reason: string | null;
  created_at: string;
  service: { id: string; title: string } | null;
  seller: { user_id: string; nic_verified: boolean; profile: { full_name: string | null; avatar_url: string | null } | null } | null;
};

type Question = {
  id: string;
  question: string;
  answer: string | null;
  hidden_at: string | null;
  created_at: string;
  seller: { user_id: string; profile: { full_name: string | null } | null } | null;
};

const ACTION: Record<string, string> = {
  approved_task: "Approved",
  sent_task_back: "Sent back for changes",
  closed_task: "Closed",
  removed_task: "Removed",
  removed_offer: "Removed an offer",
  hid_question: "Hid a question",
};

const OFFER_BADGE: Record<string, { label: string; variant: "success" | "neutral" | "warning" | "danger" | "brand" }> = {
  active: { label: "Active", variant: "brand" },
  accepted: { label: "Accepted", variant: "success" },
  withdrawn: { label: "Withdrawn", variant: "neutral" },
  declined: { label: "Closed", variant: "neutral" },
  removed: { label: "Removed", variant: "danger" },
};

function whenText(t: Task): string {
  const part = t.time_of_day === "any" ? "" : `, ${t.time_of_day}`;
  if (t.when_type === "flexible" || !t.when_date) return `Flexible${part}`;
  return `${t.when_type === "on" ? "On" : "Before"} ${formatDay(`${t.when_date}T12:00:00+05:30`)}${part}`;
}

/**
 * One task in the console: what the buyer wrote, its photos, questions and
 * offers, and every way to manage it, each with a confirmation and a reason.
 */
export default async function AdminTaskPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ msg?: string }>;
}) {
  const [{ id }, { msg }] = await Promise.all([params, searchParams]);
  const ctx = await requireAdmin("tasks");
  if (!ctx) redirect("/home");
  if (!isUuid(id)) notFound();

  const [{ data }, { data: offerData }, { data: qData }, { data: logData }] = await Promise.all([
    ctx.admin
      .from("tasks")
      .select(
        "id, buyer_id, title, details, status, area_name, district, when_type, when_date, time_of_day, budget, budget_unit, review_note, reviewed_at, submitted_at, opened_at, expires_at, closed_at, booking_id, created_at, category:categories(name), buyer:profiles!tasks_buyer_id_fkey(full_name, avatar_url), photos:task_photos(path, sort_order)",
      )
      .eq("id", id)
      .maybeSingle(),
    ctx.admin
      .from("task_offers")
      .select(
        "id, status, price_unit, amount, hours, message, start_at, low_price, removed_reason, created_at, service:services(id, title), seller:seller_profiles(user_id, nic_verified, profile:profiles(full_name, avatar_url))",
      )
      .eq("task_id", id)
      .order("created_at", { ascending: false }),
    ctx.admin
      .from("task_questions")
      .select("id, question, answer, hidden_at, created_at, seller:seller_profiles(user_id, profile:profiles(full_name))")
      .eq("task_id", id)
      .order("created_at"),
    ctx.admin
      .from("audit_logs")
      .select("id, action, admin_id, note, created_at")
      .eq("entity_type", "task")
      .eq("entity_id", id)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);
  const task = data as unknown as Task | null;
  if (!task) notFound();
  const offers = (offerData ?? []) as unknown as Offer[];
  const questions = (qData ?? []) as unknown as Question[];
  const log = (logData ?? []) as { id: string; action: string; admin_id: string | null; note: string | null; created_at: string }[];
  const adminIds = [...new Set(log.map((l) => l.admin_id).filter((v): v is string => Boolean(v)))];
  const { data: names } = adminIds.length ? await ctx.admin.from("profiles").select("id, full_name").in("id", adminIds) : { data: [] };
  const nameOf = new Map(((names ?? []) as { id: string; full_name: string | null }[]).map((p) => [p.id, p.full_name ?? "Admin"]));

  const state = TASK_STATES[task.status];
  const here = `/admin/tasks/${task.id}`;
  const photos = [...task.photos].sort((a, b) => a.sort_order - b.sort_order);
  const waiting = task.status === "review" || task.status === "changes";
  const live = waiting || task.status === "open";
  const keep = (
    <>
      <input type="hidden" name="id" value={task.id} />
      <input type="hidden" name="return_to" value={here} />
    </>
  );

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle back={{ href: waiting ? "/admin/tasks" : "/admin/tasks?view=all", label: "Tasks" }} sub={`Posted ${formatDay(task.created_at)}`}>
        {task.title}
      </PageTitle>

      <Card className="p-[15px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={state.variant}>{state.label}</Badge>
          {offers.some((o) => o.low_price && o.status === "active") ? <Badge variant="warning">Low Price Offer</Badge> : null}
        </div>

        {task.review_note && (task.status === "changes" || task.status === "removed" || task.status === "closed") ? (
          <p
            className={`mt-3 flex items-start gap-2 rounded-lg px-3 py-2.5 text-[13px] leading-relaxed ${task.status === "removed" ? "bg-danger-bg text-danger" : "bg-warning-bg text-warning"}`}
          >
            <Icon name={task.status === "removed" ? "delete" : "edit_note"} className="mt-px flex-none text-[16px]" />
            <span className="min-w-0 break-words">
              <b>Note to the buyer{task.reviewed_at ? ` (${formatDay(task.reviewed_at)})` : ""}:</b> {task.review_note}
            </span>
          </p>
        ) : null}

        <div className="mt-3 border-t border-border">
          <RowItem
            icon="person"
            image={task.buyer?.avatar_url}
            title={task.buyer?.full_name ?? "Buyer"}
            meta="Buyer. Open their page"
            href={`/admin/users/${task.buyer_id}`}
          />
          {task.booking_id ? (
            <RowItem icon="calendar_month" title="The Booking" meta="Made from the accepted offer" href={`/admin/bookings/${task.booking_id}`} />
          ) : null}
        </div>

        <dl className="mt-3 grid grid-cols-[88px_1fr] gap-x-3 gap-y-2 text-[13px] sm:grid-cols-[140px_1fr] sm:gap-x-4">
          <dt className="font-bold text-muted-foreground">Category</dt>
          <dd className="break-words">{task.category?.name ?? "Unknown"}</dd>
          <dt className="font-bold text-muted-foreground">Area</dt>
          <dd className="break-words">{[task.area_name, task.district].filter(Boolean).join(", ")}</dd>
          <dt className="font-bold text-muted-foreground">When</dt>
          <dd>{whenText(task)}</dd>
          <dt className="font-bold text-muted-foreground">Budget</dt>
          <dd>{task.budget ? `${formatLKR(Number(task.budget))}${task.budget_unit === "hour" ? " an hour" : " for the job"}` : "None given"}</dd>
          {task.submitted_at ? (
            <>
              <dt className="font-bold text-muted-foreground">Sent</dt>
              <dd>{formatDay(task.submitted_at)}</dd>
            </>
          ) : null}
          {task.expires_at ? (
            <>
              <dt className="font-bold text-muted-foreground">Open Until</dt>
              <dd>{formatDay(task.expires_at)}</dd>
            </>
          ) : null}
          <dt className="font-bold text-muted-foreground">Details</dt>
          <dd className="whitespace-pre-line break-words">{task.details}</dd>
        </dl>

        {photos.length ? (
          <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
            {photos.map((p, i) => (
              <li key={p.path}>
                <a
                  href={taskPhotoUrl(p.path)}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="block aspect-square overflow-hidden rounded-lg border border-border bg-surface-muted"
                >
                  <img src={taskPhotoUrl(p.path)} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <StateNote artwork="photos" size={44}>
            <p>No photos.</p>
          </StateNote>
        )}
      </Card>

      {live ? (
        <>
          <SectionTitle>Manage This Task</SectionTitle>
          <div className="flex flex-col gap-[9px]">
            {waiting ? (
              <form action={approveTask}>
                {keep}
                <Button
                  size="sm"
                  type="submit"
                  className={rowButton}
                  confirm={{
                    title: "Approve and Publish This Task?",
                    body: "Providers nearby with a live ad in this category can see it and send offers for 3 days. Up to 30 of them are told.",
                    confirmLabel: "Approve and Publish",
                  }}
                >
                  <Icon name="verified" filled /> Approve and Publish
                </Button>
              </form>
            ) : null}

            {task.status === "review" ? (
              <ActionPanel icon="edit_note" label="Ask for Changes" hint="Send it back to the buyer with a note">
                <form action={sendTaskBack} className="flex flex-col gap-[9px]">
                  {keep}
                  <ReasonPicker reasons={TASK_CHANGES} required minLength={5} label="What should the buyer change?" placeholder="Or type what the buyer should change" />
                  <Button
                    size="sm"
                    variant="secondary"
                    type="submit"
                    className={rowButton}
                    confirm={{
                      title: "Send This Task Back?",
                      body: "The buyer sees your note and can change the task. It comes back here when they send it again.",
                      confirmLabel: "Send Back",
                    }}
                  >
                    <Icon name="undo" /> Send Back
                  </Button>
                </form>
              </ActionPanel>
            ) : null}

            <ActionPanel icon="close" label="Close Task" hint="Stop offers, for example at the buyer's request">
              <form action={closeTaskByConsole} className="flex flex-col gap-[9px]">
                {keep}
                <ReasonPicker reasons={TASK_CLOSE} required minLength={5} label="Why the task is closed" placeholder="Or type the reason for the log" />
                <Button
                  size="sm"
                  variant="secondary"
                  type="submit"
                  className={rowButton}
                  confirm={{
                    level: 2,
                    title: "Close This Task?",
                    body: "Providers can no longer send offers, and offers already sent are closed.",
                    sureBody: "Providers who offered are told. The buyer can post a new task.",
                    confirmLabel: "Close Task",
                  }}
                >
                  <Icon name="close" /> Close Task
                </Button>
              </form>
            </ActionPanel>

            <ActionPanel icon="delete" tone="danger" label="Remove Task" hint="Take it off Sewa for breaking the rules">
              <form action={removeTask} className="flex flex-col gap-[9px]">
                {keep}
                <ReasonPicker reasons={TASK_REMOVE} required minLength={5} label="Why the task is removed" placeholder="Or type the reason shown to the buyer" />
                <Button
                  size="sm"
                  variant="destructive"
                  type="submit"
                  className={rowButton}
                  confirm={{
                    level: 3,
                    word: "REMOVE",
                    tone: "danger",
                    title: "Remove This Task?",
                    body: "It is taken off Sewa and the buyer sees your reason. Offers on it are closed.",
                    sureBody: "This cannot be undone. The buyer would need to post a new task.",
                    confirmLabel: "Remove Task",
                  }}
                >
                  <Icon name="delete" /> Remove Task
                </Button>
              </form>
            </ActionPanel>
          </div>
        </>
      ) : null}

      <SectionTitle>Offers ({offers.length})</SectionTitle>
      <Card className="px-[15px]">
        {offers.length === 0 ? (
          <p className="py-4 text-[13px] text-muted-foreground">No offers.</p>
        ) : (
          <ul>
            {offers.map((o) => {
              const b = OFFER_BADGE[o.status] ?? OFFER_BADGE.declined;
              return (
                <li key={o.id} className="border-b border-border py-3 last:border-b-0">
                  <RowItem
                    icon="storefront"
                    image={o.seller?.profile?.avatar_url}
                    title={o.seller?.profile?.full_name ?? "Provider"}
                    meta={`${o.service?.title ?? "Ad"} · ${formatDay(o.created_at)}`}
                    href={o.seller ? `/admin/users/${o.seller.user_id}` : undefined}
                  />
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <Badge variant={b.variant}>{b.label}</Badge>
                    {o.low_price ? <Badge variant="warning">Below Price Guide</Badge> : null}
                    {!o.seller?.nic_verified ? <Badge variant="warning">NIC Not Verified</Badge> : null}
                  </div>
                  <p className="mt-2 text-[13px] font-extrabold">
                    {o.price_unit === "hour"
                      ? `${formatLKR(Number(o.amount))} an hour, ${Number(o.hours)} h (${formatLKR(offerTotal(o))})`
                      : `${formatLKR(Number(o.amount))} for the job`}
                    <span className="font-semibold text-muted-foreground"> · starts {formatDay(o.start_at)}</span>
                  </p>
                  <p className="mt-1 whitespace-pre-line break-words text-[13px]">{o.message}</p>
                  {o.removed_reason ? <p className="mt-1 text-xs text-danger">Removed: {o.removed_reason}</p> : null}
                  {o.status === "active" ? (
                    <div className="mt-2">
                      <ActionPanel icon="delete" tone="danger" label="Remove Offer" hint="The provider is told why">
                        <form action={removeOffer} className="flex flex-col gap-[9px]">
                          <input type="hidden" name="offer_id" value={o.id} />
                          <input type="hidden" name="return_to" value={here} />
                          <ReasonPicker reasons={OFFER_REMOVE} required minLength={5} label="Why the offer is removed" placeholder="Or type the reason shown to the provider" />
                          <Button
                            size="sm"
                            variant="destructive"
                            type="submit"
                            className={rowButton}
                            confirm={{
                              level: 2,
                              tone: "danger",
                              title: "Remove This Offer?",
                              body: "The buyer no longer sees it, and the provider sees your reason.",
                              confirmLabel: "Remove Offer",
                            }}
                          >
                            <Icon name="delete" /> Remove Offer
                          </Button>
                        </form>
                      </ActionPanel>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <SectionTitle>Questions ({questions.length})</SectionTitle>
      <Card className="px-[15px]">
        {questions.length === 0 ? (
          <p className="py-4 text-[13px] text-muted-foreground">No questions.</p>
        ) : (
          <ul>
            {questions.map((q) => (
              <li key={q.id} className="border-b border-border py-3 text-[13px] last:border-b-0">
                <p className="text-xs font-bold text-muted-foreground">
                  {q.seller?.profile?.full_name ?? "Provider"} · {formatDay(q.created_at)}
                  {q.hidden_at ? <span className="ml-1.5 text-danger">Hidden</span> : null}
                </p>
                <p className="mt-1 break-words font-semibold">{q.question}</p>
                {q.answer ? <p className="mt-1 break-words text-muted-foreground">Answer: {q.answer}</p> : null}
                {!q.hidden_at ? (
                  <div className="mt-2">
                    <ActionPanel icon="visibility_off" label="Hide Question" hint="Hides the question and its answer">
                      <form action={hideQuestion} className="flex flex-col gap-[9px]">
                        <input type="hidden" name="question_id" value={q.id} />
                        <input type="hidden" name="return_to" value={here} />
                        <ReasonPicker reasons={QUESTION_HIDE} required minLength={5} label="Why it is hidden" placeholder="Or type the reason for the log" />
                        <Button
                          size="sm"
                          variant="secondary"
                          type="submit"
                          className={rowButton}
                          confirm={{ title: "Hide This Question?", body: "Nobody sees it on the task any more.", confirmLabel: "Hide Question" }}
                        >
                          <Icon name="visibility_off" /> Hide Question
                        </Button>
                      </form>
                    </ActionPanel>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <SectionTitle>Console Log</SectionTitle>
      <Card className="px-[15px]">
        <CardHeading sub="What the console has done with this task">History</CardHeading>
        {log.length === 0 ? (
          <p className="pb-4 text-[13px] text-muted-foreground">Nothing yet.</p>
        ) : (
          <ul>
            {log.map((l) => (
              <li key={l.id} className="border-b border-border py-2.5 text-[13px] last:border-b-0">
                <p className="font-extrabold">{ACTION[l.action] ?? l.action.replace(/_/g, " ")}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {formatDay(l.created_at)} · {(l.admin_id && nameOf.get(l.admin_id)) || "Sewa"}
                </p>
                {l.note ? <p className="mt-1 break-words text-xs">{l.note}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <p className="mt-4 text-xs text-muted-foreground">
        <Link href="/admin/tasks?view=all" className="font-extrabold underline-offset-2 hover:underline">
          Back to All Tasks
        </Link>
      </p>
    </div>
  );
}
