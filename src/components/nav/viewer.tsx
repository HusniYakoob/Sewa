"use client";

import { createContext, useContext } from "react";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { useT } from "@/i18n/client";

type Viewer = { name: string | null; avatarUrl: string | null };
const ViewerContext = createContext<Viewer | null>(null);

/** The signed-in person's name and photo, for headers drawn on the client. */
export function ViewerProvider({ value, children }: { value: Viewer; children: React.ReactNode }) {
  return <ViewerContext.Provider value={value}>{children}</ViewerContext.Provider>;
}

/**
 * Your photo, opening Account. Shown at the right of every main tab page's
 * header on phones, since the tab bar has no Account tab; the computer top
 * bar has its own avatar menu.
 */
export function AccountAvatarLink() {
  const viewer = useContext(ViewerContext);
  const t = useT();
  if (!viewer) return null;
  return (
    <Link href="/account" aria-label={t.nav.account} className="flex-none rounded-full tap active:scale-95 sm:hidden">
      <Avatar avatarUrl={viewer.avatarUrl} name={viewer.name} size="md" className="rounded-full" />
    </Link>
  );
}
