"use client";

import { useFormStatus } from "react-dom";
import { Spinner } from "./spinner";

/**
 * For a plain <button type="submit"> that is not the shared Button: shows a
 * spinner instead of its icon while its form is being sent (only for the
 * pressed button when `name` and `value` are given), and marks the form busy
 * so its fields dim like every other form (globals.css).
 */
export function BusyIcon({
  children,
  name,
  value,
  className,
}: {
  children?: React.ReactNode;
  name?: string;
  value?: string;
  className?: string;
}) {
  const { pending, data } = useFormStatus();
  const mine = pending && (!name || String(data?.get(name) ?? "") === String(value ?? ""));
  return (
    <>
      {pending ? <span data-held hidden /> : null}
      {mine ? <Spinner className={className} /> : children}
    </>
  );
}
