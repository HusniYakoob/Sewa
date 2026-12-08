import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { formatDay } from "@/lib/server/money";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { banUser, unbanUser } from "../actions";
import { ADMIN_HOME, Notice, PageTitle, TypedConfirm, field, rowButton } from "../ui";

type Row = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  role: string;
  created_at: string;
  banned_at: string | null;
  banned_reason: string | null;
  banned_reason_public: boolean | null;
};

type SellerRow = { user_id: string; suspended: boolean; suspended_reason: string | null };

/** Search words safe to put in a PostgREST filter (no commas, brackets or wildcards). */
function cleanQuery(q: string | undefined): string {
  return (q ?? "").replace(/[,()*%\\:"']/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string; q?: string }>;
}) {
  const { msg, q } = await searchParams;
  const ctx = await requireAdmin();
  if (!ctx) redirect("/home");

  const needle = cleanQuery(q);
  let query = ctx.admin
    .from("profiles")
    .select("id, full_name, email, phone, role, created_at, banned_at, banned_reason, banned_reason_public");
  if (needle) {
    const terms = [`full_name.ilike.*${needle}*`, `email.ilike.*${needle}*`, `phone.ilike.*${needle}*`];
    // 0771234567 is stored as +94771234567.
    const digits = needle.replace(/\s/g, "");
    if (/^0\d{9}$/.test(digits)) terms.push(`phone.ilike.*${digits.slice(1)}*`);
    query = query.or(terms.join(","));
  }
  const { data, error } = await query
    .order("banned_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(50);
  const users = (data ?? []) as Row[];

  const ids = users.map((u) => u.id);
  const { data: sellerData } = ids.length
    ? await ctx.admin.from("seller_profiles").select("user_id, suspended, suspended_reason").in("user_id", ids)
    : { data: [] };
  const sellers = new Map(((sellerData ?? []) as SellerRow[]).map((s) => [s.user_id, s]));

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle
        back={ADMIN_HOME}
        sub="Banned accounts cannot sign in, are signed out everywhere, and see a Suspended screen. A seller's ads are hidden too. Banned accounts are listed first."
      >
        Users
      </PageTitle>
      <form className="mb-5 flex gap-[9px]">
        <div className="relative flex-1">
          <Icon
            name="search"
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[17px] text-muted-foreground"
          />
          <input
            name="q"
            defaultValue={q}
            placeholder="Search name, email or phone"
            aria-label="Search name, email or phone"
            className={`${field} w-full pl-10`}
          />
        </div>
        <Button size="sm" variant="secondary" type="submit" className={rowButton}>Search</Button>
      </form>

      {error ? (
        <EmptyState icon="error" title="Users could not be loaded. Has migration 0017 been run?" />
      ) : users.length === 0 ? (
        <EmptyState icon="group" title="No users found" />
      ) : (
        <ul className="flex flex-col gap-3">
          {users.map((u) => {
            const seller = sellers.get(u.id);
            const isSelf = u.id === ctx.adminId;
            const canBan = u.role !== "admin" && !isSelf;
            return (
              <li key={u.id}>
                <Card className="p-[15px] text-[13px]">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-[11px]">
                      <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
                        <Icon name="person" className="text-[17px]" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-base font-extrabold">{u.full_name || "No name"}</p>
                        <p className="mt-0.5 break-all text-xs text-muted-foreground">
                          {[u.phone, u.email].filter(Boolean).join(" · ") || "No contact"}
                        </p>
                        <p className="text-xs text-muted-foreground">Joined {formatDay(u.created_at)}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant="neutral" className="capitalize">{u.role}</Badge>
                      {u.banned_at ? <Badge variant="danger">Banned</Badge> : <Badge variant="success">Active</Badge>}
                      {seller?.suspended ? <Badge variant="warning">Seller Paused</Badge> : null}
                    </div>
                  </div>

                  {u.banned_at ? (
                    <div className="mt-3 rounded-lg bg-danger-bg px-3 py-2 text-danger">
                      <p className="font-bold">Banned {formatDay(u.banned_at)}</p>
                      {u.banned_reason ? <p className="mt-0.5">{u.banned_reason}</p> : null}
                      <p className="mt-0.5 text-xs">
                        {u.banned_reason_public ? "The reason is shown to the person." : "The reason is not shown to the person."}
                      </p>
                    </div>
                  ) : null}

                  {canBan ? (
                    <div className="mt-4 border-t border-border pt-4">
                      {u.banned_at ? (
                        <form action={unbanUser} className="flex flex-wrap items-center gap-1.5">
                          <input type="hidden" name="user_id" value={u.id} />
                          <Button size="sm" variant="secondary" type="submit" className={rowButton}>
                            Lift Ban
                          </Button>
                        </form>
                      ) : (
                        <details>
                          <summary className="inline-flex min-h-11 cursor-pointer items-center font-extrabold text-danger">
                            Ban this account
                          </summary>
                          <form action={banUser} className="mt-2 flex flex-col gap-2.5">
                            <input type="hidden" name="user_id" value={u.id} />
                            <input
                              name="reason"
                              required
                              maxLength={300}
                              placeholder="Reason (kept in the log)"
                              aria-label="Ban reason"
                              className={`${field} w-full`}
                            />
                            <label className="flex min-h-11 items-center gap-2.5 text-[13px] font-bold">
                              <input type="checkbox" name="show_reason" value="1" className="h-[18px] w-[18px] accent-current" />
                              Show the reason to the person on their Suspended screen
                            </label>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <TypedConfirm word="BAN" />
                              <Button size="sm" variant="destructive" type="submit" className={rowButton}>Ban</Button>
                            </div>
                          </form>
                        </details>
                      )}
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-muted-foreground">
                      {isSelf ? "This is your account." : "Admin accounts cannot be banned here."}
                    </p>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
