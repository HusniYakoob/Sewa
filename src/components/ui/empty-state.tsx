import { Icon } from "@/components/ui/icon";

/** Friendly empty state: icon, one line of plain copy, optional action slot. */
export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mx-auto my-3 flex flex-col items-center justify-center gap-3 rounded-xl border border-border px-6 py-8 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-[10px] bg-surface-muted">
        <Icon name={icon} className="text-[22px] text-foreground" />
      </span>
      <div>
        <p className="text-[15px] font-extrabold text-foreground">{title}</p>
        {description ? (
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}
