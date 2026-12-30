"use client";

import { useState } from "react";
import { Logo } from "@/components/brand/logo";

/**
 * Launch splash (Uber style), shown on every full page load or refresh: a
 * forest green circle sweeps out from the centre, the full Sewa logo appears, then
 * the splash fades away over whatever page was opened. It lives in the root
 * layout, so moving between screens inside the app never shows it again.
 * The timing is pure CSS (launch-splash in globals.css), so it also ends on
 * a slow phone before the JavaScript has loaded. Tap to skip. The phone apps
 * have their own splash screen, so it is hidden there (.web-only).
 */
export function LaunchSplash() {
  const [skipped, setSkipped] = useState(false);
  if (skipped) return null;
  return (
    <div
      aria-hidden
      onClick={() => setSkipped(true)}
      className="web-only launch-splash fixed inset-0 z-[100] grid place-items-center overflow-hidden bg-surface-muted"
    >
      <span className="splash-burst absolute left-1/2 top-1/2 h-[300vmax] w-[300vmax] rounded-full bg-brand-deep" />
      <span className="dark splash-logo relative">
        <Logo size={46} />
      </span>
    </div>
  );
}
