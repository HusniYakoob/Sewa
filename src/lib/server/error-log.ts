import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/** Email addresses and phone numbers never go into the log. */
function redact(text: string): string {
  return text.replace(/[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}/gi, "[email]").replace(/\+?\d(?:[\s-]?\d){8,}/g, "[number]");
}

export type ErrorSource = "server" | "client" | "webhook" | "job" | "email";

/**
 * Write an error to the error log (migration 0043), which the console's
 * System Health page shows and the 10-minute check emails admins about.
 * Never throws: logging must not break the page that failed.
 */
export async function logError(
  source: ErrorSource,
  err: unknown,
  info: { path?: string | null; digest?: string | null; userId?: string | null; stack?: string | null } = {},
): Promise<void> {
  try {
    const e = err as { message?: unknown; stack?: unknown; digest?: unknown } | null;
    const message =
      typeof err === "string" ? err : typeof e?.message === "string" && e.message ? e.message : String(err ?? "Unknown error");
    const stack = info.stack ?? (typeof e?.stack === "string" ? e.stack : null);
    const digest = info.digest ?? (typeof e?.digest === "string" ? e.digest : null);
    await createAdminClient().rpc("log_app_error", {
      p_source: source,
      p_message: redact(message).slice(0, 1000),
      p_path: info.path?.slice(0, 300) ?? null,
      p_stack: stack ? redact(stack).slice(0, 4000) : null,
      p_digest: digest?.slice(0, 100) ?? null,
      p_user: info.userId ?? null,
    });
  } catch {
    // The log itself is down; nothing more to do here.
  }
}
