"use client";

import { useActionState } from "react";
import { updateBankDetails, type EarningsState } from "../actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Icon } from "@/components/ui/icon";
import { useT } from "@/i18n/client";
import { BANK_WORD } from "../bank-word";

export function BankForm({
  defaults,
}: {
  defaults: {
    name: string;
    number: string;
    bank: string;
    branch: string;
  };
}) {
  const t = useT();
  const b = t.seller.bank;
  const [state, action, pending] = useActionState<EarningsState, FormData>(
    updateBankDetails,
    {},
  );

  return (
    <form action={action} className="flex flex-col gap-3 px-5 pt-4">
      <Field label={b.holder} htmlFor="bank_account_name" hint={b.numberHint}>
        <Input id="bank_account_name" name="bank_account_name" defaultValue={defaults.name} placeholder={t.ph.accountName} required />
      </Field>
      <Field label={b.number} htmlFor="bank_account_number">
        <Input
          id="bank_account_number"
          name="bank_account_number"
          inputMode="numeric"
          autoComplete="off"
          defaultValue={defaults.number}
          placeholder={t.ph.accountNumber}
          required
        />
      </Field>
      <Field label={b.bank} htmlFor="bank_name">
        <Input id="bank_name" name="bank_name" placeholder={b.bankPlaceholder} defaultValue={defaults.bank} required />
      </Field>
      <Field label={b.branch} htmlFor="bank_branch">
        <Input id="bank_branch" name="bank_branch" defaultValue={defaults.branch} placeholder={t.ph.branch} />
      </Field>

      {state.error ? (
        <p role="alert" className="flex items-center gap-1.5 text-sm text-danger">
          <Icon name="error" className="text-base" />
          {state.error}
        </p>
      ) : null}

      <Button
        type="submit"
        block
        disabled={pending}
        className="mt-1"
        confirm={{
          level: 3,
          word: BANK_WORD,
          title: t.ask.bank.title,
          body: t.ask.bank.body,
          sureBody: t.ask.bank.sure,
          confirmLabel: b.save,
        }}
      >
        {pending ? t.seller.shared.saving : b.save}
      </Button>
    </form>
  );
}
