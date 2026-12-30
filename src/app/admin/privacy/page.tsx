import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { formatDay } from "@/lib/server/money";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { Labelled, Notice, PageTitle, SectionTitle, Table, field, rowButton, td, th } from "../ui";
import { nowMs } from "../bookings/shared";
import { answerPrivacyRequest, logIncident, updateIncident } from "./actions";

type Request = {
  id: string;
  user_id: string | null;
  kind: "copy" | "correct" | "erase" | "object" | "withdraw" | "other";
  details: string;
  status: "open" | "done" | "refused";
  due_at: string;
  reply: string | null;
  created_at: string;
  resolved_at: string | null;
  person: { full_name: string | null; email: string | null } | null;
};
type Incident = {
  id: string;
  title: string;
  what_happened: string;
  data_kinds: string | null;
  people_affected: number | null;
  serious: boolean | null;
  found_at: string;
  authority_told_at: string | null;
  people_told_at: string | null;
  status: "open" | "closed";
  notes: string | null;
  closed_at: string | null;
};
type Run = { ran_at: string; counts: Record<string, number> };

const KIND: Record<Request["kind"], string> = {
  copy: "Copy of Their Data",
  correct: "Correct Their Data",
  erase: "Erase Some Data",
  object: "Stop a Use",
  withdraw: "Withdraw Consent",
  other: "Something Else",
};
const COUNT_NAMES: Record<string, string> = {
  devices: "Old devices",
  attempt_counters: "Attempt counters",
  pin_places: "PIN places",
  unsent_messages: "Unsent messages",
  help_chats: "Help chats",
};

/** Colombo time for a datetime-local box. */
function local(iso: string | null): string {
  if (!iso) return "";
  return new Date(new Date(iso).getTime() + 5.5 * 3600000).toISOString().slice(0, 16);
}
function dayTime(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Colombo",
  });
}

