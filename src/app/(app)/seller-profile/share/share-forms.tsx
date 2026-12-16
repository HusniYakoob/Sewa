"use client";

import { useActionState, useEffect, useState } from "react";
import { saveHandle, saveVisibility, type SellerFormState } from "../actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

/** The profile address: the part after /s/ in the seller's link. */
export function HandleForm({ handle, base }: { handle: string; base: string }) {
  const t = useT();
  const w = t.sp.share;
  const [state, action, pending] = useActionState<SellerFormState, FormData>(saveHandle, {});
  const [value, setValue] = useState(handle);
  useEffect(() => {
    if (state.ok) toast(w.handleSaved);
  }, [state, w.handleSaved]);
  const clean = value.toLowerCase().replace(/[^a-z0-9-]/g, "");
  return (
    <form action={action} className="flex flex-col gap-3">
      <Field label={w.handle} htmlFor="share-handle" hint={w.handleHint}>
        <div className="flex min-h-12 items-center overflow-hidden rounded-xl border border-border bg-surface-muted focus-within:border-foreground">
          <span className="flex-none pl-3.5 text-sm text-muted-foreground" data-no-marquee>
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
        <p role="alert" className="flex items-center gap-1.5 text-sm text-danger">
          <Icon name="error" className="text-base" />
          {state.error}
        </p>
      ) : null}
      <Button
        type="submit"
        variant="outline"
        block
        disabled={pending || clean === handle || clean.length < 3}
        confirm={{ title: w.askHandleTitle, body: w.askHandleBody, confirmLabel: w.handleSave }}
      >
        {pending ? t.seller.shared.saving : w.handleSave}
      </Button>
    </form>
  );
}

/** Public or Private: two choices, saved with a confirmation. */
export function VisibilityForm({ isPublic }: { isPublic: boolean }) {
  const t = useT();
  const w = t.sp.share;
  const [state, action, pending] = useActionState<SellerFormState, FormData>(saveVisibility, {});
  const [choice, setChoice] = useState<"public" | "private">(isPublic ? "public" : "private");
  const saved = isPublic ? "public" : "private";
  const options = [
    { value: "public" as const, label: w.publicLabel, body: w.publicBody, icon: "visibility" },
    { value: "private" as const, label: w.privateLabel, body: w.privateBody, icon: "lock" },
  ];
  return (
    <form action={action} className="flex flex-col gap-3">
      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">{w.visibility}</legend>
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
              choice === o.value ? "border-foreground bg-surface" : "border-border hover:bg-hover",
            )}
          >
            <input
              type="radio"
              name="visibility"
              value={o.value}
              checked={choice === o.value}
              onChange={() => setChoice(o.value)}
              className="mt-1 h-4 w-4 flex-none accent-[var(--control)]"
            />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 font-extrabold">
                <Icon name={o.icon} className="text-[16px]" />
                {o.label}
              </span>
              <span className="mt-0.5 block text-[13px] leading-relaxed text-muted-foreground">{o.body}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {state.error ? (
        <p role="alert" className="flex items-center gap-1.5 text-sm text-danger">
          <Icon name="error" className="text-base" />
          {state.error}
        </p>
      ) : null}
      <Button
        type="submit"
        block
        disabled={pending || choice === saved}
        confirm={
          choice === "private"
            ? { title: w.askPrivateTitle, body: w.askPrivateBody, confirmLabel: w.privateLabel }
            : { title: w.askPublicTitle, body: w.askPublicBody, confirmLabel: w.publicLabel }
        }
      >
        {pending ? t.seller.shared.saving : w.saveVisibility}
      </Button>
    </form>
  );
}
