import Link from "next/link";
import { AppHeader } from "@/components/nav/app-header";
import { buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { getDictionary } from "@/i18n/server";

export default async function ReportSentPage() {
  const t = await getDictionary();
  return (
    <div>
      <AppHeader title={t.account.report.sentTitle} backHref="/help" backLabel={t.account.help.title} />
      <div className="px-5 pt-4">
        <div role="status" className="flex items-start gap-2.5 rounded-xl bg-success-bg p-3.5 text-success">
          <Icon name="check_circle" className="mt-0.5 text-lg" />
          <p className="text-[13px] leading-relaxed">{t.account.report.sentBody}</p>
        </div>
        <Link href="/help" className={buttonVariants({ block: true, className: "mt-4" })}>
          {t.account.report.backToHelp}
        </Link>
      </div>
    </div>
  );
}
