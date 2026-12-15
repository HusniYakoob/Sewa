import { redirect } from "next/navigation";
import { ReasonPicker } from "@/app/admin/reason-picker";
import { BAN, SELLER_PAUSE } from "@/app/admin/reasons";
import { requireAdmin } from "@/lib/server/guards";
import { formatDay } from "@/lib/server/money";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { banByNic, removeStrike, setSellerPlan, setSellerSuspended } from "../actions";
import { Notice, PageTitle, TypedConfirm, field, rowButton } from "../ui";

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
      {sellers.length === 0 ? (
        <EmptyState icon="handyman" title="No sellers found" />
      ) : (
        <ul className="flex flex-col gap-3">
          {sellers.map((s) => (
            <li key={s.id}>
              <Card className="p-[15px] text-[13px]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-[11px]">
                    <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
                      <Icon name="person" className="text-[17px]" />
                    </span>
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-base font-extrabold">
                        {s.profile?.full_name || "Seller"}
                        {s.nic_verified ? (
                          <Icon name="verified" filled className="text-base" label="NIC verified" />
                        ) : null}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {[s.profile?.phone, s.profile?.email].filter(Boolean).join(" · ") || "No contact"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {s.total_bookings} jobs · rating {Number(s.rating).toFixed(1)} · plan {s.plan?.key ?? "starter"}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {s.suspended ? <Badge variant="danger">Paused</Badge> : <Badge variant="success">Active</Badge>}
                    {s.strikes > 0 ? <Badge variant="warning">{s.strikes} strikes</Badge> : null}
                  </div>
                </div>
                {s.suspended && s.suspended_reason ? (
                  <p className="mt-3 rounded-lg bg-danger-bg px-3 py-2 text-danger">{s.suspended_reason}</p>
                ) : null}

                {strikes.filter((k) => k.seller_id === s.id).length ? (
                  <ul className="mt-4 border-t border-border">
                    {strikes
                      .filter((k) => k.seller_id === s.id)
                      .map((k) => (
                        <li
                          key={k.id}
                          className="flex items-center justify-between gap-2 border-b border-border py-1.5 text-xs"
                        >
                          <span className="text-muted-foreground">
                            {formatDay(k.created_at)} · {k.reason}
                          </span>
                          <form action={removeStrike}>
                            <input type="hidden" name="strike_id" value={k.id} />
                            <Button size="sm" variant="ghost" type="submit" className={rowButton}>
                              Remove
                            </Button>
                          </form>
                        </li>
                      ))}
                  </ul>
                ) : null}

                <div className="mt-4 flex flex-wrap items-center gap-[9px] border-t border-border pt-4">
                  <form action={setSellerPlan} className="flex items-center gap-1.5">
                    <input type="hidden" name="seller_id" value={s.id} />
                    <select
                      name="plan_key"
                      defaultValue={s.plan?.key ?? "starter"}
                      aria-label="Plan"
                      className={`${field} capitalize`}
                    >
                      {PLAN_KEYS.map((k) => (
                        <option key={k} value={k}>{k}</option>
                      ))}
                    </select>
                    <Button size="sm" variant="secondary" type="submit" className={rowButton}>Set Plan</Button>
                  </form>
                  <form action={setSellerSuspended} className="flex w-full flex-col gap-1.5 sm:flex-row sm:items-start">
                    <input type="hidden" name="seller_id" value={s.id} />
                    <input type="hidden" name="suspend" value={s.suspended ? "0" : "1"} />
                    {!s.suspended ? (
                      <ReasonPicker reasons={SELLER_PAUSE} maxLength={300} label="Pause reason" />
                    ) : null}
                    <Button size="sm" variant="secondary" type="submit" className={rowButton}>
                      {s.suspended ? "Restore" : "Pause"}
                    </Button>
                  </form>
                  <details className="w-full">
                    <summary className="inline-flex min-h-11 cursor-pointer items-center font-extrabold text-danger">
                      Ban this person
                    </summary>
                    <form action={banByNic} className="mt-2 flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-start">
                      <input type="hidden" name="user_id" value={s.user_id} />
                      <ReasonPicker reasons={BAN} required maxLength={300} label="Ban reason" />
                      <TypedConfirm word="BAN" />
                      <Button size="sm" variant="destructive" type="submit" className={rowButton}>Ban</Button>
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
