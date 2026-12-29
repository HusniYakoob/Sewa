import Link from "next/link";
import { AppHeader } from "@/components/nav/app-header";
import { buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { HelpSearch } from "@/components/help/help-search";
import { HELP_FAQS, POLICY_LINKS, SUPPORT_EMAIL } from "@/lib/help-faqs";
import { getDictionary, getLocale } from "@/i18n/server";

export default async function HelpPage() {
  const [t, locale] = await Promise.all([getDictionary(), getLocale()]);
  const h = t.account.help;
  return (
    <div>
      <AppHeader title={h.title} subtitle={h.intro} backHref="/account" backLabel={t.nav.account} />

      <div className="px-5 pb-10 pt-4">
        <HelpSearch faqs={HELP_FAQS[locale]} labels={h} />

        <section className="mt-8 rounded-xl border border-border bg-surface-muted p-4">
          <h2 className="text-[19px]">{h.stillNeed}</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{h.contactBody}</p>
          <div className="mt-4 flex flex-col gap-2.5">
            <Link href="/help/support/new" className={buttonVariants({ block: true })}>
              <Icon name="support_agent" />
              {t.support.chatWithUs}
            </Link>
            <Link href="/help/support" className={buttonVariants({ variant: "outline", block: true })}>
              <Icon name="forum" />
              {t.support.title}
            </Link>
            <Link href="/help/report" className={buttonVariants({ variant: "outline", block: true })}>
              <Icon name="flag" />
              {h.report}
            </Link>
            <a href={`mailto:${SUPPORT_EMAIL}`} className={buttonVariants({ variant: "outline", block: true })}>
              <Icon name="mail" />
              {h.emailUs}
            </a>
          </div>
          <p className="mt-3 select-all text-center text-xs font-semibold text-muted-foreground">{SUPPORT_EMAIL}</p>
        </section>

        <h2 className="mt-8 text-[19px]">{h.policies}</h2>
        <ul className="mt-3 overflow-hidden rounded-xl border border-border bg-surface">
          {POLICY_LINKS.map((p) => (
            <li key={p.href} className="border-b border-border last:border-b-0">
              <Link href={p.href} className="flex min-h-[52px] items-center gap-3 px-3.5 py-2.5 tap hover:bg-formula">
                <Icon name={p.icon} className="text-[19px] text-muted-foreground" />
                <span className="min-w-0 flex-1 text-[14px] font-extrabold">{h[p.key]}</span>
                {locale !== "en" ? <span className="flex-none text-xs text-muted-foreground">{h.englishOnly}</span> : null}
                <Icon name="chevron_right" className="flex-none text-lg text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
