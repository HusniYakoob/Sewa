"use client";

import * as React from "react";
import Script from "next/script";
import { useTheme } from "next-themes";
import { signInWithGoogle, signInWithGoogleIdToken } from "@/app/(auth)/actions";
import { GoogleButton, FormError } from "@/app/(auth)/parts";
import { useT } from "@/i18n/client";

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
  const { resolvedTheme } = useTheme();
  const box = React.useRef<HTMLDivElement>(null);
  const [ready, setReady] = React.useState(false);
  const [error, setError] = React.useState<string | undefined>();
  const [, startTransition] = React.useTransition();

  React.useEffect(() => {
    if (!CLIENT_ID || !ready || !box.current) return;
    const google = (window as unknown as { google?: GoogleId }).google;
    if (!google) return;
    let cancelled = false;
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
      box.current.innerHTML = "";
      google.accounts.id.renderButton(box.current, {
        type: "standard",
        theme: resolvedTheme === "dark" ? "filled_black" : "outline",
        size: "large",
        shape: "rectangular",
        text: "continue_with",
        logo_alignment: "center",
        width: Math.min(400, Math.max(200, Math.round(box.current.clientWidth))),
      });
    });
    return () => {
      cancelled = true;
    };
  }, [ready, resolvedTheme]);

  if (!CLIENT_ID) {
    return (
      <form action={signInWithGoogle}>
        <GoogleButton>{t.auth.shared.continueGoogle}</GoogleButton>
      </form>
    );
  }

  return (
    <div>
      <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onReady={() => setReady(true)} />
      <div ref={box} className="flex min-h-11 w-full justify-center" aria-label={t.auth.shared.continueGoogle} />
      <FormError message={error} />
    </div>
  );
}
