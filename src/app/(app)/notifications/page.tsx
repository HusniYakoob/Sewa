import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getDictionary } from "@/i18n/server";
import { loadFeed } from "@/lib/server/notification-feed";
import { AppHeader } from "@/components/nav/app-header";
import { ManageMenu, NotificationFeed } from "@/components/notifications/notification-feed";

/**
 * The notification list, with filters by type and date. Opening a notice
 * marks that one read; Manage, at the top right, marks them all read or
 * opens the notification settings. On a computer the bell opens the same
 * list in a side panel instead.
 */
export default async function NotificationsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/welcome");
  const [t, initial] = await Promise.all([getDictionary(), loadFeed("all", "any")]);

  return (
    <div>
      <AppHeader
        title={t.notify.ui.title}
        subtitle={t.notify.ui.intro}
        backHref="/home"
        backLabel={t.nav.home}
        trailing={<ManageMenu />}
      />
      <div className="px-5 pb-8 pt-4">
        <NotificationFeed initial={initial} />
      </div>
    </div>
  );
}
