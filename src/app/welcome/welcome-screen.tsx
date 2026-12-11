"use client";

import Link from "next/link";
import { preload } from "react-dom";
import { Icon } from "@/components/ui/icon";
import { buttonVariants } from "@/components/ui/button";
import { AuthShell, AuthHeader, AuthDivider, AgreeLine } from "@/app/(auth)/parts";
import { ALL_HEROES, HERO_WELCOME } from "@/app/(auth)/heroes";
import { artImg } from "@/lib/art-image";
import { useT } from "@/i18n/client";
import { GoogleSignIn } from "@/components/google-sign-in";
import { LanguageSwitch } from "@/components/language-switch";

/**
 * Welcome. A client screen (words from the language already loaded), so it
 * opens at once after the splash; the other auth pictures load quietly in the
 * background so Sign In and Sign Up open without a blank picture.
 */
export function WelcomeScreen() {
  const t = useT();
  for (const hero of ALL_HEROES) {
    const art = artImg(hero.src, "(min-width: 768px) 50vw, 100vw");
    if (art.src) preload(art.src, { as: "image", imageSrcSet: art.srcSet, imageSizes: art.sizes, fetchPriority: "low" });
  }

  return (
    <AuthShell hero={HERO_WELCOME} corner={<LanguageSwitch />}>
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
        <GoogleSignIn />
        <p className="mt-5 text-center text-xs leading-relaxed text-muted-foreground">
          <AgreeLine />
        </p>
      </div>
    </AuthShell>
  );
}