/** Privacy: requests with due dates, the breach plan and log, and what the nightly cleanup erased. */
export default async function AdminPrivacyPage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const { msg } = await searchParams;
  const ctx = await requireAdmin("privacy");
  if (!ctx) redirect("/home");

  const select = "id, user_id, kind, details, status, due_at, reply, created_at, resolved_at, person:profiles!privacy_requests_user_id_fkey(full_name, email)";
  const [{ data: openData }, { data: doneData }, { data: incData }, { data: runData }] = await Promise.all([
    ctx.admin.from("privacy_requests").select(select).eq("status", "open").order("due_at"),
    ctx.admin.from("privacy_requests").select(select).neq("status", "open").order("resolved_at", { ascending: false }).limit(30),
    ctx.admin.from("data_incidents").select("*").order("found_at", { ascending: false }).limit(20),
    ctx.admin.from("retention_runs").select("ran_at, counts").order("ran_at", { ascending: false }).limit(7),
  ]);
  const open = (openData ?? []) as unknown as Request[];
  const done = (doneData ?? []) as unknown as Request[];
  const incidents = (incData ?? []) as Incident[];
  const runs = (runData ?? []) as Run[];
  const now = nowMs();

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle sub="People's requests about their data, the breach plan, and what the nightly cleanup erased. The due date is Sewa's own target of 21 days; the lawyer should confirm the legal time.">
        Privacy
      </PageTitle>

      <SectionTitle first>Requests Waiting</SectionTitle>
      {open.length === 0 ? (
        <EmptyState icon="task_alt" title="No requests waiting" />
      ) : (
        <div className="flex flex-col gap-3">
          {open.map((r) => {
            const daysLeft = Math.ceil((new Date(r.due_at).getTime() - now) / 86400000);
            return (
              <Card key={r.id} className="p-[15px]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="info">{KIND[r.kind]}</Badge>
                      <Badge variant={daysLeft < 0 ? "danger" : daysLeft <= 5 ? "warning" : "neutral"}>
                        {daysLeft < 0 ? `${-daysLeft} days late` : daysLeft === 0 ? "Due today" : `Due in ${daysLeft} days`}
                      </Badge>
                    </div>
                    <p className="mt-1.5 font-extrabold">
                      {r.user_id ? (
                        <Link href={`/admin/users/${r.user_id}`} className="underline underline-offset-2">
                          {r.person?.full_name || "Customer"}
                        </Link>
                      ) : (
                        "Deleted account"
                      )}
                      {r.person?.email ? <span className="font-semibold text-muted-foreground"> · {r.person.email}</span> : null}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Made {formatDay(r.created_at)} · due {formatDay(r.due_at)}
                    </p>
                  </div>
                </div>
                <p className="mt-3 whitespace-pre-line rounded-lg bg-surface-muted px-3.5 py-3 text-sm leading-relaxed [overflow-wrap:anywhere]">
                  {r.details}
                </p>
                <form action={answerPrivacyRequest} className="mt-4 flex flex-wrap items-end gap-[9px] border-t border-border pt-4">
                  <input type="hidden" name="id" value={r.id} />
                  <Labelled label="Answer the person will read" className="sm:min-w-[320px] sm:flex-1">
                    <textarea
                      name="reply"
                      required
                      minLength={5}
                      maxLength={2000}
                      rows={2}
                      placeholder="What Sewa did, or why it is not possible"
                      className={`${field} w-full resize-y py-2.5`}
                    />
                  </Labelled>
                  <Button
                    size="sm"
                    type="submit"
                    name="status"
                    value="done"
                    className={rowButton}
                    confirm={{
                      level: 2,
                      title: "Mark as Done?",
                      body: "The person is told and can read your answer in the app.",
                      sureBody: "Do this only once the request has really been carried out.",
                      confirmLabel: "Mark Done",
                    }}
                  >
                    Done
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    type="submit"
                    name="status"
                    value="refused"
                    className={rowButton}
                    confirm={{
                      level: 2,
                      tone: "danger",
                      title: "Say It Is Not Possible?",
                      body: "The person reads your reason and is told they may appeal to the Data Protection Authority.",
                      sureBody: "Give a clear legal or practical reason in the answer.",
                      confirmLabel: "Not Possible",
                    }}
                  >
                    Not Possible
                  </Button>
                </form>
              </Card>
            );
          })}
        </div>
      )}

      {done.length ? (
        <>
          <SectionTitle>Answered</SectionTitle>
          <Table>
            <thead>
              <tr>
                <th className={th}>Answered</th>
                <th className={th}>Person</th>
                <th className={th}>Request</th>
                <th className={th}>Outcome</th>
                <th className={th}>Answer</th>
              </tr>
            </thead>
            <tbody>
              {done.map((r) => (
                <tr key={r.id}>
                  <td className={`${td} whitespace-nowrap`}>{r.resolved_at ? formatDay(r.resolved_at) : ""}</td>
                  <td className={`${td} font-bold`}>{r.person?.full_name || "Deleted account"}</td>
                  <td className={td}>{KIND[r.kind]}</td>
                  <td className={td}>
                    <Badge variant={r.status === "done" ? "success" : "neutral"}>{r.status === "done" ? "Done" : "Not Possible"}</Badge>
                  </td>
                  <td className={`${td} text-muted-foreground`}>{r.reply}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </>
      ) : null}

      <SectionTitle>Breach Plan</SectionTitle>
      <Card className="p-[15px]">
        <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm leading-relaxed">
          <li>
            <b>Stop it.</b> Close the gap first: sign the affected accounts out, rotate the leaked key or turn the feature off
            under Switches.
          </li>
          <li>
            <b>Log it below at once</b>, with when it was found, what happened, which data and roughly how many people.
          </li>
          <li>
            <b>The owner decides</b> whether it is serious: whether it could harm the people affected. Record the decision.
          </li>
          <li>
            <b>If serious, tell the Data Protection Authority and the people affected</b> as fast as the law requires. The
            lawyer must confirm the deadline and the wording before launch.
          </li>
          <li>
            <b>Record when each was told</b>, what was done and what changes so it does not happen again. Close the incident
            only then.
          </li>
        </ol>
      </Card>

      <SectionTitle>Log a Possible Breach</SectionTitle>
      <Card className="p-[15px]">
        <form action={logIncident} className="grid gap-3 sm:grid-cols-2">
          <Labelled label="Title">
            <input name="title" required minLength={3} maxLength={140} placeholder="Short name for it" className={`${field} w-full`} />
          </Labelled>
          <Labelled label="Found (Colombo time)">
            <input name="found_at" type="datetime-local" required className={`${field} w-full`} />
          </Labelled>
          <Labelled label="What happened" className="sm:col-span-2">
            <textarea name="what" required minLength={5} maxLength={4000} rows={3} className={`${field} w-full resize-y py-2.5`} />
          </Labelled>
          <Labelled label="Which data (optional)">
            <input name="kinds" maxLength={500} placeholder="For example names and phone numbers" className={`${field} w-full`} />
          </Labelled>
          <Labelled label="People affected, roughly (optional)">
            <input name="people" inputMode="numeric" pattern="[0-9]*" className={`${field} w-full`} />
          </Labelled>
          <div className="sm:col-span-2">
            <Button
              size="sm"
              type="submit"
              className={rowButton}
              confirm={{ title: "Log This Incident?", body: "It goes in the breach log and the audit log.", confirmLabel: "Log It" }}
            >
              Log Incident
            </Button>
          </div>
        </form>
      </Card>

      <SectionTitle>Breach Log</SectionTitle>
      {incidents.length === 0 ? (
        <EmptyState icon="shield" title="No incidents logged" />
      ) : (
        <div className="flex flex-col gap-3">
          {incidents.map((i) => (
            <Card key={i.id} className="p-[15px]">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant={i.status === "open" ? "warning" : "neutral"}>{i.status === "open" ? "Open" : "Closed"}</Badge>
                {i.serious === true ? <Badge variant="danger">Serious</Badge> : i.serious === false ? <Badge variant="success">Not Serious</Badge> : null}
                <span className="text-xs text-muted-foreground">Found {dayTime(i.found_at)}</span>
              </div>
              <p className="mt-1.5 font-extrabold">{i.title}</p>
              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed">{i.what_happened}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {i.data_kinds ? `Data: ${i.data_kinds}` : "Data not recorded"}
                {i.people_affected === 0 ? " · nobody known affected" : i.people_affected != null ? ` · about ${i.people_affected} people` : ""}
              </p>
              {i.status === "open" ? (
                <form action={updateIncident} className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-3">
                  <input type="hidden" name="id" value={i.id} />
                  <Labelled label="Serious?">
                    <select name="serious" defaultValue={i.serious === true ? "yes" : i.serious === false ? "no" : ""} className={`${field} w-full`}>
                      <option value="">Not decided</option>
                      <option value="yes">Yes, serious</option>
                      <option value="no">No</option>
                    </select>
                  </Labelled>
                  <Labelled label="Authority told">
                    <input name="authority_told_at" type="datetime-local" defaultValue={local(i.authority_told_at)} className={`${field} w-full`} />
                  </Labelled>
                  <Labelled label="People told">
                    <input name="people_told_at" type="datetime-local" defaultValue={local(i.people_told_at)} className={`${field} w-full`} />
                  </Labelled>
                  <Labelled label="Notes" className="sm:col-span-3">
                    <textarea name="notes" maxLength={4000} rows={2} defaultValue={i.notes ?? ""} className={`${field} w-full resize-y py-2.5`} />
                  </Labelled>
                  <div className="flex flex-wrap gap-[9px] sm:col-span-3">
                    <Button size="sm" type="submit" className={rowButton}>
                      Save
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      type="submit"
                      name="close"
                      value="1"
                      className={rowButton}
                      confirm={{
                        level: 2,
                        title: "Close This Incident?",
                        body: "It can no longer be changed. The answers above are saved with it.",
                        sureBody: "Close it only once the decision is recorded and everyone who must be told has been told.",
                        confirmLabel: "Close It",
                      }}
                    >
                      Save and Close
                    </Button>
                  </div>
                </form>
              ) : (
                <p className="mt-2 text-xs text-muted-foreground">
                  {i.authority_told_at ? `Authority told ${dayTime(i.authority_told_at)}. ` : "Authority not told. "}
                  {i.people_told_at ? `People told ${dayTime(i.people_told_at)}. ` : "People not told. "}
                  {i.closed_at ? `Closed ${dayTime(i.closed_at)}.` : ""}
                  {i.notes ? ` ${i.notes}` : ""}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}

      <SectionTitle>Nightly Cleanup</SectionTitle>
      <p className="-mt-1 mb-3 max-w-2xl text-[13px] text-muted-foreground">
        Every night at 3 AM Sewa erases what the privacy policy says it does not keep: devices not seen for 90 days, attempt
        counters after 2 days, where a PIN was entered after a year, unsent messages after 90 days and solved help chats
        after a year. Bookings, payments and payouts are kept for accounting.
      </p>
      {runs.length === 0 ? (
        <EmptyState icon="history" title="Not run yet" />
      ) : (
        <Table>
          <thead>
            <tr>
              <th className={th}>Ran</th>
              {Object.keys(COUNT_NAMES).map((k) => (
                <th key={k} className={`${th} text-right`}>
                  {COUNT_NAMES[k]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {runs.map((r) => (
              <tr key={r.ran_at}>
                <td className={`${td} whitespace-nowrap`}>
                  <Icon name="check_circle" className="mr-1 align-[-2px] text-[14px] text-success" />
                  {dayTime(r.ran_at)}
                </td>
                {Object.keys(COUNT_NAMES).map((k) => (
                  <td key={k} className={`${td} text-right tabular-nums`}>
                    {Number(r.counts?.[k] ?? 0)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
