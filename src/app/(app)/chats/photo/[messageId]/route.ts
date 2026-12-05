import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Show a chat photo. The message is read as the signed-in person, so the
 * database only returns it to the two people in the chat (and admins). Then a
 * link that works for two minutes is made for the private file.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ messageId: string }> }) {
  const { messageId } = await ctx.params;
  const supabase = await createClient();
  const { data: msg } = await supabase
    .from("messages")
    .select("photo_url, type")
    .eq("id", messageId)
    .maybeSingle();
  if (!msg || msg.type !== "photo" || !msg.photo_url) {
    return new NextResponse("Not found", { status: 404 });
  }
  // Older messages stored a full public link; keep only the file path.
  const path = String(msg.photo_url).replace(/^.*\/chat-photos\//, "");
  const { data } = await createAdminClient()
    .storage.from("chat-photos")
    .createSignedUrl(path, 120);
  if (!data?.signedUrl) return new NextResponse("Not found", { status: 404 });
  const res = NextResponse.redirect(data.signedUrl);
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
