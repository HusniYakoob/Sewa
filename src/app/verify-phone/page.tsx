"use client";

import { Suspense, useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { verifyPhoneCode, resendPhoneCode, type AuthState } from "../(auth)/actions";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import {
  AuthShell,
  AuthHeader,
  CodeBoxes,
  FormError,
  Rich,
  clock,
  useCode,
  useCooldown,
} from "@/app/(auth)/parts";
import { HERO_ELECTRICAL } from "@/app/(auth)/heroes";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";

const RESEND_SECONDS = 30;

function VerifyPhoneForm() {
  const t = useT();
  const params = useSearchParams();
  const phone = params.get("phone") ?? "";

  const [state, action, pending] = useActionState<AuthState, FormData>(verifyPhoneCode, {});
  const [resent, resend, resending] = useActionState<AuthState, FormData>(resendPhoneCode, {});
  const [code, setCode, complete] = useCode(state);
  const [seconds, restart] = useCooldown(RESEND_SECONDS);
  const [detecting, setDetecting] = useState(true);

  // A new code is on its way: count down again before the next resend.
  const [prevResent, setPrevResent] = useState(resent);
  if (resent !== prevResent) {
    setPrevResent(resent);
    if (resent.sent) restart();
  }

  useEffect(() => {
    const timer = setTimeout(() => setDetecting(false), 6000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <AuthShell hero={HERO_ELECTRICAL} backHref="/phone">
      <AuthHeader
        title={t.auth.verify.title}
        subtitle={
          <>
            <Rich text={t.auth.verify.sentTo} parts={{ phone: <b className="text-foreground">{phone}</b> }} />{" "}
            <Link href="/phone" className="font-extrabold text-foreground underline underline-offset-2">
              {t.auth.verify.edit}
            </Link>
          </>
        }
      />

      <form action={action} className="px-5 pt-5">
        <input type="hidden" name="phone" value={phone} />

        <p id="code-label" className="mb-1 text-xs font-extrabold text-foreground">
          {t.auth.verify.label}
        </p>
        <CodeBoxes
          labelledBy="code-label"
          busy={pending}
          resetKey={state}
          invalid={Boolean(state.error)}
          autoSubmit
          onChange={(value) => {
            setCode(value);
            if (value) setDetecting(false);
          }}
        />

        {detecting && !code ? (
          <p className="mt-2 flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground">
            <Icon name="autorenew" className="text-sm motion-safe:animate-spin" />
            {t.auth.verify.detecting}
          </p>
        ) : null}

        <div className="mt-3 flex min-h-11 flex-wrap items-center gap-1.5 text-[13px]">
          <span className="text-muted-foreground">{t.auth.verify.noCode}</span>
          <button
            type="submit"
            formAction={resend}
            formNoValidate
            disabled={resending || seconds > 0}
            className="inline-flex min-h-11 items-center font-extrabold text-foreground underline underline-offset-2 disabled:text-muted-foreground disabled:no-underline"
          >
            {resending
              ? t.auth.shared.sending
              : seconds > 0
                ? fill(t.auth.verify.resendIn, { time: clock(seconds) })
                : t.auth.verify.resend}
          </button>
        </div>

        <FormError message={state.error || resent.error} />

        <Button type="submit" block className="mt-4" disabled={pending || !complete}>
          {pending ? t.auth.verify.verifying : t.auth.verify.verify}
        </Button>
      </form>
    </AuthShell>
  );
}

export default function VerifyPhonePage() {
  return (
    <Suspense>
      <VerifyPhoneForm />
    </Suspense>
  );
}
