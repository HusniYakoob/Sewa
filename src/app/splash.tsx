"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useT } from "@/i18n/client";
import { Logo } from "@/components/brand/logo";

/**
 * Splash (Uber style): a black circle sweeps out from the centre to fill the
 * screen, the full Sewa logo appears in the middle, and Welcome opens about a
 * second later. Nothing else on screen. Tapping anywhere skips ahead. With
 * Reduce Motion on, the screen is simply black with the logo.
 */
export function Splash() {
  const router = useRouter();
  const t = useT();

  useEffect(() => {
    router.prefetch("/welcome");
    const timer = setTimeout(() => router.replace("/welcome"), 1100);
    return () => clearTimeout(timer);
  }, [router]);

  return (
    <Link
      href="/welcome"
      replace
      aria-label={t.auth.splash.continue}
      className="fixed inset-0 grid place-items-center overflow-hidden bg-surface-muted focus-visible:outline-none"
    >
      <span aria-hidden className="splash-burst absolute left-1/2 top-1/2 h-[300vmax] w-[300vmax] rounded-full bg-black" />
      <span className="dark splash-logo relative">
        <Logo size={46} />
      </span>
    </Link>
  );
}
