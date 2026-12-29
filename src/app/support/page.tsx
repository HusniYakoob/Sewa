import type { Metadata } from "next";
import Link from "next/link";
import { PageHead, PublicShell } from "@/components/legal/legal-page";
import { HelpSearch } from "@/components/help/help-search";
import { buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { HELP_FAQS, POLICY_LINKS, SUPPORT_EMAIL } from "@/lib/help-faqs";
import { DICTIONARIES } from "@/i18n/dictionaries";

export const metadata: Metadata = {
  title: "Help Centre · Sewa",
  description: "Answers about booking, paying, cancelling and offering services on Sewa, and how to reach the Sewa team.",
};

/**
 * The public Help Centre: the same questions as Help in the app (one list,
 * lib/help-faqs.ts), readable without an account. This is the support page
 * for the app stores and the Help link in every email.
 */
export default function SupportPage() {
  const h = DICTIONARIES.en.account.help;
  return (
    <PublicShell>
      <div className="mx-auto max-w-3xl px-5 pb-16 pt-6">
        <PageHead title="Help Centre" sub="Answers to common questions about Sewa." />
        <div className="mt-6">
          <HelpSearch faqs={HELP_FAQS.en} labels={h} />
        </div>

        <section className="mt-8 rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <h2 className="text-[19px]">Contact Support</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            For anything not covered here, email the Sewa team. If it is about a booking, report it from the booking in
            the app, so we can see the details. We usually reply within a day.
          </p>
          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
            <a href={`mailto:${SUPPORT_EMAIL}`} className={buttonVariants({ className: "sm:w-auto" })}>
              <Icon name="mail" />
              Email Support
            </a>
          </div>
          <p className="mt-3 select-all text-sm font-semibold text-muted-foreground">{SUPPORT_EMAIL}</p>
        </section>

        <h2 className="mt-8 text-[19px]">Policies</h2>
        <ul className="mt-3 overflow-hidden rounded-2xl border border-border bg-surface">
          {POLICY_LINKS.map((p) => (
            <li key={p.href} className="border-b border-border last:border-b-0">
              <Link href={p.href} className="flex min-h-[52px] items-center gap-3 px-4 py-2.5 tap hover:bg-formula">
                <Icon name={p.icon} className="text-[19px] text-muted-foreground" />
                <span className="min-w-0 flex-1 text-[14px] font-extrabold">{p.title}</span>
                <Icon name="chevron_right" className="flex-none text-lg text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </PublicShell>
  );
}
