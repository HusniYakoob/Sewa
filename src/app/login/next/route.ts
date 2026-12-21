import { NextResponse } from "next/server";
import { safeNext } from "@/lib/auth";
import { RETURN_COOKIE } from "@/lib/server/return-to";

/**
 * A visitor on a public page (a service, a seller) tapped Sign In, Book or
 * Save: remember that page for 30 minutes and open Sign In. After signing in,
 * they come back to it instead of Home.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const to = safeNext(url.searchParams.get("to"), "");
  const res = NextResponse.redirect(new URL(url.searchParams.get("join") ? "/signup" : "/login", url.origin));
  if (to) {
    res.cookies.set(RETURN_COOKIE, to, { httpOnly: true, sameSite: "lax", secure: url.protocol === "https:", maxAge: 1800, path: "/" });
  }
  return res;
}
