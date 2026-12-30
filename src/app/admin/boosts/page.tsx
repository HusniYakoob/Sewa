import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { formatDay } from "@/lib/server/money";
import { Card } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { formatLKR } from "@/lib/pricing";
import { saveBoostOption } from "../actions";
import { ActionPanel, CardHeading, Labelled, Notice, PageTitle, SectionTitle, Table, field, rowButton, td, th } from "../ui";

type Option = { id: string; days: number | string; price_lkr: number | string; active: boolean };

/** Days, price and whether sellers see it; with no option, it adds a new one. */
function OptionForm({ o }: { o?: Option }) {
  return (
    <form action={saveBoostOption} className="flex flex-col gap-[9px] sm:flex-row sm:items-end">
      <input type="hidden" name="id" value={o?.id ?? ""} />
      <Labelled label="Days (1 to 60)">
        <input name="days" type="number" min={1} max={60} required defaultValue={o?.days ?? ""} placeholder="7" className={`${field} w-full sm:w-28`} />
      </Labelled>
      <Labelled label="Price (LKR)">
        <input name="price_lkr" inputMode="decimal" required defaultValue={o ? Number(o.price_lkr) : ""} placeholder="1500" className={`${field} w-full sm:w-36`} />
      </Labelled>
      <Labelled label="Sellers see it">
        <select name="active" defaultValue={o && !o.active ? "0" : "1"} className={`${field} w-full sm:w-36`}>
          <option value="1">Offered</option>
          <option value="0">Hidden</option>
        </select>
      </Labelled>
      <Button
        size="sm"
        type="submit"
        className={rowButton}
        confirm={{
          title: o ? "Save This Boost Option?" : "Add This Boost Option?",
          body: "Sellers see the new days and price the next time they boost an ad. Boosts already bought keep their price.",
          confirmLabel: o ? "Save" : "Add Option",
        }}
      >
        {o ? "Save" : <><Icon name="add" /> Add Option</>}
      </Button>
    </form>
  );
}

export default async function AdminBoostsPage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string }>;
}) {
  const { msg } = await searchParams;
  const ctx = await requireAdmin("plans");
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
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <h2 className="text-[23px]">Options</h2>
          <p className="mt-1 text-[13px] text-muted-foreground">What sellers can choose when they boost an ad.</p>
        </div>
        <Link href="#add" className={buttonVariants({ size: "sm", className: "flex-none" })}>
          <Icon name="add" /> Add
        </Link>
      </div>
      {(options ?? []).length === 0 ? (
        <EmptyState icon="campaign" title="No boost options yet" description="Add the first one below." />
      ) : (
        <Card className="px-[15px] py-1">
          <ul>
            {(options ?? []).map((o) => (
              <li key={o.id} className="border-b border-border py-3 last:border-b-0">
                <div className="flex items-center gap-3">
                  <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
                    <Icon name="bolt" className="text-[17px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-1.5 font-extrabold">
                      {o.days} {Number(o.days) === 1 ? "day" : "days"}
                      {o.active ? <Badge variant="success">Offered</Badge> : <Badge variant="warning">Hidden</Badge>}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">{formatLKR(Number(o.price_lkr))}</p>
                  </div>
                </div>
                <div className="mt-2.5 flex flex-col gap-2 sm:pl-12">
                  <form action={saveBoostOption}>
                    <input type="hidden" name="id" value={o.id} />
                    <input type="hidden" name="days" value={o.days} />
                    <input type="hidden" name="price_lkr" value={Number(o.price_lkr)} />
                    <input type="hidden" name="active" value={o.active ? "0" : "1"} />
                    <Button
                      size="sm"
                      variant="outline"
                      type="submit"
                      className={rowButton}
                      confirm={
                        o.active
                          ? {
                              tone: "danger",
                              title: `Stop Offering ${o.days} Days?`,
                              body: "Sellers no longer see it when they boost an ad. Boosts already bought carry on.",
                              confirmLabel: "Stop Offering",
                            }
                          : {
                              title: `Offer ${o.days} Days Again?`,
                              body: "Sellers see it again when they boost an ad.",
                              confirmLabel: "Offer Again",
                            }
                      }
                    >
                      <Icon name={o.active ? "visibility_off" : "visibility"} />
                      {o.active ? "Stop Offering" : "Offer Again"}
                    </Button>
                  </form>
                  <ActionPanel icon="edit" label="Edit Days and Price">
                    <OptionForm o={o} />
                  </ActionPanel>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card id="add" className="mt-4 scroll-mt-24 p-[15px]">
        <CardHeading sub="Sellers see it the next time they boost an ad.">Add a Boost Option</CardHeading>
        <div className="mt-3">
          <OptionForm />
        </div>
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
