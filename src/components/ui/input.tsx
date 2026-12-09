import * as React from "react";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui/icon";

/**
 * Input (Design V2): a quiet filled field, 46px tall, that turns white with an
 * ink border when focused.
 */
export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

/**
 * The look every typed field shares: inputs, text areas and drop-downs.
 * Placeholders are a light grey so they read as an example, not as an answer.
 */
export const FIELD_CLASS =
  "w-full rounded-xl border border-border bg-surface-muted px-4 text-sm font-semibold text-foreground placeholder:font-medium placeholder:text-muted-foreground/55 transition-colors focus-visible:border-foreground focus-visible:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 aria-[invalid=true]:border-danger disabled:cursor-not-allowed disabled:opacity-60";

export function Input({ className, type = "text", ...props }: InputProps) {
  return (
    <input
      type={type}
      className={cn(
        "min-h-12", FIELD_CLASS,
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
        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[1.2rem] text-muted-foreground"
      />
      <Input className={cn("pl-12", className)} {...props} />
    </div>
  );
}

/** Text area with the same look as Input. */
export function Textarea({
  className,
  rows = 4,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={rows} className={cn(FIELD_CLASS, "block resize-none py-3 leading-relaxed", className)} {...props} />;
}

/** Drop-down with the same look as Input, with a chevron on the right. */
export function Select({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select className={cn(FIELD_CLASS, "min-h-12 cursor-pointer appearance-none pr-11", className)} {...props}>
        {children}
      </select>
      <Icon
        name="expand_more"
        className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[1.25rem] text-muted-foreground"
      />
    </div>
  );
}

/** The title above a field. One size and weight everywhere in the app. */
export function FieldLabel({
  htmlFor,
  className,
  children,
}: {
  htmlFor?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label htmlFor={htmlFor} className={cn("mb-1.5 block text-[13px] font-extrabold text-foreground", className)}>
      {children}
    </label>
  );
}

/** Small grey line under a field. */
export function FieldHint({ id, children }: { id?: string; children: React.ReactNode }) {
  return (
    <p id={id} className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
      {children}
    </p>
  );
}

/** Field: title, the field itself, then a hint or an error, with the same spacing everywhere. */
export function Field({
  label,
  hint,
  error,
  htmlFor,
  className,
  children,
}: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: string;
  htmlFor?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <FieldLabel htmlFor={htmlFor}>{label}</FieldLabel>
      {children}
      {error ? (
        <p role="alert" className="mt-1.5 text-xs font-bold text-danger">
          {error}
        </p>
      ) : hint ? (
        <FieldHint>{hint}</FieldHint>
      ) : null}
    </div>
  );
}
