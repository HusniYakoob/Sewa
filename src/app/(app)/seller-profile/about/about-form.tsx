"use client";

import { useActionState, useState } from "react";
import { saveAbout, type SellerFormState } from "../actions";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Icon } from "@/components/ui/icon";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

/** Headline and About: the public words at the top of the profile and card. */
export function AboutForm({
  headline,
  description,
  gender,
}: {
  headline: string;
  description: string;
  gender: "woman" | "man" | "";
}) {
  const t = useT();
  const w = t.sp.about;
  const [state, action, pending] = useActionState<SellerFormState, FormData>(saveAbout, {});
  const [line, setLine] = useState(headline);
  const [g, setG] = useState(gender);
  const tv = t.visits;
  const genders: ["woman" | "man" | "", string][] = [
    ["woman", tv.sellerWoman],
    ["man", tv.sellerMan],
    ["", tv.sellerNone],
  ];
  return (
    <form action={action} className="flex flex-col gap-4 px-5 pt-5">
      <Field label={w.headline} htmlFor="about-headline" hint={`${w.headlineHint} ${line.length}/80`}>
        <Input
          id="about-headline"
          name="headline"
          value={line}
          onChange={(e) => setLine(e.target.value.slice(0, 80))}
          maxLength={80}
          placeholder={w.headlinePlaceholder}
          autoComplete="off"
        />
      </Field>
      <Field label={w.bio} htmlFor="about-bio" hint={w.bioHint}>
        <Textarea
          id="about-bio"
          name="description"
          rows={7}
          maxLength={2000}
          defaultValue={description}
          placeholder={w.bioPlaceholder}
        />
      </Field>
      <fieldset>
        <legend className="text-sm font-extrabold">{tv.sellerLabel}</legend>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{tv.sellerHint}</p>
        <div className="mt-2.5 overflow-hidden rounded-xl border border-border">
          {genders.map(([value, label]) => (
            <label
              key={value || "none"}
              className={cn(
                "flex min-h-[52px] cursor-pointer items-center gap-3 border-b border-border px-3.5 py-2.5 text-sm font-extrabold last:border-b-0 transition-colors hover:bg-formula",
                g === value && "bg-formula",
              )}
            >
              <input
                type="radio"
                name="gender"
                value={value}
                checked={g === value}
                onChange={() => setG(value)}
                className="h-[18px] w-[18px] flex-none accent-[var(--color-control)]"
              />
              {label}
            </label>
          ))}
        </div>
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
        disabled={pending}
        confirm={{ title: w.askTitle, body: w.askBody, confirmLabel: w.save }}
      >
        {pending ? t.seller.shared.saving : w.save}
      </Button>
    </form>
  );
}
