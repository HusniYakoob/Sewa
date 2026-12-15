import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { ButtonBase, type ConfirmSpec } from "./button-base";

/**
 * Button, styled the way Wise styles its buttons: a solid lime primary with
 * forest text, an outlined secondary with no fill, then outline, ghost,
 * destructive and accent. No button has a see-through fill. Labels may wrap so long Sinhala and Tamil text never hides.
 * A submit button shows a spinner on its own while its form is being sent
 * (see button-base.tsx), so no tap ever looks ignored.
 */
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-normal text-center border text-sm font-extrabold tap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[.98] disabled:pointer-events-none disabled:border-border disabled:bg-surface-muted disabled:text-muted-foreground disabled:opacity-80 [&_.material-symbols-rounded]:text-[1.1rem]",
  {
    variants: {
      variant: {
        primary: "border-brand bg-brand text-brand-foreground hover:bg-brand-hover hover:border-brand-hover",
        secondary: "border-control bg-transparent text-control hover:border-control-hover hover:text-control-hover",
        outline: "border-border-strong bg-surface text-foreground hover:bg-formula",
        ghost: "border-transparent text-foreground hover:bg-surface-muted",
        destructive: "border-danger bg-danger text-danger-foreground hover:opacity-90",
        accent: "border-accent bg-accent text-accent-foreground hover:brightness-95",
      },
      size: {
        sm: "min-h-10 px-3.5 py-1.5 text-[13px]",
        md: "min-h-12 px-[17px] py-2", // 48px, thumb-friendly default
        lg: "min-h-14 px-6 py-2.5 text-base",
        icon: "h-11 w-11 p-0",
      },
      // Full-width buttons are rounded rectangles; short ones are pills.
      block: {
        true: "w-full rounded-xl",
        false: "rounded-full",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
      block: false,
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /** Shows the spinner and holds the button while work started by a tap runs. */
  loading?: boolean;
  /** Ask before acting: one question, two steps, or two steps and a typed word. */
  confirm?: ConfirmSpec;
}

export function Button({
  className,
  variant,
  size,
  block,
  ...props
}: ButtonProps) {
  return (
    <ButtonBase
      className={cn(buttonVariants({ variant, size, block }), "data-[held]:pointer-events-none", className)}
      {...props}
    />
  );
}

export { buttonVariants };
