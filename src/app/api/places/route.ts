import { NextResponse } from "next/server";
import { searchPlaces, toOption } from "@/lib/places";
import { allow, clientKey } from "@/lib/server/rate-limit";

export const runtime = "nodejs";

/**
 * Places matching what someone typed, for the place chooser:
 * `GET /api/places?q=nuge` gives up to 20 places (id, names, district; no
 * coordinates). An empty `q` gives the popular places (Colombo 01 to 15 and
 * the biggest towns). The answer is the same for everyone, so it may be
 * cached for a day.
 */
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").slice(0, 60);
  if (!(await allow(`places:${await clientKey()}`, 120, 60))) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429, headers: { "Retry-After": "60" } });
  }
  const places = (await searchPlaces(q, 20)).map(toOption);
  return NextResponse.json(
    { places },
    { headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400" } },
  );
}
