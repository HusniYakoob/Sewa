"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { appPlatform, isNativeApp } from "@/lib/native";
import { useT } from "@/i18n/client";

/**
 * Only inside the Sewa phone apps, on signed-in screens: asks once for
 * permission to send notifications, registers this phone with the server
 * (/api/push), and opens the right screen when a notification is tapped.
 * Renders nothing. Turning alerts off is done in the phone's own settings,
 * or with the Bookings and Messages switches in Settings.
 */
export function PushSetup() {
  const router = useRouter();
  const channelName = useT().account.settings.pushChannel;

  useEffect(() => {
    if (!isNativeApp()) return;
    let cancelled = false;
    const handles: { remove: () => Promise<void> }[] = [];
    (async () => {
      const [{ PushNotifications }, { App }] = await Promise.all([
        import("@capacitor/push-notifications"),
        import("@capacitor/app"),
      ]);
      if (cancelled) return;

      handles.push(
        await PushNotifications.addListener("pushNotificationActionPerformed", (action) => {
          const link = (action.notification.data as { link?: unknown } | undefined)?.link;
          if (typeof link === "string" && link.startsWith("/") && !link.startsWith("//")) router.push(link);
        }),
        await PushNotifications.addListener("registration", async ({ value }) => {
          const appVersion = await App.getInfo()
            .then((i) => i.version)
            .catch(() => null);
          await fetch("/api/push", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token: value, platform: appPlatform(), appVersion }),
          }).catch(() => undefined);
        }),
      );

      let status = await PushNotifications.checkPermissions();
      if (status.receive === "prompt" || status.receive === "prompt-with-rationale") {
        status = await PushNotifications.requestPermissions();
      }
      if (cancelled || status.receive !== "granted") return;
      if (appPlatform() === "android") {
        // Android groups alerts by channel; the sender uses this one (push.ts).
        await PushNotifications.createChannel({
          id: "sewa",
          name: channelName,
          importance: 4,
          visibility: 1,
          vibration: true,
        }).catch(() => undefined);
      }
      await PushNotifications.register();
    })().catch(() => undefined);
    return () => {
      cancelled = true;
      handles.forEach((h) => void h.remove());
    };
  }, [router, channelName]);

  return null;
}
