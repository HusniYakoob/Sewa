import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { AdminSearch, Notice, PageTitle, RowItem } from "../ui";

type Row = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  role: string;
  created_at: string;
  banned_at: string | null;
  banned_reason: string | null;
  banned_reason_public: boolean | null;
};

const ROLE: Record<string, string> = { buyer: "Customer", seller: "Seller", admin: "Admin" };

type SellerRow = { user_id: string; suspended: boolean; suspended_reason: string | null; nic_verified: boolean };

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
    .select("id, full_name, email, phone, avatar_url, role, created_at, banned_at, banned_reason, banned_reason_public");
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
    ? await ctx.admin.from("seller_profiles").select("user_id, suspended, suspended_reason, nic_verified").in("user_id", ids)
    : { data: [] };
  const sellers = new Map(((sellerData ?? []) as SellerRow[]).map((s) => [s.user_id, s]));

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle
        sub="Open a person to see everything about their account: photos, ads, bookings, payouts, reports and devices. Edit their details, pause them as a seller, or ban them. Banned accounts are listed first."
      >
        Users
      </PageTitle>
      <AdminSearch value={q} label="Search name, email or phone" />

      {error ? (
        <EmptyState icon="error" title="Users could not be loaded. Has migration 0017 been run?" />
      ) : users.length === 0 ? (
        <EmptyState icon="group" title="No users found" />
      ) : (
        <Card className="px-[15px] py-1">
          <ul className="[&>li:last-child>*]:border-b-0">
            {users.map((u) => {
              const seller = sellers.get(u.id);
              return (
                <li key={u.id}>
                  <RowItem
                    href={`/admin/users/${u.id}`}
                    icon="person"
                    image={u.avatar_url}
                    title={u.full_name || "No name"}
                    meta={[u.phone, u.email].filter(Boolean).join(" · ") || "No contact"}
                  >
                    <span className="mt-1.5 flex flex-wrap gap-1.5">
                      <Badge variant="neutral">{ROLE[u.role] ?? u.role}</Badge>
                      {u.banned_at ? <Badge variant="danger">Banned</Badge> : null}
                      {seller?.suspended ? <Badge variant="warning">Seller Paused</Badge> : null}
                      {seller?.nic_verified ? <Badge variant="success">NIC Verified</Badge> : null}
                    </span>
                  </RowItem>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
