import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell, AuthHeader } from "@/app/(auth)/parts";
import { signOut } from "@/app/(auth)/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isUuid } from "@/lib/server/guards";
import { getDictionary } from "@/i18n/server";

export const metadata: Metadata = { robots: { index: false } };

/** The existing support address (Help and Support). */
const SUPPORT_EMAIL = "support@sewa.lk";

/**
 * Who is looking, from the verified sign-in token (still valid for a short
 * while after a ban ends the sessions). Signed-out visitors, such as someone
 * whose sign-in was refused, see the general words only.
 */
async function viewer(): Promise<{ signedIn: boolean; banned: boolean; reason: string | null }> {
  const none = { signedIn: false, banned: false, reason: null };
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    const sub = data?.claims?.sub;
    if (typeof sub !== "string" || !isUuid(sub)) return none;
    const { data: p } = await createAdminClient()
      .from("profiles")
      .select("banned_at, banned_reason, banned_reason_public")
      .eq("id", sub)
      .maybeSingle();
    const row = p as { banned_at: string | null; banned_reason: string | null; banned_reason_public: boolean } | null;
    const banned = Boolean(row?.banned_at);
    // The reason shows only when the admin marked it as fit to show.
    const reason = banned && row?.banned_reason_public && row.banned_reason?.trim() ? row.banned_reason.trim() : null;
    return { signedIn: true, banned, reason };
  } catch {
    return none;
  }
}

export default async function BannedPage() {
  const [t, who] = await Promise.all([getDictionary(), viewer()]);
  // Someone signed in whose account is not suspended has no reason to be here.
  if (who.signedIn && !who.banned) redirect("/home");
  const w = t.account.banned;

  return (
    <AuthShell>
      <AuthHeader title={w.title} subtitle={w.body} />
      <div className="flex flex-col gap-3 px-5 pt-5">
        {who.reason ? (
          <div className="rounded-xl border border-border bg-surface p-3.5">
            <p className="text-xs font-extrabold">{w.reason}</p>
            <p className="mt-1 whitespace-pre-line break-words text-sm text-muted-foreground">{who.reason}</p>
          </div>
        ) : null}
        <a href={`mailto:${SUPPORT_EMAIL}`} className={buttonVariants({ block: true })}>
          <Icon name="mail" />
          {w.contactSupport}
        </a>
        <form action={signOut}>
          <Button
            type="submit"
            variant="outline"
            block
            confirm={{ title: t.ask.signOut.title, body: t.ask.signOut.body, confirmLabel: t.ask.signOut.ok }}
          >
            <Icon name="logout" />
            {w.signOut}
          </Button>
        </form>
      </div>
    </AuthShell>
  );
}
