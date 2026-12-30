"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Textarea } from "@/components/ui/input";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { submitPrivacyRequest, type PrivacyRequestState } from "./actions";

const KINDS = ["copy", "correct", "erase", "object", "withdraw", "other"] as const;

/** Choose what you would like, say more, send. */
export function PrivacyRequestForm() {
  const t = useT();
  const w = t.privacyRequests;
  const [state, action, pending] = useActionState<PrivacyRequestState, FormData>(submitPrivacyRequest, {});
  const [kind, setKind] = useState<string>("");
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) {
      form.current?.reset();
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clear the choice after a successful send
      setKind("");
    }
  }, [state]);

  return (
    <form ref={form} action={action} className="flex flex-col gap-3">
      <fieldset>
        <legend className="mb-2 text-sm font-extrabold">{w.kindLabel}</legend>
        <div className="overflow-hidden rounded-xl border border-border">
          {KINDS.map((k) => (
            <label
              key={k}
              className={cn(
                "flex min-h-[55px] cursor-pointer items-center gap-3 border-b border-border px-3.5 py-2.5 last:border-b-0 transition-colors hover:bg-formula",
                kind === k && "bg-formula",
              )}
            >
              <input
                type="radio"
                name="kind"
                value={k}
                checked={kind === k}
                onChange={() => setKind(k)}
                className="h-[18px] w-[18px] flex-none accent-[var(--color-control)]"
                required
              />
              <span className="min-w-0">
                <span className="block text-sm font-extrabold">{w.kinds[k].title}</span>
                <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{w.kinds[k].hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-extrabold">{w.detailsLabel}</span>
        <Textarea name="details" required minLength={5} maxLength={2000} placeholder={w.detailsPlaceholder} />
      </label>

      {state.error ? (
        <p role="alert" className="flex items-center gap-1.5 text-sm text-danger">
          <Icon name="error" className="text-base" />
          {state.error}
        </p>
      ) : null}
      {state.ok ? (
        <p role="status" className="flex items-center gap-1.5 text-sm text-success">
          <Icon name="check_circle" className="text-base" />
          {w.sent}
        </p>
      ) : null}

      <Button
        type="submit"
        block
        disabled={pending}
        confirm={{ title: w.confirmTitle, body: w.confirmBody, confirmLabel: w.send }}
      >
        {pending ? w.sending : w.send}
      </Button>
    </form>
  );
}
