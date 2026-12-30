import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { formatDay } from "@/lib/server/money";
import { ROLE_INFO, STAFF_ROLES } from "@/lib/console-roles";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Labelled, Notice, PageTitle, SectionTitle, field, rowButton } from "../ui";
import { addStaff, removeStaff, saveStaffRoles } from "./actions";

type Member = { id: string; full_name: string | null; email: string | null; staff_roles: string[] | null; created_at: string };

function RolePicks({ picked, idPrefix }: { picked: string[]; idPrefix: string }) {
  return (
    <div className="grid gap-1.5 sm:grid-cols-2">
      {STAFF_ROLES.map((r) => (
        <label key={r} htmlFor={`${idPrefix}-${r}`} className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-lg px-1 py-1.5">
          <input
            id={`${idPrefix}-${r}`}
            type="checkbox"
            name="roles"
            value={r}
            defaultChecked={picked.includes(r)}
            className="mt-0.5 h-[18px] w-[18px] flex-none accent-current"
          />
          <span>
            <span className="block text-[13px] font-extrabold">{ROLE_INFO[r].label}</span>
            <span className="block text-xs leading-relaxed text-muted-foreground">{ROLE_INFO[r].about}</span>
          </span>
        </label>
      ))}
    </div>
  );
}

/** Team: who can open the console, and what each person may do there. Owners only. */
export default async function TeamPage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const { msg } = await searchParams;
  const ctx = await requireAdmin("setup");
  if (!ctx) redirect("/home");

  const { data } = await ctx.admin
    .from("profiles")
    .select("id, full_name, email, staff_roles, created_at")
    .eq("role", "admin")
    .order("created_at");
  const team = (data ?? []) as Member[];

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle sub="Who can open the console, and what each person may do there. Everyone signs in with an authenticator app code, and every change here goes into the audit log.">
        Team
      </PageTitle>

      <SectionTitle first>On the Team</SectionTitle>
      <div className="flex flex-col gap-3">
        {team.map((m) => {
          const roles = m.staff_roles ?? [];
          const me = m.id === ctx.adminId;
          const name = m.full_name || m.email || "Team member";
          return (
            <Card key={m.id} className="p-[15px]">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[15px] font-extrabold">{name}</p>
                {me ? <Badge variant="info">You</Badge> : null}
                {roles.map((r) => (
                  <Badge key={r} variant={r === "owner" ? "success" : "neutral"}>
                    {ROLE_INFO[r as keyof typeof ROLE_INFO]?.label ?? r}
                  </Badge>
                ))}
              </div>
              <p className="mt-0.5 text-[13px] text-muted-foreground">
                {m.email}
                {m.email ? " · " : ""}account since {formatDay(m.created_at)}
              </p>
              <form action={saveStaffRoles} className="mt-3 border-t border-border pt-3">
                <input type="hidden" name="id" value={m.id} />
                <input type="hidden" name="name" value={name} />
                {roles.map((r) => (
                  <input key={r} type="hidden" name="before" value={r} />
                ))}
                <RolePicks picked={roles} idPrefix={m.id} />
                <div className="mt-3 flex flex-wrap gap-[9px]">
                  <Button
                    size="sm"
                    type="submit"
                    className={rowButton}
                    confirm={{ level: 2, title: "Save Roles?", body: `${name} can use only what these roles allow, from their next page.`, sureBody: "Check the roles once more before saving.", confirmLabel: "Save Roles" }}
                  >
                    Save Roles
                  </Button>
                  {!me ? (
                    <Button
                      size="sm"
                      variant="outline"
                      type="submit"
                      formAction={removeStaff}
                      className={rowButton}
                      confirm={{
                        level: 2,
                        tone: "danger",
                        title: "Remove From Team?",
                        body: `${name} can no longer open the console. Their account becomes a customer account again.`,
                        sureBody: "They lose console access straight away.",
                        confirmLabel: "Remove",
                      }}
                    >
                      Remove From Team
                    </Button>
                  ) : null}
                </div>
              </form>
            </Card>
          );
        })}
      </div>

      <SectionTitle>Add Someone</SectionTitle>
      <Card className="p-[15px]">
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          They first sign up in the app with their own email as a customer. A provider account cannot join the team. Give each
          person only the roles their work needs.
        </p>
        <form action={addStaff} className="mt-3 flex flex-col gap-3">
          <Labelled label="Their email address">
            <input name="email" type="email" required maxLength={200} placeholder="name@example.com" className={`${field} w-full sm:max-w-md`} />
          </Labelled>
          <RolePicks picked={[]} idPrefix="new" />
          <div>
            <Button
              size="sm"
              type="submit"
              className={rowButton}
              confirm={{ level: 2, title: "Add to the Team?", body: "They can open the console with these roles once they set up an authenticator app.", sureBody: "Only add people you trust with customers' details.", confirmLabel: "Add to Team" }}
            >
              Add to Team
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
