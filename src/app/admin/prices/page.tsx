import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { formatLKR } from "@/lib/pricing";
import { savePriceGuide } from "../actions";
import { AdminSearch, FilterChips, Notice, PageTitle, field } from "../ui";

type Row = { id: string | null; name: string; whole: boolean };

/**
 * Price guide: the usual range per category (and optionally per service
 * type). Sellers see Low, Good or High against it while they set a price;
 * below the range is Low, inside is Good, above is High. Each row shows the
 * range set now; Set or Edit opens its two fields.
 */
export default async function AdminPricesPage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string; q?: string; show?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await requireAdmin("setup");
  if (!ctx) redirect("/home");
  const q = (sp.q ?? "").trim().slice(0, 60);
  const missingOnly = sp.show === "missing";
  const [{ data: cats }, { data: subs }, { data: guides }] = await Promise.all([
    ctx.admin.from("categories").select("id, name").order("sort_order"),
    ctx.admin.from("subcategories").select("id, name, category_id").order("sort_order"),
    ctx.admin.from("price_guides").select("category_id, subcategory_id, low, high"),
  ]);
  const guideFor = (cat: string, sub: string | null) =>
    (guides ?? []).find((g) => g.category_id === cat && (g.subcategory_id ?? null) === sub);

  const needle = q.toLowerCase();
  const groups = (cats ?? [])
    .map((c) => {
      const rows: Row[] = [
        { id: null, name: "Whole category", whole: true },
        ...(subs ?? []).filter((s) => s.category_id === c.id).map((s) => ({ id: s.id as string, name: s.name as string, whole: false })),
      ];
      const set = rows.filter((r) => guideFor(c.id, r.id)).length;
      const catMatch = !needle || c.name.toLowerCase().includes(needle);
      const shown = rows.filter(
        (r) => (catMatch || r.name.toLowerCase().includes(needle)) && (!missingOnly || !guideFor(c.id, r.id)),
      );
      return { c, rows: shown, total: rows.length, set };
    })
    .filter((g) => g.rows.length > 0);
  const totalRows = (cats ?? []).length + (subs ?? []).length;
  const totalSet = (guides ?? []).length;
  const keep = (show: string) => `/admin/prices?${new URLSearchParams({ ...(q ? { q } : {}), ...(show ? { show } : {}) })}`;

  return (
    <div>
      <Notice msg={sp.msg} />
      <PageTitle sub="The usual price for a job, in LKR. Sellers see Low, Good or High against it while they price an ad. A service type's range wins over its category's.">
        Price Guide
      </PageTitle>

      <AdminSearch value={q} label="Search categories or service types" keep={{ show: missingOnly ? "missing" : undefined }} className="mb-3" />
      <FilterChips
        items={[
          { label: "All", count: totalRows, href: keep(""), current: !missingOnly },
          { label: "Not Set", count: Math.max(0, totalRows - totalSet), href: keep("missing"), current: missingOnly },
        ]}
      />

      {groups.length === 0 ? (
        <EmptyState icon="search_off" title={missingOnly ? "Every range is set" : "Nothing matches"} />
      ) : (
        <ul className="flex flex-col gap-4">
          {groups.map(({ c, rows, total, set }) => (
            <li key={c.id} id={`cat-${c.id}`} className="scroll-mt-24">
              <Card className="px-[15px] pb-1 pt-[15px]">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-[17px]">{c.name}</h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {set} of {total} {total === 1 ? "range" : "ranges"} set
                    </p>
                  </div>
                  <Link href={`/admin/categories/${c.id}`} className="flex-none text-[13px] font-extrabold underline-offset-2 hover:underline">
                    Category
                  </Link>
                </div>
                <ul className="mt-2">
                  {rows.map((r) => {
                    const g = guideFor(c.id, r.id);
                    return (
                      <li key={r.id ?? "all"} className="border-t border-border py-2.5">
                        <details className="group">
                          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
                            <span className="min-w-0 flex-1">
                              <span className="block font-extrabold leading-snug">
                                {r.name}
                                {r.whole ? <span className="font-semibold text-muted-foreground"> (default)</span> : null}
                              </span>
                              <span className="mt-0.5 block text-xs text-muted-foreground">
                                {g ? (
                                  <>
                                    Good: <b className="text-foreground tabular-nums">{formatLKR(Number(g.low))}</b> to{" "}
                                    <b className="text-foreground tabular-nums">{formatLKR(Number(g.high))}</b>
                                  </>
                                ) : r.whole ? (
                                  "Not set: sellers see no guide"
                                ) : (
                                  "Not set: uses the whole category"
                                )}
                              </span>
                            </span>
                            {g ? null : <Badge variant="warning">Not set</Badge>}
                            <span className="inline-flex min-h-10 flex-none items-center gap-1.5 rounded-full border border-border-strong px-3.5 text-[13px] font-extrabold group-open:bg-control group-open:text-control-foreground">
                              <Icon name={g ? "edit" : "add"} className="text-[15px] group-open:hidden" />
                              <span className="group-open:hidden">{g ? "Edit" : "Set"}</span>
                              <span className="hidden group-open:inline">Close</span>
                            </span>
                          </summary>
                          <form action={savePriceGuide} className="mt-2.5 flex flex-col gap-[9px] rounded-xl bg-surface-muted p-3 sm:flex-row sm:items-end">
                            <input type="hidden" name="category_id" value={c.id} />
                            <input type="hidden" name="subcategory_id" value={r.id ?? ""} />
                            <label className="flex flex-1 flex-col gap-1.5">
                              <span className="text-[13px] font-extrabold">Low (LKR)</span>
                              <input name="low" inputMode="decimal" required defaultValue={g ? Number(g.low) : ""} placeholder="For example 3000" className={`${field} w-full bg-surface`} />
                            </label>
                            <label className="flex flex-1 flex-col gap-1.5">
                              <span className="text-[13px] font-extrabold">High (LKR)</span>
                              <input name="high" inputMode="decimal" required defaultValue={g ? Number(g.high) : ""} placeholder="For example 8000" className={`${field} w-full bg-surface`} />
                            </label>
                            <Button
                              size="sm"
                              type="submit"
                              className="min-h-11 w-full sm:w-auto"
                              confirm={{
                                title: `Save the Price Guide for ${r.whole ? c.name : r.name}?`,
                                body: "Sellers see it as the usual price range when they price this service.",
                                confirmLabel: "Save Range",
                              }}
                            >
                              Save Range
                            </Button>
                          </form>
                        </details>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
