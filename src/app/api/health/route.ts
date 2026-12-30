import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * For an outside uptime monitor: 200 when the site and its database answer,
 * 503 when the database does not. Says nothing private.
 */
export async function GET() {
  const started = Date.now();
  let db = false;
  try {
    const { error } = await createAdminClient().from("app_settings").select("key").limit(1);
    db = !error;
  } catch {
    db = false;
  }
  return NextResponse.json(
    { ok: db, database: db ? "ok" : "down", ms: Date.now() - started, time: new Date().toISOString() },
    { status: db ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
