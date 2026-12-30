import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { redirect } from "next/navigation";
import { canUse, type ConsoleArea } from "@/lib/console-roles";

export type AdminClient = ReturnType<typeof createAdminClient>;

/** The signed-in user's id, checked with Supabase Auth (not just the cookie). */
export async function currentUserId(): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

/**
 * Where the console team stands on two-step sign-in in this session: done
 * (an authenticator code was entered), "verify" (an app is set up, the code
 * is still needed) or "enrol" (no authenticator app yet).
 */
export async function adminTwoStep(): Promise<"done" | "verify" | "enrol"> {
  const supabase = await createClient();
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (data?.currentLevel === "aal2") return "done";
  const { data: factors } = await supabase.auth.mfa.listFactors();
  return factors?.totp?.length ? "verify" : "enrol";
}

/**
 * Confirm the caller is on the console team, has passed two-step sign-in in
 * this session and has a role that may use this area (migration 0044), then
 * hand back a service-role client. Every console page and action goes
 * through here, so a stolen password alone opens nothing. A team member
 * without the role is sent to the console home with a note.
 */
export async function requireAdmin(
  area: ConsoleArea,
): Promise<{ admin: AdminClient; adminId: string; roles: string[] } | null> {
  const userId = await currentUserId();
  if (!userId) return null;
  if ((await adminTwoStep()) !== "done") return null;
  const admin = createAdminClient();
  const { data } = await admin.from("profiles").select("role, staff_roles").eq("id", userId).maybeSingle();
  const row = data as { role?: string; staff_roles?: string[] | null } | null;
  if (row?.role !== "admin") return null;
  const roles = row.staff_roles ?? [];
  if (!roles.length) return null;
  if (!canUse(roles, area)) {
    redirect(`/admin?msg=${encodeURIComponent("Your console role does not include that. Ask an owner if you need it.")}`);
  }
  return { admin, adminId: userId, roles };
}

/** Write one line to the audit log. Every admin action calls this. */
export async function audit(
  admin: AdminClient,
  adminId: string | null,
  action: string,
  entityType: string,
  entityId: string | null,
  details?: { changes?: Record<string, unknown>; note?: string },
) {
  await admin.from("audit_logs").insert({
    admin_id: adminId,
    action,
    entity_type: entityType,
    entity_id: entityId,
    changes: details?.changes ?? null,
    note: details?.note ?? null,
  });
}

/** Round to cents. */
export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** True for a well-formed UUID, so ids from forms are checked before use. */
export function isUuid(v: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}
