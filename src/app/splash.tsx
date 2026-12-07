"use client";

import { useEffect, useState } from "react";
import { useT } from "@/i18n/client";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";
import { WelcomeScreen } from "@/app/welcome/welcome-screen";

/**
 * Splash (Uber style): a black circle sweeps out from the centre and the full
 * Sewa logo appears in the middle. Welcome is already drawn underneath (its
 * picture loading meanwhile), so when the splash fades away Welcome is simply
 * there: no blank frame, no second load. The address then becomes /welcome
 * without a reload. Tap anywhere to skip. With Reduce Motion on, the screen is
 * simply black with the logo.
 */
export function Splash() {
  const t = useT();
  const [phase, setPhase] = useState<"show" | "fade" | "done">("show");

  useEffect(() => {
    if (phase === "show") {
      const timer = setTimeout(() => setPhase("fade"), 1900);
      return () => clearTimeout(timer);
    }
    if (phase === "fade") {
      const timer = setTimeout(() => setPhase("done"), 380);
      return () => clearTimeout(timer);
    }
    window.history.replaceState(null, "", "/welcome");
  }, [phase]);

  return (
    <>
      <div inert={phase !== "done"}>
        <WelcomeScreen />
      </div>
      {phase === "done" ? null : (
        <button
          type="button"
          onClick={() => setPhase("fade")}
          aria-label={t.auth.splash.continue}
          className={cn(
            "fixed inset-0 z-50 grid place-items-center overflow-hidden bg-surface-muted transition-opacity duration-[380ms] ease-out focus-visible:outline-none",
            phase === "fade" && "pointer-events-none opacity-0",
          )}
        >
          <span aria-hidden className="splash-burst absolute left-1/2 top-1/2 h-[300vmax] w-[300vmax] rounded-full bg-black" />
          <span className="dark splash-logo relative">
            <Logo size={46} />
          </span>
        </button>
      )}
    </>
  );
}
