"use client";

import { backButtonClass } from "@/components/nav/header-classes";
import { useActionState, useState } from "react";
import { completeOnboarding, signOut, type OnboardingState } from "../(auth)/actions";
import { AuthShell, FormError } from "@/app/(auth)/parts";
import { HERO_HOME } from "@/app/(auth)/heroes";
import { AvatarUpload } from "@/components/avatar-upload";
import { LanguageSwitch } from "@/components/language-switch";
import { PlaceChooser } from "@/components/places/place-chooser";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Field, FieldHint, Input } from "@/components/ui/input";
import { useLocale, useT } from "@/i18n/client";
import { fill } from "@/i18n/format";
import { placeName, type PlaceOption } from "@/lib/place-names";
import { cn } from "@/lib/utils";

type Role = "buyer" | "seller";

/** "Step 1 of 3" with a bar for each step, the ones done filled in. */
export function StepMark({ step, total }: { step: number; total: number }) {
  const t = useT();
  return (
    <div className="mb-3">
      <div aria-hidden="true" className="mb-2 flex gap-1.5">
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={cn(
              "h-1 flex-1 rounded-full transition-colors duration-300",
              i < step ? "bg-foreground" : "bg-border",
            )}
          />
        ))}
      </div>
      <p className="text-[11px] font-extrabold uppercase text-muted-foreground">
        {fill(t.auth.role.step, { n: String(step), total: String(total) })}
      </p>
    </div>
  );
}

