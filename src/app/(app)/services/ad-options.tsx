"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Sheet } from "@/components/browse/sheet";
import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";
import { cn } from "@/lib/utils";
import { toast } from "@/components/ui/toast";
import { deleteAd, setAdPaused, withdrawAd } from "./actions";

/** What the seller can do with an ad, worked out by the list from its state. */
export type AdState = "draft" | "review" | "changes" | "waiting" | "live" | "paused" | "removed";

type Act = "pause" | "resume" | "withdraw" | "delete";

/**
 * The options of one ad in My Service Ads: a "More" button that opens a
 * bottom sheet. Delete asks first. Each action shows a spinner in its own
 * row, and the list refreshes with a short note when it is done.
 */
export function AdOptions({
  id,
  title,
  state,
  boost,
}: {
  id: string;
  title: string;
  state: AdState;
  boost: boolean;
}) {
  const t = useT();
  const s = t.seller.services;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [running, setRunning] = useState<Act | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function close() {
    if (running) return;
    setOpen(false);
    setConfirm(false);
    setError(null);
  }

  async function run(act: Act) {
    setRunning(act);
    setError(null);
    const res =
      act === "pause"
        ? await setAdPaused(id, true)
        : act === "resume"
          ? await setAdPaused(id, false)
          : act === "withdraw"
            ? await withdrawAd(id)
            : await deleteAd(id);
    setRunning(null);
    if (res.error) {
      setError(res.error);
      return;
    }
    setOpen(false);
    setConfirm(false);
    toast(
      act === "pause" ? s.donePaused : act === "resume" ? s.doneResumed : act === "withdraw" ? s.doneWithdrawn : s.doneDeleted,
    );
    startTransition(() => router.refresh());
  }

  const editLabel = state === "changes" ? s.editAndSend : state === "draft" ? s.continueDraft : s.edit;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={fill(s.actionsFor, { title })}
        aria-haspopup="dialog"
        className="flex h-11 w-11 flex-none items-center justify-center rounded-full hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Icon name="more_vert" className="text-[20px]" />
      </button>
      <Sheet
        open={open}
        onClose={close}
        title={confirm ? s.deleteTitle : s.actionsTitle}
        closeLabel={t.language.close}
        artwork={confirm ? "delete" : undefined}
      >
        {confirm ? (
          <div className="pt-1">
            <p className="text-sm leading-relaxed text-muted-foreground">{s.deleteBody}</p>
            {error ? <Problem text={error} /> : null}
            <div className="mt-4 flex flex-col gap-2">
              <Button variant="destructive" block loading={running === "delete"} disabled={Boolean(running)} onClick={() => run("delete")}>
                <Icon name="delete" /> {s.delete}
              </Button>
              <Button variant="outline" block disabled={Boolean(running)} onClick={() => setConfirm(false)}>
                {s.keepAd}
              </Button>
            </div>
          </div>
        ) : (
          <>
            <p className="-mt-1 mb-1 break-words text-sm text-muted-foreground">{title}</p>
            <ul className="border-t border-border">
              {state !== "removed" ? (
                <Row href={`/services/${id}/edit`} icon="edit" label={editLabel} disabled={Boolean(running)} />
              ) : null}
              {state !== "removed" ? (
                <Row href={`/services/${id}/photos`} icon="photo_camera" label={t.seller.photos.title} disabled={Boolean(running)} />
              ) : null}
              {state === "live" ? (
                <Row href={`/service/${id}`} icon="visibility" label={s.viewAd} disabled={Boolean(running)} />
              ) : null}
              {state === "live" && boost ? (
                <Row href={`/boost/${id}`} icon="bolt" label={s.boost} disabled={Boolean(running)} />
              ) : null}
              {state === "live" ? (
                <Row icon="pause_circle" label={s.pause} note={s.pauseNote} busy={running === "pause"} disabled={Boolean(running)} onClick={() => run("pause")} />
              ) : null}
              {state === "paused" ? (
                <Row icon="visibility" label={s.resume} note={s.resumeNote} busy={running === "resume"} disabled={Boolean(running)} onClick={() => run("resume")} />
              ) : null}
              {state === "review" ? (
                <Row icon="undo" label={s.withdraw} note={s.withdrawNote} busy={running === "withdraw"} disabled={Boolean(running)} onClick={() => run("withdraw")} />
              ) : null}
              <Row
                icon="delete"
                label={s.delete}
                note={s.deleteNote}
                danger
                disabled={Boolean(running)}
                onClick={() => {
                  setError(null);
                  setConfirm(true);
                }}
              />
            </ul>
            {error ? <Problem text={error} /> : null}
          </>
        )}
      </Sheet>
    </>
  );
}

function Problem({ text }: { text: string }) {
  return (
    <p role="alert" className="mt-3 flex items-start gap-1.5 text-sm text-danger">
      <Icon name="error" className="mt-px flex-none text-base" />
      {text}
    </p>
  );
}

/** One option: a link or a button, the same height and look either way. */
function Row({
  icon,
  label,
  note,
  href,
  onClick,
  busy,
  disabled,
  danger,
}: {
  icon: string;
  label: string;
  note?: string;
  href?: string;
  onClick?: () => void;
  busy?: boolean;
  disabled?: boolean;
  danger?: boolean;
}) {
  const body = (
    <>
      <span
        className={cn(
          "flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg",
          danger ? "bg-danger-bg text-danger" : "bg-surface-muted",
        )}
      >
        {busy ? <Spinner /> : <Icon name={icon} className="text-[17px]" />}
      </span>
      <span className="min-w-0 flex-1">
        <b className={cn("block font-extrabold leading-snug", danger && "text-danger")}>{label}</b>
        {note ? <small className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{note}</small> : null}
      </span>
      {href ? <Icon name="chevron_right" className="flex-none text-[15px] text-muted-foreground" /> : null}
    </>
  );
  const cls = cn(
    "flex min-h-[55px] w-full items-center gap-[11px] border-b border-border py-[11px] text-left hover:bg-formula focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
    disabled && !busy && "pointer-events-none opacity-55",
  );
  return (
    <li>
      {href ? (
        <Link href={href} className={cls} aria-disabled={disabled || undefined}>
          {body}
        </Link>
      ) : (
        <button type="button" onClick={onClick} disabled={disabled} aria-busy={busy || undefined} className={cls}>
          {body}
        </button>
      )}
    </li>
  );
}
