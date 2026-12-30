import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { AdminSearch, Notice, PageTitle, RowItem } from "../ui";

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
  const ctx = await requireAdmin("people");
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

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle sub="3 cancellations in 90 days pause a seller automatically, until you restore them. Open a seller to change their plan, pause, strikes or ban.">
        Sellers
      </PageTitle>
      <AdminSearch value={q} label="Search name, email or phone" />
      {sellers.length === 0 ? (
        <EmptyState icon="handyman" title="No sellers found" />
      ) : (
        <Card className="px-[15px] py-1">
          <ul className="[&>li:last-child>*]:border-b-0">
            {sellers.map((s) => (
              <li key={s.id}>
                <RowItem
                  href={`/admin/users/${s.user_id}`}
                  icon="storefront"
                  title={s.profile?.full_name || "Seller"}
                  verified={s.nic_verified}
                  meta={`${s.total_bookings} jobs · rating ${Number(s.rating).toFixed(1)} · ${s.plan?.key ?? "starter"} plan`}
                >
                  <span className="mt-1.5 flex flex-wrap gap-1.5">
                    {s.nic_verified ? null : <Badge variant="neutral">No NIC</Badge>}
                    {s.suspended ? <Badge variant="danger">Paused</Badge> : null}
                    {s.strikes > 0 ? (
                      <Badge variant="warning">
                        {s.strikes} {s.strikes === 1 ? "strike" : "strikes"}
                      </Badge>
                    ) : null}
                  </span>
                </RowItem>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
