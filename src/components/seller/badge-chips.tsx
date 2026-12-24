import { Icon } from "@/components/ui/icon";
import type { Dictionary } from "@/i18n/dictionaries";
import { BADGE_ICON, badgesOf } from "@/lib/ratings";
import { cn } from "@/lib/utils";

/** Badges a provider earned from their record, each with what it means. */
export function BadgeChips({ badges, t, className }: { badges: unknown; t: Dictionary; className?: string }) {
  const list = badgesOf(badges);
  if (list.length === 0) return null;
  return (
    <ul className={cn("flex flex-wrap gap-1.5", className)} aria-label={t.ratings.badgesTitle}>
      {list.map((b) => (
        <li
          key={b}
          title={t.ratings.badgeHints[b]}
          className="inline-flex min-h-[30px] items-center gap-1 rounded-full bg-brand-tint px-2.5 py-1 text-[12px] font-extrabold text-brand-tint-foreground"
        >
          <Icon name={BADGE_ICON[b]} className="text-[14px]" />
          {t.ratings.badges[b]}
          <span className="sr-only">: {t.ratings.badgeHints[b]}</span>
        </li>
      ))}
    </ul>
  );
}
