import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatLKR } from "@/lib/pricing";
import { savePriceGuide } from "../actions";
import { Notice, PageTitle, field, rowButton } from "../ui";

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
      <PageTitle
        sub="Set the usual price range (LKR per job). A subcategory range wins over its category."
      >
        Price Guide
      </PageTitle>
      <ul className="flex flex-col gap-4">
        {(cats ?? []).map((c) => {
          const rows = [
            { id: null as string | null, name: `${c.name} (whole category)` },
            ...(subs ?? []).filter((s) => s.category_id === c.id).map((s) => ({ id: s.id as string | null, name: s.name })),
          ];
          return (
            <li key={c.id}>
              <Card className="px-[15px] pb-1.5 pt-[15px]">
                <h2 className="text-[17px]">{c.name}</h2>
                <div
                  aria-hidden
                  className="mt-3 hidden gap-[9px] border-b border-border pb-2.5 text-xs font-bold text-muted-foreground sm:flex"
                >
                  <span className="w-56 px-[7px]">Range</span>
                  <span className="w-28">Low (LKR)</span>
                  <span className="w-28">High (LKR)</span>
                </div>
                <ul>
                  {rows.map((r) => {
                    const g = guideFor(c.id, r.id);
                    return (
                      <li key={r.id ?? "all"} className="border-b border-border py-2.5 last:border-b-0">
                        <form action={savePriceGuide} className="flex flex-wrap items-center gap-[9px] text-xs">
                          <input type="hidden" name="category_id" value={c.id} />
                          <input type="hidden" name="subcategory_id" value={r.id ?? ""} />
                          <span className="w-full truncate px-[7px] font-bold sm:w-56">{r.name}</span>
                          <input
                            name="low"
                            inputMode="decimal"
                            defaultValue={g ? Number(g.low) : ""}
                            placeholder="Low"
                            aria-label={`${r.name} low`}
                            className={`${field} w-full sm:w-28`}
                          />
                          <input
                            name="high"
                            inputMode="decimal"
                            defaultValue={g ? Number(g.high) : ""}
                            placeholder="High"
                            aria-label={`${r.name} high`}
                            className={`${field} w-full sm:w-28`}
                          />
                          <Button
                            size="sm"
                            variant="secondary"
                            type="submit"
                            className={rowButton}
                            confirm={{
                              title: `Save the Price Guide for ${r.name}?`,
                              body: "Sellers see it as the usual price range when they set prices for this service.",
                              confirmLabel: "Save",
                            }}
                          >
                            Save
                          </Button>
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
