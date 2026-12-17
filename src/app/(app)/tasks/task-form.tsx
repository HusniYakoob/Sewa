"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { PlaceChooser } from "@/components/places/place-chooser";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { ErrorLine } from "@/app/(app)/booking/[id]/booking-ui";
import { placeName, type PlaceOption } from "@/lib/place-names";
import { cn } from "@/lib/utils";
import { useLocale, useT } from "@/i18n/client";
import { saveTask, type TaskFormState } from "./actions";
import { Choices } from "./[id]/parts";
import { PhotoGrid, type GridPhoto } from "@/app/(app)/services/photo-grid";
import { shrinkPhoto } from "@/lib/client-images";
import { MAX_TASK_PHOTOS, type TimeOfDay, type WhenType } from "@/lib/tasks";

export type TaskFormValues = {
  id: string | null;
  category_id: string;
  subcategory_id: string;
  title: string;
  details: string;
  place: PlaceOption | null;
  when_type: WhenType;
  when_date: string;
  time_of_day: TimeOfDay;
  budget: string;
  budget_unit: "job" | "hour";
};

/** Post a task, or change one that is still waiting for review. */
export function TaskForm({
  categories,
  subcategories,
  initial,
  minDate,
  maxDate,
  photosSlot,
}: {
  /** On an existing task: its stored photos, managed straight away. */
  photosSlot?: React.ReactNode;
  categories: { id: string; name: string }[];
  subcategories: { id: string; name: string; category_id: string }[];
  initial: TaskFormValues;
  minDate: string;
  maxDate: string;
}) {
  const t = useT();
  const w = t.tasks;
  const locale = useLocale();
  const [place, setPlace] = useState<PlaceOption | null>(initial.place);
  const [whenType, setWhenType] = useState<WhenType>(initial.when_type);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(initial.time_of_day);
  const [unit, setUnit] = useState<"job" | "hour">(initial.budget_unit);
  const [state, action, pending] = useActionState<TaskFormState, FormData>(saveTask, {});
  const [categoryId, setCategoryId] = useState(initial.category_id);
  const types = subcategories.filter((s) => s.category_id === categoryId);
  // Photos chosen while posting are made smaller straight away and carried
  // by a real file field in the form, so they travel with the task however
  // the form is sent.
  const [photos, setPhotos] = useState<(GridPhoto & { file: File | null })[]>([]);
  const fallback = useRef(false);
  const field = useRef<HTMLInputElement>(null);
  const previews = useRef<string[]>([]);
  const preparing = photos.some((p) => p.busy);
  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, []);
  useEffect(() => {
    const input = field.current;
    if (!input) return;
    try {
      const list = new DataTransfer();
      photos.forEach((p) => p.file && list.items.add(p.file));
      input.files = list.files;
    } catch {
      // Very old browsers: the photos are added when the form is sent.
      fallback.current = true;
    }
  }, [photos]);
  const submitLabel = initial.id ? w.saveChanges : w.sendForReview;

  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (initial.id || !fallback.current || photos.length === 0) return;
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        photos.forEach((p) => p.file && fd.append("photo", p.file));
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-5"
    >
      {initial.id ? <input type="hidden" name="task_id" value={initial.id} /> : null}

      <Field label={w.category} htmlFor="task-category">
        <Select
          id="task-category"
          name="category_id"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          required
        >
          <option value="" disabled>
            {w.chooseCategory}
          </option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </Field>

      {types.length > 0 ? (
        <Field label={w.jobType} htmlFor="task-type" hint={w.jobTypeHint}>
          <Select
            key={categoryId}
            id="task-type"
            name="subcategory_id"
            defaultValue={types.some((s) => s.id === initial.subcategory_id) ? initial.subcategory_id : ""}
          >
            <option value="">{w.jobTypeAny}</option>
            {types.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
      ) : null}

      <Field label={w.titleLabel} htmlFor="task-title">
        <Input
          id="task-title"
          name="title"
          defaultValue={initial.title}
          placeholder={w.titlePlaceholder}
          minLength={3}
          maxLength={120}
          required
        />
      </Field>

      <Field label={w.detailsLabel} htmlFor="task-details" hint={w.detailsHint}>
        <Textarea
          id="task-details"
          name="details"
          rows={5}
          defaultValue={initial.details}
          placeholder={w.detailsPlaceholder}
          minLength={10}
          maxLength={2000}
          required
        />
      </Field>

      <div>
        <p className="text-[13px] font-extrabold">{w.photosOptional}</p>
        <p className="mb-2.5 mt-0.5 text-xs leading-relaxed text-muted-foreground">{w.photosHint}</p>
        {initial.id ? (
          photosSlot
        ) : (
          <>
            <PhotoGrid
              max={MAX_TASK_PHOTOS}
              photos={photos}
              cover={false}
              disabled={pending}
              onAdd={(files) => {
                const added = files.slice(0, MAX_TASK_PHOTOS - photos.length).map((file) => {
                  const src = URL.createObjectURL(file);
                  previews.current.push(src);
                  return { key: `${Date.now()}-${Math.random().toString(36).slice(2)}`, src, file, busy: true };
                });
                setPhotos((list) => [...list, ...added].slice(0, MAX_TASK_PHOTOS));
                for (const item of added) {
                  shrinkPhoto(item.file, 1280).then((small) =>
                    setPhotos((list) => list.map((p) => (p.key === item.key ? { ...p, file: small, busy: false } : p))),
                  );
                }
              }}
              onRemove={(key) => setPhotos((list) => list.filter((p) => p.key !== key))}
            />
            <input ref={field} type="file" name="photo" multiple hidden tabIndex={-1} aria-hidden />
            {preparing ? <p className="mt-2 text-xs font-semibold text-muted-foreground">{w.photosPreparing}</p> : null}
          </>
        )}
      </div>

      <Field label={w.area} htmlFor="task-area" hint={w.areaHint}>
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
              id="task-area"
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
                {place ? placeName(place, locale) : w.chooseArea}
              </span>
              <Icon name="expand_more" className={cn("flex-none text-[18px] transition-transform duration-200", open && "rotate-180")} />
            </button>
          )}
        />
        <input type="hidden" name="place_id" value={place?.id ?? ""} />
      </Field>

      <div className="flex flex-col gap-3">
        <p className="text-[13px] font-extrabold">{w.when}</p>
        <Choices
          name="when_type"
          label={w.when}
          value={whenType}
          onChange={setWhenType}
          options={[
            { value: "on", label: w.whenOn },
            { value: "before", label: w.whenBefore },
            { value: "flexible", label: w.whenFlexible },
          ]}
        />
        {whenType !== "flexible" ? (
          <Field label={w.date} htmlFor="task-date">
            <Input id="task-date" name="when_date" type="date" min={minDate} max={maxDate} defaultValue={initial.when_date} required />
          </Field>
        ) : null}
        <p className="mt-1 text-[13px] font-extrabold">{w.timeOfDay}</p>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["morning", w.morning],
              ["afternoon", w.afternoon],
              ["evening", w.evening],
              ["any", w.anyTime],
            ] as const
          ).map(([v, label]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={timeOfDay === v}
              onClick={() => setTimeOfDay(v)}
              className={cn(
                "flex min-h-11 items-center justify-center rounded-xl border px-2 text-[13px] font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                timeOfDay === v
                  ? "border-foreground bg-surface text-foreground"
                  : "border-border bg-surface-muted text-muted-foreground hover:bg-hover",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <input type="hidden" name="time_of_day" value={timeOfDay} />
      </div>

      <div className="flex flex-col gap-3">
        <Field label={w.budget} htmlFor="task-budget" hint={w.budgetHint}>
          <Input id="task-budget" name="budget" inputMode="numeric" pattern="[0-9,]*" defaultValue={initial.budget} placeholder="LKR" />
        </Field>
        <p className="text-[13px] font-extrabold">{w.budgetPer}</p>
        <Choices
          name="budget_unit"
          label={w.budgetPer}
          value={unit}
          onChange={setUnit}
          options={[
            { value: "job", label: w.forJob },
            { value: "hour", label: w.perHour },
          ]}
        />
      </div>

      <p className="flex items-start gap-2 rounded-xl bg-surface-muted p-3 text-xs leading-relaxed text-muted-foreground">
        <Icon name="shield" className="mt-px flex-none text-sm" />
        {w.reviewNote}
      </p>

      {state.error ? <ErrorLine text={state.error} /> : null}

      <Button
        type="submit"
        block
        loading={pending || preparing}
        disabled={!place || preparing}
        confirm={{
          title: submitLabel,
          body: w.reviewNote,
          confirmLabel: submitLabel,
        }}
      >
        {submitLabel}
      </Button>
    </form>
  );
}