/** Two cards, one per way of using Sewa. Picking one only selects it; Continue moves on. */
function RoleCards({ role, onPick }: { role: Role | null; onPick: (r: Role) => void }) {
  const t = useT();
  const ROLES = [
    { value: "buyer" as const, icon: "home", title: t.auth.role.buyerTitle, subtitle: t.auth.role.buyerSubtitle },
    { value: "seller" as const, icon: "handyman", title: t.auth.role.sellerTitle, subtitle: t.auth.role.sellerSubtitle },
  ];
  return (
    <fieldset>
      <legend className="sr-only">{t.auth.role.title}</legend>
      <div className="flex flex-col gap-3">
        {ROLES.map((r) => {
          const on = role === r.value;
          return (
            <label
              key={r.value}
              className={cn(
                "flex min-h-[84px] cursor-pointer items-center gap-3.5 rounded-2xl border p-4 transition-[background-color,border-color,box-shadow] duration-200 has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring/30",
                on
                  ? "border-foreground bg-surface-muted shadow-[0_0_0_1px_var(--color-foreground)]"
                  : "border-border bg-background hover:bg-hover",
              )}
            >
              <input
                type="radio"
                name="role-pick"
                value={r.value}
                checked={on}
                onChange={() => onPick(r.value)}
                className="sr-only"
              />
              <span
                className={cn(
                  "flex h-12 w-12 flex-none items-center justify-center rounded-xl transition-colors duration-200",
                  on ? "bg-foreground text-background" : "bg-surface-muted text-foreground",
                )}
              >
                <Icon name={r.icon} className="text-[22px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-extrabold leading-snug">{r.title}</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">{r.subtitle}</span>
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  "flex h-6 w-6 flex-none items-center justify-center rounded-full border-2 transition-colors duration-200",
                  on ? "border-foreground bg-foreground text-background" : "border-border-strong",
                )}
              >
                {on ? <Icon name="check" className="text-[14px]" /> : null}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/**
 * New account setup: How Will You Use Sewa (two cards), then About You
 * (photo, name and, for a buyer, their area). Saving finishes the account;
 * the server then sends anyone without a verified phone to Add Your Phone
 * Number, the last step.
 */
export function Onboarding({
  name: startName,
  avatarUrl,
  phoneVerified,
  place: startPlace,
}: {
  name: string;
  avatarUrl: string | null;
  phoneVerified: boolean;
  place: PlaceOption | null;
}) {
  const t = useT();
  const locale = useLocale();
  const r = t.auth.role;
  const total = phoneVerified ? 2 : 3;
  const [step, setStep] = useState<1 | 2>(1);
  const [role, setRole] = useState<Role | null>(null);
  const [name, setName] = useState(startName);
  const [place, setPlace] = useState<PlaceOption | null>(startPlace);
  const [state, save, saving] = useActionState<OnboardingState, FormData>(completeOnboarding, {});

  function go(next: 1 | 2) {
    setStep(next);
    window.scrollTo({ top: 0 });
  }

  if (step === 1 || !role) {
    return (
      <AuthShell hero={HERO_HOME} backAction={signOut} corner={<LanguageSwitch />}>
        <header className="px-5 pt-4">
          <StepMark step={1} total={total} />
          <h1 className="font-display display-md">{r.title}</h1>
          <p className="mt-2 text-muted-foreground">{r.intro}</p>
        </header>
        <div className="px-5 pt-5">
          <RoleCards role={role} onPick={setRole} />
          <Button type="button" block className="mt-5" disabled={!role} onClick={() => go(2)}>
            {r.next}
          </Button>
        </div>
        <div className="mx-5 mt-5 flex items-start gap-3 rounded-xl border border-border bg-surface-muted p-3.5">
          <Icon name="shield" className="mt-0.5 text-[17px]" />
          <p className="text-xs leading-relaxed text-muted-foreground">{r.trust}</p>
        </div>
      </AuthShell>
    );
  }

  const seller = role === "seller";
  const last = total === 2;
  return (
    <AuthShell>
      <header className="px-5 pt-4">
        <StepMark step={2} total={total} />
        <div className="flex items-start gap-3">
          <button type="button" onClick={() => go(1)} aria-label={t.common.back} className={backButtonClass}>
            <Icon name="arrow_back" className="text-[20px]" />
          </button>
          <div className="flex min-h-11 min-w-0 flex-1 flex-col justify-center">
            <h1 className="font-display text-[26px] leading-tight lg:text-[34px]">{r.aboutTitle}</h1>
            <p className="mt-1 text-[14px] leading-snug text-muted-foreground">{seller ? r.aboutIntroSeller : r.aboutIntro}</p>
          </div>
        </div>
      </header>

      <div className="px-5 pt-6">
        <AvatarUpload name={name || startName} avatarUrl={avatarUrl} addLabel={r.addPhoto} />
        <FieldHint>{r.photoNote}</FieldHint>
      </div>

      <form action={save} className="flex flex-col gap-5 px-5 pt-6">
        <input type="hidden" name="role" value={role} />
        <input type="hidden" name="place_id" value={seller ? "" : (place?.id ?? "")} />

        <Field label={t.account.edit.fullName} htmlFor="onboard-name">
          <Input
            id="onboard-name"
            name="full_name"
            autoComplete="name"
            placeholder={r.namePlaceholder}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            required
          />
        </Field>

        {!seller ? (
          <Field label={r.areaLabel} htmlFor="onboard-area" hint={r.areaNote}>
            <PlaceChooser
              selectedIds={[place?.id ?? null]}
              onChoose={(p) => {
                if (p) setPlace(p);
              }}
              title={r.chooseArea}
              body={r.chooseAreaBody}
              popoverClassName="w-full sm:w-[360px]"
              trigger={({ ref, open, toggle }) => (
                <button
                  ref={ref}
                  id="onboard-area"
                  type="button"
                  aria-haspopup="dialog"
                  aria-expanded={open}
                  onClick={toggle}
                  className={cn(
                    "flex min-h-12 w-full items-center gap-3 rounded-xl border bg-surface-muted px-4 text-left text-sm font-semibold transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30",
                    open ? "border-foreground" : "border-border",
                  )}
                >
                  <Icon name="location_on" className="flex-none text-[1.2rem] text-muted-foreground" />
                  <span className={cn("min-w-0 flex-1 truncate", !place && "font-medium text-muted-foreground/55")}>
                    {place ? placeName(place, locale) : r.areaPlaceholder}
                  </span>
                  <Icon
                    name="expand_more"
                    className={cn("flex-none text-[18px] transition-transform duration-200", open && "rotate-180")}
                  />
                </button>
              )}
            />
          </Field>
        ) : null}

        <FormError message={state.error} />

        <Button type="submit" block disabled={saving || !name.trim()} aria-busy={saving}>
          {saving ? r.saving : last ? r.start : r.next}
        </Button>
      </form>
    </AuthShell>
  );
}
