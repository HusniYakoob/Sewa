import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { formatDay } from "@/lib/server/money";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { banByNic, removeStrike, setSellerPlan, setSellerSuspended } from "../actions";
import { Notice, PageTitle, TypedConfirm, field } from "../ui";

const PLAN_KEYS = ["starter", "pro", "business"] as const;

type Row = {
  id: string;
  user_id: string;
  nic_verified: boolean;
  suspended: boolean;
  suspended_reason: string | null;
  strikes: number;
  total_bookings: number;
  rating: number;
  plan: { key: string } | null;
  profile: { full_name: string; email: string | null; phone: string | null } | null;
};

export default async function AdminSellersPage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string; q?: string }>;
}) {
  const { msg, q } = await searchParams;
  const ctx = await requireAdmin();
  if (!ctx) redirect("/home");

  const { data } = await ctx.admin
    .from("seller_profiles")
    .select(
      "id, user_id, nic_verified, suspended, suspended_reason, strikes, total_bookings, rating, plan:plans(key), profile:profiles(full_name, email, phone)",
    )
    .order("suspended", { ascending: false })
    .order("strikes", { ascending: false })
    .limit(200);
  let sellers = (data ?? []) as unknown as Row[];
  if (q) {
    const needle = q.toLowerCase();
    sellers = sellers.filter((s) =>
      [s.profile?.full_name, s.profile?.email, s.profile?.phone].some((v) => v?.toLowerCase().includes(needle)),
    );
  }

  const ids = sellers.map((s) => s.id);
  const { data: strikeData } = ids.length
    ? await ctx.admin
        .from("seller_strikes")
        .select("id, seller_id, reason, created_at")
        .in("seller_id", ids)
        .is("removed_at", null)
        .order("created_at", { ascending: false })
    : { data: [] };
  const strikes = (strikeData ?? []) as { id: string; seller_id: string; reason: string; created_at: string }[];

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle sub="3 cancellations in 90 days pause a seller automatically, until you restore them.">
        Sellers
      </PageTitle>
      <form className="mb-4 flex gap-2">
        <input name="q" defaultValue={q} placeholder="Search name, email or phone" className={`${field} flex-1`} />
        <Button size="sm" variant="secondary" type="submit">Search</Button>
      </form>
      {sellers.length === 0 ? (
        <EmptyState icon="handyman" title="No sellers found" />
      ) : (
        <ul className="flex flex-col gap-3">
          {sellers.map((s) => (
            <li key={s.id}>
              <Card className="text-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 font-semibold">
                      {s.profile?.full_name || "Seller"}
                      {s.nic_verified ? <Icon name="verified" filled className="text-base text-brand-text" /> : null}
                    </p>
                    <p className="text-muted-foreground">
                      {[s.profile?.phone, s.profile?.email].filter(Boolean).join(" · ") || "No contact"}
                    </p>
                    <p className="text-muted-foreground">
                      {s.total_bookings} jobs · rating {Number(s.rating).toFixed(1)} · plan {s.plan?.key ?? "starter"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {s.suspended ? <Badge variant="danger">Paused</Badge> : null}
                    {s.strikes > 0 ? <Badge variant="warning">{s.strikes} strikes</Badge> : null}
                  </div>
                </div>
                {s.suspended && s.suspended_reason ? (
                  <p className="mt-2 text-danger">{s.suspended_reason}</p>
                ) : null}

                {strikes.filter((k) => k.seller_id === s.id).length ? (
                  <ul className="mt-3 flex flex-col gap-1.5 border-t border-border pt-3">
                    {strikes
                      .filter((k) => k.seller_id === s.id)
                      .map((k) => (
                        <li key={k.id} className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground">
                            {formatDay(k.created_at)} · {k.reason}
                          </span>
                          <form action={removeStrike}>
                            <input type="hidden" name="strike_id" value={k.id} />
                            <Button size="sm" variant="ghost" type="submit">Remove</Button>
                          </form>
                        </li>
                      ))}
                  </ul>
                ) : null}

                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                  <form action={setSellerPlan} className="flex items-center gap-1.5">
                    <input type="hidden" name="seller_id" value={s.id} />
                    <select name="plan_key" defaultValue={s.plan?.key ?? "starter"} className={`${field} capitalize`}>
                      {PLAN_KEYS.map((k) => (
                        <option key={k} value={k}>{k}</option>
                      ))}
                    </select>
                    <Button size="sm" variant="secondary" type="submit">Set Plan</Button>
                  </form>
                  <form action={setSellerSuspended} className="flex items-center gap-1.5">
                    <input type="hidden" name="seller_id" value={s.id} />
                    <input type="hidden" name="suspend" value={s.suspended ? "0" : "1"} />
                    {!s.suspended ? <input name="reason" placeholder="Reason" className={`${field} w-32`} /> : null}
                    <Button size="sm" variant="secondary" type="submit">
                      {s.suspended ? "Restore" : "Pause"}
                    </Button>
                  </form>
                  <details className="w-full">
                    <summary className="cursor-pointer text-danger">Ban this person</summary>
                    <form action={banByNic} className="mt-2 flex flex-wrap items-center gap-1.5">
                      <input type="hidden" name="user_id" value={s.user_id} />
                      <input name="reason" required placeholder="Reason" className={field} />
                      <TypedConfirm word="BAN" />
                      <Button size="sm" variant="destructive" type="submit">Ban</Button>
                    </form>
                  </details>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
