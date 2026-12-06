"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useT } from "@/i18n/client";
import { Logo } from "@/components/brand/logo";
import { buttonVariants } from "@/components/ui/button";
import { AuthShell } from "@/app/(auth)/parts";

/** Shows the Sewa mark and tagline, then hands off to /welcome once it settles. */
export function Splash() {
  const router = useRouter();
  const t = useT();

  useEffect(() => {
    const timer = setTimeout(() => router.replace("/welcome"), 1800);
    return () => clearTimeout(timer);
  }, [router]);

  return (
    <AuthShell>
      <div className="flex flex-1 flex-col items-center px-5 pt-[124px] text-center">
        <span className="splash-word">
          <Logo size={59} markOnly className="[&>span]:rounded-xl" />
        </span>
        <h1 className="splash-word mt-3 text-[31px]">Sewa</h1>
        <p className="splash-tag mt-2 text-muted-foreground">{t.auth.splash.tagline}</p>
        <Link
          href="/welcome"
          className={buttonVariants({ className: "splash-actions mt-5 min-w-[132px]" })}
        >
          {t.auth.splash.continue}
        </Link>
      </div>
      <p className="splash-actions px-5 text-center text-[11px] font-extrabold uppercase text-muted-foreground">
        {t.auth.splash.company}
      </p>
    </AuthShell>
  );
}
