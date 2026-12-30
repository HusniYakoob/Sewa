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
import { ActionPanel, Notice, PageTitle, Table, rowButton, td, th } from "../ui";

export default async function AdminCompaniesPage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string }>;
}) {
  const { msg } = await searchParams;
  const ctx = await requireAdmin("companies");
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
        <Table className="sm:min-w-[760px]">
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
                  <div className="flex w-full flex-col gap-[9px] sm:w-[300px]">
                    {c.status !== "approved" ? (
                      <form action={decideCompany}>
                        <input type="hidden" name="company_id" value={c.id} />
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
                      </form>
                    ) : null}
                    {c.status === "approved" || c.status === "pending" ? (
                      <ActionPanel tone="danger" icon="close" label={c.status === "approved" ? "Suspend" : "Reject"}>
                        <form action={decideCompany} className="flex flex-col gap-[9px]">
                          <input type="hidden" name="company_id" value={c.id} />
                          <ReasonPicker reasons={COMPANY_REJECT} maxLength={300} label="Reason" placeholder="Or type the reason" />
                          {c.status === "approved" ? (
                            <Button
                              size="sm"
                              variant="destructive"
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
                              Suspend Company
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="destructive"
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
                              Reject Company
                            </Button>
                          )}
                        </form>
                      </ActionPanel>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
