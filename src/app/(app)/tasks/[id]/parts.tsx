"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { ErrorLine, PriceRow, PriceTotal } from "@/app/(app)/booking/[id]/booking-ui";
import { PhotoGrid, type GridPhoto } from "@/app/(app)/services/photo-grid";
import { shrinkPhoto } from "@/lib/client-images";
import { computeFees, formatLKR } from "@/lib/pricing";
import { MAX_TASK_PHOTOS, OFFER_TIMES, offerTotal } from "@/lib/tasks";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";
import {
  acceptOffer,
  addTaskPhoto,
  answerQuestion,
  askQuestion,
  closeTask,
  removeTaskPhoto,
  saveOffer,
  withdrawOffer,
  type TaskFormState,
} from "../actions";

/** A short green line after something worked. */
export function DoneLine({ text }: { text: string }) {
  return (
    <p role="status" className="mt-2 flex items-center gap-1.5 text-[13px] font-bold text-success">
      <Icon name="check_circle" className="text-[1rem]" />
      {text}
    </p>
  );
}

/** Two to four choices in a row, one of them chosen (a radio group). */
export function Choices<V extends string>({
  name,
  value,
  onChange,
  options,
  label,
}: {
  name: string;
  value: V;
  onChange: (v: V) => void;
  options: { value: V; label: string }[];
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("grid gap-2", options.length === 2 ? "grid-cols-2" : "grid-cols-3")}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={cn(
              "flex min-h-11 items-center justify-center rounded-xl border px-2 text-center text-[13px] font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              on ? "border-foreground bg-surface text-foreground" : "border-border bg-surface-muted text-muted-foreground hover:bg-hover",
            )}
          >
            {o.label}
          </button>
        );
      })}
      <input type="hidden" name={name} value={value} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Buyer
// ---------------------------------------------------------------------------

export function CloseTaskButton({ taskId }: { taskId: string }) {
  const t = useT();
  const w = t.tasks;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <Button
        variant="outline"
        block
        loading={pending}
        confirm={{
          title: w.closeTask,
          body: w.closeNote,
          confirmLabel: w.closeTask,
          tone: "danger",
          level: 2,
        }}
        onClick={() =>
          start(async () => {
            setError(null);
            const res = await closeTask(taskId);
            if (res.error) setError(res.error);
            else router.replace(`/tasks/${taskId}?done=closed`);
          })
        }
      >
        <Icon name="close" /> {w.closeTask}
      </Button>
      {error ? <ErrorLine text={error} className="mt-2" /> : null}
    </div>
  );
}

