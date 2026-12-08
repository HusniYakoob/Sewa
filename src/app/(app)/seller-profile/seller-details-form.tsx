"use client";

import { useActionState, useState } from "react";
import { updateSellerDetails, type SellerDetailsState } from "./actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { Icon } from "@/components/ui/icon";
import { PlaceChooser } from "@/components/places/place-chooser";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";
import { cn } from "@/lib/utils";

const MAX_AREAS = 20;

/** A service area chip: a place chosen now (`id`), or a name saved before the places list. */
type Area = { label: string; id?: string };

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
  const [areas, setAreas] = useState<Area[]>(() => serviceAreas.map((label) => ({ label })));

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

      <Field label={p.areas} hint={p.areasHint}>
        {/* Place names are proper nouns, saved and shown in English like the ads' areas. */}
        <ul className="flex flex-wrap items-center gap-1.5">
          {areas.map((a) => (
            <li
              key={a.id ?? `text:${a.label}`}
              className="inline-flex min-h-9 max-w-full items-center gap-1 rounded-full bg-surface-muted pl-3 pr-1 text-xs font-extrabold text-foreground"
            >
              <Icon name="location_on" className="flex-none text-[14px]" />
              <span className="min-w-0 truncate">{a.label}</span>
              {a.id ? (
                <input type="hidden" name="area_id" value={a.id} />
              ) : (
                <input type="hidden" name="area_keep" value={a.label} />
              )}
              <button
                type="button"
                onClick={() => setAreas((list) => list.filter((x) => x !== a))}
                aria-label={fill(p.removeArea, { area: a.label })}
                className="flex h-7 w-7 flex-none items-center justify-center rounded-full hover:bg-hover tap active:scale-95"
              >
                <Icon name="close" className="text-[14px]" />
              </button>
            </li>
          ))}
          {areas.length < MAX_AREAS ? (
            <li>
              <PlaceChooser
                selectedIds={areas.map((a) => a.id ?? "")}
                onChoose={(place) => {
                  if (!place) return;
                  setAreas((list) =>
                    list.some((x) => x.id === place.id || x.label === place.name)
                      ? list
                      : [...list, { label: place.name, id: place.id }],
                  );
                }}
                title={p.chooseArea}
                trigger={({ ref, open, toggle }) => (
                  <button
                    ref={ref}
                    type="button"
                    aria-haspopup="dialog"
                    aria-expanded={open}
                    onClick={toggle}
                    className={cn(
                      "inline-flex min-h-9 items-center gap-1 rounded-full border border-dashed px-3 text-xs font-extrabold hover:bg-hover tap active:scale-[.98]",
                      open ? "border-foreground" : "border-border-strong",
                    )}
                  >
                    <Icon name="add" className="text-[15px]" />
                    {p.areasPlaceholder}
                  </button>
                )}
              />
            </li>
          ) : null}
        </ul>
      </Field>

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
