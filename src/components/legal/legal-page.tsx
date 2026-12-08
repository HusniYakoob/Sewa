import Link from "next/link";
import { Logo } from "@/components/brand/logo";

/**
 * Shared frame for the Privacy Policy and Terms of Service: public pages (no
 * sign-in needed, so app stores, Google and PayHere can read them), English
 * only for now, readable line length, and the date they were last changed.
 */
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
    <main className="min-h-dvh bg-background">
      <div className="border-b border-border">
        <div className="mx-auto flex min-h-[60px] max-w-3xl items-center justify-between px-5 pt-[env(safe-area-inset-top)]">
          <Link href="/" className="flex min-h-11 items-center" aria-label="Sewa">
            <Logo size={26} />
          </Link>
          <nav className="flex gap-4 text-sm font-extrabold">
            <Link href="/privacy" className="min-h-11 content-center hover:underline">
              Privacy
            </Link>
            <Link href="/terms" className="min-h-11 content-center hover:underline">
              Terms
            </Link>
          </nav>
        </div>
      </div>
      <article className="legal mx-auto max-w-3xl px-5 pb-20 pt-8 text-[15px] leading-relaxed text-foreground">
        <h1 className="text-[31px] leading-tight sm:text-[40px]">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">Last updated {updated}</p>
        <div className="mt-6 text-muted-foreground">{intro}</div>
        {children}
        <p className="mt-12 border-t border-border pt-6 text-sm text-muted-foreground">
          Sewa is operated by Half Motion Ltd, Colombo, Sri Lanka. Questions:{" "}
          <a href="mailto:support@sewa.lk" className="font-extrabold text-foreground underline">
            support@sewa.lk
          </a>
          .
        </p>
      </article>
    </main>
  );
}

/** A numbered section with a heading. */
export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-9">
      <h2 className="text-[21px] leading-snug">{title}</h2>
      <div className="mt-3 space-y-3 text-muted-foreground [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_strong]:text-foreground [&_ul]:space-y-1.5">
        {children}
      </div>
    </section>
  );
}
