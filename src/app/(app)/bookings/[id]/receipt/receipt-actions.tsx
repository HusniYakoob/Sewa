"use client";

import { useState, useTransition } from "react";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/client";
import { emailReceipt } from "./actions";

/**
 * The three round receipt actions. Download PDF opens the browser's print
 * dialog, where the print stylesheet leaves only the receipt card (Save as
 * PDF). Email Receipt is shown only when the server can send email. Share
 * uses the phone's share sheet, or copies the link where there is none.
 */
export function ReceiptActions({
  bookingId,
  canEmail,
  shareTitle,
  shareText,
}: {
  bookingId: string;
  canEmail: boolean;
  shareTitle: string;
  shareText: string;
}) {
  const w = useT().booking.receipt;
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [sending, startSending] = useTransition();

  function onEmail() {
    setMessage(null);
    startSending(async () => {
      const res = await emailReceipt(bookingId);
      setMessage(res.ok ? { text: w.emailSent } : { text: res.error ?? w.emailFailed, error: true });
    });
  }

  async function onShare() {
    setMessage(null);
    const url = window.location.href;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: shareTitle, text: shareText, url });
        return;
      } catch (e) {
        // The person closed the share sheet: nothing to do.
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setMessage({ text: w.linkCopied });
    } catch {
      setMessage({ text: w.copyFailed, error: true });
    }
  }

  return (
    <div className="print:hidden">
      <div className={cn("grid gap-2", canEmail ? "grid-cols-3" : "grid-cols-2")}>
        <RoundAction icon="download" label={w.downloadPdf} onClick={() => window.print()} />
        {canEmail ? (
          <RoundAction
            icon="mail"
            label={sending ? w.emailSending : w.emailReceipt}
            onClick={onEmail}
            disabled={sending}
          />
        ) : null}
        <RoundAction icon="share" label={w.share} onClick={onShare} />
      </div>
      <p
        role="status"
        aria-live="polite"
        className={cn(
          "min-h-5 pt-1 text-center text-xs font-semibold",
          message?.error ? "text-danger" : "text-muted-foreground",
        )}
      >
        {message?.text ?? ""}
      </p>
    </div>
  );
}

function RoundAction({
  icon,
  label,
  onClick,
  disabled,
}: {
  icon: string;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="group flex min-h-11 flex-col items-center gap-1.5 rounded-xl px-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
    >
      <span className="flex h-14 w-14 items-center justify-center rounded-full border border-border bg-surface tap group-hover:bg-hover group-active:scale-95">
        <Icon name={icon} className="text-[20px]" />
      </span>
      <span className="text-center text-xs font-extrabold leading-tight">{label}</span>
    </button>
  );
}
