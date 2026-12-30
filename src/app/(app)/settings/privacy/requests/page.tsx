import { redirect } from "next/navigation";
import { AppHeader } from "@/components/nav/app-header";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/server";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill, formatDate } from "@/i18n/format";
import { PrivacyRequestForm } from "./request-form";

type Row = {
  id: string;
  kind: "copy" | "correct" | "erase" | "object" | "withdraw" | "other";
  details: string;
  status: "open" | "done" | "refused";
  due_at: string;
  reply: string | null;
  created_at: string;
};

const BADGE = { open: "warning", done: "success", refused: "neutral" } as const;

export default async function PrivacyRequestsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/welcome");
  const [t, locale, { data }] = await Promise.all([
    getDictionary(),
    getLocale(),
    supabase
      .from("privacy_requests")
      .select("id, kind, details, status, due_at, reply, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
  ]);
  const w = t.privacyRequests;
  const rows = (data ?? []) as Row[];
  const day = (iso: string) => formatDate(iso, locale, { day: "numeric", month: "short", year: "numeric" });
  return (
    <div className="pb-24">
      <AppHeader title={w.title} subtitle={w.sub} backHref="/settings/privacy" backLabel={t.account.privacy.title} />
      <div className="px-5 pt-4">
        <h2 className="text-[23px]">{w.makeTitle}</h2>
        <div className="mt-3">
          <PrivacyRequestForm />
        </div>

        <h2 className="mt-8 text-[23px]">{w.yoursTitle}</h2>
        {rows.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">{w.none}</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-3">
            {rows.map((r) => (
              <li key={r.id} className="rounded-xl border border-border bg-surface p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="min-w-0 font-extrabold">{w.kinds[r.kind].title}</p>
                  <Badge variant={BADGE[r.status]}>{w.status[r.status]}</Badge>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">{fill(w.made, { date: day(r.created_at) })}</p>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed [overflow-wrap:anywhere]">{r.details}</p>
                {r.status === "open" ? (
                  <p className="mt-2 text-xs text-muted-foreground">{fill(w.due, { date: day(r.due_at) })}</p>
                ) : null}
                {r.reply ? (
                  <div className="mt-3 rounded-lg bg-surface-muted px-3.5 py-3">
                    <p className="text-xs font-extrabold">{w.replyLabel}</p>
                    <p className="mt-1 whitespace-pre-line text-sm leading-relaxed [overflow-wrap:anywhere]">{r.reply}</p>
                    {r.status === "refused" ? <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{w.appeal}</p> : null}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
