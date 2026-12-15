/**
 * Bookings made each day, as thin bars on a shared baseline. One series, so
 * no legend: the card's headline names it. Each bar shows its day and count
 * on hover or keyboard focus, and the numbers are also in a table below.
 */
export function DailyBars({ days }: { days: { key: string; label: string; short: string; count: number }[] }) {
  const max = Math.max(1, ...days.map((d) => d.count));
  return (
    <div>
      <div className="relative">
        {/* Recessive guide at the top value, so heights read against a number. */}
        <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-border" aria-hidden />
        <span className="pointer-events-none absolute -top-2.5 right-0 bg-surface pl-1.5 text-[11px] font-bold tabular-nums text-muted-foreground" aria-hidden>
          {max}
        </span>
        <ul className="flex h-[120px] items-end gap-[3px] border-b border-border sm:gap-1.5" aria-label="Bookings made each day">
          {days.map((d) => (
            <li key={d.key} className="group relative flex h-full min-w-0 flex-1 items-end">
              <span
                tabIndex={0}
                aria-label={`${d.label}: ${d.count} ${d.count === 1 ? "booking" : "bookings"}`}
                className="flex h-full w-full items-end rounded-t-[4px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span
                  className="block w-full rounded-t-[4px] bg-brand-text group-hover:opacity-80"
                  style={{ height: d.count ? `${Math.max(4, (d.count / max) * 100)}%` : "2px", opacity: d.count ? undefined : 0.25 }}
                />
              </span>
              <span
                role="tooltip"
                className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-control px-2.5 py-1.5 text-[12px] font-bold text-control-foreground shadow-float group-focus-within:block group-hover:block"
              >
                {d.label} · {d.count}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] font-bold text-muted-foreground" aria-hidden>
        <span>{days[0]?.short}</span>
        <span>{days[days.length - 1]?.short}</span>
      </div>
      <details className="mt-3">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-[13px] font-extrabold underline underline-offset-4">
          See the numbers
        </summary>
        <table className="mt-2 w-full text-[13px]">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="py-1 font-bold">Day</th>
              <th className="py-1 text-right font-bold">Bookings</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.key} className="border-t border-border">
                <td className="py-1.5">{d.label}</td>
                <td className="py-1.5 text-right font-bold tabular-nums">{d.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
