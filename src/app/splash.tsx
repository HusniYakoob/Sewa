"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useT } from "@/i18n/client";
import { Logo } from "@/components/brand/logo";
import { buttonVariants } from "@/components/ui/button";
import { AuthShell } from "@/app/(auth)/parts";
import { HERO_WEEKEND } from "@/app/(auth)/heroes";

/**
 * Splash: the Colombo weekend picture fills the top and fades into the page,
 * with the Sewa mark and tagline over the fade; then hands off to /welcome
 * (which opens on the same picture, so the change is seamless).
 */
export function Splash() {
  const router = useRouter();
  const t = useT();

  useEffect(() => {
    router.prefetch("/welcome");
    const timer = setTimeout(() => router.replace("/welcome"), 2200);
    return () => clearTimeout(timer);
  }, [router]);

  return (
    <AuthShell hero={{ ...HERO_WEEKEND, tall: true }}>
      <div className="flex flex-1 flex-col items-center px-5 text-center">
        <span className="splash-word">
          <Logo size={64} markOnly className="[&>span]:rounded-xl [&>span]:shadow-lg" />
        </span>
        <h1 className="splash-word mt-3 text-[36px] leading-none">Sewa</h1>
        <p className="splash-tag mt-2 text-[17px] font-bold text-muted-foreground">{t.auth.splash.tagline}</p>
        <Link
          href="/welcome"
          className={buttonVariants({ size: "lg", className: "splash-actions mt-6 min-w-[180px]" })}
        >
          {t.auth.splash.continue}
        </Link>
      </div>
      <p className="splash-actions mt-8 px-5 text-center text-[11px] font-extrabold uppercase text-muted-foreground">
        {t.auth.splash.company}
      </p>
    </AuthShell>
  );
}
