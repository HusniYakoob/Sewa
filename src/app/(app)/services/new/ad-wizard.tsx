"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { createService, type ServiceFormState } from "../actions";
import { Icon } from "@/components/ui/icon";
import { formatLKR, priceMark } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";

type Subcategory = { id: string; name: string; category_id: string };
type Category = { id: string; name: string; subcategories: Subcategory[] };

const TIERS = ["basic", "standard", "premium"] as const;

type Guide = { category_id: string; subcategory_id: string | null; low: number; high: number };

export function AdWizard({ categories, guides = [] }: { categories: Category[]; guides?: Guide[] }) {
  const t = useT();
  const w = t.seller.wizard;
  const STEPS = [w.stepBasics, w.stepPhotos, w.stepPricing, w.stepReview];
  const TIER_LABEL: Record<(typeof TIERS)[number], string> = {
    basic: w.tierBasic,
    standard: w.tierStandard,
    premium: w.tierPremium,
  };
  const MARK = {
    low: { label: w.markLow, text: w.markLowText, cls: "text-warning" },
    good: { label: w.markGood, text: w.markGoodText, cls: "text-success" },
    high: { label: w.markHigh, text: w.markHighText, cls: "text-warning" },
  } as const;
  const [step, setStep] = useState(0);
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [subcategoryId, setSubcategoryId] = useState("");
  const [description, setDescription] = useState("");
  const [locationArea, setLocationArea] = useState("");
  const [prices, setPrices] = useState<Record<(typeof TIERS)[number], string>>({
    basic: "",
    standard: "",
    premium: "",
  });
  const [state, action, pending] = useActionState<ServiceFormState, FormData>(
    createService,
    {},
  );

  const subcategories = useMemo(
    () => categories.find((c) => c.id === categoryId)?.subcategories ?? [],
    [categories, categoryId],
  );
  // The subcategory's range if the admin set one, otherwise the category's.
  const guide = useMemo(
    () =>
      guides.find((g) => g.category_id === categoryId && g.subcategory_id === (subcategoryId || null)) ??
      guides.find((g) => g.category_id === categoryId && g.subcategory_id === null) ??
      null,
    [guides, categoryId, subcategoryId],
  );

  const canNext = [
    Boolean(title && categoryId),
    true,
    TIERS.every((tier) => Number(prices[tier]) > 0),
    true,
  ][step];

  return (
    <form action={action} className="flex min-h-dvh flex-col px-[22px] pb-24 pt-3">
      <input type="hidden" name="title" value={title} />
      <input type="hidden" name="category_id" value={categoryId} />
      <input type="hidden" name="subcategory_id" value={subcategoryId} />
      <input type="hidden" name="description" value={description} />
      <input type="hidden" name="location_area" value={locationArea} />
      {TIERS.map((tier) => (
        <input key={tier} type="hidden" name={`${tier}_price`} value={prices[tier]} />
      ))}
      <input type="hidden" name="basic_name" value="Basic" />
      <input type="hidden" name="standard_name" value="Standard" />
      <input type="hidden" name="premium_name" value="Premium" />
      <input type="hidden" name="publish" value="on" />

      <div className="flex items-center gap-3">
        <Link
          href="/services"
          aria-label={t.common.back}
          className="flex h-[42px] w-[42px] flex-none items-center justify-center rounded-full border border-border bg-surface"
        >
          <Icon name="arrow_back" />
        </Link>
        <p className="flex-1 text-[17px] font-extrabold">{fill(w.heading, { step: STEPS[step] })}</p>
        <span className="text-xs font-extrabold text-brand-text">{step + 1} / 4</span>
      </div>
      <div className="mt-3.5 flex gap-1.5">
        {STEPS.map((_, i) => (
          <span
            key={i}
            className={cn("h-1 flex-1 rounded-full", i <= step ? "bg-brand" : "bg-border")}
          />
        ))}
      </div>

      <div className="flex-1 py-5">
        {step === 0 ? (
          <div className="flex flex-col gap-4">
            <Field label={w.adTitle}>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={w.adTitlePlaceholder}
                className="h-12 w-full rounded-xl border-[1.5px] border-border bg-surface px-4 text-sm font-semibold placeholder:font-normal placeholder:text-muted-foreground focus-visible:border-brand focus-visible:outline-none"
              />
            </Field>
            <Field label={w.category}>
              <select
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setSubcategoryId("");
                }}
                className="h-12 w-full rounded-xl border-[1.5px] border-border bg-surface px-4 text-sm font-semibold focus-visible:border-brand focus-visible:outline-none"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            {subcategories.length > 0 ? (
              <Field label={w.subcategory}>
                <select
                  value={subcategoryId}
                  onChange={(e) => setSubcategoryId(e.target.value)}
                  className="h-12 w-full rounded-xl border-[1.5px] border-border bg-surface px-4 text-sm font-semibold focus-visible:border-brand focus-visible:outline-none"
                >
                  <option value="">{w.general}</option>
                  {subcategories.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}
            <Field label={w.area}>
              <input
                value={locationArea}
                onChange={(e) => setLocationArea(e.target.value)}
                placeholder={w.areaPlaceholder}
                className="h-12 w-full rounded-xl border-[1.5px] border-border bg-surface px-4 text-sm font-semibold placeholder:font-normal placeholder:text-muted-foreground focus-visible:border-brand focus-visible:outline-none"
              />
            </Field>
            <Field label={w.description}>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                placeholder={w.descriptionPlaceholder}
                className="w-full rounded-xl border-[1.5px] border-border bg-surface p-4 text-sm placeholder:text-muted-foreground focus-visible:border-brand focus-visible:outline-none"
              />
            </Field>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-tint">
              <Icon name="photo_camera" className="text-2xl text-brand-text" />
            </span>
            <p className="text-[15px] font-extrabold">{w.photosTitle}</p>
            <p className="max-w-[280px] text-xs leading-relaxed text-muted-foreground">
              {w.photosBody}
            </p>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="flex flex-col gap-3">
            {TIERS.map((tier) => (
              <div
                key={tier}
                className="rounded-2xl border-[1.5px] border-border bg-surface p-4"
              >
                <p className="text-[14.5px] font-extrabold capitalize">{TIER_LABEL[tier]}</p>
                <label className="mt-2 block text-xs font-bold text-muted-foreground">
                  {w.priceLabel}
                </label>
                <input
                  type="number"
                  min="1"
                  value={prices[tier]}
                  onChange={(e) => setPrices((p) => ({ ...p, [tier]: e.target.value }))}
                  placeholder="5000"
                  className="mt-1.5 h-11 w-full rounded-lg border-[1.5px] border-border bg-background px-3.5 text-sm font-semibold focus-visible:border-brand focus-visible:outline-none"
                />
                {(() => {
                  const mark = priceMark(Number(prices[tier]), guide);
                  if (!mark || !guide) return null;
                  return (
                    <p className="mt-2 text-xs leading-relaxed">
                      <span className={`font-extrabold ${MARK[mark].cls}`}>{MARK[mark].label}</span>{" "}
                      <span className="text-muted-foreground">
                        {MARK[mark].text}{" "}
                        {fill(w.usual, {
                          low: formatLKR(Number(guide.low)),
                          high: formatLKR(Number(guide.high)),
                        })}
                      </span>
                    </p>
                  );
                })()}
              </div>
            ))}
          </div>
        ) : null}

        {step === 3 ? (
          <div className="rounded-2xl border-[1.5px] border-border bg-surface p-4">
            <div className="h-[100px] rounded-xl bg-[linear-gradient(135deg,#834dfb,#6b2fe0)]" />
            <p className="mt-3 text-[15px] font-extrabold">{title || w.titleFallback}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {categories.find((c) => c.id === categoryId)?.name}
              {locationArea ? ` · ${locationArea}` : ""}
            </p>
            <div className="mt-3 flex flex-col gap-1.5">
              {TIERS.map((tier) => (
                <div key={tier} className="flex justify-between text-xs">
                  <span className="capitalize text-muted-foreground">{TIER_LABEL[tier]}</span>
                  <span className="font-bold">
                    {prices[tier] ? formatLKR(Number(prices[tier])) : "—"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {state.error ? (
          <p className="mt-3 flex items-center gap-1.5 text-sm text-danger">
            <Icon name="error" className="text-base" />
            {state.error}
          </p>
        ) : null}
      </div>

      <div className="flex gap-3 py-6">
        {step > 0 ? (
          <button
            type="button"
            onClick={() => setStep((s) => s - 1)}
            className="flex-1 rounded-2xl border-[1.5px] border-border py-4 text-[15px] font-extrabold"
          >
            {t.common.back}
          </button>
        ) : null}
        {step < 3 ? (
          <button
            type="button"
            disabled={!canNext}
            onClick={() => setStep((s) => s + 1)}
            className="flex-1 rounded-2xl bg-brand py-4 text-[15px] font-extrabold text-white disabled:opacity-40"
          >
            {t.seller.shared.continue}
          </button>
        ) : (
          <button
            type="submit"
            disabled={pending}
            className="flex-1 rounded-2xl bg-brand py-4 text-[15px] font-extrabold text-white disabled:opacity-60"
          >
            {pending ? w.publishing : w.publish}
          </button>
        )}
      </div>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-[13px] font-bold">{label}</label>
      {children}
    </div>
  );
}
