"use client";

import * as React from "react";
import { useFormStatus } from "react-dom";
import { Spinner } from "./spinner";
import { ConfirmDialog, type ConfirmSpec } from "./confirm-dialog";

export type { ConfirmSpec };

/**
 * The live part of Button. A submit button knows when its form is being
 * sent (useFormStatus): the button that was pressed shows a spinner in
 * place of its icon, every button in that form stops taking taps, and the
 * form's fields dim (globals.css, `form:has([data-busy])`). `loading`
 * shows the same for work started by a tap rather than a form.
 *
 * With `confirm`, a tap (or Enter in the form) first opens a confirmation
 * dialog; only its final button lets the original tap through, so the form
 * is sent exactly as before. The form's own checks run before the dialog
 * opens, so nobody confirms something that would then be refused. At level 3
 * the word typed travels with the form as a hidden `confirm` field.
 */
export function ButtonBase({
  loading,
  onClick,
  disabled,
  children,
  confirm,
  ref,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
  confirm?: ConfirmSpec;
  ref?: React.Ref<HTMLButtonElement>;
}) {
  const { pending, data } = useFormStatus();
  const own = React.useRef<HTMLButtonElement | null>(null);
  const passed = React.useRef(false);
  const [asking, setAsking] = React.useState(false);
  const [typed, setTyped] = React.useState("");
  const [fire, setFire] = React.useState(0);

  const submit = props.type === "submit";
  // Only the pressed button spins: a named button (name and value) is matched
  // against what the form sent; an unnamed one spins whenever its form is busy.
  const mine =
    submit && pending && (!props.name || (data?.getAll(props.name) ?? []).map(String).includes(String(props.value ?? "")));
  const busy = Boolean(loading) || mine;
  const held = busy || (submit && pending);

  // After the dialog's final button: let the original tap through once, after
  // the typed word is in the hidden field.
  React.useEffect(() => {
    if (!fire) return;
    passed.current = true;
    own.current?.click();
  }, [fire]);

  const setRef = (node: HTMLButtonElement | null) => {
    own.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) (ref as React.RefObject<HTMLButtonElement | null>).current = node;
  };

  return (
    <>
      <button
        {...props}
        ref={setRef}
        // A busy button keeps its colour (it is not greyed out like a disabled
        // one); it ignores taps and Enter until the work is done.
        disabled={disabled && !busy}
        aria-disabled={held || disabled || undefined}
        aria-busy={busy || undefined}
        aria-haspopup={confirm ? "dialog" : undefined}
        data-busy={busy || undefined}
        data-held={held || undefined}
        onClick={(e) => {
          if (held) {
            e.preventDefault();
            return;
          }
          if (confirm && !passed.current) {
            e.preventDefault();
            const form = e.currentTarget.form;
            if (submit && form && !form.noValidate && !form.reportValidity()) return;
            setAsking(true);
            return;
          }
          passed.current = false;
          onClick?.(e);
        }}
      >
        {busy ? <Spinner /> : null}
        {children}
      </button>
      {confirm?.level === 3 && submit ? <input type="hidden" name="confirm" value={typed} /> : null}
      {asking && confirm ? (
        <ConfirmDialog
          spec={confirm}
          onCancel={() => setAsking(false)}
          onConfirm={(word) => {
            setTyped(word);
            setAsking(false);
            setFire((n) => n + 1);
          }}
        />
      ) : null}
    </>
  );
}
