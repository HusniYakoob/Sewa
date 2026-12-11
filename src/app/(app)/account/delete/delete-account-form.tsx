"use client";

import { StateArtwork } from "@/components/ui/state-artwork";
import { useActionState, useState } from "react";
import { deleteAccount, type DeleteAccountState } from "./actions";
import { AppHeader } from "@/components/nav/app-header";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Input, FieldLabel } from "@/components/ui/input";
import { useT } from "@/i18n/client";

export function DeleteAccountForm() {
  const t = useT();
  const [state, action, pending] = useActionState<DeleteAccountState, FormData>(
    deleteAccount,
    {},
  );
  const [confirm, setConfirm] = useState("");
  const [confirmBefore, confirmAfter = ""] = t.account.delete.typeToConfirm.split("{word}");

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
          </ul>
        </section>

        <FieldLabel htmlFor="delete-confirm" className="mt-5">
          {confirmBefore}
          <span className="font-mono">DELETE</span>
          {confirmAfter}
        </FieldLabel>
        <Input
          id="delete-confirm"
          name="confirm"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="off"
          placeholder="DELETE"
          autoCapitalize="characters"
          spellCheck={false}
          className="tracking-wide"
        />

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
          disabled={pending || confirm !== "DELETE"}
          className="mt-5"
        >
          {pending ? t.account.delete.deleting : t.account.delete.submit}
        </Button>
      </form>
    </div>
  );
}
