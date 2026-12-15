"use client";

import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/client";

/** Posts the signed params to PayHere's hosted checkout (sandbox or live). */
export function PayForm({
  checkoutUrl,
  fields,
  label,
}: {
  checkoutUrl: string;
  fields: Record<string, string>;
  label: string;
}) {
  const a = useT().ask.pay;
  return (
    <form action={checkoutUrl} method="post">
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <Button type="submit" block confirm={{ title: a.title, body: a.body, confirmLabel: label }}>
        <Icon name="lock" /> {label}
      </Button>
    </form>
  );
}
