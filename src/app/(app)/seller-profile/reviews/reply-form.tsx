"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";
import { cn } from "@/lib/utils";
import { ErrorLine, fieldClass } from "../../booking/[id]/booking-ui";
import { replyToReview, type ReplyState } from "./actions";

/** One public reply to a review: a Reply button that opens a short form. */
export function ReplyForm({ reviewId, reviewerName }: { reviewId: string; reviewerName: string }) {
  const t = useT();
  const rt = t.ratings;
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const [state, action, pending] = useActionState<ReplyState, FormData>(replyToReview, {});

  if (state.ok) return null;
  if (!open) {
    return (
      <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => setOpen(true)}>
        <Icon name="chat_bubble" />
        {rt.reply}
      </Button>
    );
  }
  return (
    <form action={action} className="mt-3 flex flex-col gap-2">
      <input type="hidden" name="review_id" value={reviewId} />
      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-extrabold">{fill(rt.replyTitle, { name: reviewerName })}</span>
        <textarea
          name="body"
          rows={3}
          maxLength={1000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={rt.replyPlaceholder}
          className={cn(fieldClass, "min-h-[84px]")}
          autoFocus
        />
      </label>
      <p className="flex justify-between gap-3 text-xs text-muted-foreground">
        <span>{rt.replyNote}</span>
        <span className="flex-none tabular-nums">{body.length}/1000</span>
      </p>
      {state.error ? <ErrorLine text={state.error} /> : null}
      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={pending}>
          {t.common.confirm.cancel}
        </Button>
        <Button
          type="submit"
          className="flex-1"
          loading={pending}
          disabled={pending || body.trim().length === 0}
          confirm={{ title: rt.askReply.title, body: rt.askReply.body, confirmLabel: rt.sendReply }}
        >
          {pending ? rt.sendingReply : rt.sendReply}
        </Button>
      </div>
    </form>
  );
}
