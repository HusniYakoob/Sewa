"use client";

import * as React from "react";
import Script from "next/script";
import { signInWithGoogle, signInWithGoogleIdToken } from "@/app/(auth)/actions";
import { GoogleButton, FormError } from "@/app/(auth)/parts";
import { useT } from "@/i18n/client";
import { Spinner } from "@/components/ui/spinner";

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";

type GoogleId = {
  accounts: {
    id: {
      initialize: (o: Record<string, unknown>) => void;
      renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
    };
  };
};

function randomNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Continue with Google. With NEXT_PUBLIC_GOOGLE_CLIENT_ID set, Google's own
 * button (Google Identity Services): its screen names Sewa and this site.
 * A one-time nonce ties the token to this attempt; the server checks it with
 * Supabase. Without the setting, the earlier redirect sign-in is used.
 */
export function GoogleSignIn() {
  const t = useT();
  const box = React.useRef<HTMLDivElement>(null);
  const [ready, setReady] = React.useState(false);
  const [error, setError] = React.useState<string | undefined>();
  // Google's invisible button is in place over Sewa's.
  const [live, setLive] = React.useState(false);
  const [signing, startTransition] = React.useTransition();

  React.useEffect(() => {
    if (!CLIENT_ID || !ready || !box.current) return;
    const google = (window as unknown as { google?: GoogleId }).google;
    if (!google) return;
    let cancelled = false;
    let resize: ResizeObserver | null = null;
    const raw = randomNonce();
    sha256Hex(raw).then((hashed) => {
      if (cancelled || !box.current) return;
      google.accounts.id.initialize({
        client_id: CLIENT_ID,
        nonce: hashed,
        use_fedcm_for_prompt: true,
        callback: ({ credential }: { credential: string }) => {
          setError(undefined);
          startTransition(async () => {
            const result = await signInWithGoogleIdToken(credential, raw);
            if (result?.error) setError(result.error);
          });
        },
      });
      const el = box.current;
      el.innerHTML = "";
      const full = el.clientWidth;
      google.accounts.id.renderButton(el, {
        type: "standard",
        theme: "outline",
        size: "large",
        shape: "rectangular",
        text: "continue_with",
        logo_alignment: "center",
        width: Math.min(400, Math.max(200, Math.round(full))),
      });
      // Google's own button (drawn in a frame it controls) is laid invisibly
      // over Sewa's button and stretched to cover all of it, so a tap
      // anywhere on Sewa's button is a tap on Google's.
      const fit = () => {
        const frame = el.firstElementChild as HTMLElement | null;
        if (!frame) return;
        // Natural size (offset sizes ignore the stretch applied last time).
        const w = frame.offsetWidth;
        const h = frame.offsetHeight;
        if (!w || !h) return;
        frame.style.transformOrigin = "0 0";
        frame.style.transform = `scale(${el.clientWidth / w}, ${el.clientHeight / h})`;
        setLive(true);
      };
      requestAnimationFrame(() => requestAnimationFrame(fit));
      setTimeout(fit, 400);
      // Keep it covering Sewa's button when the window changes size, and when
      // Google resizes its own button a moment after drawing it (layout sizes
      // ignore the stretch, so this never loops).
      resize = new ResizeObserver(fit);
      resize.observe(el);
      const watch = () => {
        const wrap = el.firstElementChild;
        const frame = el.querySelector("iframe");
        if (wrap) resize?.observe(wrap);
        if (frame) resize?.observe(frame);
      };
      watch();
      new MutationObserver((_, mo) => {
        watch();
        if (el.querySelector("iframe")) mo.disconnect();
      }).observe(el, { childList: true, subtree: true });
    });
    return () => {
      cancelled = true;
      resize?.disconnect();
    };
  }, [ready]);

  if (!CLIENT_ID) {
    return (
      <form action={signInWithGoogle}>
        <GoogleButton>{t.auth.shared.continueGoogle}</GoogleButton>
      </form>
    );
  }

  // Sewa's button is what people see. Until Google's script is ready (or if
  // it is blocked), it signs in through Google's own page; once ready,
  // Google's button lies invisibly on top and takes the tap.
  return (
    <div>
      <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onReady={() => setReady(true)} />
      <form action={signInWithGoogle} className="relative">
        <GoogleButton>{t.auth.shared.continueGoogle}</GoogleButton>
        <div
          ref={box}
          aria-label={t.auth.shared.continueGoogle}
          className={live ? "absolute inset-0 z-10 overflow-hidden rounded-xl opacity-[0.011]" : "pointer-events-none absolute inset-0 overflow-hidden opacity-0"}
        />
        {/* After Google answers, Sewa signs in on the server: show it is working. */}
        {signing ? (
          <div
            role="status"
            className="absolute inset-0 z-20 flex items-center justify-center gap-2.5 rounded-xl border border-border-strong bg-white text-sm font-extrabold text-[#1f1f1f] dark:border-white"
          >
            <Spinner />
            {t.auth.login.signingIn}
          </div>
        ) : null}
      </form>
      <FormError message={error} />
    </div>
  );
}
