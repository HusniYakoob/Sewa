"use client";

import { useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { field } from "../field-class";
import { SAVED_REPLIES } from "./replies";
import { staffReply } from "./actions";

/** The answer box: a ready answer in the person's language to start from, an internal note switch, and two ways to send. */
export function ReplyBox({ ticketId, lang }: { ticketId: string; lang: "en" | "si" | "ta" }) {
  const box = useRef<HTMLTextAreaElement>(null);
  const [internal, setInternal] = useState(false);
  return (
    <form action={staffReply} className="flex flex-col gap-2.5 rounded-xl border border-border bg-surface p-3.5">
      <input type="hidden" name="ticket_id" value={ticketId} />
      <label className="text-[13px] font-extrabold" htmlFor="saved-reply">
        Ready Answers
      </label>
      <select
        id="saved-reply"
        className={cn(field, "min-h-11 px-3")}
        defaultValue=""
        onChange={(e) => {
          const r = SAVED_REPLIES.find((x) => x.title === e.target.value);
          if (r && box.current) {
            box.current.value = r[lang];
            box.current.focus();
          }
          e.target.value = "";
        }}
      >
        <option value="">Start from a ready answer ({lang === "en" ? "English" : lang === "si" ? "Sinhala" : "Tamil"})</option>
        {SAVED_REPLIES.map((r) => (
          <option key={r.title} value={r.title}>
            {r.title}
          </option>
        ))}
      </select>
      <label className="text-[13px] font-extrabold" htmlFor="reply-body">
        {internal ? "Internal Note" : "Answer"}
      </label>
      <textarea
        ref={box}
        id="reply-body"
        name="body"
        rows={5}
        maxLength={2000}
        required
        className={cn(field, "px-3 py-2.5", internal && "bg-warning-bg")}
        placeholder={internal ? "Only staff can see this" : "Write to them"}
      />
      <label className="flex min-h-11 cursor-pointer items-center gap-2 text-[13px] font-bold">
        <input type="checkbox" name="internal" checked={internal} onChange={(e) => setInternal(e.target.checked)} className="h-4 w-4" />
        Internal note, not sent to them
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          name="then"
          value="waiting"
          className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-brand px-4 text-[13px] font-extrabold text-brand-foreground tap hover:bg-brand-hover"
        >
          {internal ? "Save Note" : "Send and Wait for Them"}
        </button>
        {internal ? null : (
          <button
            type="submit"
            name="then"
            value="solved"
            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full border border-border-strong bg-surface px-4 text-[13px] font-extrabold tap hover:bg-formula"
          >
            Send and Mark Solved
          </button>
        )}
      </div>
    </form>
  );
}
