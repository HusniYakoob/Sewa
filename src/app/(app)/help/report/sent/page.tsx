import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { getDictionary } from "@/i18n/server";

export default async function ReportSentPage() {
  const t = await getDictionary();
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-[22px] text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-success/10">
        <Icon name="check_circle" filled className="text-3xl text-success" />
      </span>
      <h1 className="mt-4 text-[20px] font-extrabold tracking-tight">{t.account.report.sentTitle}</h1>
      <p className="mt-2 max-w-xs text-[13.5px] leading-relaxed text-muted-foreground">
        {t.account.report.sentBody}
      </p>
      <Link
        href="/help"
        className="mt-6 flex w-full max-w-xs items-center justify-center rounded-2xl bg-brand py-4 text-[15px] font-extrabold text-white"
      >
        {t.account.report.backToHelp}
      </Link>
    </div>
  );
}
