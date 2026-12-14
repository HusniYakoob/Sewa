import { cn } from "@/lib/utils";

/**
 * Spinner: the small turning ring shown while something is on its way
 * (inside a busy button, or beside a line that is loading). It takes the
 * text colour, so it reads on any button, and stands still for people who
 * ask for less motion.
 */
export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "btn-spinner inline-block h-4 w-4 flex-none animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none",
        className,
      )}
    />
  );
}
