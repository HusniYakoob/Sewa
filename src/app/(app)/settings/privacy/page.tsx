import Link from "next/link";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { buttonVariants } from "@/components/ui/button";
import { getDictionary } from "@/i18n/server";
import { getCurrentSellerProfile } from "@/lib/auth";
import { cn } from "@/lib/utils";

export default async function PrivacyChoicesPage() {
  const t = await getDictionary();
  const p = t.account.privacy;
  const seller = await getCurrentSellerProfile();
  return (
    <div className="pb-24">
      <AppHeader title={p.title} subtitle={p.subtitle} backHref="/settings" backLabel={t.account.settings.title} />
      <div className="px-5 pt-4">
        <section className="rounded-xl border border-border bg-surface p-4">
          <div className="flex items-start gap-[11px]">
            <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
              <Icon name="download" className="text-[17px]" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[17px]">{p.dataTitle}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{p.dataBody}</p>
            </div>
          </div>
          <a
            href="/settings/privacy/data"
            download
            className={buttonVariants({ variant: "secondary", block: true, className: "mt-4" })}
          >
            <Icon name="download" /> {p.dataButton}
          </a>
          <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
            <Icon name="lock" className="mt-px flex-none text-[14px]" />
            {p.dataNote}
          </p>
        </section>

        <h2 className="mt-7 text-[23px]">{p.choicesTitle}</h2>
        <div className="mt-2 border-t border-border">
          <Row href="/settings#notifications" icon="mail" title={p.offersName} note={p.offersNote} />
          {seller ? <Row href="/seller-profile" icon="visibility" title={p.profileName} note={p.profileNote} /> : null}
          <Row href="/settings/devices" icon="smartphone" title={p.devicesName} note={p.devicesNote} />
          <Row href="/settings/privacy/requests" icon="lock" title={t.privacyRequests.rowTitle} note={t.privacyRequests.rowNote} />
          <Row href="/account/delete" icon="delete_forever" title={p.deleteName} note={p.deleteNote} danger />
        </div>

        <h2 className="mt-7 text-[23px]">{p.cookiesTitle}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{p.cookiesBody}</p>

        <h2 className="mt-7 text-[23px]">{p.askTitle}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{p.askBody}</p>
        <Link href="/privacy" className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-extrabold underline-offset-4 hover:underline">
          {p.more}
          <Icon name="chevron_right" className="text-[15px]" />
        </Link>
      </div>
    </div>
  );
}

function Row({
  href,
  icon,
  title,
  note,
  danger = false,
}: {
  href: string;
  icon: string;
  title: string;
  note: string;
  danger?: boolean;
}) {
  return (
    <Link href={href} className="flex min-h-[55px] items-center gap-[11px] border-b border-border py-[11px] transition-colors hover:bg-formula">
      <span
        className={cn(
          "flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg",
          danger ? "bg-danger-bg text-danger" : "bg-surface-muted",
        )}
      >
        <Icon name={icon} className="text-[17px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block font-extrabold leading-snug", danger && "text-danger")}>{title}</span>
        <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{note}</span>
      </span>
      <Icon name="chevron_right" className="text-[15px]" />
    </Link>
  );
}
