"use client";

import { useActionState, useState } from "react";
import { saveVisits, type VisitsState } from "./actions";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

type Choice = "any" | "women" | "men";
const CHOICES: Choice[] = ["any", "women", "men"];

/** Anyone, women providers only or men providers only, as radio cards. */
export function VisitsForm({ current }: { current: Choice }) {
  const t = useT();
  const w = t.visits;
  const [state, action, pending] = useActionState<VisitsState, FormData>(saveVisits, {});
  const [choice, setChoice] = useState<Choice>(current);
  const label = { any: [w.optAnyone, w.optAnyoneHint], women: [w.optWomen, w.optWomenHint], men: [w.optMen, w.optMenHint] };
  return (
    <form action={action} className="flex flex-col gap-4">
      <fieldset>
        <legend className="sr-only">{w.title}</legend>
        <div className="overflow-hidden rounded-xl border border-border">
          {CHOICES.map((c) => (
            <label
              key={c}
              className={cn(
                "flex min-h-[55px] cursor-pointer items-center gap-3 border-b border-border px-3.5 py-2.5 last:border-b-0 transition-colors hover:bg-formula",
                choice === c && "bg-formula",
              )}
            >
              <input
                type="radio"
                name="choice"
                value={c}
                checked={choice === c}
                onChange={() => setChoice(c)}
                className="h-[18px] w-[18px] flex-none accent-[var(--color-control)]"
              />
              <span className="min-w-0">
                <span className="block text-sm font-extrabold">{label[c][0]}</span>
                <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{label[c][1]}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <p className="flex gap-2 rounded-xl bg-surface-muted p-3 text-xs leading-relaxed text-muted-foreground">
        <Icon name="info" className="mt-px flex-none text-[16px]" />
        {w.note}
      </p>

      {state.error ? (
        <p role="alert" className="flex items-center gap-1.5 text-sm text-danger">
          <Icon name="error" className="text-base" />
          {state.error}
        </p>
      ) : null}
      {state.ok ? (
        <p role="status" className="flex items-center gap-1.5 text-sm text-success">
          <Icon name="check_circle" className="text-base" />
          {w.saved}
        </p>
      ) : null}

      <Button type="submit" block disabled={pending} confirm={{ title: w.askTitle, body: w.askBody, confirmLabel: w.save }}>
        {pending ? t.seller.shared.saving : w.save}
      </Button>
    </form>
  );
}
