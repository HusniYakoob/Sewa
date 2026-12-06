/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { buttonVariants } from "@/components/ui/button";
import { signInWithGoogle } from "@/app/(auth)/actions";
import { AuthShell, AuthHeader, GoogleButton, AuthDivider, AgreeLine } from "@/app/(auth)/parts";
import { CAMPAIGN_ART } from "@/lib/category-art";
import { getDictionary } from "@/i18n/server";

export default async function WelcomePage() {
  const t = await getDictionary();
  return (
    <AuthShell>
      <AuthHeader
        kicker={t.auth.welcome.chip}
        title={t.auth.welcome.title}
        subtitle={t.auth.welcome.intro}
      />

      <div className="px-5 pt-4">
        <img
          src={CAMPAIGN_ART.guest}
          alt=""
          className="aspect-[358/210] w-full rounded-xl object-cover"
          style={{ objectPosition: "center 40%" }}
        />
        <p className="mt-3 flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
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
