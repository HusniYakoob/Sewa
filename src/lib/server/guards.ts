import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type AdminClient = ReturnType<typeof createAdminClient>;

/** The signed-in user's id, checked with Supabase Auth (not just the cookie). */
export async function currentUserId(): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

/** Confirm the caller is an admin, then hand back a service-role client. */
export async function requireAdmin(): Promise<{ admin: AdminClient; adminId: string } | null> {
  const userId = await currentUserId();
  if (!userId) return null;
  const admin = createAdminClient();
  const { data } = await admin.from("profiles").select("role").eq("id", userId).maybeSingle();
  if ((data as { role?: string } | null)?.role !== "admin") return null;
  return { admin, adminId: userId };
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
