"use client";

import { useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui/icon";
import { field } from "./field-class";

const OTHER = "__other__";

/**
 * A reason, chosen or typed. Picking a ready reason from the list fills the
 * text box, where it can still be edited; "Other" empties it to type your
 * own. The text box carries `name`, so the server reads it as before.
 */
export function ReasonPicker({
  name = "reason",
  reasons,
  required = false,
  placeholder = "Or type a reason",
  label = "Reason",
  minLength,
  maxLength = 500,
  className,
}: {
  name?: string;
  reasons: readonly string[];
  required?: boolean;
  placeholder?: string;
  label?: string;
  minLength?: number;
  maxLength?: number;
  className?: string;
}) {
  const id = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [other, setOther] = useState(false);
  const chosen = reasons.includes(text) ? text : other || text ? OTHER : "";
  return (
    <div
      className={cn(
        "flex w-full min-w-0 flex-col gap-1.5 sm:min-w-[260px] sm:flex-1",
        className,
      )}
    >
      <div className="relative">
        <select
          id={id}
          aria-label={label}
          value={chosen}
          onChange={(e) => {
            const v = e.target.value;
            setOther(v === OTHER);
            if (v === OTHER) {
              setText("");
              input.current?.focus();
            } else setText(v);
          }}
          className={cn(field, "w-full cursor-pointer appearance-none pr-11")}
        >
          <option value="">Choose a reason</option>
          {reasons.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
          <option value={OTHER}>Other, type it below</option>
        </select>
        <Icon
          name="expand_more"
          className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[1.25rem] text-muted-foreground"
        />
      </div>
      <textarea
        ref={input}
        rows={2}
        name={name}
        value={text}
        onChange={(e) => setText(e.target.value)}
        required={required}
        minLength={minLength}
        maxLength={maxLength}
        placeholder={placeholder}
        aria-label={`${label}, as it will be saved`}
        className={cn(field, "block w-full resize-y py-2.5 leading-snug")}
      />
    </div>
  );
}
