"use client";

import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { backButtonClass } from "@/components/nav/header-classes";

/**
 * Back for the public pages. Opened from inside Sewa, it goes back to where
 * you were (the installed app has no browser back button). Opened from a
 * link elsewhere, it goes to the Help Centre instead of leaving the site.
 */
export function BackButton({ fallback = "/support" }: { fallback?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      aria-label="Back"
      className={backButtonClass}
      onClick={() => {
        const fromSewa = document.referrer && new URL(document.referrer).origin === window.location.origin;
        if (fromSewa && window.history.length > 1) router.back();
        else router.push(fallback);
      }}
    >
      <Icon name="arrow_back" className="text-[20px]" />
    </button>
  );
}
