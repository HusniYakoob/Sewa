import { SEWA_ICONS } from "@/components/ui/sewa-icons";
import { cn } from "@/lib/utils";

/**
 * Sewa logo (Design V2): the mark (three slanted strokes in a rounded ink
 * square) and the lowercase "sewa" wordmark. Pass markOnly for tight spaces.
 */
export function Logo({
  size = 28,
  markOnly = false,
  className,
}: {
  size?: number;
  markOnly?: boolean;
  className?: string;
}) {
  const mark = Math.round(size * 1.07);
  return (
    <span className={cn("inline-flex items-center gap-2 text-foreground", className)} aria-label="Sewa" role="img">
      <span
        className="inline-grid flex-none place-items-center rounded-lg bg-brand text-brand-foreground"
        style={{ width: mark, height: mark }}
        aria-hidden
      >
        <svg
          viewBox="0 0 24 24"
          width={Math.round(mark * 0.66)}
          height={Math.round(mark * 0.66)}
          fill="none"
          stroke="currentColor"
          dangerouslySetInnerHTML={{ __html: SEWA_ICONS.mark }}
        />
      </span>
      {markOnly ? null : (
        <span
          aria-hidden
          className="font-extrabold leading-none"
          style={{ fontSize: size, letterSpacing: "-0.095em" }}
        >
          sewa
        </span>
      )}
    </span>
  );
}
