"use client";

import * as React from "react";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Icon } from "@/components/ui/icon";
import { useT } from "@/i18n/client";

/**
 * AuthShell (Design V2): the sign-in and onboarding screens sit outside the
 * signed-in layout. On a computer they show a bar with the logo; on a phone
 * there is no logo bar, like a native app.
 */
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col bg-background">
      <div className="hidden border-b border-border bg-background sm:block">
        <div className="mx-auto flex min-h-[60px] w-full max-w-md items-center px-3 pt-[env(safe-area-inset-top)] sm:max-w-xl">
          <Link href="/" className="flex min-h-11 items-center pl-1">
            <Logo size={27} />
          </Link>
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col pb-8 pt-[env(safe-area-inset-top)] sm:max-w-xl sm:pt-0">
        {children}
      </div>
    </main>
  );
}

/**
 * AuthHeader: the AppHeader pattern (Back link, big title, subtitle) with an
 * optional kicker, and a subtitle that may hold rich text.
 */
export function AuthHeader({
  title,
  backHref,
  kicker,
  subtitle,
}: {
  title: string;
  backHref?: string;
  kicker?: string;
  subtitle?: React.ReactNode;
}) {
  const t = useT();
  return (
    <header className="px-5 pt-4">
      {backHref ? (
        <Link
          href={backHref}
          aria-label={t.common.back}
          className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted transition-colors hover:bg-hover active:scale-95"
        >
          <Icon name="arrow_back" className="text-[20px]" />
        </Link>
      ) : null}
      {kicker ? (
        <p className="mb-1.5 text-[11px] font-extrabold uppercase text-muted-foreground">{kicker}</p>
      ) : null}
      <h1 className="text-[31px] sm:text-[36px]">{title}</h1>
      {subtitle ? <p className="mt-2 text-muted-foreground">{subtitle}</p> : null}
    </header>
  );
}

/** Label above a form field: 12px extrabold, as in the Design V2 forms. */
export function FieldLabel({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block text-xs font-extrabold text-foreground">
      {children}
    </label>
  );
}

/** Error line under a form, with the alert icon so it is not shown by colour alone. */
export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="flex items-start gap-1.5 text-sm font-bold text-danger">
      <Icon name="error" className="mt-0.5 text-base" />
      <span>{message}</span>
    </p>
  );
}

/**
 * GoogleButton — "Continue with Google" with the multicolour G mark drawn
 * inline as SVG (no external asset, works offline and in dark mode).
 * Use inside a <form action={signInWithGoogle}>.
 */
export function GoogleButton({ children }: { children: React.ReactNode }) {
  return (
    <button
      type="submit"
      className="flex min-h-12 w-full items-center justify-center gap-2.5 rounded-full border border-border-strong bg-surface px-4 text-sm font-extrabold text-foreground transition-colors hover:bg-formula focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[.98]"
    >
      <GoogleG />
      {children}
    </button>
  );
}

function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

/** "or" divider between social sign-in and the email form. */
export function AuthDivider() {
  const t = useT();
  return (
    <div className="my-5 flex items-center gap-3">
      <span className="h-px flex-1 bg-border" />
      <span className="text-[11px] font-extrabold uppercase text-muted-foreground">
        {t.auth.shared.or}
      </span>
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

/**
 * Rich — fills {placeholders} in a translated sentence with elements, so word
 * order can differ per language: <Rich text="Sent to {phone}" parts={{ phone: <b>…</b> }} />.
 */
export function Rich({ text, parts }: { text: string; parts: Record<string, React.ReactNode> }) {
  const pieces = text.split(/\{(\w+)\}/);
  return (
    <>
      {pieces.map((piece, i) => (
        <React.Fragment key={i}>
          {i % 2 === 1 ? (piece in parts ? parts[piece] : `{${piece}}`) : piece}
        </React.Fragment>
      ))}
    </>
  );
}

/** "By continuing, you agree to Sewa's Terms of Service and Privacy Policy." */
export function AgreeLine() {
  const t = useT();
  return (
    <Rich
      text={t.auth.shared.agreeContinue}
      parts={{
        br: <br />,
        terms: <b className="text-foreground underline">{t.auth.shared.terms}</b>,
        privacy: <b className="text-foreground underline">{t.auth.shared.privacy}</b>,
      }}
    />
  );
}
