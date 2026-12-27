"use client";

import { StateArtwork } from "@/components/ui/state-artwork";
import { useActionState } from "react";
import { deleteAccount, type DeleteAccountState } from "./actions";
import { AppHeader } from "@/components/nav/app-header";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";
import { formatLKR } from "@/lib/pricing";

export function DeleteAccountForm({ credit = 0 }: { credit?: number }) {
  const t = useT();
  const [state, action, pending] = useActionState<DeleteAccountState, FormData>(
    deleteAccount,
    {},
  );
  const a = t.ask.deleteAccount;

  return (
    <div>
      <AppHeader
        title={t.account.delete.title}
        backHref="/settings"
        backLabel={t.account.settings.title}
      />

      <form action={action} className="px-5 pt-4">
        <div className="flex items-center gap-3">
          <StateArtwork name="delete" />
          <p className="text-muted-foreground">{t.account.delete.intro}</p>
        </div>

        <section className="mt-4 rounded-xl border border-danger-bg bg-danger-bg p-3.5">
          <h2 className="flex items-center gap-2 text-[17px] text-danger">
            <Icon name="warning" className="text-lg" />
            {t.account.delete.beforeTitle}
          </h2>
          <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-xs leading-relaxed text-foreground marker:text-danger">
            <li>{t.account.delete.rule1}</li>
            <li>{t.account.delete.rule2}</li>
            <li>{t.account.delete.rule3}</li>
            <li>{t.account.delete.rule4}</li>
            <li>{t.account.delete.rule5}</li>
            {credit > 0 ? <li className="font-bold">{fill(t.credit.lostOnDelete, { amount: formatLKR(credit) })}</li> : null}
          </ul>
        </section>

        {state.error ? (
          <p role="alert" className="mt-3 flex items-center gap-1.5 text-sm text-danger">
            <Icon name="error" className="text-base" />
            {state.error}
          </p>
        ) : null}

        <Button
          type="submit"
          variant="destructive"
          block
          disabled={pending}
          className="mt-5"
          confirm={{
            level: 3,
            tone: "danger",
            word: "DELETE",
            title: a.title,
            body: a.body,
            sureTitle: a.sureTitle,
            sureBody: a.sure,
            confirmLabel: a.ok,
          }}
        >
          {pending ? t.account.delete.deleting : t.account.delete.submit}
        </Button>
      </form>
    </div>
  );
}
