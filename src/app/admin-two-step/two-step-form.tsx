"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { signOut } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

type Setup = { factorId: string; qr: string; secret: string };

const WRONG = "That code did not work. Check that the time on your phone is set automatically, then try the newest code.";

/**
 * Set up an authenticator app (first time) or enter its code. Both end with
 * a challenge and a check against Supabase Auth, which raises this session
 * to two-step level; the console then opens.
 */
export function TwoStepForm({ mode, factorId }: { mode: "verify" | "enrol"; factorId: string | null }) {
  const router = useRouter();
  const [setup, setSetup] = useState<Setup | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (mode !== "enrol" || started.current) return;
    started.current = true;
    (async () => {
      const supabase = createClient();
      // A set-up that was started and never finished is removed first.
      const { data: list } = await supabase.auth.mfa.listFactors();
      for (const f of list?.all ?? []) {
        if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
      const { data, error: e } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "Sewa Console" });
      if (e || !data) return setError("The authenticator set-up could not start. Reload the page to try again.");
      setSetup({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    })();
  }, [mode]);

  async function submit(form: FormData) {
    const code = String(form.get("code") ?? "").replace(/\s/g, "");
    if (!/^\d{6}$/.test(code)) return setError("Enter the 6-digit code from your authenticator app.");
    const id = mode === "enrol" ? setup?.factorId : factorId;
    if (!id) return setError("The authenticator set-up is not ready yet. Reload the page to try again.");
    setBusy(true);
    setError(null);
    const { error: e } = await createClient().auth.mfa.challengeAndVerify({ factorId: id, code });
    if (e) {
      setBusy(false);
      return setError(WRONG);
    }
    router.replace("/admin");
    router.refresh();
  }

  return (
    <div>
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-muted">
        <Icon name="shield" className="text-[22px]" />
      </span>
      <h1 className="mt-4 text-[24px] leading-tight">{mode === "enrol" ? "Set Up Two-Step Sign-In" : "Enter Your Code"}</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {mode === "enrol"
          ? "The console asks for a code from an authenticator app each time you sign in. Scan this QR code with Google Authenticator, Microsoft Authenticator or 1Password, then enter the 6-digit code it shows."
          : "Open your authenticator app and enter the 6-digit code for Sewa Console."}
      </p>

      {mode === "enrol" ? (
        <div className="mt-5 rounded-xl border border-border p-4">
          {setup ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- a one-off QR code drawn by Supabase */}
              <img src={setup.qr} alt="QR code for your authenticator app" width={180} height={180} className="mx-auto rounded-lg bg-white p-2" />
              <p className="mt-3 text-center text-xs text-muted-foreground">Cannot scan it? Type this key into the app instead.</p>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(setup.secret).then(() => setCopied(true), () => {});
                }}
                className="mx-auto mt-2 flex min-h-11 items-center gap-2 rounded-full bg-surface-muted px-4 font-mono text-[13px] tracking-wider"
              >
                <span className="break-all">{setup.secret}</span>
                <Icon name={copied ? "check" : "content_copy"} className="flex-none text-[15px]" />
              </button>
            </>
          ) : (
            <p className="py-10 text-center text-sm text-muted-foreground">Preparing your QR code</p>
          )}
        </div>
      ) : null}

      <form action={submit} className="mt-5">
        <label htmlFor="two-step-code" className="text-[13px] font-extrabold">
          6-Digit Code
        </label>
        <input
          id="two-step-code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]*"
          maxLength={7}
          autoFocus={mode === "verify"}
          className="mt-1.5 block min-h-12 w-full rounded-xl border border-border bg-background px-4 text-center font-mono text-[22px] tracking-[0.3em] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        {error ? (
          <p role="alert" className="mt-2 text-[13px] text-danger">
            {error}
          </p>
        ) : null}
        <Button type="submit" block className="mt-4" loading={busy} disabled={mode === "enrol" && !setup}>
          {mode === "enrol" ? "Finish Set-Up" : "Open the Console"}
        </Button>
      </form>

      <form action={signOut} className="mt-3">
        <Button type="submit" variant="ghost" block>
          Sign Out
        </Button>
      </form>
      {mode === "verify" ? (
        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
          Lost your phone? Remove the old app in the Supabase dashboard (Authentication, Users), then set up the new one here.
        </p>
      ) : null}
    </div>
  );
}
