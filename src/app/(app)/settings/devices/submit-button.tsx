"use client";

import { useFormStatus } from "react-dom";
import { Button, type ButtonProps } from "@/components/ui/button";

/** A form's submit button that shows a waiting label while the action runs. */
export function SubmitButton({
  label,
  pendingLabel,
  ...props
}: Omit<ButtonProps, "type" | "children"> & { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} aria-busy={pending} {...props}>
      {pending ? pendingLabel : label}
    </Button>
  );
}
