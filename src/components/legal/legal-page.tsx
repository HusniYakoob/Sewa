import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { buttonVariants } from "@/components/ui/button";
import { POLICY_LINKS, SUPPORT_EMAIL } from "@/lib/help-faqs";
import { BackButton } from "./back-button";
import { Socials } from "./socials";

/**
 * Shared frame for the public pages: the Help Centre, the policies, Safety,
 * Community Guidelines and Delete Account. No sign-in needed, so app stores,
 * Google and PayHere can read them. English only for now, a readable line
 * length, a back button (the installed app has no browser back), and every
 * policy linked at the foot so none of them is more than one tap away.
 */
export function PublicShell({
  children,
  simple,
}: {
  children: React.ReactNode;
  simple?: boolean;
}) {
  return (
    <main className={simple ? "flex min-h-dvh flex-col bg-canvas" : "min-h-dvh bg-canvas"}>
      <div className="border-b border-border bg-background">
        <div className="mx-auto flex min-h-[60px] max-w-3xl items-center justify-between gap-4 px-5 pt-[env(safe-area-inset-top)]">
          <Link
            href="/"
            className="flex min-h-11 items-center"
            aria-label="Sewa"
          >
            <Logo size={26} />
          </Link>
          {simple ? (
            <Link href="/" className={buttonVariants({ size: "sm" })}>
              Open Sewa
            </Link>
          ) : (
            <nav className="flex gap-4 text-sm font-extrabold">
              <Link
                href="/support"
                className="min-h-11 content-center hover:underline"
              >
                Help
              </Link>
              <Link
                href="/privacy"
                className="min-h-11 content-center hover:underline"
              >
                Privacy
              </Link>
              <Link
                href="/terms"
                className="min-h-11 content-center hover:underline"
              >
                Terms
              </Link>
            </nav>
          )}
        </div>
      </div>
      {children}
      {simple ? (
        <SimpleFooter />
      ) : (
        <footer className="border-t border-border bg-background">
          <div className="mx-auto max-w-3xl px-5 pb-[calc(32px+env(safe-area-inset-bottom))] pt-8">
            <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm font-extrabold">
              <li>
                <Link
                  href="/support"
                  className="inline-flex min-h-11 items-center hover:underline"
                >
                  Help Centre
                </Link>
              </li>
              {POLICY_LINKS.map((p) => (
                <li key={p.href}>
                  <Link
                    href={p.href}
                    className="inline-flex min-h-11 items-center hover:underline"
                  >
                    {p.title}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href="/delete-account"
                  className="inline-flex min-h-11 items-center hover:underline"
                >
                  Delete Your Account
                </Link>
              </li>
            </ul>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              &copy; {new Date().getFullYear()} Sewa. All rights reserved.
              <br />
              Questions:{" "}
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="font-extrabold text-foreground underline underline-offset-2"
              >
                {SUPPORT_EMAIL}
              </a>
            </p>
          </div>
        </footer>
      )}
    </main>
  );
}

/** The short foot for shared pages (a seller's profile): the main links, social icons, the copyright. */
function SimpleFooter() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto flex max-w-xl flex-col items-center gap-2 px-5 pb-[calc(16px+env(safe-area-inset-bottom))] pt-5 text-center">
        <Socials className="flex flex-wrap items-center justify-center gap-2.5" />
        <ul className="flex flex-wrap items-center justify-center gap-x-5 text-sm font-extrabold">
          <li>
            <Link
              href="/support"
              className="inline-flex min-h-10 items-center hover:underline"
            >
              Help Centre
            </Link>
          </li>
          <li>
            <Link
              href="/privacy"
              className="inline-flex min-h-10 items-center hover:underline"
            >
              Privacy
            </Link>
          </li>
          <li>
            <Link
              href="/terms"
              className="inline-flex min-h-10 items-center hover:underline"
            >
              Terms
            </Link>
          </li>
        </ul>
        <p className="text-xs text-muted-foreground">
          &copy; {new Date().getFullYear()} Sewa. All rights reserved.
        </p>
      </div>
    </footer>
  );
}

/** A page title with the back button beside it, and a line under it. */
export function PageHead({
  title,
  sub,
}: {
  title: string;
  sub?: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <BackButton />
      <div className="min-w-0 flex-1 pt-0.5">
        <h1 className="text-[28px] leading-tight sm:text-[36px]">{title}</h1>
        {sub ? (
          <p className="mt-1.5 text-sm text-muted-foreground">{sub}</p>
        ) : null}
      </div>
    </div>
  );
}

export function LegalPage({
  title,
  updated,
  intro,
  children,
}: {
  title: string;
  updated: string;
  intro: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <PublicShell>
      <article className="legal mx-auto max-w-3xl px-5 pb-16 pt-6 text-[15px] leading-relaxed text-foreground">
        <PageHead title={title} sub={`Last updated ${updated}`} />
        <div className="mt-6 space-y-3 text-muted-foreground">{intro}</div>
        <div className="mt-6 flex flex-col gap-3">{children}</div>
      </article>
    </PublicShell>
  );
}

/** A numbered section, as a card of its own. */
export function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <h2 className="text-[19px] leading-snug">{title}</h2>
      <div className="mt-3 space-y-3 text-muted-foreground [&_:is(p,li)_a]:font-extrabold [&_:is(p,li)_a]:text-foreground [&_:is(p,li)_a]:underline [&_:is(p,li)_a]:underline-offset-2 [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_strong]:text-foreground [&_ul]:space-y-1.5">
        {children}
      </div>
    </section>
  );
}

/** An email address on its own line, as a real link, so nobody has to retype it. */
export function ContactLine({ label = "Write to us:" }: { label?: string }) {
  return (
    <p>
      {label}{" "}
      <a href={`mailto:${SUPPORT_EMAIL}`} className="select-all">
        {SUPPORT_EMAIL}
      </a>
    </p>
  );
}
