import { Icon } from "@/components/ui/icon";

/** The reminder above the chats list: keep payments and talks inside Sewa. */
export function SafetyNote({ text }: { text: string }) {
  return (
    <p className="mb-3 flex items-start gap-2.5 rounded-xl bg-surface-muted px-3.5 py-3 text-[13px] leading-snug text-foreground">
      <Icon name="shield" className="mt-px text-[17px]" />
      <span>{text}</span>
    </p>
  );
}
