import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSellerProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { getDictionary } from "@/i18n/server";
import { cn } from "@/lib/utils";
import { nowMs } from "@/lib/clock";
import { BADGES, BADGE_ICON, STEP_HREF, badgesOf, nextStep, readRankParts, shownScore } from "@/lib/ratings";

/** The provider's profile score: its four parts, the next step and badges. */
export default async function ProfileScorePage() {
  const [seller, t] = await Promise.all([getCurrentSellerProfile(), getDictionary()]);
  if (!seller) redirect("/account");
  const rt = t.ratings;
  const s = seller as unknown as { id: string; rank_parts: unknown; badges: string[] | null; suspended: boolean; nic_verified: boolean };
  const parts = readRankParts(s.rank_parts);
  const earned = badgesOf(s.badges);

  const supabase = await createClient();
  const { count: unanswered } = await supabase
    .from("reviews")
    .select("id", { count: "exact", head: true })
    .eq("seller_id", s.id)
    .is("reply", null)
    .is("hidden_at", null)
    .lte("visible_at", new Date(nowMs()).toISOString());
  const step = nextStep(parts, unanswered ?? 0);
  const stepHref = STEP_HREF[step];
  const score = parts ? shownScore(parts) : 0;

  const rows = parts
    ? ([
        ["quality", parts.quality, 40],
        ["reliability", parts.reliability, 30],
        ["response", parts.response, 15],
        ["profile", parts.profile, 15],
      ] as const)
    : [];

  return (
    <div className="pb-24">
      <AppHeader title={rt.profileTitle} subtitle={rt.profileBody} backHref="/seller-profile" backLabel={t.sp.hub.title} />
      <div className="mx-auto flex flex-col gap-3 px-5 pt-4 lg:max-w-[720px]">
        <section className="card-texture rounded-xl border border-border p-2.5">
          <div className="texture-plate p-4">
            <p className="text-[11px] font-extrabold uppercase tracking-[.03em] text-muted-foreground">{rt.profileTitle}</p>
            <p className="mt-1 font-display text-[44px] leading-none tabular-nums rating-num">
              {score}
              <span className="ml-1 text-[17px] text-muted-foreground">/ 100</span>
            </p>
            <ul className="mt-4 flex flex-col gap-3">
              {rows.map(([key, value, weight]) => (
                <li key={key}>
                  <div className="flex items-baseline justify-between text-[13px]">
                    <span className="font-extrabold">{rt.parts[key]}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {Math.round(value * weight)} / {weight}
                    </span>
                  </div>
                  <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-surface-muted">
                    <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.round(value * 100)}%` }} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {s.suspended || !s.nic_verified ? (
          <p className="flex items-start gap-2 rounded-xl bg-warning-bg px-3.5 py-3 text-[13px] text-warning">
            <Icon name="info" className="mt-px flex-none text-base" />
            {rt.hiddenNote}
          </p>
        ) : parts && parts.lift > 1 ? (
          <p className="flex items-start gap-2 rounded-xl bg-brand-tint px-3.5 py-3 text-[13px] text-brand-tint-foreground">
            <Icon name="trending_up" className="mt-px flex-none text-base" />
            {rt.newLift}
          </p>
        ) : null}

        <section className="rounded-xl border border-border bg-surface p-4">
          <p className="text-[11px] font-extrabold uppercase tracking-[.03em] text-muted-foreground">{rt.next}</p>
          {stepHref ? (
            <Link href={stepHref} className="mt-1.5 flex min-h-11 items-center gap-2 font-extrabold hover:underline">
              <span className="min-w-0 flex-1">{rt.steps[step]}</span>
              <Icon name="chevron_right" className="text-lg" />
            </Link>
          ) : (
            <p className="mt-1.5 font-extrabold">{rt.steps[step]}</p>
          )}
        </section>

        <section className="mt-2">
          <h2 className="text-[19px]">{rt.badgesTitle}</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{rt.badgesBody}</p>
          <ul className="mt-2 border-t border-border">
            {BADGES.map((b) => {
              const on = earned.includes(b);
              return (
                <li key={b} className="flex min-h-[58px] items-center gap-[11px] border-b border-border py-[11px]">
                  <span
                    className={cn(
                      "flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg",
                      on ? "bg-brand-tint text-brand-tint-foreground" : "bg-surface-muted text-muted-foreground",
                    )}
                  >
                    <Icon name={BADGE_ICON[b]} className="text-[17px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-extrabold leading-snug">{rt.badges[b]}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{rt.badgeHints[b]}</span>
                  </span>
                  <span className={cn("flex-none text-xs font-extrabold", on ? "rating-num" : "text-muted-foreground")}>
                    {on ? rt.earned : rt.notYet}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
