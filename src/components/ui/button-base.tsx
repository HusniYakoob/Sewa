"use client";

import * as React from "react";
import { useFormStatus } from "react-dom";
import { Spinner } from "./spinner";

/**
 * The live part of Button. A submit button knows when its form is being
 * sent (useFormStatus): the button that was pressed shows a spinner in
 * place of its icon, every button in that form stops taking taps, and the
 * form's fields dim (globals.css, `form:has([data-busy])`). `loading`
 * shows the same for work started by a tap rather than a form.
 */
export function ButtonBase({
  loading,
  onClick,
  disabled,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  const { pending, data } = useFormStatus();
  const submit = props.type === "submit";
  // Only the pressed button spins: a named button (name and value) is matched
  // against what the form sent; an unnamed one spins whenever its form is busy.
  const mine =
    submit && pending && (!props.name || (data?.getAll(props.name) ?? []).map(String).includes(String(props.value ?? "")));
  const busy = Boolean(loading) || mine;
  const held = busy || (submit && pending);
  return (
    <button
      {...props}
      // A busy button keeps its colour (it is not greyed out like a disabled
      // one); it ignores taps and Enter until the work is done.
      disabled={disabled && !busy}
      aria-disabled={held || disabled || undefined}
      aria-busy={busy || undefined}
      data-busy={busy || undefined}
      data-held={held || undefined}
      onClick={(e) => {
        if (held) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
      }}
    >
      {busy ? <Spinner /> : null}
      {children}
    </button>
  );
}
