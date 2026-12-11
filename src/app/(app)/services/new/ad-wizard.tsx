"use client";

import { artImg } from "@/lib/art-image";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createService, type ServiceFormState } from "../actions";
import { addServicePhoto } from "../photo-actions";
import { PhotoGrid } from "../photo-grid";
import { MAX_SERVICE_PHOTOS } from "../photo-url";
import { shrinkPhoto } from "@/lib/client-images";
import { Icon } from "@/components/ui/icon";
import { AppHeader } from "@/components/nav/app-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { MIN_HOURS_OPTIONS, formatLKR, priceMark } from "@/lib/pricing";
import type { PriceUnit } from "@/lib/supabase/types";
import { categoryArt } from "@/lib/category-art";
import { subcategoryArt } from "@/lib/subcategory-art";
import { cn } from "@/lib/utils";
import { useLocale, useT } from "@/i18n/client";
import { PlaceChooser } from "@/components/places/place-chooser";
import { placeName, type PlaceOption } from "@/lib/place-names";
import { fill, hoursLabel } from "@/i18n/format";

type Subcategory = { id: string; name: string; category_id: string };
type Category = { id: string; name: string; subcategories: Subcategory[] };

const TIERS = ["basic", "standard", "premium"] as const;

type Guide = { category_id: string; subcategory_id: string | null; low: number; high: number };

/** A photo chosen in the wizard, already shrunk, kept in the browser until the ad exists. */
type PickedPhoto = { key: string; file: File; src: string };

type WizardState = ServiceFormState & { done?: boolean };

