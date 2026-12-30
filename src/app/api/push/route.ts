import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { allow } from "@/lib/server/rate-limit";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "private, no-store" };
/** Remembers this phone's token so signing out can stop its alerts (signOut in (auth)/actions.ts). */
const PUSH_COOKIE = "sewa_push";

/**
 * The phone apps register for push notifications here, once signed in
 * (PushSetup): `POST /api/push` with `{ token, platform, appVersion }`.
 * register_push_device (migration 0047) ties the token to the signed-in
 * person, and moves it if the phone changed account.
 */
export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401, headers: NO_STORE });
  if (!(await allow(`push-register:${user.id}`, 20, 3600))) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429, headers: { ...NO_STORE, "Retry-After": "3600" } });
  }

  const body = (await req.json().catch(() => null)) as { token?: unknown; platform?: unknown; appVersion?: unknown } | null;
  const token = typeof body?.token === "string" ? body.token.trim() : "";
  const platform = body?.platform === "ios" ? "ios" : body?.platform === "android" ? "android" : null;
  const appVersion = typeof body?.appVersion === "string" && /^\d{1,4}(\.\d{1,4}){0,3}$/.test(body.appVersion) ? body.appVersion : null;
  if (!platform || token.length < 20 || token.length > 4096 || !/^[A-Za-z0-9:_.-]+$/.test(token)) {
    return NextResponse.json({ error: "Bad request" }, { status: 400, headers: NO_STORE });
  }

  const { error } = await supabase.rpc("register_push_device", {
    p_token: token,
    p_platform: platform,
    p_app_version: appVersion,
  });
  if (error) return NextResponse.json({ error: "Could not save" }, { status: 500, headers: NO_STORE });

  (await cookies()).set(PUSH_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 400,
  });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
