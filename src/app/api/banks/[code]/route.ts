import { NextResponse } from "next/server";
import { BANKS } from "@/lib/banks";
import { branchesFor } from "@/lib/banks/branches";

/** One bank's branches as [code, name] pairs. Built once, served as a file. */
export const dynamic = "force-static";

export function generateStaticParams() {
  return BANKS.map((b) => ({ code: b.code }));
}

export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  if (!BANKS.some((b) => b.code === code)) return new NextResponse("Not found", { status: 404 });
  return NextResponse.json(branchesFor(code), {
    headers: { "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" },
  });
}
