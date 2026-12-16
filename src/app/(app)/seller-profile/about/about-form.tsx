"use client";

import { useActionState, useState } from "react";
import { saveAbout, type SellerFormState } from "../actions";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Icon } from "@/components/ui/icon";
import { useT } from "@/i18n/client";

/** Headline and About: the public words at the top of the profile and card. */
export function AboutForm({ headline, description }: { headline: string; description: string }) {
  const t = useT();
  const w = t.sp.about;
  const [state, action, pending] = useActionState<SellerFormState, FormData>(saveAbout, {});
  const [line, setLine] = useState(headline);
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
