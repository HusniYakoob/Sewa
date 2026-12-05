import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { formatDay } from "@/lib/server/money";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { Company } from "@/lib/supabase/types";
import { decideCompany } from "../actions";
import { Notice, PageTitle, field } from "../ui";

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
      <PageTitle sub="Check the business registration before approving.">Companies</PageTitle>
      {companies.length === 0 ? (
        <EmptyState icon="apartment" title="No company applications yet" />
      ) : (
        <ul className="flex flex-col gap-3">
          {companies.map((c) => (
            <li key={c.id}>
              <Card className="text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{c.name}</p>
                    <p className="text-muted-foreground">BR {c.br_number} · applied {formatDay(c.created_at)}</p>
                    <p className="text-muted-foreground">
                      {c.contact_name} · {c.contact_phone} · {c.contact_email}
                    </p>
                    <p className="text-muted-foreground">{c.billing_address}</p>
                  </div>
                  <Badge variant={c.status === "approved" ? "success" : c.status === "pending" ? "warning" : "neutral"}>
                    {c.status}
                  </Badge>
                </div>
                <form action={decideCompany} className="mt-3 flex flex-wrap items-center gap-2">
                  <input type="hidden" name="company_id" value={c.id} />
                  <input name="reason" placeholder="Reason (if not approving)" className={field} />
                  {c.status !== "approved" ? (
                    <Button size="sm" type="submit" name="decision" value="approve">Approve</Button>
                  ) : (
                    <Button size="sm" variant="secondary" type="submit" name="decision" value="suspend">Suspend</Button>
                  )}
                  {c.status === "pending" ? (
                    <Button size="sm" variant="secondary" type="submit" name="decision" value="reject">Reject</Button>
                  ) : null}
                </form>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
