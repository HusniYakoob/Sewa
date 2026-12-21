"use client";

/* eslint-disable @next/next/no-img-element */
import { useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { FieldHint, FieldLabel, Textarea } from "@/components/ui/input";
import { shrinkPhoto } from "@/lib/client-images";
import { useT, useLocale } from "@/i18n/client";
import { fill, formatTime } from "@/i18n/format";
import { ErrorLine, Notice, Panel, SlotChips } from "./booking-ui";
import { PhotoGrid, type GridPhoto } from "@/app/(app)/services/photo-grid";
import { addJobPhoto, markOnWay, removeJobPhoto, type JobState } from "./seller-actions";
import { updateBookingNotes, type ActionState } from "./booking-actions";

export type JobPhoto = { id: string; url: string };

/**
 * Seller, before arriving: "I Am On My Way" with a rough arrival time. Shown
 * from 3 hours before the booked time; once sent, a line says what was sent.
 */
export function OnMyWay({
  bookingId,
  buyerName,
  scheduledAt,
  onWayEta,
}: {
  bookingId: string;
  buyerName: string;
  scheduledAt: string;
  onWayEta: string | null;
}) {
  const t = useT();
  const w = t.booking.jobDay;
  const locale = useLocale();
  const [now, setNow] = useState(() => Date.now());
  const [shown, setShown] = useState(false);
  const [minutes, setMinutes] = useState<string | null>(null);
  const [state, formAction, pending] = useActionState<JobState, FormData>(markOnWay, {});
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  if (onWayEta) {
    return (
      <Notice tone="success" icon="directions_car">
        {fill(w.onWaySent, { name: buyerName, time: formatTime(onWayEta, locale) })}
      </Notice>
    );
  }
  if (state.ok) return null;
  if (now < new Date(scheduledAt).getTime() - 3 * 3600_000) return null;

  if (!shown) {
    return (
      <Button type="button" variant="outline" block onClick={() => setShown(true)}>
        <Icon name="directions_car" />
        {w.onWayOpen}
      </Button>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-3.5">
      <input type="hidden" name="booking_id" value={bookingId} />
      <input type="hidden" name="minutes" value={minutes ?? ""} />
      <h3 className="text-[17px] tracking-tight">{w.onWayTitle}</h3>
      <Notice icon="info">{fill(w.onWayBody, { name: buyerName })}</Notice>
      <SlotChips
        label={w.onWayPick}
        slots={["15", "30", "45", "60"]}
        value={minutes}
        onPick={setMinutes}
        format={(m) => fill(w.onWayMinutes, { minutes: m })}
      />
      {state.error ? <ErrorLine text={state.error} /> : null}
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          className="flex-1 rounded-xl"
          disabled={pending || !minutes}
          confirm={{ title: t.ask.onWay.title, body: t.ask.onWay.body, confirmLabel: w.onWaySend }}
        >
          {pending ? w.onWaySending : w.onWaySend}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="flex-1 rounded-xl"
          disabled={pending}
          onClick={() => setShown(false)}
        >
          {w.onWayKeep}
        </Button>
      </div>
    </form>
  );
}

/** Seller: the customer's notes for the job (gate code, parking, pets). */
export function NotesFrom({ name, notes }: { name: string; notes: string | null }) {
  const w = useT().booking.jobDay;
  return (
    <Panel title={fill(w.notesTitle, { name })}>
      <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed">
        {notes ? notes : <span className="text-muted-foreground">{w.notesNone}</span>}
      </p>
    </Panel>
  );
}

/** Buyer: the notes for the provider, which can be changed until they arrive. */
export function BuyerNotes({
  bookingId,
  notes,
  sellerName,
  editable,
}: {
  bookingId: string;
  notes: string | null;
  sellerName: string;
  editable: boolean;
}) {
  const t = useT();
  const w = t.booking.jobDay;
  const [editing, setEditing] = useState(false);
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    async (prev, fd) => {
      const res = await updateBookingNotes(prev, fd);
      if (res.ok) setEditing(false);
      return res;
    },
    {},
  );

  if (!editing) {
    return (
      <Panel title={w.notesYours}>
        <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed">
          {notes ? notes : <span className="text-muted-foreground">{w.notesNone}</span>}
        </p>
        {state.ok ? (
          <Notice tone="success" icon="check_circle" className="mt-3">
            {fill(w.notesSaved, { name: sellerName })}
          </Notice>
        ) : null}
        {editable ? (
          <>
            <p className="mt-3 text-xs text-muted-foreground">{fill(w.notesLocked, { name: sellerName })}</p>
            <Button type="button" variant="outline" block className="mt-3" onClick={() => setEditing(true)}>
              <Icon name="edit_note" />
              {notes ? w.notesEdit : w.notesAdd}
            </Button>
          </>
        ) : null}
      </Panel>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-3.5">
      <input type="hidden" name="booking_id" value={bookingId} />
      <FieldLabel htmlFor="booking-notes">{w.notesLabel}</FieldLabel>
      <Textarea
        id="booking-notes"
        name="notes"
        defaultValue={notes ?? ""}
        maxLength={1000}
        placeholder={w.notesPlaceholder}
        aria-describedby="booking-notes-hint"
      />
      <FieldHint id="booking-notes-hint">{w.notesHint}</FieldHint>
      {state.error ? <ErrorLine text={state.error} /> : null}
      <div className="mt-1 flex flex-wrap gap-2">
        <Button type="submit" className="flex-1 rounded-xl" disabled={pending}>
          {pending ? w.notesSaving : w.notesSave}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="flex-1 rounded-xl"
          disabled={pending}
          onClick={() => setEditing(false)}
        >
          {w.notesCancel}
        </Button>
      </div>
    </form>
  );
}

/**
 * Before and after photos. The seller adds them on the job (before once
 * arrived, after once started) and can take one back while the job is open;
 * the customer sees them. Links are short-lived and made on the server.
 */
export function JobPhotos({
  bookingId,
  before,
  after,
  otherName,
  seller,
  canBefore = false,
  canAfter = false,
}: {
  bookingId: string;
  before: JobPhoto[];
  after: JobPhoto[];
  /** The other person on the booking, for the "only you and" line. */
  otherName: string;
  seller: boolean;
  canBefore?: boolean;
  canAfter?: boolean;
}) {
  const w = useT().booking.jobDay;
  const open = seller && (canBefore || canAfter);
  if (!open && before.length === 0 && after.length === 0) return null;
  return (
    <Panel title={w.photosTitle}>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        {fill(open ? w.photosSeller : seller ? w.photosMine : w.photosBuyer, { name: otherName })}
      </p>
      <StageBlock bookingId={bookingId} stage="before" initial={before} editable={seller && canBefore} />
      <StageBlock
        bookingId={bookingId}
        stage="after"
        initial={after}
        editable={seller && canAfter}
        note={open && !canAfter ? w.afterLater : undefined}
      />
    </Panel>
  );
}

function StageBlock({
  bookingId,
  stage,
  initial,
  editable,
  note,
}: {
  bookingId: string;
  stage: "before" | "after";
  initial: JobPhoto[];
  editable: boolean;
  note?: string;
}) {
  const w = useT().booking.jobDay;
  const label = stage === "before" ? w.before : w.after;
  const [photos, setPhotos] = useState<GridPhoto[]>(() => initial.map((p) => ({ key: p.id, src: p.url })));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const previews = useRef<string[]>([]);

  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  async function add(files: File[]) {
    setBusy(true);
    setError(null);
    for (const file of files) {
      const temp = `tmp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const preview = URL.createObjectURL(file);
      previews.current.push(preview);
      setPhotos((list) => [...list, { key: temp, src: preview, busy: true }]);
      const fd = new FormData();
      fd.set("booking_id", bookingId);
      fd.set("stage", stage);
      fd.set("file", await shrinkPhoto(file, 1600));
      let res: Awaited<ReturnType<typeof addJobPhoto>>;
      try {
        res = await addJobPhoto(fd);
      } catch {
        res = { error: w.errPhoto };
      }
      const saved = res.photo;
      if (saved) {
        // Keep the local preview on screen; the stored copy is the same photo.
        setPhotos((list) => list.map((p) => (p.key === temp ? { key: saved.id, src: saved.url || preview } : p)));
      } else {
        setPhotos((list) => list.filter((p) => p.key !== temp));
        setError(res.error ?? w.errPhoto);
        break;
      }
    }
    setBusy(false);
  }

  async function remove(key: string) {
    const kept = photos;
    setBusy(true);
    setError(null);
    setPhotos((list) => list.filter((p) => p.key !== key));
    let res: Awaited<ReturnType<typeof removeJobPhoto>>;
    try {
      res = await removeJobPhoto(bookingId, key);
    } catch {
      res = { error: w.errPhotoRemove };
    }
    if (res.error) {
      setPhotos(kept);
      setError(res.error);
    }
    setBusy(false);
  }

  return (
    <div className="mt-3.5">
      <p className="mb-1.5 text-[13px] font-extrabold">{label}</p>
      {editable ? (
        <PhotoGrid photos={photos} onAdd={add} onRemove={remove} disabled={busy} error={error} max={6} cover={false} />
      ) : photos.length ? (
        <ul className="grid grid-cols-3 gap-2">
          {photos.map((p, i) => (
            <li key={p.key} className="aspect-square overflow-hidden rounded-lg bg-surface-muted">
              <a href={p.src} target="_blank" rel="noreferrer" className="block h-full w-full">
                <img src={p.src} alt={fill(w.photoAlt, { stage: label, n: i + 1 })} className="h-full w-full object-cover" />
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted-foreground">{note ?? w.photosNone}</p>
      )}
    </div>
  );
}
