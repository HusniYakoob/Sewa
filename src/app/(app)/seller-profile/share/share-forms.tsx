"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveHandle, saveVisibility, type SellerFormState } from "../actions";
import { Button } from "@/components/ui/button";
import { ButtonBase } from "@/components/ui/button-base";
import { Field, Input } from "@/components/ui/input";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

/** The profile address: the part after /s/ in the seller's link. */
export function HandleForm({ handle, base }: { handle: string; base: string }) {
  const t = useT();
  const w = t.sp.share;
  const [state, action, pending] = useActionState<SellerFormState, FormData>(
    saveHandle,
    {},
  );
  const [value, setValue] = useState(handle);
  useEffect(() => {
    if (state.ok) toast(w.handleSaved);
  }, [state, w.handleSaved]);
  const clean = value.toLowerCase().replace(/[^a-z0-9-]/g, "");
  return (
    <form action={action} className="flex flex-col gap-3">
      <Field label={w.handle} htmlFor="share-handle" hint={w.handleHint}>
        <div className="flex min-h-12 items-center overflow-hidden rounded-xl border border-border bg-surface-muted focus-within:border-foreground">
          <span
            className="flex-none pl-3.5 text-sm text-muted-foreground"
            data-no-marquee
          >
            {base}/s/
          </span>
          <Input
            id="share-handle"
            name="handle"
            value={clean}
            onChange={(e) => setValue(e.target.value.slice(0, 30))}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={30}
            className="min-w-0 flex-1 rounded-none border-0 bg-transparent pl-0.5 focus-visible:ring-0"
          />
        </div>
      </Field>
      {state.error ? (
        <p
          role="alert"
          className="flex items-center gap-1.5 text-sm text-danger"
        >
          <Icon name="error" className="text-base" />
          {state.error}
        </p>
      ) : null}
      <Button
        type="submit"
        variant="outline"
        block
        disabled={pending || clean === handle || clean.length < 3}
        confirm={{
          title: w.askHandleTitle,
          body: w.askHandleBody,
          confirmLabel: w.handleSave,
        }}
      >
        {pending ? t.seller.shared.saving : w.handleSave}
      </Button>
    </form>
  );
}

/**
 * Public or Private as one switch row (on the Seller Profile screen): on is
 * Public. It asks first, then saves straight away.
 */
export function VisibilitySwitch({ isPublic }: { isPublic: boolean }) {
  const t = useT();
  const w = t.sp.share;
  const h = t.sp.hub;
  const router = useRouter();
  const [on, setOn] = useState(isPublic);
  const [busy, setBusy] = useState(false);
  const [, start] = useTransition();
  return (
    <div className="flex min-h-[58px] items-center gap-[11px] border-b border-border py-[11px]">
      <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
        <Icon name={on ? "visibility" : "lock"} className="text-[17px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span
          id="visibility-label"
          className="block font-extrabold leading-snug"
        >
          {h.rowVisibility}
        </span>
        <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
          {on ? h.rowVisibilityPublic : h.rowVisibilityPrivate}
        </span>
      </span>
      <ButtonBase
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby="visibility-label"
        loading={busy}
        confirm={
          on
            ? {
                title: w.askPrivateTitle,
                body: w.askPrivateBody,
                sureBody: w.askPrivateSure,
                confirmLabel: w.makePrivate,
                level: 2,
              }
            : {
                title: w.askPublicTitle,
                body: w.askPublicBody,
                sureBody: w.askPublicSure,
                confirmLabel: w.makePublic,
                level: 2,
              }
        }
        onClick={async () => {
          setBusy(true);
          const form = new FormData();
          form.set("visibility", on ? "private" : "public");
          const res = await saveVisibility({}, form);
          setBusy(false);
          if (res.error) {
            toast(res.error);
            return;
          }
          setOn(!on);
          start(() => router.refresh());
        }}
        className={cn(
          "relative inline-flex h-8 w-[52px] flex-none items-center rounded-full border transition-colors",
          on
            ? "border-control bg-control"
            : "border-border-strong bg-surface-muted",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "absolute top-1/2 h-6 w-6 -translate-y-1/2 rounded-full bg-surface shadow-sm transition-[left] duration-200",
            on ? "left-[24px]" : "left-[3px]",
          )}
        />
      </ButtonBase>
    </div>
  );
}
