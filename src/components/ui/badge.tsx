import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Badge — status pills (paid / pending / failed) and labels (NIC Verified).
 * Status variants stay colour-coded on purpose; always include a label or icon
 * so meaning never relies on colour alone (accessibility).
 */
const badgeVariants = cva(
  "inline-flex max-w-full items-center gap-1 rounded-full px-[7px] py-[3px] text-[11px] font-extrabold leading-tight [overflow-wrap:anywhere] [&_.material-symbols-rounded]:text-[0.9rem]",
  {
    variants: {
      variant: {
        neutral: "bg-surface-muted text-foreground",
        solid: "bg-control text-control-foreground",
        brand: "bg-accent text-accent-foreground",
        success: "bg-success-bg text-success",
        warning: "bg-warning-bg text-warning",
        danger: "bg-danger-bg text-danger",
        info: "bg-info-bg text-info",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { badgeVariants };
