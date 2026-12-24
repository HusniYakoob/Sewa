import { NextResponse } from "next/server";
import { outboxSecretOk, processOutbox } from "@/lib/server/notify";
import { emptyStorageTrash } from "@/lib/server/storage-trash";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Sends queued emails and texts that are due. The database scheduler calls
 * this once a minute when something is due (ping_outbox in migration 0014),
 * with the header x-outbox-secret set to OUTBOX_SECRET. The app's own actions
 * send straight away and do not need this.
 */
export async function POST(req: Request) {
  if (!outboxSecretOk(req.headers.get("x-outbox-secret"))) {
    return new NextResponse("Not found", { status: 404 });
  }
  const sent = await processOutbox();
  // The same ping also clears files waiting to be removed (migration 0035).
  const removed = await emptyStorageTrash();
  return NextResponse.json({ ok: true, sent, removed });
}
