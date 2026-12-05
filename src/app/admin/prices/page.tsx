import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatLKR } from "@/lib/pricing";
import { savePriceGuide } from "../actions";
import { Notice, PageTitle, field } from "../ui";

/**
 * Price guide: the usual range per category (and optionally per
 * subcategory). Sellers see Low, Good or High against it while they set a
 * price; below the range is Low, inside is Good, above is High.
 */
export default async function AdminPricesPage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string }>;
}) {
  const { msg } = await searchParams;
  const ctx = await requireAdmin();
  if (!ctx) redirect("/home");
  const [{ data: cats }, { data: subs }, { data: guides }] = await Promise.all([
    ctx.admin.from("categories").select("id, name").order("sort_order"),
    ctx.admin.from("subcategories").select("id, name, category_id").order("sort_order"),
    ctx.admin.from("price_guides").select("category_id, subcategory_id, low, high"),
  ]);
  const guideFor = (cat: string, sub: string | null) =>
    (guides ?? []).find((g) => g.category_id === cat && (g.subcategory_id ?? null) === sub);

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle sub="Set the usual price range (LKR per job). A subcategory range wins over its category.">
        Price Guide
      </PageTitle>
      <ul className="flex flex-col gap-3">
        {(cats ?? []).map((c) => {
          const rows = [
            { id: null as string | null, name: `${c.name} (whole category)` },
            ...(subs ?? []).filter((s) => s.category_id === c.id).map((s) => ({ id: s.id as string | null, name: s.name })),
          ];
          return (
            <li key={c.id}>
              <Card>
                <p className="mb-2 font-semibold">{c.name}</p>
                <ul className="flex flex-col gap-2">
                  {rows.map((r) => {
                    const g = guideFor(c.id, r.id);
                    return (
                      <li key={r.id ?? "all"}>
                        <form action={savePriceGuide} className="flex flex-wrap items-center gap-2 text-sm">
                          <input type="hidden" name="category_id" value={c.id} />
                          <input type="hidden" name="subcategory_id" value={r.id ?? ""} />
                          <span className="w-48 truncate text-muted-foreground">{r.name}</span>
                          <input
                            name="low"
                            inputMode="decimal"
                            defaultValue={g ? Number(g.low) : ""}
                            placeholder="Low"
                            aria-label={`${r.name} low`}
                            className={`${field} w-24`}
                          />
                          <input
                            name="high"
                            inputMode="decimal"
                            defaultValue={g ? Number(g.high) : ""}
                            placeholder="High"
                            aria-label={`${r.name} high`}
                            className={`${field} w-24`}
                          />
                          <Button size="sm" variant="secondary" type="submit">Save</Button>
                          {g ? (
                            <span className="text-xs text-muted-foreground">
                              Good: {formatLKR(Number(g.low))} to {formatLKR(Number(g.high))}
                            </span>
                          ) : null}
                        </form>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
