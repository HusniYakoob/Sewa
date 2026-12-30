import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Notice, PageTitle, SectionTitle, rowButton } from "../ui";
import { planBackfill } from "./backfill";
import { fillPlaces } from "./actions";

/**
 * One-off tool for the places list: ads saved before it have a typed area
 * but no place, so they cannot be sorted by distance. This page shows which
 * place each typed area matches, and Fill In Places saves them.
 */
export default async function AdminPlacesPage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const { msg } = await searchParams;
  const ctx = await requireAdmin("setup");
  if (!ctx) redirect("/home");
  const plan = await planBackfill(ctx.admin);
  const matched = plan.matches.reduce((n, m) => n + m.ids.length, 0);

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle
        sub="Ads saved before the places list have a typed area but no place, so Home and Browse cannot sort them by distance. Check the matches below, then fill them in. Typed areas are kept as they are."
      >
        Places for Older Ads
      </PageTitle>

      {!plan.ready ? (
        <p className="rounded-xl border border-border bg-surface-muted px-3.5 py-3 text-[13px] font-bold">
          Run migration 0019 (supabase/migrations/0019_places.sql) in the Supabase SQL Editor first, then reload this page.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-3.5 py-3">
            <p className="text-[13px]">
              <b className="font-extrabold">{plan.total}</b> ads without a place. <b className="font-extrabold">{matched}</b> can
              be matched, <b className="font-extrabold">{plan.total - matched}</b> cannot.
            </p>
            <form action={fillPlaces}>
              <Button
                type="submit"
                size="sm"
                disabled={matched === 0}
                className={rowButton}
                confirm={{
                  title: `Fill In Places for ${matched} ${matched === 1 ? "Ad" : "Ads"}?`,
                  body: "Each matched ad gets the place shown above. Ads that cannot be matched stay as they are.",
                  confirmLabel: "Fill In Places",
                }}
              >
                <Icon name="location_on" />
                Fill In Places
              </Button>
            </form>
          </div>

          {plan.matches.length ? (
            <>
              <SectionTitle>Matches</SectionTitle>
              <ul className="border-t border-border text-[13px]">
                {plan.matches.map((m) => (
                  <li key={m.place.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border py-2.5">
                    <span className="min-w-0">
                      <b className="font-extrabold">{m.place.name}</b>
                      <span className="text-muted-foreground"> ({m.place.district}) from: {m.texts.join("; ")}</span>
                    </span>
                    <span className="text-muted-foreground">{m.ids.length === 1 ? "1 ad" : `${m.ids.length} ads`}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}

          {plan.unmatched.length ? (
            <>
              <SectionTitle>No Match</SectionTitle>
              <p className="mb-3 text-[13px] text-muted-foreground">
                These ads keep their typed area and show after nearer ads. Their sellers can choose a place when they make a new ad.
              </p>
              <ul className="border-t border-border text-[13px]">
                {plan.unmatched.map((u) => (
                  <li key={u.text} className="flex justify-between gap-4 border-b border-border py-2.5">
                    <span className="min-w-0 break-words">{u.text}</span>
                    <span className="flex-none text-muted-foreground">{u.count === 1 ? "1 ad" : `${u.count} ads`}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </>
      )}
    </div>
  );
}
