"use client";

import Link from "next/link";
import { artImg } from "@/lib/art-image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { saveAd, type ServiceFormState } from "../actions";
import { addServicePhoto, removeServicePhoto } from "../photo-actions";
import { PhotoGrid } from "../photo-grid";
import { MAX_SERVICE_PHOTOS } from "../photo-url";
import {
  MAX_AREAS,
  MAX_DESCRIPTION,
  MIN_DESCRIPTION,
  OTHER,
  SMALL_PHOTO_WIDTH,
  type AdArea,
  type AdStep,
  type DistrictOption,
} from "../ad-shared";
import { shrinkPhoto } from "@/lib/client-images";
import { findProblemIn } from "@/lib/content-filter";
import { Icon } from "@/components/ui/icon";
import { AppHeader } from "@/components/nav/app-header";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { StateArtwork } from "@/components/ui/state-artwork";
import { MIN_HOURS_OPTIONS, formatLKR, priceMark } from "@/lib/pricing";
import type { PriceUnit } from "@/lib/supabase/types";
import { listingArt } from "@/lib/subcategory-art";
import { cn } from "@/lib/utils";
import { useLocale, useT } from "@/i18n/client";
import { PlaceChooser } from "@/components/places/place-chooser";
import { districtName, placeName, type PlaceOption } from "@/lib/place-names";
import { fill, formatTime, hoursLabel } from "@/i18n/format";

type Subcategory = { id: string; name: string; slug: string; category_id: string; image_url?: string | null };
type Category = { id: string; name: string; slug: string; subcategories: Subcategory[] };
type Guide = { category_id: string; subcategory_id: string | null; low: number; high: number };

const TIERS = ["basic", "standard", "premium"] as const;
type Tier = (typeof TIERS)[number];
const STEP_KEYS = ["basics", "areas", "photos", "pricing", "review"] as const;

/** Where the seller's NIC is: verified, waiting for the console, turned down, or never sent. */
export type NicState = "approved" | "pending" | "rejected" | "none";
export type ReviewStatus = "draft" | "pending" | "approved" | "changes_needed" | "removed";

/** An area in the wizard, with what the screen needs to name it. */
export type AreaChoice =
  | { kind: "place"; place: PlaceOption }
  | { kind: "district"; district: DistrictOption };

/** A photo in the wizard: stored already (an edit) or chosen now and sent after the save. */
type WizPhoto = { key: string; src: string; file?: File; storedId?: string; small?: boolean; busy?: boolean };

/** An ad being edited, as the edit page loads it. */
export type AdInitial = {
  id: string;
  reviewStatus: ReviewStatus;
  status: "draft" | "active" | "paused";
  reviewNote: string | null;
  title: string;
  description: string;
  categoryId: string;
  subcategoryId: string;
  customCategory: string;
  customSubcategory: string;
  unit: PriceUnit;
  minHours: number;
  prices: Record<Tier, string>;
  included: Record<Tier, string>;
  areas: AreaChoice[];
  photos: { id: string; url: string }[];
};

type Done = { saved: NonNullable<ServiceFormState["saved"]>; waitingNic: boolean };

/**
 * Where a new ad's wizard left off before it moved to the ad's own edit page
 * (the move happens once the first save and its photo uploads are finished).
 */
export type Arrived = { step: number; done: Done | null; draftAt: number | null; photosFailed: boolean };

const COLOMBO = "Colombo";

function areaKey(a: AreaChoice): string {
  return a.kind === "place" ? `p:${a.place.id}` : `d:${a.district.name}`;
}

