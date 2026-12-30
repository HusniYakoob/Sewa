import { Card } from "@/components/ui/card";
import { formatLKR } from "@/lib/pricing";
import { cn } from "@/lib/utils";

/** One week's numbers, as weekly_numbers() (migration 0046) returns them. */
export type Week = {
  from: string;
  to: string;
  bookings: number;
  paid: number;
  paid_in: number | string;
  done: number;
  cancelled: number;
  new_accounts: number;
  new_providers: number;
  reviews: number;
  avg_rating: number | string | null;
  customers: number;
  repeat_customers: number;
};
export type WeeklyNumbers = { this: Week; last: Week };

const TZ = "Asia/Colombo";

function day(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: TZ });
}

/** The last day of a week that ends at the start of the next day. */
function lastDay(iso: string): string {
  return day(new Date(new Date(iso).getTime() - 1).toISOString());
}

function pct(part: number, whole: number): string {
  return whole ? `${Math.round((part / whole) * 100)}%` : "None";
}

type Row = { label: string; now: number; before: number; show?: (n: number) => string; note?: string };

/** Change in words, with no colour: for some rows up is good, for others it is not. */
function Change({ now, before, show }: { now: number; before: number; show?: (n: number) => string }) {
  const diff = Math.round((now - before) * 100) / 100;
  if (diff === 0) return <span className="text-muted-foreground">Same</span>;
  const pctText = before ? ` (${Math.round((Math.abs(diff) / before) * 100)}%)` : "";
  return (
    <span className="font-extrabold">
      {diff > 0 ? "Up" : "Down"}{" "}
      {show ? show(Math.abs(diff)) : Number.isInteger(diff) ? Math.abs(diff).toLocaleString("en-GB") : Math.abs(diff).toFixed(2)}
      <span className="font-bold text-muted-foreground">{pctText}</span>
    </span>
  );
}

/**
 * Weekly numbers on the console home: the last 7 Sri Lanka days against the
 * 7 before. Money is shown only to people with the Money role.
 */
export function WeeklyNumbersCard({ data, money }: { data: WeeklyNumbers; money: boolean }) {
  const a = data.this;
  const b = data.last;
  const n = (v: number | string | null) => Number(v ?? 0) || 0;
  const rows: Row[] = [
    { label: "Bookings made", now: n(a.bookings), before: n(b.bookings) },
    { label: "Bookings paid", now: n(a.paid), before: n(b.paid) },
    ...(money ? [{ label: "Paid in", now: n(a.paid_in), before: n(b.paid_in), show: (x: number) => formatLKR(x) }] : []),
    { label: "Jobs done", now: n(a.done), before: n(b.done) },
    { label: "Cancelled", now: n(a.cancelled), before: n(b.cancelled) },
    { label: "New accounts", now: n(a.new_accounts), before: n(b.new_accounts) },
    { label: "New providers", now: n(a.new_providers), before: n(b.new_providers) },
    {
      label: "Reviews",
      now: n(a.reviews),
      before: n(b.reviews),
      note: a.avg_rating != null ? `Average ${n(a.avg_rating).toFixed(1)} stars` : undefined,
    },
    {
      label: "Repeat customers",
      now: n(a.repeat_customers),
      before: n(b.repeat_customers),
      note: `${pct(n(a.repeat_customers), n(a.customers))} of ${n(a.customers)} paying ${n(a.customers) === 1 ? "customer" : "customers"}`,
    },
  ];
  const quiet = rows.every((r) => r.now === 0 && r.before === 0);
  const fmt = (r: Row, v: number) => (r.show ? r.show(v) : v.toLocaleString("en-GB"));

  return (
    <Card className="p-[15px] sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="text-[19px]">This Week</h2>
        <p className="text-[13px] font-bold text-muted-foreground">
          {day(a.from)} to {day(a.to)}, against {day(b.from)} to {lastDay(b.to)}
        </p>
      </div>
      {quiet ? (
        <p className="mt-3 rounded-xl bg-surface-muted px-4 py-3 text-[14px] text-muted-foreground">
          Nothing happened in these two weeks yet. Numbers show here as soon as people sign up and book.
        </p>
      ) : null}
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[460px] text-left text-[14px]">
          <thead>
            <tr className="border-b border-border text-[12px] text-muted-foreground">
              <th scope="col" className="py-2 pr-3 font-bold">
                <span className="sr-only">Measure</span>
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-bold">Last 7 days</th>
              <th scope="col" className="py-2 pr-3 text-right font-bold">7 days before</th>
              <th scope="col" className="py-2 text-right font-bold">Change</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="border-b border-border last:border-b-0">
                <th scope="row" className="py-2.5 pr-3 font-bold">
                  {r.label}
                  {r.note ? <span className="block text-xs font-normal text-muted-foreground">{r.note}</span> : null}
                </th>
                <td className={cn("py-2.5 pr-3 text-right text-[16px] font-extrabold tabular-nums")}>{fmt(r, r.now)}</td>
                <td className="py-2.5 pr-3 text-right tabular-nums text-muted-foreground">{fmt(r, r.before)}</td>
                <td className="py-2.5 text-right tabular-nums">
                  <Change now={r.now} before={r.before} show={r.show} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
