import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { formatDay } from "@/lib/server/money";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { formatLKR } from "@/lib/pricing";
import { saveBoostOption } from "../actions";
import { Notice, PageTitle, field } from "../ui";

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
      <Card>
        <p className="mb-2 font-semibold">Prices</p>
        <ul className="flex flex-col gap-2">
          {[...(options ?? []), { id: "", days: "", price_lkr: "", active: true }].map((o) => (
            <li key={o.id || "new"}>
              <form action={saveBoostOption} className="flex flex-wrap items-center gap-2 text-sm">
                <input type="hidden" name="id" value={o.id} />
                <input name="days" defaultValue={o.days} placeholder="Days" aria-label="Days" className={`${field} w-20`} />
                <input
                  name="price_lkr"
                  defaultValue={o.price_lkr === "" ? "" : Number(o.price_lkr)}
                  placeholder="Price (LKR)"
                  aria-label="Price"
                  className={`${field} w-28`}
                />
                <select name="active" defaultValue={o.active ? "1" : "0"} className={field} aria-label="Offered">
                  <option value="1">Offered</option>
                  <option value="0">Hidden</option>
                </select>
                <Button size="sm" variant="secondary" type="submit">{o.id ? "Save" : "Add"}</Button>
              </form>
            </li>
          ))}
        </ul>
      </Card>
      <h2 className="mb-2 mt-6 text-sm font-bold text-muted-foreground">Running Now</h2>
      {(live ?? []).length === 0 ? (
        <EmptyState icon="campaign" title="No boosted ads right now" />
      ) : (
        <ul className="flex flex-col gap-2">
          {(live ?? []).map((b) => (
            <li key={b.id}>
              <Card className="flex justify-between gap-3 text-sm">
                <span>{(b.service as unknown as { title: string } | null)?.title ?? "Ad"}</span>
                <span className="text-muted-foreground">
                  until {formatDay(b.ends_at)} · {formatLKR(Number(b.amount))}
                </span>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
