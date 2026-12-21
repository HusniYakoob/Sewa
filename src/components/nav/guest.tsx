"use client";

import { createContext, useContext } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { buttonVariants } from "@/components/ui/button";
import { useT } from "@/i18n/client";

const GuestContext = createContext(false);

/** Marks pages that a visitor without an account is looking at. */
export function GuestProvider({ children }: { children: React.ReactNode }) {
  return <GuestContext.Provider value>{children}</GuestContext.Provider>;
}

/** True when nobody is signed in (public service and seller pages). */
export function useGuest(): boolean {
  return useContext(GuestContext);
}

/** Sign In, coming back to `to` afterwards. */
export function signInHref(to: string, join = false): string {
  return `/login/next?to=${encodeURIComponent(to)}${join ? "&join=1" : ""}`;
}

/**
 * The bar over public pages for visitors: the logo, Sign In and Sign Up.
 * Both come back to this page once the visitor has an account.
 */
export function GuestBar() {
  const t = useT();
  const path = usePathname() || "/";
  return (
    <div className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
      <div className="mx-auto flex min-h-[60px] w-full max-w-[1280px] items-center justify-between gap-3 px-4 pt-[env(safe-area-inset-top)] lg:min-h-[68px] lg:px-6 xl:px-13">
        <Link href="/" aria-label="Sewa" className="flex min-h-11 flex-none items-center">
          <Logo size={26} />
        </Link>
        <div className="flex items-center gap-2">
          <Link href={signInHref(path)} className={buttonVariants({ variant: "secondary", size: "sm" })}>
            {t.auth.shared.signIn}
          </Link>
          <Link href={signInHref(path, true)} className={buttonVariants({ size: "sm" })}>
            {t.auth.shared.signUp}
          </Link>
        </div>
      </div>
    </div>
  );
}
