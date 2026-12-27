"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";
import { formatLKR } from "@/lib/pricing";
import { payWithCredit, setCreditUse, type CreditState } from "@/lib/server/credit-actions";
import { ErrorLine } from "@/app/(app)/booking/[id]/booking-ui";

/**
 * Checkout: use Sewa Credit or not. The credit is only taken when the
 * payment is recorded, so turning it on here takes nothing yet.
 */
export function CreditPanel({
  bookingId,
  balance,
  used,
}: {
  bookingId: string;
  balance: number;
  used: number;
}) {
  const c = useT().credit;
  const [state, action, pending] = useActionState<CreditState, FormData>(setCreditUse, {});
  const on = used > 0;
  return (
    <form
      action={action}
      className="rounded-xl border border-border bg-surface p-3.5"
      aria-busy={pending || undefined}
    >
      <input type="hidden" name="booking_id" value={bookingId} />
      <input type="hidden" name="use" value={on ? "0" : "1"} />
      <div className="flex items-center gap-3">
        <span className="grid size-10 flex-none place-items-center rounded-full bg-brand-tint text-brand-tint-foreground">
          <Icon name="wallet" className="text-xl" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-extrabold">{c.useTitle}</p>
          <p className="text-xs text-muted-foreground">
            {fill(c.useBody, { amount: formatLKR(balance) })}
          </p>
        </div>
        <Button type="submit" size="sm" variant={on ? "secondary" : "primary"} loading={pending} disabled={pending}>
          {pending ? c.saving : on ? c.useOff : c.useOn}
        </Button>
      </div>
      {on ? <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">{c.creditNote}</p> : null}
      {state.error ? <ErrorLine text={state.error} className="mt-2.5" /> : null}
    </form>
  );
}

/** Credit covers the whole price: pay without a card. */
export function PayWithCreditButton({ bookingId, amount }: { bookingId: string; amount: number }) {
  const c = useT().credit;
  const [state, action, pending] = useActionState<CreditState, FormData>(payWithCredit, {});
  const label = fill(c.payWithCredit, { amount: formatLKR(amount) });
  return (
    <form action={action} className="flex flex-col gap-2.5">
      <input type="hidden" name="booking_id" value={bookingId} />
      {state.error ? <ErrorLine text={state.error} /> : null}
      <Button
        type="submit"
        block
        loading={pending}
        disabled={pending}
        confirm={{
          title: c.askPayCredit.title,
          body: fill(c.askPayCredit.body, { amount: formatLKR(amount) }),
          confirmLabel: label,
        }}
      >
        <Icon name="wallet" /> {pending ? c.paying : label}
      </Button>
    </form>
  );
}
