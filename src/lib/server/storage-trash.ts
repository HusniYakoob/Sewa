import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Remove files queued in storage_trash (for example photos from unsent chat
 * messages after 90 days). Files can only be removed through the Storage
 * API, so the database queues them and the server empties the queue each
 * time the outbox ping arrives. A file that is already gone counts as done.
 */
export async function emptyStorageTrash(limit = 100): Promise<number> {
  try {
    const admin = createAdminClient();
    const { data } = await admin.from("storage_trash").select("id, bucket, path").order("id").limit(limit);
    const rows = (data ?? []) as { id: number; bucket: string; path: string }[];
    if (!rows.length) return 0;
    const done: number[] = [];
    const byBucket = new Map<string, typeof rows>();
    for (const r of rows) byBucket.set(r.bucket, [...(byBucket.get(r.bucket) ?? []), r]);
    for (const [bucket, list] of byBucket) {
      const { error } = await admin.storage.from(bucket).remove(list.map((r) => r.path));
      if (!error) done.push(...list.map((r) => r.id));
    }
    if (done.length) await admin.from("storage_trash").delete().in("id", done);
    return done.length;
  } catch {
    // Left in the queue for the next run.
    return 0;
  }
}
