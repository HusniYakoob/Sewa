"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { closeTask } from "@/app/(app)/tasks/actions";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Icon } from "@/components/ui/icon";
import { Sheet } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";
import { cn } from "@/lib/utils";

const noop = () => () => {};

/** Brand marks for the share sheet (24 by 24, filled). */
export const MARKS = {
  whatsapp:
    "M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.47-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2-1.42.25-.69.25-1.29.18-1.41-.08-.13-.27-.2-.57-.35Zm-5.42 7.4h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88a9.88 9.88 0 0 1 9.88 9.89c0 5.45-4.44 9.88-9.88 9.88Zm8.41-18.3A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.69 1.45c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.17-3.48-8.41Z",
  facebook:
    "M14.2 22v-8.7h2.9l.4-3.4h-3.3V7.7c0-1 .3-1.7 1.7-1.7h1.8V3a24 24 0 0 0-2.6-.1c-2.6 0-4.4 1.6-4.4 4.5v2.5H8v3.4h2.7V22h3.5Z",
  x: "M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.77L17.75 3Zm-1.08 16.18h1.7L7.4 4.73H5.58l11.09 14.45Z",
} as const;

type Status = "review" | "changes" | "open" | "assigned" | "expired" | "closed" | string;

/**
 * The quiet "more" button on a task the buyer posted: View Task (on the
 * list), Edit Task while it waits for review, Share Task once it is live,
 * and Close Task (which asks twice). Share opens the social share sheet.
 */
export function TaskActions({
  taskId,
  title,
  status,
  showView = false,
  className,
}: {
  taskId: string;
  title: string;
  status: Status;
  showView?: boolean;
  className?: string;
}) {
  const t = useT();
  const w = t.tasks;
  const router = useRouter();
  const [view, setView] = useState<null | "menu" | "share" | "close">(null);
  const [pending, start] = useTransition();
  const editable = status === "review" || status === "changes";
  const closable = editable || status === "open";
  const shareable = status === "open";

  const row =
    "flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] font-extrabold hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <>
      <button
        type="button"
        aria-label={w.taskOptions}
        aria-haspopup="dialog"
        onClick={() => setView("menu")}
        className={cn(
          "flex h-11 w-11 flex-none items-center justify-center rounded-full border border-border bg-surface hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
      >
        {pending ? <Spinner /> : <Icon name="more_horiz" className="text-[20px]" />}
      </button>

      {view === "menu" ? (
        <Sheet title={title} closeLabel={t.language.close} onClose={() => setView(null)}>
          <ul className="-mx-3 flex flex-col">
            {showView ? (
              <li>
                <Link href={`/tasks/${taskId}`} onClick={() => setView(null)} className={row}>
                  <Icon name="visibility" className="text-[20px] text-muted-foreground" />
                  {w.viewTask}
                </Link>
              </li>
            ) : null}
            {editable ? (
              <li>
                <Link href={`/tasks/${taskId}/edit`} onClick={() => setView(null)} className={row}>
                  <Icon name="edit" className="text-[20px] text-muted-foreground" />
                  {w.editTask}
                </Link>
              </li>
            ) : null}
            <li>
              <button type="button" onClick={() => setView("share")} disabled={!shareable} className={cn(row, "disabled:opacity-100")}>
                <Icon name="share" className={cn("text-[20px]", shareable ? "text-muted-foreground" : "text-muted-foreground/50")} />
                <span className="min-w-0 flex-1">
                  <span className={cn("block", !shareable && "text-muted-foreground")}>{w.shareTask}</span>
                  {!shareable ? <span className="block text-xs font-semibold text-muted-foreground">{w.shareOnlyOpen}</span> : null}
                </span>
              </button>
            </li>
            {closable ? (
              <li>
                <button type="button" onClick={() => setView("close")} className={cn(row, "text-danger")}>
                  <Icon name="close" className="text-[20px]" />
                  {w.closeTask}
                </button>
              </li>
            ) : null}
          </ul>
        </Sheet>
      ) : null}

      {view === "share" ? <ShareTaskSheet taskId={taskId} title={title} onClose={() => setView(null)} /> : null}

      {view === "close" ? (
        <ConfirmDialog
          spec={{ title: w.closeTask, body: w.closeNote, confirmLabel: w.closeTask, tone: "danger", level: 2 }}
          onCancel={() => setView(null)}
          onConfirm={() => {
            setView(null);
            start(async () => {
              const res = await closeTask(taskId);
              if (res.error) toast(res.error);
              else router.push(`/tasks/${taskId}?done=closed`);
            });
          }}
        />
      ) : null}
    </>
  );
}

/** Share a live task on WhatsApp, Facebook or X, copy its link, or use the phone's own share sheet. */
export function ShareTaskSheet({ taskId, title, onClose }: { taskId: string; title: string; onClose: () => void }) {
  const t = useT();
  const w = t.tasks;
  const canShare = useSyncExternalStore(
    noop,
    () => typeof navigator.share === "function",
    () => false,
  );
  const url = `${window.location.origin}/tasks/${taskId}`;
  const text = fill(w.shareText, { title });
  const open = (href: string) => {
    window.open(href, "_blank", "noopener,noreferrer");
    onClose();
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast(w.shareCopied);
      onClose();
    } catch {
      window.prompt(w.shareCopy, url);
    }
  };

  const options: { key: string; label: string; mark?: string; icon?: string; run: () => void }[] = [
    { key: "wa", label: "WhatsApp", mark: MARKS.whatsapp, run: () => open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`) },
    { key: "fb", label: "Facebook", mark: MARKS.facebook, run: () => open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`) },
    { key: "x", label: "X", mark: MARKS.x, run: () => open(`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`) },
    { key: "copy", label: w.shareCopy, icon: "content_copy", run: copy },
  ];
  if (canShare) {
    options.push({
      key: "more",
      label: w.shareMore,
      icon: "more_horiz",
      run: () => {
        navigator.share({ title, text, url }).then(onClose, () => undefined);
      },
    });
  }

  return (
    <Sheet title={w.shareTask} body={w.shareBody} closeLabel={t.language.close} onClose={onClose}>
      <ul className={cn("grid gap-2", canShare ? "grid-cols-5" : "grid-cols-4")}>
        {options.map((o) => (
          <li key={o.key}>
            <button
              type="button"
              onClick={o.run}
              className="group flex w-full flex-col items-center gap-2 rounded-xl py-2 text-center text-[11px] font-extrabold leading-tight focus-visible:outline-none"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-muted text-foreground transition-colors group-hover:bg-hover group-focus-visible:ring-2 group-focus-visible:ring-ring">
                {o.mark ? (
                  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden fill="currentColor">
                    <path d={o.mark} />
                  </svg>
                ) : (
                  <Icon name={o.icon ?? "share"} className="text-[22px]" />
                )}
              </span>
              {o.label}
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