function newKey(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function AdWizard({
  categories,
  guides = [],
  districts,
  nic,
  setupDone = true,
  initial,
  arrived,
}: {
  categories: Category[];
  guides?: Guide[];
  districts: DistrictOption[];
  nic: NicState;
  setupDone?: boolean;
  initial?: AdInitial;
  arrived?: Arrived;
}) {
  const t = useT();
  const locale = useLocale();
  const w = t.seller.wizard;
  const sv = t.seller.services;
  const editing = Boolean(initial);
  const review = initial?.reviewStatus ?? "draft";
  // An ad Sewa already has (waiting or approved) is saved as a whole; a draft can be saved half done.
  const withSewa = review === "pending" || review === "approved";

  const STEPS = [w.stepBasics, w.stepAreas, w.stepPhotos, w.stepPricing, w.stepReview];
  const [step, setStep] = useState(arrived?.step ?? 0);
  const [reached, setReached] = useState(editing ? STEPS.length - 1 : 0);
  const [serviceId, setServiceId] = useState(initial?.id ?? "");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? "");
  const [subcategoryId, setSubcategoryId] = useState(initial?.subcategoryId ?? "");
  const [customCategory, setCustomCategory] = useState(initial?.customCategory ?? "");
  const [customSubcategory, setCustomSubcategory] = useState(initial?.customSubcategory ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [areas, setAreas] = useState<AreaChoice[]>(initial?.areas ?? []);
  const [unit, setUnit] = useState<PriceUnit>(initial?.unit ?? "job");
  const [minHours, setMinHours] = useState<number>(initial?.minHours ?? 1);
  const [prices, setPrices] = useState<Record<Tier, string>>(initial?.prices ?? { basic: "", standard: "", premium: "" });
  const [included, setIncluded] = useState<Record<Tier, string>>(
    initial?.included ?? { basic: "", standard: "", premium: "" },
  );
  const [photos, setPhotos] = useState<WizPhoto[]>(
    () => initial?.photos.map((p) => ({ key: p.id, src: p.url, storedId: p.id })) ?? [],
  );
  const [preparing, setPreparing] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(arrived?.photosFailed ? t.seller.photos.someFailedSaved : null);
  const [saving, setSaving] = useState<null | "draft" | "submit">(null);
  const [uploading, setUploading] = useState<{ n: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<Date | null>(arrived?.draftAt ? new Date(arrived.draftAt) : null);
  const [dirty, setDirty] = useState(false);
  const [done, setDone] = useState<Done | null>(arrived?.done ?? null);
  const router = useRouter();

  // The note of where the wizard left off is used once: tidy the address.
  useEffect(() => {
    if (arrived) history.replaceState(null, "", window.location.pathname);
  }, [arrived]);
  const top = useRef<HTMLDivElement>(null);

  // Every change marks the ad as having unsaved work.
  const touch =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setDirty(true);
      setSavedAt(null);
    };

  // The browser asks before leaving with unsaved work.
  useEffect(() => {
    if (!dirty || done) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty, done]);

  // The preview links of photos chosen now are freed when the wizard closes.
  const photosRef = useRef<WizPhoto[]>([]);
  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);
  useEffect(() => () => photosRef.current.forEach((p) => p.file && URL.revokeObjectURL(p.src)), []);

  const category = categories.find((c) => c.id === categoryId);
  const isOtherCategory = category?.slug === "other";
  const subcategories = useMemo(() => category?.subcategories ?? [], [category]);
  const isOtherSub = subcategoryId === OTHER;
  const subcategory = subcategories.find((s) => s.id === subcategoryId);
  const guide = useMemo(
    () =>
      guides.find((g) => g.category_id === categoryId && g.subcategory_id === (subcategory?.id ?? null)) ??
      guides.find((g) => g.category_id === categoryId && g.subcategory_id === null) ??
      null,
    [guides, categoryId, subcategory],
  );

  // Words and contact details that are not allowed, checked as the seller types.
  const fieldIssue = (text: string) => {
    const p = findProblemIn([text], { contacts: true });
    return p === "language" ? t.common.badWords : p === "contact" ? t.common.noContacts : null;
  };
  const textIssue = Boolean(
    findProblemIn([title, description, customCategory, customSubcategory, ...TIERS.map((tier) => included[tier])], {
      contacts: true,
    }),
  );

  const titleOk = title.trim().length >= 3;
  const otherOk =
    (!isOtherCategory || customCategory.trim().length >= 2) && (!isOtherSub || customSubcategory.trim().length >= 2);
  const descriptionOk = description.trim().length >= MIN_DESCRIPTION;
  const basicsOk = titleOk && Boolean(category) && otherOk && descriptionOk && !textIssue;
  const areasOk = areas.length > 0;
  const pricesOk = TIERS.every((tier) => Number(prices[tier]) > 0 && Number(prices[tier]) < 10_000_000);
  const canNext = [basicsOk, areasOk, !preparing, pricesOk && !textIssue, true][step];
  const canDraft = titleOk && Boolean(category) && !textIssue && !preparing;

  /** What still stops the ad being sent, each with the step that fixes it. */
  const missing: { text: string; step: number }[] = [];
  if (!titleOk) missing.push({ text: w.missingTitleText, step: 0 });
  if (!category) missing.push({ text: w.missingCategory, step: 0 });
  if (category && !otherOk) missing.push({ text: w.missingOther, step: 0 });
  if (!descriptionOk) missing.push({ text: fill(w.missingDescription, { count: MIN_DESCRIPTION }), step: 0 });
  if (textIssue) missing.push({ text: w.missingWords, step: 0 });
  if (!areasOk) missing.push({ text: w.missingAreas, step: 1 });
  if (!pricesOk) missing.push({ text: w.missingPrices, step: 3 });

  /** What a draft needs before it can be saved. */
  const draftMissing = missing.filter(
    (m) => m.text === w.missingTitleText || m.text === w.missingCategory || m.text === w.missingWords,
  );

  /**
   * Continue and Save Draft stay pressable: when something is unfinished,
   * pressing them lists what is missing instead of leaving a dead button.
   */
  const [needFor, setNeedFor] = useState<null | "step" | "draft">(null);
  const need = (needFor === "draft" ? draftMissing : needFor === "step" ? missing.filter((m) => m.step === step) : []).map(
    (m) => m.text,
  );
  function tryNext() {
    if (canNext) return go(step + 1);
    setNeedFor("step");
  }
  function tryDraft() {
    if (canDraft) return save("draft");
    setNeedFor("draft");
  }

  function go(next: number) {
    setStep(next);
    setReached((r) => Math.max(r, next));
    setError(null);
    setNeedFor(null);
    top.current?.scrollIntoView({ block: "start" });
  }

  // ---- Photos -------------------------------------------------------------
  async function addPhotos(files: File[]) {
    setPreparing(true);
    setPhotoError(null);
    const picked: WizPhoto[] = [];
    for (const file of files) {
      let small = false;
      try {
        const bmp = await createImageBitmap(file);
        small = Math.max(bmp.width, bmp.height) < SMALL_PHOTO_WIDTH;
        bmp.close();
      } catch {
        small = false;
      }
      const shrunk = await shrinkPhoto(file, 1600);
      picked.push({ key: newKey(), file: shrunk, src: URL.createObjectURL(shrunk), small });
    }
    setPhotos((list) => {
      const next = [...list, ...picked];
      next.slice(MAX_SERVICE_PHOTOS).forEach((p) => p.file && URL.revokeObjectURL(p.src));
      return next.slice(0, MAX_SERVICE_PHOTOS);
    });
    setDirty(true);
    setPreparing(false);
  }

  async function removePhoto(key: string) {
    const photo = photos.find((p) => p.key === key);
    if (!photo) return;
    setPhotoError(null);
    if (photo.storedId) {
      setPhotos((list) => list.map((p) => (p.key === key ? { ...p, busy: true } : p)));
      const res = await removeServicePhoto(photo.storedId);
      if (res.error) {
        setPhotoError(res.error);
        setPhotos((list) => list.map((p) => (p.key === key ? { ...p, busy: false } : p)));
        return;
      }
    } else {
      URL.revokeObjectURL(photo.src);
    }
    setPhotos((list) => list.filter((p) => p.key !== key));
  }

  /** Send the photos chosen in this visit, one by one, once the ad exists. */
  async function uploadNew(id: string): Promise<boolean> {
    const queue = photosRef.current.filter((p) => p.file && !p.storedId);
    let ok = true;
    for (let i = 0; i < queue.length; i++) {
      const photo = queue[i];
      setUploading({ n: i + 1, total: queue.length });
      setPhotos((list) => list.map((p) => (p.key === photo.key ? { ...p, busy: true } : p)));
      const fd = new FormData();
      fd.set("service_id", id);
      fd.set("file", photo.file as File);
      try {
        const r = await addServicePhoto(fd);
        if (r.error || !r.photo) throw new Error("failed");
        const stored = r.photo;
        URL.revokeObjectURL(photo.src);
        setPhotos((list) =>
          list.map((p) =>
            p.key === photo.key ? { key: stored.id, src: stored.url, storedId: stored.id, small: p.small } : p,
          ),
        );
      } catch {
        ok = false;
        setPhotos((list) => list.map((p) => (p.key === photo.key ? { ...p, busy: false } : p)));
      }
    }
    setUploading(null);
    return ok;
  }

  // ---- Saving -------------------------------------------------------------
  async function save(intent: "draft" | "submit") {
    if (saving) return;
    setSaving(intent);
    setError(null);
    const fd = new FormData();
    fd.set("intent", intent);
    if (serviceId) fd.set("service_id", serviceId);
    fd.set("title", title);
    fd.set("description", description);
    fd.set("category_id", categoryId);
    fd.set("subcategory_id", subcategoryId);
    fd.set("custom_category", isOtherCategory ? customCategory : "");
    fd.set("custom_subcategory", isOtherSub ? customSubcategory : "");
    fd.set(
      "areas",
      JSON.stringify(
        areas.map(
          (a): AdArea =>
            a.kind === "place" ? { kind: "place", id: a.place.id } : { kind: "district", name: a.district.name },
        ),
      ),
    );
    fd.set("price_unit", unit);
    fd.set("min_hours", unit === "hour" ? String(minHours) : "");
    for (const tier of TIERS) {
      fd.set(`${tier}_price`, prices[tier]);
      fd.set(`${tier}_description`, included[tier]);
    }
    let res: ServiceFormState;
    try {
      res = await saveAd({}, fd);
    } catch {
      res = { error: t.common.genericError };
    }
    if (res.error || !res.serviceId) {
      if (res.step) go(STEP_KEYS.indexOf(res.step as AdStep));
      setError(res.error ?? t.common.genericError);
      setSaving(null);
      return;
    }
    const id = res.serviceId;
    const first = !serviceId;
    if (first) setServiceId(id);
    const photosOk = await uploadNew(id);
    if (first) {
      // The saved ad now has its own page: open it, carrying on where the
      // seller was. Moving only now keeps this page in place while saving.
      const q = new URLSearchParams();
      if (!photosOk) {
        q.set("step", "2");
        q.set("photos", "failed");
      } else if (intent === "draft" && res.saved === "draft") {
        q.set("step", String(step));
        q.set("draft", String(new Date().getTime()));
      } else {
        q.set("done", res.saved ?? "review");
        if (res.waitingNic) q.set("nic", "1");
      }
      setDirty(false);
      router.replace(`/services/${id}/edit?${q}`, { scroll: true });
      return;
    }
    setDirty(false);
    setSaving(null);
    if (!photosOk) {
      setPhotoError(t.seller.photos.someFailedSaved);
      go(2);
      return;
    }
    if (intent === "draft" && res.saved === "draft") {
      setSavedAt(new Date());
      return;
    }
    setDone({ saved: res.saved ?? "review", waitingNic: Boolean(res.waitingNic) });
    top.current?.scrollIntoView({ block: "start" });
  }

  // ---- Areas --------------------------------------------------------------
  const coversColombo = areas.some((a) => a.kind === "district" && a.district.name === COLOMBO);
  const colombo = districts.find((d) => d.name === COLOMBO);
  const full = areas.length >= MAX_AREAS;
  const chosenDistricts = new Set(areas.flatMap((a) => (a.kind === "district" ? [a.district.name] : [])));
  const others = areas.filter((a) => !(a.kind === "district" && a.district.name === COLOMBO));
  const setAreasDirty = touch(setAreas);
  function toggleColombo() {
    if (!colombo) return;
    if (coversColombo) setAreasDirty(others);
    else if (!full) setAreasDirty([{ kind: "district", district: colombo }, ...areas]);
  }
  function addArea(a: AreaChoice) {
    if (full || areas.some((x) => areaKey(x) === areaKey(a))) return;
    setAreasDirty([...areas, a]);
  }
  function removeArea(key: string) {
    setAreasDirty(areas.filter((a) => areaKey(a) !== key));
  }

  const cover =
    photos[0]?.src ??
    listingArt(category ? { category, subcategory, custom_subcategory: isOtherSub ? OTHER : null, title } : null);
  const TIER_LABEL: Record<Tier, string> = { basic: w.tierBasic, standard: w.tierStandard, premium: w.tierPremium };
  const MARK = {
    low: { label: w.markLow, text: w.markLowText, variant: "warning" },
    good: { label: w.markGood, text: w.markGoodText, variant: "success" },
    high: { label: w.markHigh, text: w.markHighText, variant: "warning" },
  } as const;
  const priceText = (value: string) =>
    Number(value) > 0
      ? unit === "hour"
        ? fill(t.common.hourRate, { price: formatLKR(Number(value)) })
        : formatLKR(Number(value))
      : "-";
  const areaLabel = (a: AreaChoice) =>
    a.kind === "place"
      ? placeName(a.place, locale)
      : fill(w.districtName, { district: placeName(a.district, locale) });
  const INTROS = [
    w.introBasics,
    w.introAreas,
    w.introPhotos,
    unit === "hour" ? w.introPricingHour : w.introPricing,
    w.introReview,
  ];
  const NEXT = [w.continueAreas, w.continuePhotos, w.continuePricing, w.previewAd];
  const smallCount = photos.filter((p) => p.small).length;
  const uploadText = uploading ? fill(w.uploadingPhotos, { n: uploading.n, total: uploading.total }) : null;

  // ---- Done ---------------------------------------------------------------
  if (done) {
    const reviewSent = done.saved === "review";
    const verify = done.waitingNic && nic !== "pending";
    return (
      <div ref={top} className="scroll-mt-4 px-5 pb-24">
        <AppHeader className="px-0" title={editing && !arrived?.done ? w.titleEdit : w.title} backHref="/services" backLabel={sv.title} />
        <section
          role="status"
          className="mt-6 flex flex-col items-center rounded-xl border border-border bg-surface px-5 py-8 text-center"
        >
          <StateArtwork name={reviewSent ? "listings" : "activity"} size={96} />
          <h2 className="mt-4 text-[23px]">{reviewSent ? w.successReviewTitle : w.successChangesTitle}</h2>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
            {reviewSent ? w.successReviewBody : done.waitingNic ? w.successSavedBody : w.successChangesBody}
          </p>
          {done.waitingNic ? (
            <p className="mt-4 flex max-w-sm items-start gap-2 rounded-xl bg-warning-bg p-3 text-left text-sm text-warning">
              <Icon name="badge" className="mt-px flex-none text-base" />
              {nic === "pending" ? sv.nicPendingBody : w.successNicNote}
            </p>
          ) : null}
        </section>
        <div className="mt-4 flex flex-col gap-2">
          {verify ? (
            <Link href="/verify-nic" className={buttonVariants({ variant: "primary", block: true })}>
              <Icon name="badge" /> {nic === "rejected" ? sv.sendNicAgain : sv.verifyNic}
            </Link>
          ) : null}
          <Link href="/services" className={buttonVariants({ variant: verify ? "outline" : "primary", block: true })}>
            {w.viewMyAds}
          </Link>
          {!editing ? (
            <Link href="/services/new" className={buttonVariants({ variant: "outline", block: true })}>
              <Icon name="add" /> {w.createAnother}
            </Link>
          ) : null}
        </div>
      </div>
    );
  }

  const busy = Boolean(saving);

  return (
    <form onSubmit={(e) => e.preventDefault()} className="px-5 pb-24" aria-busy={busy}>
      <div ref={top} className="scroll-mt-4" />
      <AppHeader
        className="px-0"
        title={editing ? w.titleEdit : w.title}
        subtitle={INTROS[step]}
        {...(step === 0
          ? { backHref: "/services", backLabel: sv.title }
          : { onBack: () => go(step - 1), backLabel: w.previousStep })}
      />

      {/* Progress: ticks for finished steps; any step reached before can be opened again */}
      <ol className="mb-[17px] mt-4 grid grid-cols-5 gap-1">
        {STEPS.map((label, i) => {
          const current = i === step;
          // A tick means the step is really done; any step reached before can be opened.
          const open = !current && i <= reached;
          const finished = !current && [basicsOk, areasOk, photos.length > 0, pricesOk && !textIssue, false][i];
          const dot = (
            <>
              <span
                className={cn(
                  "flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold",
                  current
                    ? "bg-control text-control-foreground"
                    : finished
                      ? "bg-accent text-accent-foreground"
                      : "bg-surface-muted text-foreground",
                )}
              >
                {finished ? <Icon name="check" className="text-[15px]" /> : i + 1}
              </span>
              <span className="break-words">{label}</span>
            </>
          );
          return (
            <li key={label} aria-current={current ? "step" : undefined} className="min-w-0">
              {open && !busy ? (
                <button
                  type="button"
                  onClick={() => go(i)}
                  className="flex min-h-11 w-full min-w-0 flex-col items-center gap-1 rounded-lg text-center text-[11px] text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {dot}
                </button>
              ) : (
                <span
                  className={cn(
                    "flex min-w-0 flex-col items-center gap-1 text-center text-[11px]",
                    current ? "font-extrabold text-foreground" : "text-muted-foreground",
                  )}
                >
                  {dot}
                </span>
              )}
            </li>
          );
        })}
      </ol>

      {/* Sewa asked for changes: the note stays in view while the seller edits */}
      {review === "changes_needed" && initial?.reviewNote ? (
        <div role="note" className="mb-4 flex items-start gap-2.5 rounded-xl bg-warning-bg p-3.5 text-sm text-warning">
          <Icon name="edit_note" className="mt-px flex-none text-[18px]" />
          <p className="min-w-0">
            <b className="block font-extrabold">{w.changesNote}</b>
            <span className="mt-0.5 block whitespace-pre-line break-words leading-relaxed">{initial.reviewNote}</span>
          </p>
        </div>
      ) : null}

      {/* NIC: explained before the seller starts and again at the end, never as a surprise */}
      {(step === 0 || step === 4) && nic !== "approved" ? <NicNote nic={nic} /> : null}

      {step === 0 ? (
        <div className="flex flex-col gap-3">
          <Field label={w.adTitle} htmlFor="ad-title">
            <Input
              id="ad-title"
              value={title}
              maxLength={120}
              onChange={(e) => touch(setTitle)(e.target.value)}
              placeholder={w.adTitlePlaceholder}
              aria-invalid={Boolean(fieldIssue(title)) || undefined}
              aria-describedby="ad-title-note"
            />
            <FieldNote id="ad-title-note" issue={fieldIssue(title)} count={fill(w.charCount, { count: title.length, max: 120 })} />
          </Field>
          <Field label={w.category} htmlFor="ad-category">
            <Select
              id="ad-category"
              value={categoryId}
              onChange={(e) => {
                touch(setCategoryId)(e.target.value);
                setSubcategoryId("");
                setCustomSubcategory("");
              }}
            >
              <option value="" disabled>
                {w.categoryPlaceholder}
              </option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          {isOtherCategory ? (
            <Field label={w.otherCategory} htmlFor="ad-other-category">
              <Input
                id="ad-other-category"
                value={customCategory}
                maxLength={60}
                onChange={(e) => touch(setCustomCategory)(e.target.value)}
                placeholder={w.otherCategoryPlaceholder}
                aria-describedby="ad-other-category-note"
              />
              <FieldNote id="ad-other-category-note" issue={fieldIssue(customCategory)} hint={w.otherCategoryNote} />
            </Field>
          ) : null}
          {category && subcategories.length > 0 ? (
            <Field label={w.subcategoryOptional} htmlFor="ad-subcategory">
              <Select id="ad-subcategory" value={subcategoryId} onChange={(e) => touch(setSubcategoryId)(e.target.value)}>
                <option value="">{w.subcategoryNone}</option>
                {subcategories.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
                <option value={OTHER}>{w.subcategoryOther}</option>
              </Select>
            </Field>
          ) : null}
          {isOtherSub ? (
            <Field label={w.otherSubcategory} htmlFor="ad-other-sub">
              <Input
                id="ad-other-sub"
                value={customSubcategory}
                maxLength={60}
                onChange={(e) => touch(setCustomSubcategory)(e.target.value)}
                placeholder={w.otherSubcategoryPlaceholder}
                aria-describedby="ad-other-sub-note"
              />
              <FieldNote id="ad-other-sub-note" issue={fieldIssue(customSubcategory)} />
            </Field>
          ) : null}
          <Field label={w.description} htmlFor="ad-description">
            <Textarea
              id="ad-description"
              value={description}
              maxLength={MAX_DESCRIPTION}
              onChange={(e) => touch(setDescription)(e.target.value)}
              rows={5}
              placeholder={w.descriptionPlaceholder}
              className="min-h-[120px] resize-y"
              aria-describedby="ad-description-note"
            />
            <FieldNote
              id="ad-description-note"
              issue={fieldIssue(description)}
              hint={descriptionOk ? undefined : fill(w.descriptionMin, { count: MIN_DESCRIPTION })}
              count={fill(w.charCount, { count: description.length, max: MAX_DESCRIPTION })}
              ok={descriptionOk}
            />
          </Field>
        </div>
      ) : null}

      {step === 1 ? (
        <section aria-labelledby="ad-areas-title" className="flex flex-col gap-4">
          <div>
            <h3 id="ad-areas-title" className="text-[17px]">
              {w.areasTitle}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{fill(w.areasBody, { max: MAX_AREAS })}</p>
            <p className="mt-2 text-[11px] font-extrabold uppercase text-muted-foreground" aria-live="polite">
              {fill(w.areasCount, { count: areas.length, max: MAX_AREAS })}
            </p>
          </div>

          {colombo ? (
            <label
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 tap active:scale-[.98] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background",
                coversColombo ? "border-foreground bg-surface-muted" : "border-border bg-surface hover:bg-hover",
                !coversColombo && full && "pointer-events-none opacity-60",
              )}
            >
              <input
                type="checkbox"
                checked={coversColombo}
                onChange={toggleColombo}
                disabled={!coversColombo && full}
                className="sr-only"
              />
              <span
                aria-hidden
                className={cn(
                  "mt-0.5 flex h-[22px] w-[22px] flex-none items-center justify-center rounded-md",
                  coversColombo ? "bg-foreground text-background" : "border-2 border-border-strong",
                )}
              >
                {coversColombo ? <Icon name="check" className="text-[16px]" /> : null}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-[15px] font-extrabold">
                  <Icon name="apartment" className="text-[17px]" />
                  {w.allColombo}
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{w.allColomboSub}</span>
              </span>
            </label>
          ) : null}

          <div>
            <h4 className="mb-2 text-sm font-extrabold">{w.townsTitle}</h4>
            {others.length > 0 ? (
              <ul className="border-t border-border">
                {others.map((a) => {
                  const key = areaKey(a);
                  const label = areaLabel(a);
                  const sub =
                    a.kind !== "place"
                      ? null
                      : chosenDistricts.has(a.place.district)
                        ? fill(w.inDistrict, { district: districtName(a.place, locale) })
                        : districtName(a.place, locale);
                  return (
                    <li key={key} className="flex min-h-[55px] items-center gap-[11px] border-b border-border py-1.5">
                      <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
                        <Icon name={a.kind === "district" ? "map" : "location_on"} className="text-[17px]" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <b className="block break-words font-extrabold leading-snug">{label}</b>
                        {sub ? <small className="mt-0.5 block text-xs text-muted-foreground">{sub}</small> : null}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeArea(key)}
                        aria-label={fill(w.removeArea, { area: label })}
                        className="flex h-11 w-11 flex-none items-center justify-center rounded-full hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Icon name="close" className="text-[18px]" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="rounded-xl border border-dashed border-border-strong px-3.5 py-3 text-sm text-muted-foreground">
                {w.noTowns}
              </p>
            )}
            <div className="mt-3">
              <PlaceChooser
                selectedIds={areas.flatMap((a) => (a.kind === "place" ? [a.place.id] : []))}
                onChoose={(p) => {
                  if (p) addArea({ kind: "place", place: p });
                }}
                title={w.chooseTown}
                body={w.chooseTownBody}
                popoverClassName="w-full sm:w-[360px]"
                trigger={({ ref, open, toggle }) => (
                  <button
                    ref={ref}
                    type="button"
                    aria-haspopup="dialog"
                    aria-expanded={open}
                    onClick={toggle}
                    disabled={full}
                    className={buttonVariants({ variant: "outline", block: true })}
                  >
                    <Icon name="pin_drop" /> {w.addArea}
                  </button>
                )}
              />
            </div>
          </div>

          <Field label={w.wholeDistricts} htmlFor="ad-district">
            <Select
              id="ad-district"
              value=""
              disabled={full}
              onChange={(e) => {
                const d = districts.find((x) => x.name === e.target.value);
                if (d) addArea({ kind: "district", district: d });
              }}
            >
              <option value="">{w.addDistrict}</option>
              {districts
                .filter((d) => d.name !== COLOMBO && !chosenDistricts.has(d.name))
                .map((d) => (
                  <option key={d.name} value={d.name}>
                    {fill(w.districtName, { district: placeName(d, locale) })}
                  </option>
                ))}
            </Select>
          </Field>
          {full ? (
            <p role="status" className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Icon name="info" className="text-[14px]" />
              {w.areasFull}
            </p>
          ) : null}
        </section>
      ) : null}

      {step === 2 ? (
        <div className="flex flex-col gap-3">
          <section className="rounded-xl border border-border bg-surface p-3.5">
            <div className="mb-3 flex items-start gap-3">
              <span className="flex h-10 w-10 flex-none items-center justify-center rounded-lg bg-surface-muted">
                <Icon name="photo_camera" className="text-[19px]" />
              </span>
              <div className="min-w-0">
                <h3 className="text-[17px]">{w.photosTitle}</h3>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  {fill(w.photosOptional, { max: MAX_SERVICE_PHOTOS })}
                </p>
              </div>
            </div>
            <PhotoGrid
              photos={photos.map((p) => ({ key: p.key, src: p.src, busy: p.busy, warn: p.small ? w.smallPhoto : undefined }))}
              onAdd={addPhotos}
              onRemove={removePhoto}
              disabled={preparing || busy}
              error={photoError}
            />
            {smallCount > 0 ? (
              <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-warning">
                <Icon name="warning" className="mt-px flex-none text-[14px]" />
                {w.smallPhotoNote}
              </p>
            ) : null}
            <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
              <Icon name="lock" className="mt-px flex-none text-[14px]" />
              {t.seller.photos.privacy}
            </p>
          </section>
          <section className="rounded-xl bg-surface-muted p-3.5" aria-labelledby="ad-photo-tips">
            <h3 id="ad-photo-tips" className="flex items-center gap-1.5 text-sm font-extrabold">
              <Icon name="auto_awesome" className="text-[17px]" />
              {w.tipsTitle}
            </h3>
            <ul className="mt-2 flex flex-col gap-1.5 text-xs leading-relaxed text-muted-foreground">
              {[w.tipReal, w.tipSize, w.tipCover, w.tipNoText].map((tip) => (
                <li key={tip} className="flex items-start gap-2">
                  <Icon name="check" className="mt-px flex-none text-[14px] text-foreground" />
                  {tip}
                </li>
              ))}
            </ul>
          </section>
        </div>
      ) : null}

      {step === 3 ? (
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
                      onChange={() => touch(setUnit)(o.value)}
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
              <Select id="ad-min-hours" value={minHours} onChange={(e) => touch(setMinHours)(Number(e.target.value))}>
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
                {fill(w.usual, { low: formatLKR(Number(guide.low)), high: formatLKR(Number(guide.high)) })}
              </p>
            </section>
          ) : null}
          {TIERS.map((tier) => {
            // The price guide is for a whole job, so it does not judge an hourly rate.
            const mark = unit === "job" ? priceMark(Number(prices[tier]), guide) : null;
            return (
              <section key={tier} className="flex flex-col gap-2.5 rounded-xl border border-border bg-surface p-3.5">
                <Field
                  label={fill(unit === "hour" ? w.tierHourPrice : w.tierPrice, { tier: TIER_LABEL[tier] })}
                  htmlFor={`ad-price-${tier}`}
                >
                  <Input
                    id={`ad-price-${tier}`}
                    type="number"
                    inputMode="numeric"
                    min="1"
                    value={prices[tier]}
                    onChange={(e) => touch(setPrices)({ ...prices, [tier]: e.target.value })}
                    placeholder={unit === "hour" ? "1500" : "5000"}
                  />
                  {mark && guide ? (
                    <p className="flex flex-wrap items-center gap-1.5 text-xs leading-relaxed">
                      <Badge variant={MARK[mark].variant}>{MARK[mark].label}</Badge>
                      <span className="text-muted-foreground">{MARK[mark].text}</span>
                    </p>
                  ) : null}
                </Field>
                <Field label={w.included} htmlFor={`ad-included-${tier}`}>
                  <Textarea
                    id={`ad-included-${tier}`}
                    value={included[tier]}
                    maxLength={1000}
                    rows={2}
                    onChange={(e) => touch(setIncluded)({ ...included, [tier]: e.target.value })}
                    placeholder={w.includedPlaceholder}
                    className="min-h-[64px] resize-y"
                    aria-describedby={`ad-included-${tier}-note`}
                  />
                  <FieldNote id={`ad-included-${tier}-note`} issue={fieldIssue(included[tier])} />
                </Field>
              </section>
            );
          })}
        </div>
      ) : null}

      {step === 4 ? (
        <div className="flex flex-col gap-3">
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
          <section className="rounded-xl border border-border bg-surface p-3.5">
            <h3 className="break-words text-[17px]">{title || w.titleFallback}</h3>
            <p className="mt-1 break-words text-xs text-muted-foreground">
              {[
                isOtherCategory ? customCategory || category?.name : category?.name,
                isOtherSub ? customSubcategory : subcategory?.name,
                areas.length
                  ? areas.slice(0, 3).map(areaLabel).join(", ") + (areas.length > 3 ? ` +${areas.length - 3}` : "")
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {description ? (
              <p className="mt-1.5 line-clamp-4 whitespace-pre-line break-words text-[13px] text-muted-foreground">
                {description}
              </p>
            ) : null}
            <ul className="mt-3 border-t border-border">
              {TIERS.map((tier) => (
                <li key={tier} className="flex min-h-[55px] items-center gap-[11px] border-b border-border py-[11px] last:border-b-0">
                  <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
                    <Icon name="work" className="text-[17px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="block font-extrabold">{fill(w.tierPackage, { tier: TIER_LABEL[tier] })}</b>
                    {included[tier] ? (
                      <small className="mt-0.5 line-clamp-2 block break-words text-xs text-muted-foreground">
                        {included[tier]}
                      </small>
                    ) : null}
                  </span>
                  <span className="whitespace-nowrap text-[13px] font-extrabold">{priceText(prices[tier])}</span>
                </li>
              ))}
              {unit === "hour" ? (
                <li className="flex min-h-[55px] items-center gap-[11px] border-t border-border py-[11px]">
                  <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
                    <Icon name="schedule" className="text-[17px]" />
                  </span>
                  <b className="min-w-0 flex-1 font-extrabold">{w.minHours}</b>
                  <span className="whitespace-nowrap text-[13px] font-extrabold">{hoursLabel(minHours, t.common)}</span>
                </li>
              ) : null}
            </ul>
          </section>

          {missing.length > 0 ? (
            <section aria-labelledby="ad-missing" className="rounded-xl bg-warning-bg p-3.5">
              <h3 id="ad-missing" className="flex items-center gap-1.5 text-sm font-extrabold text-warning">
                <Icon name="task_alt" className="text-[17px]" />
                {w.missingTitle}
              </h3>
              <ul className="mt-1">
                {missing.map((m) => (
                  <li key={m.text} className="flex min-h-11 items-center gap-2 text-sm">
                    <Icon name="error" className="flex-none text-[16px] text-warning" />
                    <span className="min-w-0 flex-1">{m.text}</span>
                    <button
                      type="button"
                      onClick={() => go(m.step)}
                      className="inline-flex min-h-11 flex-none items-center gap-0.5 px-1 text-[13px] font-extrabold underline-offset-2 hover:underline"
                    >
                      {w.fix}
                      <Icon name="chevron_right" className="text-[15px]" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : review === "approved" ? (
            <p className="flex items-start gap-2 rounded-xl bg-surface-muted p-3.5 text-sm leading-relaxed text-muted-foreground">
              <Icon name="info" className="mt-px flex-none text-base" />
              {w.liveEditNote}
            </p>
          ) : review !== "pending" ? (
            <section aria-labelledby="ad-next" className="rounded-xl bg-surface-muted p-3.5">
              <h3 id="ad-next" className="text-sm font-extrabold">
                {w.nextTitle}
              </h3>
              <ol className="mt-2 flex flex-col gap-2">
                {[w.next1, w.next2, nic !== "approved" ? w.next3Nic : setupDone ? w.next3 : t.setup.waitNote].map((line, i) => (
                  <li key={line} className="flex items-start gap-2.5 text-[13px] leading-relaxed text-muted-foreground">
                    <span className="flex h-5 w-5 flex-none items-center justify-center rounded-full bg-surface text-[11px] font-extrabold text-foreground">
                      {i + 1}
                    </span>
                    {line}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="mt-3 flex items-start gap-1.5 text-sm text-danger">
          <Icon name="error" className="mt-px flex-none text-base" />
          {error}
        </p>
      ) : null}

      {need.length ? (
        <div role="alert" className="mt-4 rounded-xl bg-warning-bg px-3.5 py-3 text-warning">
          <p className="flex items-center gap-1.5 text-sm font-extrabold">
            <Icon name="error" className="flex-none text-base" />
            {needFor === "draft" ? w.missingDraft : w.missingStep}
          </p>
          <ul className="mt-1.5 flex flex-col gap-1 pl-[22px] text-[13px] leading-snug">
            {need.map((text) => (
              <li key={text} className="list-disc">
                {text}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-4 flex flex-col gap-2">
        {step < 4 ? (
          <Button type="button" block disabled={busy || (step === 2 && preparing)} onClick={tryNext}>
            {NEXT[step]}
          </Button>
        ) : (
          <Button
            type="button"
            block
            loading={saving === "submit"}
            disabled={missing.length > 0 || busy}
            onClick={() => save("submit")}
            confirm={
              withSewa
                ? { title: t.ask.adSave.title, body: t.ask.adSave.body, confirmLabel: w.saveChanges }
                : { title: t.ask.adSend.title, body: t.ask.adSend.body, confirmLabel: w.sendReview }
            }
          >
            {saving === "submit" ? (
              (uploadText ?? (withSewa ? w.saving : w.sending))
            ) : withSewa ? (
              w.saveChanges
            ) : (
              <>
                <Icon name="send" />
                {w.sendReview}
              </>
            )}
          </Button>
        )}
        {!withSewa ? (
          <Button
            type="button"
            variant="outline"
            block
            loading={saving === "draft"}
            disabled={busy || preparing}
            onClick={tryDraft}
          >
            {saving === "draft" ? (uploadText ?? w.savingDraft) : w.saveDraft}
          </Button>
        ) : null}
        {savedAt && !dirty ? (
          <p role="status" className="flex items-center justify-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <Icon name="check_circle" className="text-[15px]" />
            {fill(w.draftSaved, { time: formatTime(savedAt, locale) })}
          </p>
        ) : null}
      </div>
    </form>
  );
}

/** A field's helper line: the problem with the text, or a hint, with a character count on the right. */
function FieldNote({
  id,
  issue,
  hint,
  count,
  ok,
}: {
  id: string;
  issue: string | null;
  hint?: string;
  count?: string;
  ok?: boolean;
}) {
  if (!issue && !hint && !count) return null;
  return (
    <p id={id} className="flex items-start justify-between gap-3 text-xs leading-relaxed">
      {issue ? (
        <span role="alert" className="flex items-start gap-1 text-danger">
          <Icon name="error" className="mt-px flex-none text-[14px]" />
          {issue}
        </span>
      ) : (
        <span className="text-muted-foreground">{hint}</span>
      )}
      {count ? (
        <span className={cn("flex-none tabular-nums", ok ? "text-success" : "text-muted-foreground")}>{count}</span>
      ) : null}
    </p>
  );
}

/** Why the ad cannot go live yet and what to do: shown before the seller starts, and again at the end. */
function NicNote({ nic }: { nic: NicState }) {
  const t = useT();
  const s = t.seller.services;
  const title = nic === "pending" ? s.nicPendingTitle : nic === "rejected" ? s.nicRejectedTitle : s.nicTitle;
  const body = nic === "pending" ? s.nicPendingBody : nic === "rejected" ? s.nicRejectedBody : s.nicBody;
  return (
    <div
      role="note"
      className={cn(
        "mb-4 flex items-start gap-3 rounded-xl p-3.5",
        nic === "rejected" ? "bg-danger-bg text-danger" : "bg-surface-muted",
      )}
    >
      <Icon name={nic === "pending" ? "hourglass_top" : "badge"} className="mt-px flex-none text-[20px]" />
      <div className="min-w-0 flex-1">
        <b className="block text-sm font-extrabold">{title}</b>
        <p className={cn("mt-0.5 text-xs leading-relaxed", nic !== "rejected" && "text-muted-foreground")}>{body}</p>
        {nic !== "pending" ? (
          <Link
            href="/verify-nic"
            className="-mb-2 mt-0.5 inline-flex min-h-11 items-center gap-1 text-[13px] font-extrabold underline-offset-2 hover:underline"
          >
            {nic === "rejected" ? s.sendNicAgain : s.verifyNic}
            <Icon name="chevron_right" className="text-[15px]" />
          </Link>
        ) : null}
      </div>
    </div>
  );
}
