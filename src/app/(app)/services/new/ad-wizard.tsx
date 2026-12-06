"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { createService, type ServiceFormState } from "../actions";
import { Icon } from "@/components/ui/icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { formatLKR, priceMark } from "@/lib/pricing";
import { categoryArt } from "@/lib/category-art";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";

type Subcategory = { id: string; name: string; category_id: string };
type Category = { id: string; name: string; subcategories: Subcategory[] };

const TIERS = ["basic", "standard", "premium"] as const;

type Guide = { category_id: string; subcategory_id: string | null; low: number; high: number };

/** Select and textarea share the Input look: a quiet filled field that turns white on focus. */
const FIELD =
  "w-full rounded-lg border border-border bg-surface-muted px-3 text-sm font-semibold text-foreground placeholder:font-medium placeholder:text-muted-foreground transition-colors focus-visible:border-foreground focus-visible:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30";

export function AdWizard({ categories, guides = [] }: { categories: Category[]; guides?: Guide[] }) {
  const t = useT();
  const w = t.seller.wizard;
  const STEPS = [w.stepBasics, w.stepPhotos, w.stepPricing, w.stepReview];
  const INTROS = [w.introBasics, w.introPhotos, w.introPricing, w.introReview];
  const NEXT = [w.continuePhotos, w.continuePricing, w.previewAd];
  const TIER_LABEL: Record<(typeof TIERS)[number], string> = {
    basic: w.tierBasic,
    standard: w.tierStandard,
    premium: w.tierPremium,
  };
  const MARK = {
    low: { label: w.markLow, text: w.markLowText, variant: "warning" },
    good: { label: w.markGood, text: w.markGoodText, variant: "success" },
    high: { label: w.markHigh, text: w.markHighText, variant: "warning" },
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

  const categoryName = categories.find((c) => c.id === categoryId)?.name;
  const subcategoryName = subcategories.find((s) => s.id === subcategoryId)?.name;
  const cover = categoryArt(categoryName, subcategoryName, title);

  const canNext = [
    Boolean(title && categoryId),
    true,
    TIERS.every((tier) => Number(prices[tier]) > 0),
    true,
  ][step];

  return (
    <form action={action} className="px-5 pb-24 pt-4">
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

      {/* Header: back to My Service Ads on the first step, otherwise one step back */}
      {step === 0 ? (
        <Link
          href="/services"
          aria-label={t.seller.services.title}
          className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted transition-colors hover:bg-hover active:scale-95"
        >
          <Icon name="arrow_back" className="text-[20px]" />
        </Link>
      ) : (
        <button
          type="button"
          onClick={() => setStep((s) => s - 1)}
          aria-label={w.previousStep}
          className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted transition-colors hover:bg-hover active:scale-95"
        >
          <Icon name="arrow_back" className="text-[20px]" />
        </button>
      )}
      <h1 className="text-[31px] sm:text-[36px]">{w.title}</h1>
      <p className="mt-2 text-muted-foreground">{INTROS[step]}</p>

      {/* Wizard progress: current step in ink, finished steps in moss with a check */}
      <ol className="mb-[17px] mt-4 grid grid-cols-4 gap-1.5">
        {STEPS.map((label, i) => {
          const done = i < step;
          const current = i === step;
          return (
            <li
              key={label}
              aria-current={current ? "step" : undefined}
              className={cn(
                "flex min-w-0 flex-col items-center gap-1 text-center text-[11px]",
                current ? "font-extrabold text-foreground" : "text-muted-foreground",
              )}
            >
              <span
                className={cn(
                  "flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold",
                  current
                    ? "bg-brand text-brand-foreground"
                    : done
                      ? "bg-accent text-accent-foreground"
                      : "bg-surface-muted text-foreground",
                )}
              >
                {done ? <Icon name="check" className="text-[15px]" /> : i + 1}
              </span>
              <span className="break-words">{label}</span>
            </li>
          );
        })}
      </ol>

      {step === 0 ? (
        <div className="flex flex-col gap-3">
          <Field label={w.adTitle} htmlFor="ad-title">
            <Input
              id="ad-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={w.adTitlePlaceholder}
            />
          </Field>
          <Field label={w.category} htmlFor="ad-category">
            <select
              id="ad-category"
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setSubcategoryId("");
              }}
              className={cn(FIELD, "min-h-[46px]")}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          {subcategories.length > 0 ? (
            <Field label={w.subcategory} htmlFor="ad-subcategory">
              <select
                id="ad-subcategory"
                value={subcategoryId}
                onChange={(e) => setSubcategoryId(e.target.value)}
                className={cn(FIELD, "min-h-[46px]")}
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
          <Field label={w.area} htmlFor="ad-area">
            <Input
              id="ad-area"
              value={locationArea}
              onChange={(e) => setLocationArea(e.target.value)}
              placeholder={w.areaPlaceholder}
            />
          </Field>
          <Field label={w.description} htmlFor="ad-description">
            <textarea
              id="ad-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              placeholder={w.descriptionPlaceholder}
              className={cn(FIELD, "min-h-[85px] resize-y py-2.5 font-medium")}
            />
          </Field>
        </div>
      ) : null}

      {step === 1 ? (
        <section className="flex flex-col items-center gap-3 rounded-xl border border-border bg-surface-muted px-6 py-8 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-[10px] bg-surface">
            <Icon name="photo_camera" className="text-[22px]" />
          </span>
          <h3 className="text-[17px]">{w.photosTitle}</h3>
          <p className="max-w-[300px] text-xs leading-relaxed text-muted-foreground">{w.photosBody}</p>
        </section>
      ) : null}

      {step === 2 ? (
        <div className="flex flex-col gap-3">
          {guide ? (
            <section className="rounded-xl border border-border bg-surface-muted p-3.5">
              <h3 className="text-[17px]">{w.priceGuide}</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {fill(w.usual, {
                  low: formatLKR(Number(guide.low)),
                  high: formatLKR(Number(guide.high)),
                })}
              </p>
            </section>
          ) : null}
          {TIERS.map((tier) => {
            const mark = priceMark(Number(prices[tier]), guide);
            return (
              <Field key={tier} label={fill(w.tierPrice, { tier: TIER_LABEL[tier] })} htmlFor={`ad-price-${tier}`}>
                <Input
                  id={`ad-price-${tier}`}
                  type="number"
                  inputMode="numeric"
                  min="1"
                  value={prices[tier]}
                  onChange={(e) => setPrices((p) => ({ ...p, [tier]: e.target.value }))}
                  placeholder="5000"
                />
                {mark && guide ? (
                  <p className="flex flex-wrap items-center gap-1.5 text-xs leading-relaxed">
                    <Badge variant={MARK[mark].variant}>{MARK[mark].label}</Badge>
                    <span className="text-muted-foreground">{MARK[mark].text}</span>
                  </p>
                ) : null}
              </Field>
            );
          })}
        </div>
      ) : null}

      {step === 3 ? (
        <div>
          <div className="h-[210px] overflow-hidden rounded-xl bg-surface-muted">
            {cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={cover} alt="" className="h-full w-full object-cover" style={{ objectPosition: "center 35%" }} />
            ) : (
              <span className="flex h-full w-full items-center justify-center">
                <Icon name="home_repair_service" className="text-[30px] text-muted-foreground" />
              </span>
            )}
          </div>
          <section className="mt-2.5 rounded-xl border border-border bg-surface p-3.5">
            <h3 className="break-words text-[17px]">{title || w.titleFallback}</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {categoryName}
              {subcategoryName ? ` · ${subcategoryName}` : ""}
              {locationArea ? ` · ${locationArea}` : ""}
            </p>
            {description ? (
              <p className="mt-1.5 line-clamp-3 whitespace-pre-line text-[13px] text-muted-foreground">
                {description}
              </p>
            ) : null}
            <ul className="mt-3 border-t border-border">
              {TIERS.map((tier) => (
                <li key={tier} className="flex min-h-[55px] items-center gap-[11px] border-b border-border py-[11px] last:border-b-0">
                  <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
                    <Icon name="work" className="text-[17px]" />
                  </span>
                  <b className="min-w-0 flex-1 font-extrabold">{fill(w.tierPackage, { tier: TIER_LABEL[tier] })}</b>
                  <span className="whitespace-nowrap text-[13px] font-extrabold">
                    {prices[tier] ? formatLKR(Number(prices[tier])) : "-"}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      ) : null}

      {state.error ? (
        <p role="alert" className="mt-3 flex items-center gap-1.5 text-sm text-danger">
          <Icon name="error" className="text-base" />
          {state.error}
        </p>
      ) : null}

      <div className="mt-4">
        {step < 3 ? (
          <Button type="button" block disabled={!canNext} onClick={() => setStep((s) => s + 1)}>
            {NEXT[step]}
          </Button>
        ) : (
          <Button type="submit" block disabled={pending}>
            <Icon name="auto_awesome" />
            {pending ? w.publishing : w.publish}
          </Button>
        )}
      </div>
    </form>
  );
}
