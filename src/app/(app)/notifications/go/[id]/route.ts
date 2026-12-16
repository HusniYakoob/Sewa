import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Opening a notice: mark it read, then go where it points. Only paths inside
 * Sewa are followed; anything else goes to the list.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const home = new URL("/notifications", request.url);
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.redirect(home);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/login", request.url));
  await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", user.id)
    .is("read_at", null);
  const { data } = await supabase.from("notifications").select("link").eq("id", id).maybeSingle();
  const link = (data as { link: string | null } | null)?.link ?? null;
  const safe = link && link.startsWith("/") && !link.startsWith("//") ? link : "/notifications";
  return NextResponse.redirect(new URL(safe, request.url));
}
