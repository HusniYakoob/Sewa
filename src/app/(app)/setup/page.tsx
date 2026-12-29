import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { Badge } from "@/components/ui/badge";
import { getDictionary } from "@/i18n/server";
import { fill } from "@/i18n/format";
import { getSetup, SETUP_LINKS, SETUP_STEPS } from "@/lib/server/setup";

/** Setup Steps: what a seller finishes before their ads can go live. */
export default async function SetupPage() {
  const [t, setup] = await Promise.all([getDictionary(), getSetup()]);
  if (!setup) redirect("/home");
  const s = t.setup;
  const done = SETUP_STEPS.length - setup.missing.length;
  const allDone = setup.missing.length === 0;

  return (
    <div className="pb-24">
      <AppHeader title={s.title} subtitle={s.sub} backHref="/home" />
      <div className="mx-auto flex flex-col gap-4 px-5 pt-4 lg:max-w-[720px]">
        <section className="card-texture rounded-[22px] border border-border p-2.5">
          <div className="texture-plate rounded-[16px] px-5 py-5">
            {allDone ? (
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-accent text-accent-foreground">
                  <Icon name="check" className="text-[22px]" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-[19px] font-extrabold leading-tight">{s.allDoneTitle}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{s.allDoneBody}</p>
                </div>
              </div>
            ) : (
              <>
                <p className="text-sm font-extrabold">{fill(s.progress, { done, total: SETUP_STEPS.length })}</p>
                <div
                  className="mt-2.5 flex gap-1.5"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={SETUP_STEPS.length}
                  aria-valuenow={done}
                >
                  {SETUP_STEPS.map((step) => (
                    <span
                      key={step}
                      className={`h-2 flex-1 rounded-full ${setup.missing.includes(step) ? "bg-surface-muted" : "bg-accent"}`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        </section>

        <ul className="overflow-hidden rounded-xl border border-border bg-surface">
          {SETUP_STEPS.map((step) => {
            const todo = setup.missing.includes(step);
            const waiting = todo && step === "nic" && setup.nicPending;
            return (
              <li key={step} className="border-b border-border last:border-b-0">
                <Link
                  href={SETUP_LINKS[step].href}
                  className="flex min-h-[64px] items-center gap-3 px-3.5 py-3 tap hover:bg-formula"
                >
                  <span
                    className={`flex h-10 w-10 flex-none items-center justify-center rounded-full ${todo ? "bg-surface-muted" : "bg-accent text-accent-foreground"}`}
                  >
                    <Icon name={todo ? SETUP_LINKS[step].icon : "check"} className="text-[19px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-extrabold">{s.steps[step].title}</span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{s.steps[step].body}</span>
                  </span>
                  <Badge variant={!todo ? "success" : waiting ? "info" : "warning"} className="flex-none">
                    {!todo ? s.done : waiting ? s.waiting : s.todo}
                  </Badge>
                  <Icon name="chevron_right" className="flex-none text-lg text-muted-foreground" />
                </Link>
              </li>
            );
          })}
        </ul>

        <section className="rounded-xl border border-border px-4 py-4">
          <h2 className="text-[15px]">{s.whyTitle}</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.whyBody}</p>
        </section>
      </div>
    </div>
  );
}
