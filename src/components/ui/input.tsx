import * as React from "react";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui/icon";

/**
 * Input (Design V2): a quiet filled field, 46px tall, that turns white with an
 * ink border when focused.
 */
export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export function Input({ className, type = "text", ...props }: InputProps) {
  return (
    <input
      type={type}
      className={cn(
        "min-h-[46px] w-full rounded-lg border border-border bg-surface-muted px-3 text-sm font-semibold text-foreground placeholder:font-medium placeholder:text-muted-foreground transition-colors focus-visible:border-foreground focus-visible:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 aria-[invalid=true]:border-danger disabled:cursor-not-allowed disabled:opacity-60",
        className,
      )}
      {...props}
    />
  );
}

/**
 * IconInput — Input with a leading Material Symbol icon. Used across every
 * onboarding form so the fields look uniform (mail / lock / person / call).
 */
export interface IconInputProps extends InputProps {
  icon: string;
}

export function IconInput({ icon, className, ...props }: IconInputProps) {
  return (
    <div className="relative">
      <Icon
        name={icon}
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[1.3rem] text-muted-foreground"
      />
      <Input className={cn("pl-11", className)} {...props} />
    </div>
  );
}

/** Field — label + input + optional hint/error, with consistent spacing. */
export function Field({
  label,
  hint,
  error,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  htmlFor?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-xs font-extrabold text-foreground">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-xs font-extrabold text-danger">{error}</p>
      ) : hint ? (
        <p className="text-[11px] text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
