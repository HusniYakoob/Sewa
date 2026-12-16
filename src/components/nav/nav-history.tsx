"use client";

import { Suspense, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/**
 * Where you have been inside Sewa in this tab, so a back button can take you
 * to the exact page you came from (the installed app has no browser back
 * button, and a fixed link would send you to the wrong place when a page can
 * be opened from several others).
 *
 * The list lives in sessionStorage: each page you open is added; when you go
 * back (with our button or the browser's), the last one is taken off.
 */
const KEY = "sewa-nav";
const MAX = 60;

function read(): string[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
function write(list: string[]) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(list.slice(-MAX)));
  } catch {
    // Private mode or storage full: back falls back to each page's own link.
  }
}
const pathOf = (url: string) => url.split("?")[0];
/** Form pages: back skips them once they are done (you do not want an emptied form again). */
const isForm = (url: string) => /\/(new|edit|reschedule|delete)$|^\/book\//.test(pathOf(url));

function Tracker() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  useEffect(() => {
    const here = search ? `${pathname}?${search}` : pathname;
    const list = read();
    const last = list[list.length - 1];
    if (last === here) return;
    if (list[list.length - 2] === here) list.pop();
    else list.push(here);
    write(list);
  }, [pathname, search]);
  return null;
}

/** Mounted once in the root layout. */
export function NavHistory() {
  return (
    <Suspense fallback={null}>
      <Tracker />
    </Suspense>
  );
}

/**
 * Go back to the page you came from. Filters and tabs on the same page are
 * skipped, so back always leaves the page. Returns false when there is no
 * earlier page in this tab (opened from a link elsewhere, or a refresh after
 * storage was cleared); the caller then follows its own link.
 */
export function goBack(router: ReturnType<typeof useRouter>): boolean {
  const list = read();
  const here = pathOf(window.location.pathname);
  for (let i = list.length - 2; i >= 0; i--) {
    if (pathOf(list[i]) === here || isForm(list[i])) continue;
    if (i === list.length - 2) {
      router.back();
    } else {
      // Earlier entries are the same page with other filters; jump straight
      // to the page before them.
      write(list.slice(0, i));
      router.push(list[i]);
    }
    return true;
  }
  return false;
}

/**
 * A back link: goes to the page you came from when there is one in this
 * tab, otherwise to `href` (the page's natural parent). Still a real link,
 * so it works before scripts load and can be opened in a new tab.
 */
export function BackLink({
  href,
  className,
  label,
  children,
}: {
  href: string;
  className?: string;
  label?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  return (
    <Link
      href={href}
      aria-label={label}
      className={className}
      onClick={(e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        if (goBack(router)) e.preventDefault();
      }}
    >
      {children}
    </Link>
  );
}
