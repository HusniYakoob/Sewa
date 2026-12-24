"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { FieldLabel, Textarea } from "@/components/ui/input";
import { useT } from "@/i18n/client";
import { startHelpChat, type HelpState } from "../actions";

export function StartForm({ topic, bookingId }: { topic: string; bookingId: string | null }) {
  const t = useT();
  const s = t.support;
  const [state, action, pending] = useActionState<HelpState, FormData>(startHelpChat, {});
  return (
    <form action={action}>
      <input type="hidden" name="topic" value={topic} />
      <input type="hidden" name="booking" value={bookingId ?? ""} />
      <FieldLabel htmlFor="help-body">{s.messageLabel}</FieldLabel>
      <Textarea id="help-body" name="body" rows={5} maxLength={2000} required placeholder={s.messagePlaceholder} />
      {state.error ? (
        <p role="alert" className="mt-3 flex items-center gap-1.5 text-sm text-danger">
          <Icon name="error" className="text-base" />
          {state.error}
        </p>
      ) : null}
      <Button type="submit" block loading={pending} disabled={pending} className="mt-4">
        <Icon name="support_agent" />
        {pending ? s.sending : s.chatWithUs}
      </Button>
    </form>
  );
}
