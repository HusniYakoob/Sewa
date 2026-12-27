import { NextResponse } from "next/server";
import { REF_COOKIE, cleanCode } from "@/lib/referral";

/**
 * An invite link: keep the code for 30 days, then open Sewa. The code is
 * added after sign-up (claimInviteFromCookie), and the database decides
 * whether it counts, so nothing here can earn credit by itself.
 */
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code: raw } = await params;
  const code = cleanCode(raw);
  const res = NextResponse.redirect(new URL(code ? `/welcome?invite=${code}` : "/welcome", req.url));
  if (code) {
    res.cookies.set(REF_COOKIE, code, {
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
      sameSite: "lax",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
    });
  }
  return res;
}
