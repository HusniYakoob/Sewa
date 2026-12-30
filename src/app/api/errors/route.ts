import { NextResponse } from "next/server";
import { allow, clientKey } from "@/lib/server/rate-limit";
import { logError } from "@/lib/server/error-log";

export const runtime = "nodejs";

/** Errors from people's browsers, sent by the error pages. At most 20 per device in 10 minutes. */
export async function POST(req: Request) {
  if (!(await allow(`client-error:${await clientKey()}`, 20, 600))) return new NextResponse(null, { status: 204 });
  let body: { message?: unknown; path?: unknown; digest?: unknown; stack?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    return new NextResponse(null, { status: 204 });
  }
  const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
  const message = text(body.message, 1000);
  if (!message) return new NextResponse(null, { status: 204 });
  await logError("client", message, { path: text(body.path, 300), digest: text(body.digest, 100), stack: text(body.stack, 4000) });
  return new NextResponse(null, { status: 204 });
}
