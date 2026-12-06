import "server-only";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SettingKey } from "@/lib/supabase/types";
import { getDictionary } from "@/i18n/server";

/**
 * Console switches (public.app_settings). Read fresh on every server check so
 * a switch turned off in the console applies at once. If the table cannot be
 * read, the defaults below apply: everything on except the features that
 * launch switched off.
 */
const DEFAULTS: Record<SettingKey, boolean> = {
  signups: true,
  bookings: true,
  payments: true,
  boosts: false,
  pro_plans: false,
  corporate: true,
  maintenance: false,
  sms_alerts: false,
};

export const getSettings = cache(async (): Promise<Record<SettingKey, boolean>> => {
  try {
    const { data } = await createAdminClient().from("app_settings").select("key, enabled");
    const out = { ...DEFAULTS };
    for (const row of (data ?? []) as { key: SettingKey; enabled: boolean }[]) {
      if (row.key in out) out[row.key] = row.enabled;
    }
    return out;
  } catch {
    return { ...DEFAULTS };
  }
});

export async function isOn(key: SettingKey): Promise<boolean> {
  return (await getSettings())[key];
}

export const PAUSED: Record<SettingKey, string> = {
  signups: "New accounts are paused for now. Please try again later.",
  bookings: "New bookings are paused for now. Please try again later.",
  payments: "Payments are paused for now. Please try again later.",
  boosts: "Boosted listings are not available yet.",
  pro_plans: "Paid plans are not available yet.",
  corporate: "Company accounts are not available yet.",
  maintenance: "Sewa is being updated. Please try again shortly.",
  sms_alerts: "Text message alerts are off.",
};

/** Returns an error message (in the person's language) when the feature is off or Sewa is in maintenance. */
export async function blockedBy(key: SettingKey): Promise<string | null> {
  const s = await getSettings();
  if (!s.maintenance && s[key]) return null;
  const words = (await getDictionary()).common.paused;
  return s.maintenance ? words.maintenance : words[key];
}

/** The maintenance message while maintenance mode is on, otherwise null. */
export async function maintenanceMessage(): Promise<string | null> {
  if (!(await getSettings()).maintenance) return null;
  return (await getDictionary()).common.paused.maintenance;
}