export function TaskPhotos({ taskId, initial }: { taskId: string; initial: { id: string; url: string }[] }) {
  const t = useT();
  const router = useRouter();
  const [photos, setPhotos] = useState<GridPhoto[]>(() => initial.map((p) => ({ key: p.id, src: p.url })));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const previews = useRef<string[]>([]);

  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  async function handleAdd(files: File[]) {
    setBusy(true);
    setError(null);
    for (const file of files) {
      const tempKey = `tmp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const preview = URL.createObjectURL(file);
      previews.current.push(preview);
      setPhotos((list) => [...list, { key: tempKey, src: preview, busy: true }]);
      const fd = new FormData();
      fd.set("task_id", taskId);
      fd.set("file", await shrinkPhoto(file, 1600));
      let res: Awaited<ReturnType<typeof addTaskPhoto>>;
      try {
        res = await addTaskPhoto(fd);
      } catch {
        res = { error: t.tasks.errSave };
      }
      const saved = res.photo;
      if (saved) {
        setPhotos((list) => list.map((p) => (p.key === tempKey ? { key: saved.id, src: saved.url } : p)));
      } else {
        setPhotos((list) => list.filter((p) => p.key !== tempKey));
        setError(res.error ?? t.tasks.errSave);
        break;
      }
    }
    setBusy(false);
    router.refresh();
  }

  async function handleRemove(key: string) {
    const before = photos;
    setBusy(true);
    setError(null);
    setPhotos((list) => list.filter((p) => p.key !== key));
    let res: Awaited<ReturnType<typeof removeTaskPhoto>>;
    try {
      res = await removeTaskPhoto(key);
    } catch {
      res = { error: t.tasks.errSave };
    }
    if (res.error) {
      setPhotos(before);
      setError(res.error);
    }
    setBusy(false);
  }

  return (
    <PhotoGrid
      max={MAX_TASK_PHOTOS}
      photos={photos}
      cover={false}
      onAdd={handleAdd}
      onRemove={handleRemove}
      disabled={busy}
      error={error}
    />
  );
}

export function AnswerForm({ questionId }: { questionId: string }) {
  const t = useT();
  const w = t.tasks;
  const [state, action, pending] = useActionState<TaskFormState, FormData>(answerQuestion, {});
  return (
    <form action={action} className="mt-2.5 flex flex-col gap-2">
      <input type="hidden" name="question_id" value={questionId} />
      <Textarea name="answer" rows={2} maxLength={1000} placeholder={w.answerPlaceholder} aria-label={w.answer} required />
      {state.error ? <ErrorLine text={state.error} /> : null}
      <Button type="submit" size="sm" variant="secondary" loading={pending} className="self-start">
        {w.answer}
      </Button>
    </form>
  );
}

export type OfferView = {
  id: string;
  sellerName: string;
  price_unit: "job" | "hour";
  amount: number;
  hours: number | null;
  start_at: string;
};

/** The buyer's accept panel: address and notes, the price with Sewa's fee, then pay. */
export function AcceptOffer({ offer, startLabel, priceLabel }: { offer: OfferView; startLabel: string; priceLabel: string }) {
  const t = useT();
  const w = t.tasks;
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<TaskFormState, FormData>(acceptOffer, {});
  const fees = computeFees(offerTotal(offer), 0.1);
  const first = offer.sellerName.split(" ")[0];

  if (!open) {
    return (
      <Button block className="mt-3" onClick={() => setOpen(true)}>
        <Icon name="check_circle" /> {w.accept}
      </Button>
    );
  }
  return (
    <form action={action} className="mt-3 flex flex-col gap-3 rounded-xl border border-border bg-surface-muted p-3.5">
      <p className="text-[15px] font-extrabold">{w.acceptTitle}</p>
      <p className="-mt-2 text-[13px] leading-relaxed text-muted-foreground">{fill(w.acceptBody, { name: first })}</p>
      <input type="hidden" name="offer_id" value={offer.id} />
      <Field label={w.address} htmlFor={`addr-${offer.id}`} hint={fill(w.addressHint, { name: first })}>
        <Textarea id={`addr-${offer.id}`} name="location" rows={2} maxLength={300} required autoComplete="street-address" />
      </Field>
      <Field label={w.notes} htmlFor={`notes-${offer.id}`} hint={w.notesHint}>
        <Textarea id={`notes-${offer.id}`} name="notes" rows={2} maxLength={1000} />
      </Field>
      <div className="rounded-xl border border-border bg-surface p-3">
        <PriceRow label={priceLabel} value={formatLKR(fees.serviceAmount)} />
        <PriceRow label={w.serviceFee} value={formatLKR(fees.buyerFee)} />
        <PriceTotal label={w.total} value={formatLKR(fees.totalCharged)} />
        <p className="mt-2 text-xs text-muted-foreground">{startLabel}</p>
      </div>
      {state.error ? <ErrorLine text={state.error} /> : null}
      <Button
        type="submit"
        block
        loading={pending}
        confirm={{
          title: w.acceptTitle,
          body: fill(w.acceptBody, { name: first }),
          confirmLabel: w.acceptPay,
        }}
      >
        <Icon name="lock" /> {w.acceptPay}
      </Button>
      <Button type="button" variant="ghost" block onClick={() => setOpen(false)}>
        {t.common.confirm.cancel}
      </Button>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

export function AskForm({ taskId }: { taskId: string }) {
  const t = useT();
  const w = t.tasks;
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState<TaskFormState, FormData>(async (prev, fd) => {
    const res = await askQuestion(prev, fd);
    if (res.ok) formRef.current?.reset();
    return res;
  }, {});
  return (
    <form ref={formRef} action={action} className="flex flex-col gap-2">
      <input type="hidden" name="task_id" value={taskId} />
      <Field label={w.ask} htmlFor="task-question" hint={w.askHint}>
        <Textarea id="task-question" name="question" rows={2} maxLength={500} placeholder={w.askPlaceholder} required />
      </Field>
      {state.error ? <ErrorLine text={state.error} /> : null}
      {state.ok ? <DoneLine text={w.doneAsked} /> : null}
      <Button type="submit" variant="secondary" size="sm" loading={pending} className="self-start">
        <Icon name="send" /> {w.send}
      </Button>
    </form>
  );
}

export type OfferAd = { id: string; title: string; price_unit: "job" | "hour" };

export function OfferForm({
  taskId,
  ads,
  existing,
  commissionRate,
  minDate,
  maxDate,
}: {
  taskId: string;
  ads: OfferAd[];
  existing: (OfferView & { service_id: string; message: string; date: string; time: string }) | null;
  commissionRate: number;
  minDate: string;
  maxDate: string;
}) {
  const t = useT();
  const w = t.tasks;
  const [unit, setUnit] = useState<"job" | "hour">(existing?.price_unit ?? ads[0]?.price_unit ?? "job");
  const [amount, setAmount] = useState(existing ? String(existing.amount) : "");
  const [hours, setHours] = useState(String(existing?.hours ?? 2));
  const [state, action, pending] = useActionState<TaskFormState, FormData>(saveOffer, {});
  const total = offerTotal({ price_unit: unit, amount: Number(amount.replace(/[,\s]/g, "")) || 0, hours: Number(hours) });
  const net = total > 0 ? computeFees(total, commissionRate).sellerNet : 0;

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="task_id" value={taskId} />
      <Field label={w.offerAd} htmlFor="offer-ad" hint={w.offerAdHint}>
        <Select id="offer-ad" name="service_id" defaultValue={existing?.service_id ?? ads[0]?.id}>
          {ads.map((a) => (
            <option key={a.id} value={a.id}>
              {a.title}
            </option>
          ))}
        </Select>
      </Field>
      <div>
        <p className="mb-2 text-[13px] font-extrabold">{w.priceType}</p>
        <Choices
          name="price_unit"
          label={w.priceType}
          value={unit}
          onChange={setUnit}
          options={[
            { value: "job", label: w.forJob },
            { value: "hour", label: w.perHour },
          ]}
        />
      </div>
      <div className={cn("grid gap-3", unit === "hour" && "grid-cols-[1fr_110px]")}>
        <Field label={unit === "hour" ? w.amountHour : w.amountJob} htmlFor="offer-amount">
          <Input
            id="offer-amount"
            name="amount"
            inputMode="numeric"
            pattern="[0-9,]*"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </Field>
        {unit === "hour" ? (
          <Field label={w.hours} htmlFor="offer-hours">
            <Select id="offer-hours" name="hours" value={hours} onChange={(e) => setHours(e.target.value)}>
              {Array.from({ length: 12 }, (_, i) => String(i + 1)).map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
      </div>
      {net > 0 ? (
        <p className="-mt-2 text-xs font-semibold text-muted-foreground">
          {unit === "hour" ? `${fill(w.totalFor, { amount: formatLKR(total) })} · ` : ""}
          {fill(w.youGet, { amount: formatLKR(net) })}
        </p>
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <Field label={w.startDate} htmlFor="offer-date">
          <Input id="offer-date" name="start_date" type="date" min={minDate} max={maxDate} defaultValue={existing?.date} required />
        </Field>
        <Field label={w.startTime} htmlFor="offer-time">
          <Select id="offer-time" name="start_time" defaultValue={existing?.time ?? "09:00"}>
            {OFFER_TIMES.map((tm) => (
              <option key={tm} value={tm}>
                {tm}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label={w.message} htmlFor="offer-message">
        <Textarea
          id="offer-message"
          name="message"
          rows={4}
          maxLength={1000}
          placeholder={w.messagePlaceholder}
          defaultValue={existing?.message}
          required
        />
      </Field>
      <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
        <Icon name="info" className="mt-px flex-none text-sm" />
        {w.offerNote}
      </p>
      {state.error ? <ErrorLine text={state.error} /> : null}
      {state.ok ? <DoneLine text={state.updated ? w.doneOfferUpdated : w.doneOffer} /> : null}
      <Button
        type="submit"
        block
        loading={pending}
        confirm={{
          title: existing ? w.updateOffer : w.sendOffer,
          body: w.offerNote,
          confirmLabel: existing ? w.updateOffer : w.sendOffer,
        }}
      >
        <Icon name="send" /> {existing ? w.updateOffer : w.sendOffer}
      </Button>
    </form>
  );
}

export function WithdrawOfferButton({ offerId }: { offerId: string }) {
  const t = useT();
  const w = t.tasks;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <Button
        variant="ghost"
        block
        loading={pending}
        confirm={{ title: w.withdraw, body: w.withdrawNote, confirmLabel: w.withdraw, tone: "danger" }}
        onClick={() =>
          start(async () => {
            setError(null);
            const res = await withdrawOffer(offerId);
            if (res.error) setError(res.error);
            else router.refresh();
          })
        }
      >
        <Icon name="undo" /> {w.withdraw}
      </Button>
      {error ? <ErrorLine text={error} className="mt-2" /> : null}
    </div>
  );
}
