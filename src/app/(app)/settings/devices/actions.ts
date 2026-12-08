"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { allow, clientKey } from "@/lib/server/rate-limit";
import { isUuid } from "@/lib/server/guards";

/** The result shown at the top of Signed-In Devices (words in account.devices). */
export type DevicesStatus = "signedOut" | "othersSignedOut" | "notFound" | "failed" | "tooMany";

function back(status: DevicesStatus): never {
  redirect(`/settings/devices?status=${status}`);
}

/** The signed-in person and their current session, from the verified sign-in token. */
async function caller() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = typeof data?.claims?.sub === "string" ? data.claims.sub : null;
  if (!userId) redirect("/welcome");
  const sessionId = typeof data?.claims?.session_id === "string" ? data.claims.session_id : null;
  return { supabase, userId, sessionId };
}

/** At most 10 device actions per person and 30 per network address in 10 minutes. */
async function allowed(userId: string): Promise<boolean> {
  const [byUser, byIp] = await Promise.all([
    allow(`devices:${userId}`, 10, 600),
    clientKey().then((k) => allow(`devices-ip:${k}`, 30, 600)),
  ]);
  return byUser && byIp;
}

/** Sign out one other device: ends that session in Supabase Auth (never the current one). */
export async function signOutDevice(formData: FormData): Promise<void> {
  const target = String(formData.get("session_id") ?? "").trim();
  if (!isUuid(target)) back("failed");
  const { supabase, userId, sessionId } = await caller();
  if (!(await allowed(userId))) back("tooMany");
  if (!sessionId || target === sessionId) back("failed");
  const { data, error } = await supabase.rpc("revoke_my_session", { p_session: target });
  if (error) back("failed");
  back(data === true ? "signedOut" : "notFound");
}

/** Sign out every device except this one. */
export async function signOutOtherDevices(): Promise<void> {
  const { supabase, userId } = await caller();
  if (!(await allowed(userId))) back("tooMany");
  const { error } = await supabase.auth.signOut({ scope: "others" });
  back(error ? "failed" : "othersSignedOut");
}
