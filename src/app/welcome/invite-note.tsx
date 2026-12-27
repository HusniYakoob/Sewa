"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";
import { cleanCode } from "@/lib/referral";

/**
 * After an invite link (/r/CODE): a line saying the code is kept. Read from
 * the address in the browser, so Welcome stays a fast static page.
 */
export function InviteNote() {
  const c = useT().credit;
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => {
    const found = cleanCode(new URLSearchParams(window.location.search).get("invite") ?? "");
    // Shown once the page is in the browser; the code is only a hint here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCode(found);
  }, []);
  if (!code) return null;
  return (
    <p className="mb-3 flex items-start gap-2 rounded-xl bg-brand-tint px-3.5 py-3 text-xs leading-relaxed text-brand-tint-foreground">
      <Icon name="redeem" className="mt-px flex-none text-base" />
      <span>{fill(c.welcomeCode, { code })}</span>
    </p>
  );
}
