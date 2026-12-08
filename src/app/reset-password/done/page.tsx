import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { buttonVariants } from "@/components/ui/button";
import { AuthShell, AuthHeader } from "@/app/(auth)/parts";
import { HERO_PASSWORD } from "@/app/(auth)/heroes";
import { getDictionary } from "@/i18n/server";

/** After a password reset: the new password is saved and other devices are signed out. */
export default async function PasswordResetDonePage() {
  const t = await getDictionary();
  return (
    <AuthShell hero={HERO_PASSWORD}>
      <AuthHeader title={t.auth.security.resetDoneTitle} />

      <div className="px-5 pt-5">
        <div className="flex items-start gap-3 rounded-xl border border-border bg-surface-muted p-3.5">
          <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface">
            <Icon name="verified_user" className="text-[17px]" />
          </span>
          <p className="text-muted-foreground">
            {t.auth.security.resetDoneBody} {t.auth.security.othersSignedOut}
          </p>
        </div>
        <Link href="/home" className={buttonVariants({ block: true, className: "mt-3" })}>
          {t.auth.security.continue}
        </Link>
      </div>
    </AuthShell>
  );
}
