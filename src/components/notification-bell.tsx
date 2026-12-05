import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getDictionary } from "@/i18n/server";
import { fill } from "@/i18n/format";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

/** The bell: opens the notification list and shows how many are unread. */
export async function NotificationBell({ size = "md" }: { size?: "sm" | "md" }) {
  const supabase = await createClient();
  const [{ count }, t] = await Promise.all([
    supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
    getDictionary(),
  ]);
  const unread = count ?? 0;
  const box = size === "sm" ? "h-9 w-9" : "h-10 w-10";
  return (
    <Link
      href="/notifications"
      aria-label={unread ? `${t.notify.ui.bell}, ${fill(t.notify.ui.unread, { count: unread })}` : t.notify.ui.bell}
      className={cn("relative flex items-center justify-center rounded-full border border-border bg-surface", box)}
    >
      <Icon name="notifications" className={size === "sm" ? "text-[18px]" : "text-[19px]"} />
      {unread ? (
        <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-surface bg-danger px-1 text-[10px] font-extrabold leading-none text-white">
          {unread > 9 ? "9+" : unread}
        </span>
      ) : null}
    </Link>
  );
}
