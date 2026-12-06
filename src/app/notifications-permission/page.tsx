"use client";

import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import { AuthShell, AuthHeader } from "@/app/(auth)/parts";
import { HERO_HOME } from "@/app/(auth)/heroes";
import { useT } from "@/i18n/client";

/**
 * UI-only permission prompt — no push infrastructure is wired up yet, so
 * "Allow" and "Not now" both just continue into the app.
 */
export default function NotificationsPermissionPage() {
  const router = useRouter();
  const t = useT();

  return (
    <AuthShell hero={HERO_HOME}>
      <AuthHeader title={t.auth.notify.title} />

      <div className="px-5 pt-5">
        <div className="flex items-start gap-3 rounded-xl border border-border bg-surface-muted p-3.5">
          <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface">
            <Icon name="notifications_active" className="text-[17px]" />
          </span>
          <p className="text-muted-foreground">{t.auth.notify.body}</p>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" onClick={() => router.replace("/home")}>
            {t.auth.notify.allow}
          </Button>
          <Button type="button" variant="outline" onClick={() => router.replace("/home")}>
            {t.auth.notify.notNow}
          </Button>
        </div>
      </div>
    </AuthShell>
  );
}