export function AdWizard({ categories, guides = [] }: { categories: Category[]; guides?: Guide[] }) {
  const t = useT();
  const locale = useLocale();
  const w = t.seller.wizard;
  const STEPS = [w.stepBasics, w.stepPhotos, w.stepPricing, w.stepReview];
  const [unit, setUnit] = useState<PriceUnit>("job");
  const [minHours, setMinHours] = useState<number>(1);
  const INTROS = [w.introBasics, w.introPhotos, unit === "hour" ? w.introPricingHour : w.introPricing, w.introReview];
  const priceText = (value: string) =>
    value ? (unit === "hour" ? fill(t.common.hourRate, { price: formatLKR(Number(value)) }) : formatLKR(Number(value))) : "-";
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
  const [place, setPlace] = useState<PlaceOption | null>(null);
  const [prices, setPrices] = useState<Record<(typeof TIERS)[number], string>>({
    basic: "",
    standard: "",
    premium: "",
  });
  const router = useRouter();
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [uploading, setUploading] = useState(0);
  // The submit handler reads the latest photos through this ref.
  const photosRef = useRef<PickedPhoto[]>([]);
  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);
  // Free the preview links when the wizard closes.
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.src)), []);

  async function addPhotos(files: File[]) {
    setPreparing(true);
    const picked: PickedPhoto[] = [];
    for (const file of files) {
      const small = await shrinkPhoto(file, 1600);
      picked.push({ key: `${Date.now()}-${Math.random().toString(36).slice(2)}`, file: small, src: URL.createObjectURL(small) });
    }
    setPhotos((list) => {
      const next = [...list, ...picked];
      next.slice(MAX_SERVICE_PHOTOS).forEach((p) => URL.revokeObjectURL(p.src));
      return next.slice(0, MAX_SERVICE_PHOTOS);
    });
    setPreparing(false);
  }

  function removePhoto(key: string) {
    setPhotos((list) => {
      list.filter((p) => p.key === key).forEach((p) => URL.revokeObjectURL(p.src));
      return list.filter((p) => p.key !== key);
    });
  }

  // Create the ad first; when photos were chosen, the server returns the new
  // ad's id instead of redirecting, and each photo is then sent on its own
  // (one request stays well under the 4 MB limit).
  const [state, action, pending] = useActionState<WizardState, FormData>(async (prev, formData) => {
    const chosen = photosRef.current;
    if (chosen.length > 0) formData.set("photos_pending", "1");
    const res = await createService(prev, formData);
    const serviceId = res.serviceId;
    if (!serviceId) return res;
    let failed = false;
    for (let i = 0; i < chosen.length; i++) {
      setUploading(i + 1);
      const fd = new FormData();
      fd.set("service_id", serviceId);
      fd.set("file", chosen[i].file);
      try {
        const r = await addServicePhoto(fd);
        if (r.error) failed = true;
      } catch {
        failed = true;
      }
    }
    router.push(failed ? `/services/${serviceId}/photos?added=partial` : "/services");
    return { done: true };
  }, {});
  const busy = pending || Boolean(state.done);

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
  const cover = photos[0]?.src ?? (categoryName && subcategoryName
    ? subcategoryArt(categoryName, subcategoryName)
    : categoryArt(categoryName, title));

  const canNext = [
    Boolean(title && categoryId && place),
    !preparing,
    TIERS.every((tier) => Number(prices[tier]) > 0),
    true,
  ][step];

  return (
    <form action={action} className="px-5 pb-24">
      <input type="hidden" name="title" value={title} />
      <input type="hidden" name="category_id" value={categoryId} />
      <input type="hidden" name="subcategory_id" value={subcategoryId} />
      <input type="hidden" name="description" value={description} />
      <input type="hidden" name="place_id" value={place?.id ?? ""} />
      {TIERS.map((tier) => (
        <input key={tier} type="hidden" name={`${tier}_price`} value={prices[tier]} />
      ))}
      <input type="hidden" name="price_unit" value={unit} />
      <input type="hidden" name="min_hours" value={unit === "hour" ? minHours : ""} />
      <input type="hidden" name="basic_name" value="Basic" />
      <input type="hidden" name="standard_name" value="Standard" />
      <input type="hidden" name="premium_name" value="Premium" />
      <input type="hidden" name="publish" value="on" />

      {/* Header: back to My Service Ads on the first step, otherwise one step back */}
      <AppHeader
        className="px-0"
        title={w.title}
        subtitle={INTROS[step]}
        {...(step === 0
          ? { backHref: "/services", backLabel: t.seller.services.title }
          : { onBack: () => setStep((s) => s - 1), backLabel: w.previousStep })}
      />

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
            <Select
              id="ad-category"
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setSubcategoryId("");
              }}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          {subcategories.length > 0 ? (
            <Field label={w.subcategory} htmlFor="ad-subcategory">
              <Select
                id="ad-subcategory"
                value={subcategoryId}
                onChange={(e) => setSubcategoryId(e.target.value)}
              >
                <option value="">{w.general}</option>
                {subcategories.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}
          <Field label={w.area} htmlFor="ad-area">
            <PlaceChooser
              selectedIds={[place?.id ?? null]}
              onChoose={(p) => {
                if (p) setPlace(p);
              }}
              title={w.chooseArea}
              body={w.chooseAreaBody}
              popoverClassName="w-full sm:w-[360px]"
              trigger={({ ref, open, toggle }) => (
                <button
                  ref={ref}
                  id="ad-area"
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
                    {place ? placeName(place, locale) : w.areaPlaceholder}
                  </span>
                  <Icon
                    name="expand_more"
                    className={cn("flex-none text-[18px] transition-transform duration-200", open && "rotate-180")}
                  />
                </button>
              )}
            />
          </Field>
          <Field label={w.description} htmlFor="ad-description">
            <Textarea
              id="ad-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              placeholder={w.descriptionPlaceholder}
              className="min-h-[85px] resize-y"
            />
          </Field>
        </div>
      ) : null}

      {step === 1 ? (
        <section className="rounded-xl border border-border bg-surface p-3.5">
          <div className="mb-3 flex items-start gap-3">
            <span className="flex h-10 w-10 flex-none items-center justify-center rounded-lg bg-surface-muted">
              <Icon name="photo_camera" className="text-[19px]" />
            </span>
            <div className="min-w-0">
              <h3 className="text-[17px]">{w.photosTitle}</h3>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{w.photosBody}</p>
            </div>
          </div>
          <PhotoGrid photos={photos} onAdd={addPhotos} onRemove={removePhoto} disabled={preparing || busy} />
          <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
            <Icon name="lock" className="mt-px flex-none text-[14px]" />
            {t.seller.photos.privacy}
          </p>
        </section>
      ) : null}

      {step === 2 ? (
        <div className="flex flex-col gap-3">
          <section aria-labelledby="ad-charge-by">
            <h3 id="ad-charge-by" className="mb-2 text-sm font-extrabold">
              {w.chargeBy}
            </h3>
            <div role="radiogroup" aria-labelledby="ad-charge-by" className="grid gap-2.5 sm:grid-cols-2">
              {(
                [
                  { value: "job", icon: "work", label: w.byJob, sub: w.byJobSub },
                  { value: "hour", icon: "schedule", label: w.byHour, sub: w.byHourSub },
                ] as const
              ).map((o) => {
                const on = unit === o.value;
                return (
                  <label
                    key={o.value}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 tap active:scale-[.98] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background",
                      on ? "border-foreground bg-surface-muted" : "border-border bg-surface hover:bg-hover",
                    )}
                  >
                    <input
                      type="radio"
                      name="charge_by"
                      value={o.value}
                      checked={on}
                      onChange={() => setUnit(o.value)}
                      className="sr-only"
                    />
                    <span
                      aria-hidden
                      className={cn(
                        "mt-0.5 h-[22px] w-[22px] flex-none rounded-full",
                        on ? "border-[6px] border-foreground bg-surface" : "border-2 border-border-strong",
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-[15px] font-extrabold">
                        <Icon name={o.icon} className="text-[17px]" />
                        {o.label}
                      </span>
                      <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{o.sub}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </section>
          {unit === "hour" ? (
            <Field label={w.minHours} htmlFor="ad-min-hours">
              <Select id="ad-min-hours" value={minHours} onChange={(e) => setMinHours(Number(e.target.value))}>
                {MIN_HOURS_OPTIONS.map((h) => (
                  <option key={h} value={h}>
                    {hoursLabel(h, t.common)}
                  </option>
                ))}
              </Select>
              <p className="text-xs leading-relaxed text-muted-foreground">{w.minHoursNote}</p>
            </Field>
          ) : null}
          {guide && unit === "job" ? (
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
            // The price guide is for a whole job, so it does not judge an hourly rate.
            const mark = unit === "job" ? priceMark(Number(prices[tier]), guide) : null;
            return (
              <Field
                key={tier}
                label={fill(unit === "hour" ? w.tierHourPrice : w.tierPrice, { tier: TIER_LABEL[tier] })}
                htmlFor={`ad-price-${tier}`}
              >
                <Input
                  id={`ad-price-${tier}`}
                  type="number"
                  inputMode="numeric"
                  min="1"
                  value={prices[tier]}
                  onChange={(e) => setPrices((p) => ({ ...p, [tier]: e.target.value }))}
                  placeholder={unit === "hour" ? "1500" : "5000"}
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
          <div className="overflow-hidden rounded-xl bg-surface-muted">
            {cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img {...artImg(cover, "(min-width: 1024px) 480px, (min-width: 640px) 536px, 94vw")} alt="" className="block h-auto w-full" />
            ) : (
              <span className="flex aspect-video w-full items-center justify-center">
                <Icon name="home_repair_service" className="text-[30px] text-muted-foreground" />
              </span>
            )}
          </div>
          <section className="mt-2.5 rounded-xl border border-border bg-surface p-3.5">
            <h3 className="break-words text-[17px]">{title || w.titleFallback}</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {categoryName}
              {subcategoryName ? ` · ${subcategoryName}` : ""}
              {place ? ` · ${placeName(place, locale)}` : ""}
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
                  <span className="whitespace-nowrap text-[13px] font-extrabold">{priceText(prices[tier])}</span>
                </li>
              ))}
              {unit === "hour" ? (
                <li className="flex min-h-[55px] items-center gap-[11px] py-[11px]">
                  <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
                    <Icon name="schedule" className="text-[17px]" />
                  </span>
                  <b className="min-w-0 flex-1 font-extrabold">{w.minHours}</b>
                  <span className="whitespace-nowrap text-[13px] font-extrabold">{hoursLabel(minHours, t.common)}</span>
                </li>
              ) : null}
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
          <Button type="submit" block disabled={busy}>
            <Icon name="auto_awesome" />
            {uploading > 0
              ? fill(w.uploadingPhotos, { n: uploading, total: photos.length })
              : busy
                ? w.publishing
                : w.publish}
          </Button>
        )}
      </div>
    </form>
  );
}
