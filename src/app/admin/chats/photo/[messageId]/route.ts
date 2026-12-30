import { NextResponse } from "next/server";
import { isUuid, requireAdmin } from "@/lib/server/guards";
import { chatOpenedRecently } from "../../shared";

/**
 * A chat photo for the console, unsent ones included, only for an admin who
 * opened that chat with a reason in the last 12 hours. The link made for the
 * private file works for two minutes.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ messageId: string }> }) {
  const { messageId } = await ctx.params;
  const admin = await requireAdmin("chats");
  if (!admin || !isUuid(messageId)) return new NextResponse("Not found", { status: 404 });
  const { data: msg } = await admin.admin
    .from("messages")
    .select("conversation_id, type, photo_url, unsent_at")
    .eq("id", messageId)
    .maybeSingle();
  if (!msg || msg.type !== "photo") return new NextResponse("Not found", { status: 404 });
  if (!(await chatOpenedRecently(admin.admin, admin.adminId, msg.conversation_id as string))) {
    return new NextResponse("Not found", { status: 404 });
  }
  let stored = msg.photo_url as string | null;
  if (!stored && msg.unsent_at) {
    const { data: kept } = await admin.admin.from("message_unsent").select("photo_url").eq("message_id", messageId).maybeSingle();
    stored = (kept as { photo_url: string | null } | null)?.photo_url ?? null;
  }
  if (!stored) return new NextResponse("Not found", { status: 404 });
  const path = stored.replace(/^.*\/chat-photos\//, "");
  const { data } = await admin.admin.storage.from("chat-photos").createSignedUrl(path, 120);
  if (!data?.signedUrl) return new NextResponse("Not found", { status: 404 });
  const res = NextResponse.redirect(data.signedUrl);
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
