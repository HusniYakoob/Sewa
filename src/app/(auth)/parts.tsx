"use client";

import * as React from "react";
import Link from "next/link";
import { BackLink } from "@/components/nav/nav-history";
import { backButtonClass } from "@/components/nav/header-classes";
import { Logo } from "@/components/brand/logo";
import { Icon } from "@/components/ui/icon";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { artImg } from "@/lib/art-image";
import { BusyIcon } from "@/components/ui/busy-icon";

/** A picture across the top of an auth screen. */
export interface AuthHero {
  src: string;
  /** Portrait composition for the desktop side panel. */
  desktopSrc?: string;
}

/** Shows a picture that was already loaded (cached) before the page hydrated. */
function markLoaded(img: HTMLImageElement | null) {
  if (img?.complete && img.naturalWidth > 0) img.dataset.loaded = "1";
}

const BACK_CLASS =
  "inline-flex h-11 w-11 items-center justify-center rounded-full bg-background text-foreground shadow-md tap hover:bg-surface-muted active:scale-95";

export function AuthShell({
  children,
  hero,
  backHref,
  backAction,
  corner,
}: {
  children: React.ReactNode;
  hero?: AuthHero;
  backHref?: string;
  /** Back runs this server action instead of opening a link (signing out of a half-made account). */
  backAction?: () => Promise<void>;
  /** Top right of the picture on a phone, top right of the screen on a computer (the language switch). */
  corner?: React.ReactNode;
}) {
  const t = useT();
  if (hero) {
    const desktopArt = artImg(hero.desktopSrc, "50vw");
    // Tablets and computers: the left half is a full-height panel. A tall
    // picture made for it fills it; the others (small, landscape) sit in the
    // middle as a rounded card at a size that stays sharp.
    const fills = Boolean(hero.desktopSrc);
    return (
      <main className="flex min-h-dvh flex-col bg-background md:flex-row md:items-start">
        <div
          className={cn(
            "relative w-full shrink-0 md:sticky md:top-0 md:flex md:h-dvh md:w-1/2 md:items-center md:justify-center md:p-4 lg:p-5",
            !fills && "md:bg-surface-muted",
          )}
        >
          <picture className={cn("block", fills ? "md:h-full md:w-full" : "md:w-[min(86%,480px)]")}>
            {hero.desktopSrc ? (
              <source
                media="(min-width: 768px)"
                srcSet={desktopArt.srcSet}
                sizes={desktopArt.sizes}
                width={desktopArt.width}
                height={desktopArt.height}
              />
            ) : null}
            <img
              {...artImg(hero.src, "(min-width: 768px) 480px, 100vw")}
              alt=""
              fetchPriority="high"
              loading="eager"
              decoding="async"
              ref={markLoaded}
              onLoad={(e) => (e.currentTarget.dataset.loaded = "1")}
              className={cn(
                "auth-img block h-auto w-full md:rounded-[24px]",
                fills ? "md:h-full md:object-cover" : "md:shadow-md",
              )}
            />
          </picture>
          {backAction ? (
            <form action={backAction} className="absolute left-4 top-[calc(env(safe-area-inset-top)+12px)] md:left-8 md:top-8">
              <button type="submit" aria-label={t.common.back} className={BACK_CLASS}>
                <BusyIcon>
                  <Icon name="arrow_back" className="text-[20px]" />
                </BusyIcon>
              </button>
            </form>
          ) : backHref ? (
            <BackLink
              href={backHref}
              label={t.common.back}
              className={cn("absolute left-4 top-[calc(env(safe-area-inset-top)+12px)] md:left-8 md:top-8", BACK_CLASS)}
            >
              <Icon name="arrow_back" className="text-[20px]" />
            </BackLink>
          ) : null}
        </div>
        {/* Outside the picture, so the sheet (and on a computer the right half) never covers it. */}
        {corner ? (
          <div className="absolute right-4 top-[calc(env(safe-area-inset-top)+12px)] z-20 md:fixed md:right-6 md:top-6">
            {corner}
          </div>
        ) : null}
        <div className="relative z-10 flex w-full flex-1 flex-col bg-background pb-8 pt-3 md:min-h-dvh md:w-1/2 md:justify-center md:py-10">
          <div className="page-in-self mx-auto w-full max-w-md">
            <Link href="/" className="mb-6 hidden min-h-11 items-center px-5 md:flex">
              <Logo size={27} />
            </Link>
            {children}
          </div>
        </div>
      </main>
    );
  }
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
      {kicker ? (
        <p className="mb-1.5 text-[11px] font-extrabold uppercase text-muted-foreground">{kicker}</p>
      ) : null}
      {backHref ? (
        <div className="flex items-center gap-3">
          <BackLink href={backHref} label={t.common.back} className={backButtonClass}>
            <Icon name="arrow_back" className="text-[20px]" />
          </BackLink>
          <h1 className="font-display min-w-0 flex-1 text-[26px] leading-tight lg:text-[34px]">{title}</h1>
        </div>
      ) : (
        <h1 className="font-display display-md">{title}</h1>
      )}
      {subtitle ? <p className="mt-2 text-muted-foreground">{subtitle}</p> : null}
    </header>
  );
}

