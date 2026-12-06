import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { buttonVariants } from "@/components/ui/button";
import { AuthShell, AuthHeader, Rich } from "@/app/(auth)/parts";
import { HERO_COOLING } from "@/app/(auth)/heroes";
import { getDictionary } from "@/i18n/server";

export default async function ResetLinkSentPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const { email } = await searchParams;
  const t = await getDictionary();

  return (
    <AuthShell hero={HERO_COOLING} backHref="/forgot-password">
      <AuthHeader title={t.auth.sent.title} />

      <div className="px-5 pt-5">
        <div className="flex items-start gap-3 rounded-xl border border-border bg-surface-muted p-3.5">
          <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface">
            <Icon name="mark_email_read" className="text-[17px]" />
          </span>
          <p className="text-muted-foreground">
            <Rich
              text={t.auth.sent.body}
              parts={{ email: <b className="text-foreground">{email || t.auth.sent.yourEmail}</b> }}
            />
          </p>
        </div>
        <Link href="/login" className={buttonVariants({ block: true, className: "mt-3" })}>
          {t.auth.sent.backToSignIn}
        </Link>
      </div>
    </AuthShell>
  );
}
