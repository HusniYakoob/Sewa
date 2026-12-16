import { createClient } from "@/lib/supabase/server";
import { getDictionary } from "@/i18n/server";
import { fill } from "@/i18n/format";
import { Icon } from "@/components/ui/icon";
import { BellLink } from "@/components/notifications/notification-panel";

/**
 * The bell: shows how many notices are unread. It opens the Notifications
 * page on a phone and a side panel on a computer (see BellLink).
 */
export async function NotificationBell({ size = "md" }: { size?: "sm" | "md" }) {
  const supabase = await createClient();
  const [{ count }, t] = await Promise.all([
    supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
    getDictionary(),
  ]);
  const unread = count ?? 0;
  return (
    <BellLink
      unread={unread}
      label={unread ? `${t.notify.ui.bell}, ${fill(t.notify.ui.unread, { count: unread })}` : t.notify.ui.bell}
      className="relative flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted hover:bg-hover"
    >
      <Icon name="notifications" className={size === "sm" ? "text-[17px]" : "text-lg"} />
      {unread ? (
        <span className="absolute -right-1 -top-1 flex h-[19px] min-w-[19px] items-center justify-center rounded-full border-2 border-background bg-control px-1 text-[10px] font-extrabold leading-none text-control-foreground">
          {unread > 9 ? "9+" : unread}
        </span>
      ) : null}
    </BellLink>
  );
}
