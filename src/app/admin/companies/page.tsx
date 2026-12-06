import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { formatDay } from "@/lib/server/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { Company } from "@/lib/supabase/types";
import { decideCompany } from "../actions";
import { ADMIN_HOME, Notice, PageTitle, Table, field, rowButton, td, th } from "../ui";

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
      <PageTitle back={ADMIN_HOME} sub="Check the business registration before approving.">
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
                    <input
                      name="reason"
                      placeholder="Reason (if not approving)"
                      aria-label="Reason (if not approving)"
                      className={`${field} w-56`}
                    />
                    <div className="flex gap-1.5">
                      {c.status !== "approved" ? (
                        <Button size="sm" type="submit" name="decision" value="approve" className={rowButton}>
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
