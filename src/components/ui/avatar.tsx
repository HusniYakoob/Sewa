"use client";

/* eslint-disable @next/next/no-img-element */
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/client";

/** Turn a full name into up-to-2 initials, e.g. "Husni Yakoob" -> "HY". */
export function initialsOf(name: string | null | undefined): string {
  return (name || "S")
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

const SIZES = {
  sm: "h-9 w-9 text-xs",
  md: "h-11 w-11 text-sm",
  lg: "h-16 w-16 text-xl",
} as const;

/**
 * Avatar — shows the user's photo when set, otherwise a brand-tinted circle
 * with their initials. Used everywhere a person is represented (home header,
 * profile, admin lists) so photo vs. fallback never looks inconsistent.
 * Always a full circle: a className may change the size, never the shape.
 */
export function Avatar({
  avatarUrl,
  name,
  size = "md",
  className,
}: {
  avatarUrl?: string | null;
  name?: string | null;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const t = useT();
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name || t.account.edit.profilePhoto}
        className={cn("aspect-square flex-none object-cover", SIZES[size], className, "rounded-full")}
      />
    );
  }
  return (
    <span
      className={cn(
        "flex aspect-square flex-none items-center justify-center overflow-hidden bg-accent font-extrabold text-accent-foreground",
        SIZES[size],
        className,
        "rounded-full",
      )}
    >
      {initialsOf(name)}
    </span>
  );
}
