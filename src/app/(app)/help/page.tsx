import Link from "next/link";
import { AppHeader } from "@/components/nav/app-header";
import { buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { getDictionary } from "@/i18n/server";

const FAQS = [
  { q: "q1", a: "a1" },
  { q: "q2", a: "a2" },
  { q: "q3", a: "a3" },
] as const;

export default async function HelpPage() {
  const t = await getDictionary();
  return (
    <div>
      <AppHeader
        title={t.account.help.title}
        subtitle={t.account.help.intro}
        backHref="/account"
        backLabel={t.nav.account}
      />

      <div className="px-5 pt-4">
        <h2 className="text-[23px]">{t.account.help.faqTitle}</h2>
        <div className="mt-3 flex flex-col gap-2.5">
          {FAQS.map((f) => (
            <details key={f.q} className="group rounded-xl border border-border bg-surface">
              <summary className="flex min-h-[50px] cursor-pointer list-none items-center gap-3 rounded-xl px-3.5 py-3 font-extrabold [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">{t.account.help[f.q]}</span>
                <Icon
                  name="expand_more"
                  className="text-lg transition-transform group-open:rotate-180 motion-reduce:transition-none"
                />
              </summary>
              <p className="px-3.5 pb-3.5 text-[13px] leading-relaxed text-muted-foreground">
                {t.account.help[f.a]}
              </p>
            </details>
          ))}
        </div>

        <h2 className="mt-7 text-[23px]">{t.account.help.stillNeed}</h2>
        <div className="mt-3 flex items-center gap-[11px] rounded-xl bg-surface-muted p-3.5">
          <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface">
            <Icon name="chat" className="text-[17px]" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-extrabold leading-snug">{t.account.help.whatsapp}</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">{t.account.help.whatsappNote}</span>
          </span>
        </div>

        <div className="mt-3 flex flex-col gap-2.5">
          <Link href="/help/report" className={buttonVariants({ block: true })}>
            <Icon name="flag" />
            {t.account.help.report}
          </Link>
          <a href="mailto:support@sewa.lk" className={buttonVariants({ variant: "outline", block: true })}>
            <Icon name="mail" />
            {t.account.help.emailUs}
          </a>
        </div>
      </div>
    </div>
  );
}
