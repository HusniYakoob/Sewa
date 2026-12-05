"use server";

import { createClient } from "@/lib/supabase/server";

const KEYS = ["bookings", "messages", "promo"] as const;
export type NotificationSettingKey = (typeof KEYS)[number];

/** Save one switch from Settings, Notifications (row-level security keeps it to your own row). */
export async function saveNotificationSetting(key: NotificationSettingKey, on: boolean): Promise<boolean> {
  if (!KEYS.includes(key)) return false;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;
  const { error } = await supabase
    .from("notification_settings")
    .upsert({ user_id: user.id, [key]: on, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  return !error;
}
