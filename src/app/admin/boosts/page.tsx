import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { formatDay } from "@/lib/server/money";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { formatLKR } from "@/lib/pricing";
import { saveBoostOption } from "../actions";
import { Notice, PageTitle, SectionTitle, Table, field, rowButton, td, th } from "../ui";

export default async function AdminBoostsPage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string }>;
}) {
  const { msg } = await searchParams;
  const ctx = await requireAdmin();
  if (!ctx) redirect("/home");
  const [{ data: options }, { data: live }] = await Promise.all([
    ctx.admin.from("boost_options").select("*").order("days"),
    ctx.admin
      .from("boosts")
      .select("id, ends_at, amount, service:services(title)")
      .eq("status", "active")
      .gt("ends_at", new Date().toISOString())
      .order("ends_at"),
  ]);

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle sub="Boosted ads show first, marked Sponsored. Turn the feature on in Switches.">
        Boosted Listings
      </PageTitle>
      <Card className="px-[15px] pb-1.5 pt-[15px]">
        <h2 className="text-[17px]">Prices</h2>
        <div
          aria-hidden
          className="mt-3 hidden gap-[9px] border-b border-border pb-2.5 text-xs font-bold text-muted-foreground sm:flex"
        >
          <span className="w-24">Days</span>
          <span className="w-32">Price (LKR)</span>
          <span className="w-32">Shown to Sellers</span>
        </div>
        <ul>
          {[...(options ?? []), { id: "", days: "", price_lkr: "", active: true }].map((o) => (
            <li key={o.id || "new"} className="border-b border-border py-2.5 last:border-b-0">
              <form action={saveBoostOption} className="flex flex-wrap items-center gap-[9px] text-sm">
                <input type="hidden" name="id" value={o.id} />
                <input name="days" defaultValue={o.days} placeholder="Days" aria-label="Days" className={`${field} w-full sm:w-24`} />
                <input
                  name="price_lkr"
                  defaultValue={o.price_lkr === "" ? "" : Number(o.price_lkr)}
                  placeholder="Price (LKR)"
                  aria-label="Price"
                  className={`${field} w-full sm:w-32`}
                />
                <select name="active" defaultValue={o.active ? "1" : "0"} className={`${field} w-full sm:w-32`} aria-label="Offered">
                  <option value="1">Offered</option>
                  <option value="0">Hidden</option>
                </select>
                <Button
                  size="sm"
                  variant={o.id ? "secondary" : "primary"}
                  type="submit"
                  className={rowButton}
                  confirm={{
                    title: o.id ? "Save This Boost Option?" : "Add This Boost Option?",
                    body: "Sellers see the new price and days the next time they boost an ad. Boosts already bought keep their price.",
                    confirmLabel: o.id ? "Save" : "Add",
                  }}
                >
                  {o.id ? "Save" : "Add"}
                </Button>
              </form>
            </li>
          ))}
        </ul>
      </Card>
      <SectionTitle>Running Now</SectionTitle>
      {(live ?? []).length === 0 ? (
        <EmptyState icon="campaign" title="No boosted ads right now" />
      ) : (
        <Table>
          <thead>
            <tr>
              <th className={th}>Service</th>
              <th className={th}>Until</th>
              <th className={`${th} text-right`}>Amount</th>
            </tr>
          </thead>
          <tbody>
            {(live ?? []).map((b) => (
              <tr key={b.id}>
                <td className={`${td} font-bold`}>
                  {(b.service as unknown as { title: string } | null)?.title ?? "Ad"}
                </td>
                <td className={`${td} whitespace-nowrap`}>{formatDay(b.ends_at)}</td>
                <td className={`${td} whitespace-nowrap text-right font-extrabold tabular-nums`}>
                  {formatLKR(Number(b.amount))}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
