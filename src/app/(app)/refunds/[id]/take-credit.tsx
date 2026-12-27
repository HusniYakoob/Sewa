"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";
import { formatLKR } from "@/lib/pricing";
import { takeRefundAsCredit, type CreditState } from "@/lib/server/credit-actions";
import { ErrorLine, Notice } from "@/app/(app)/booking/[id]/booking-ui";

/** A refund waiting to be sent to the card can be taken as Sewa Credit now. */
export function TakeAsCredit({ refundId, amount }: { refundId: string; amount: number }) {
  const c = useT().credit;
  const [state, action, pending] = useActionState<CreditState, FormData>(takeRefundAsCredit, {});
  if (state.ok) {
    return (
      <Notice tone="success" icon="check_circle">
        {state.message}
      </Notice>
    );
  }
  const money = formatLKR(amount);
  const label = fill(c.takeButton, { amount: money });
  return (
    <form action={action} className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-3.5 print:hidden">
      <input type="hidden" name="refund_id" value={refundId} />
      <div className="flex items-start gap-3">
        <span className="grid size-10 flex-none place-items-center rounded-full bg-brand-tint text-brand-tint-foreground">
          <Icon name="wallet" className="text-xl" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-extrabold">{c.takeTitle}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{fill(c.takeBody, { amount: money })}</p>
        </div>
      </div>
      {state.error ? <ErrorLine text={state.error} /> : null}
      <Button
        type="submit"
        variant="secondary"
        block
        loading={pending}
        disabled={pending}
        confirm={{ title: c.askTake.title, body: fill(c.askTake.body, { amount: money }), confirmLabel: label }}
      >
        {pending ? c.takeBusy : label}
      </Button>
    </form>
  );
}
