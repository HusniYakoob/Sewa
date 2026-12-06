"use client";

import { useActionState, useState } from "react";
import { updateSellerDetails, type SellerDetailsState } from "./actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Icon } from "@/components/ui/icon";
import { useT } from "@/i18n/client";

export function SellerDetailsForm({
  description,
  serviceAreas,
}: {
  description: string;
  serviceAreas: string[];
}) {
  const t = useT();
  const p = t.seller.profile;
  const [state, action, pending] = useActionState<SellerDetailsState, FormData>(
    updateSellerDetails,
    {},
  );
  const [areasInput, setAreasInput] = useState(serviceAreas.join(", "));
  const chips = areasInput
    .split(",")
    .map((a) => a.trim())
    .filter(Boolean);

  return (
    <form action={action} className="flex flex-col gap-3">
      <Field
        label={p.about}
        htmlFor="description"
        hint={p.aboutHint}
      >
        <textarea
          id="description"
          name="description"
          rows={5}
          defaultValue={description}
          placeholder={p.aboutPlaceholder}
          className="min-h-[85px] w-full resize-y rounded-lg border border-border bg-surface-muted px-3 py-2.5 text-sm font-medium text-foreground placeholder:font-medium placeholder:text-muted-foreground transition-colors focus-visible:border-foreground focus-visible:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
        />
      </Field>

      <Field
        label={p.areas}
        htmlFor="service_areas"
        hint={p.areasHint}
      >
        <Input
          id="service_areas"
          name="service_areas"
          type="text"
          value={areasInput}
          onChange={(e) => setAreasInput(e.target.value)}
          placeholder={p.areasPlaceholder}
        />
      </Field>

      {chips.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {chips.map((area) => (
            <span
              key={area}
              className="inline-flex min-h-8 items-center gap-1 rounded-full bg-surface-muted px-3 text-xs font-extrabold text-foreground"
            >
              <Icon name="location_on" className="text-[14px]" />
              {area}
            </span>
          ))}
        </div>
      ) : null}

      {state.error ? (
        <p role="alert" className="flex items-center gap-1.5 text-sm text-danger">
          <Icon name="error" className="text-base" />
          {state.error}
        </p>
      ) : null}

      <Button type="submit" block disabled={pending} className="mt-1">
        {pending ? t.seller.shared.saving : p.save}
      </Button>
    </form>
  );
}
