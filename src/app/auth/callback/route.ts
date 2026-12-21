import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/auth";
import { recordSignIn } from "@/lib/server/devices";
import { takeReturnTo } from "@/lib/server/return-to";

/**
 * Auth code exchange callback (Google sign-in, password reset and any email
 * links). Exchanges the one-time code for a session cookie, records the
 * sign-in, then continues to `next`. A banned account goes to /banned.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));

  // Supabase sends errors back as query parameters (for example a banned
  // account signing in with Google).
  const errorCode = searchParams.get("error_code") ?? "";
  const errorText = searchParams.get("error_description") ?? "";
  if (errorCode === "user_banned" || /banned/i.test(errorText)) {
    return NextResponse.redirect(`${origin}/banned`);
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      await recordSignIn();
      // Signing in from a public page goes back to it.
      const to = next === "/home" ? await takeReturnTo() : next;
      return NextResponse.redirect(`${origin}${to}`);
    }
    if (error.code === "user_banned" || /banned/i.test(error.message)) {
      return NextResponse.redirect(`${origin}/banned`);
    }
  }
  return NextResponse.redirect(`${origin}/login?error=link_expired`);
}
