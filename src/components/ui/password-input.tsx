"use client";

import { useState } from "react";
import { Input, type InputProps } from "@/components/ui/input";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/client";

/**
 * PasswordInput (Design V2): lock icon field with a square show/hide eye
 * button beside it. Used everywhere a
 * password is entered so users can check what they typed before submitting.
 */
export function PasswordInput({ className, ...props }: InputProps) {
  const t = useT();
  const [visible, setVisible] = useState(false);

  return (
    <div className="flex items-stretch gap-1.5">
      <div className="relative min-w-0 flex-1">
        <Icon
          name="lock"
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[1.15rem] text-muted-foreground"
        />
        <Input
          type={visible ? "text" : "password"}
          className={cn("pl-12", className)}
          {...props}
        />
      </div>
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? t.auth.passwordInput.hide : t.auth.passwordInput.show}
        aria-pressed={visible}
        className="inline-flex h-12 w-12 flex-none items-center justify-center rounded-full border border-border bg-surface-muted text-foreground transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Icon name={visible ? "visibility_off" : "visibility"} className="text-[1.15rem]" />
      </button>
    </div>
  );
}