/** Label above a form field: 12px extrabold, as in the Design V2 forms. */
export { FieldLabel } from "@/components/ui/input";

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
      className="flex min-h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-border-strong bg-white px-4 text-sm font-extrabold text-[#1f1f1f] tap hover:bg-[#f2f2f2] dark:border-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[.98]"
    >
      <BusyIcon>
        <GoogleG />
      </BusyIcon>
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
        terms: (
          <Link href="/terms" className="font-extrabold text-foreground underline">
            {t.auth.shared.terms}
          </Link>
        ),
        privacy: (
          <Link href="/privacy" className="font-extrabold text-foreground underline">
            {t.auth.shared.privacy}
          </Link>
        ),
      }}
    />
  );
}

/** Seconds left before a code may be sent again, counting down once a second; `restart()` starts again. */
export function useCooldown(seconds: number) {
  const [left, setLeft] = React.useState(seconds);
  React.useEffect(() => {
    if (left <= 0) return;
    const timer = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);
  const restart = React.useCallback(() => setLeft(seconds), [seconds]);
  return [left, restart] as const;
}

/** "1:00", "0:45": a countdown for the resend button. */
export function clock(seconds: number): string {
  const s = Math.max(0, seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** SMS codes (Supabase phone OTP length). */
export const SMS_CODE_LENGTH = 6;
/**
 * Email codes: must match Supabase, Authentication, Sign In / Providers,
 * Email, "Email OTP Length" (6 on this project). Set
 * NEXT_PUBLIC_EMAIL_OTP_LENGTH if that setting is ever changed.
 */
export const EMAIL_CODE_LENGTH = (() => {
  const n = Number(process.env.NEXT_PUBLIC_EMAIL_OTP_LENGTH);
  return Number.isInteger(n) && n >= 6 && n <= 10 ? n : 6;
})();

/** The code typed in CodeBoxes, cleared again whenever `resetKey` changes (pass the same key to both). */
export function useCode(resetKey: unknown, length: number = SMS_CODE_LENGTH) {
  const [code, setCode] = React.useState("");
  const [prevReset, setPrevReset] = React.useState(resetKey);
  if (resetKey !== prevReset) {
    setPrevReset(resetKey);
    setCode("");
  }
  return [code, setCode, code.length === length] as const;
}

/**
 * CodeBoxes: one box per digit of a one-time code (email or SMS). Typing moves to
 * the next box, Backspace on an empty box goes back, pasting or autofilling
 * the whole code fills every box, and phones show the number pad and offer the code
 * from the message. The code is sent in a hidden field (`name`). With
 * `autoSubmit`, the form is sent as soon as the last digit is in. When
 * `resetKey` changes (for example after a wrong code), the boxes clear.
 */
export function CodeBoxes({
  name = "token",
  length = SMS_CODE_LENGTH,
  labelledBy,
  onChange,
  autoSubmit = false,
  busy = false,
  resetKey,
  invalid = false,
}: {
  name?: string;
  /** Number of digits (email and SMS codes can differ). */
  length?: number;
  /** While the code is being checked: no second automatic send. */
  busy?: boolean;
  labelledBy: string;
  onChange?: (code: string) => void;
  autoSubmit?: boolean;
  resetKey?: unknown;
  invalid?: boolean;
}) {
  const t = useT();
  const empty = React.useMemo(() => Array<string>(length).fill(""), [length]);
  const [digits, setDigits] = React.useState<string[]>(empty);
  const [prevReset, setPrevReset] = React.useState(resetKey);
  const inputs = React.useRef<Array<HTMLInputElement | null>>([]);
  const hidden = React.useRef<HTMLInputElement>(null);

  if (resetKey !== prevReset) {
    setPrevReset(resetKey);
    setDigits(empty);
  }

  React.useEffect(() => {
    inputs.current[0]?.focus();
  }, [resetKey]);

  function commit(next: string[], focusIndex: number) {
    setDigits(next);
    const code = next.join("");
    onChange?.(code);
    inputs.current[Math.min(Math.max(focusIndex, 0), length - 1)]?.focus();
    if (autoSubmit && !busy && code.length === length && next.every(Boolean)) {
      // After React has put the full code in the hidden field.
      setTimeout(() => hidden.current?.form?.requestSubmit(), 0);
    }
  }

  function fillFrom(start: number, chars: string[]) {
    const next = [...digits];
    chars.slice(0, length - start).forEach((c, k) => (next[start + k] = c));
    commit(next, start + chars.length);
  }

  function handleChange(i: number, raw: string) {
    const v = raw.replace(/\D/g, "");
    if (!v) {
      const next = [...digits];
      next[i] = "";
      commit(next, i);
      return;
    }
    if (v.length >= length) {
      fillFrom(0, v.slice(0, length).split(""));
      return;
    }
    if (v.length > 1) {
      // The box already had a digit: keep the newly typed one.
      const chars = digits[i] && v.startsWith(digits[i]) ? v.slice(1).split("") : v.split("");
      fillFrom(i, chars);
      return;
    }
    fillFrom(i, [v]);
  }

  function handleKeyDown(i: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[i] && i > 0) {
      e.preventDefault();
      const next = [...digits];
      next[i - 1] = "";
      commit(next, i - 1);
    } else if (e.key === "ArrowLeft" && i > 0) {
      e.preventDefault();
      inputs.current[i - 1]?.focus();
    } else if (e.key === "ArrowRight" && i < length - 1) {
      e.preventDefault();
      inputs.current[i + 1]?.focus();
    }
  }

  function handlePaste(i: number, e: React.ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "");
    if (!pasted) return;
    e.preventDefault();
    if (pasted.length >= length) fillFrom(0, pasted.slice(0, length).split(""));
    else fillFrom(i, pasted.split(""));
  }

  return (
    <>
      <input ref={hidden} type="hidden" name={name} value={digits.join("")} />
      <div role="group" aria-labelledby={labelledBy} className={cn("flex", length > 6 ? "gap-1.5" : "gap-2")}>
        {digits.map((d, i) => (
          <input
            key={i}
            ref={(el) => {
              inputs.current[i] = el;
            }}
            value={d}
            onChange={(e) => handleChange(i, e.target.value)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            onPaste={(e) => handlePaste(i, e)}
            onFocus={(e) => e.currentTarget.select()}
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            maxLength={length}
            readOnly={busy}
            aria-label={t.auth.verify.digit.replace("{n}", String(i + 1))}
            aria-invalid={invalid || undefined}
            className={cn(
              "h-[54px] w-full min-w-0 rounded-lg border px-0 text-center text-[22px] font-extrabold text-foreground transition-colors focus-visible:border-foreground focus-visible:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30",
              invalid
                ? "border-danger bg-surface"
                : d
                  ? "border-foreground bg-surface"
                  : "border-border bg-surface-muted",
            )}
          />
        ))}
      </div>
    </>
  );
}
