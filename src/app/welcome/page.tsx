import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { buttonVariants } from "@/components/ui/button";
import { signInWithGoogle } from "@/app/(auth)/actions";
import { AuthShell, AuthHeader, GoogleButton, AuthDivider, AgreeLine } from "@/app/(auth)/parts";
import { HERO_WEEKEND } from "@/app/(auth)/heroes";
import { getDictionary } from "@/i18n/server";

export default async function WelcomePage() {
  const t = await getDictionary();
  return (
    <AuthShell hero={HERO_WEEKEND}>
      <AuthHeader
        kicker={t.auth.welcome.chip}
        title={t.auth.welcome.title}
        subtitle={t.auth.welcome.intro}
      />

      <div className="px-5 pt-3">
        <p className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
          <Icon name="verified" className="text-base text-foreground" />
          {t.auth.welcome.prosCount}
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <Link href="/signup" className={buttonVariants({ block: true })}>
            {t.auth.signup.create}
          </Link>
          <Link href="/login" className={buttonVariants({ variant: "secondary", block: true })}>
            {t.auth.shared.signIn}
          </Link>
        </div>

        <AuthDivider />
        <form action={signInWithGoogle}>
          <GoogleButton>{t.auth.shared.continueGoogle}</GoogleButton>
        </form>
        <p className="mt-5 text-center text-xs leading-relaxed text-muted-foreground">
          <AgreeLine />
        </p>
      </div>
    </AuthShell>
  );
}
