import { redirect } from "next/navigation";
import { ReasonPicker } from "@/app/admin/reason-picker";
import { COMPANY_REJECT } from "@/app/admin/reasons";
import { requireAdmin } from "@/lib/server/guards";
import { formatDay } from "@/lib/server/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { Company } from "@/lib/supabase/types";
import { decideCompany } from "../actions";
import { Notice, PageTitle, Table, rowButton, td, th } from "../ui";

export default async function AdminCompaniesPage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string }>;
}) {
  const { msg } = await searchParams;
  const ctx = await requireAdmin();
  if (!ctx) redirect("/home");
  const { data } = await ctx.admin
    .from("companies")
    .select("*")
    .order("status")
    .order("created_at", { ascending: false });
  const companies = (data ?? []) as Company[];

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle sub="Check the business registration before approving.">
        Companies
      </PageTitle>
      {companies.length === 0 ? (
        <EmptyState icon="apartment" title="No company applications yet" />
      ) : (
        <Table className="min-w-[760px]">
          <thead>
            <tr>
              <th className={th}>Company</th>
              <th className={th}>Contact</th>
              <th className={th}>Status</th>
              <th className={th}>Action</th>
            </tr>
          </thead>
          <tbody>
            {companies.map((c) => (
              <tr key={c.id}>
                <td className={td}>
                  <p className="font-bold">{c.name}</p>
                  <p className="mt-0.5 text-muted-foreground">BR {c.br_number} · applied {formatDay(c.created_at)}</p>
                </td>
                <td className={td}>
                  <p>{c.contact_name}</p>
                  <p className="mt-0.5 text-muted-foreground">
                    {c.contact_phone} · {c.contact_email}
                  </p>
                  <p className="mt-0.5 text-muted-foreground">{c.billing_address}</p>
                </td>
                <td className={td}>
                  <Badge
                    variant={c.status === "approved" ? "success" : c.status === "pending" ? "warning" : "neutral"}
                    className="capitalize"
                  >
                    {c.status}
                  </Badge>
                </td>
                <td className={td}>
                  <form action={decideCompany} className="flex flex-col gap-1.5">
                    <input type="hidden" name="company_id" value={c.id} />
                    <ReasonPicker reasons={COMPANY_REJECT} maxLength={300} placeholder="Or type a reason (if not approving)" />
                    <div className="flex gap-1.5">
                      {c.status !== "approved" ? (
                        <Button
                          size="sm"
                          type="submit"
                          name="decision"
                          value="approve"
                          className={rowButton}
                          confirm={{
                            title: `Approve ${c.name}?`,
                            body: "Their staff can book on the company account, and the company is billed for those bookings.",
                            confirmLabel: "Approve Company",
                          }}
                        >
                          Approve
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="secondary"
                          type="submit"
                          name="decision"
                          value="suspend"
                          className={rowButton}
                          confirm={{
                            level: 2,
                            tone: "danger",
                            title: `Suspend ${c.name}?`,
                            body: "Their staff can no longer book on the company account. Bookings already made stay as they are.",
                            confirmLabel: "Suspend Company",
                          }}
                        >
                          Suspend
                        </Button>
                      )}
                      {c.status === "pending" ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          type="submit"
                          name="decision"
                          value="reject"
                          className={rowButton}
                          confirm={{
                            level: 2,
                            tone: "danger",
                            title: `Reject ${c.name}?`,
                            body: "They are told it was not approved, with the reason you chose.",
                            confirmLabel: "Reject Company",
                          }}
                        >
                          Reject
                        </Button>
                      ) : null}
                    </div>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
