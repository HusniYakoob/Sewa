import { NextResponse } from "next/server";
import { inSriLanka, nearestPlace, toOption } from "@/lib/places";
import { allow, clientKey } from "@/lib/server/rate-limit";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "private, no-store" };

/**
 * The place nearest to a point, for Use My Location:
 * `GET /api/places/nearest?lat=6.87&lng=79.89`. The point must be inside Sri
 * Lanka. It is used for this one answer only: never stored, logged or sent
 * anywhere (the browser also rounds it to about 1 km before asking).
 */
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const lat = Number(params.get("lat"));
  const lng = Number(params.get("lng"));
  if (!params.get("lat") || !params.get("lng") || !inSriLanka(lat, lng)) {
    return NextResponse.json({ error: "Outside Sri Lanka" }, { status: 400, headers: NO_STORE });
  }
  if (!(await allow(`places-near:${await clientKey()}`, 30, 60))) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429, headers: { ...NO_STORE, "Retry-After": "60" } });
  }
  const place = await nearestPlace(lat, lng);
  return NextResponse.json({ place: place ? toOption(place) : null }, { headers: NO_STORE });
}
