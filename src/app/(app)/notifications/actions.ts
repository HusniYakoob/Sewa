"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { loadFeed, parseRange, parseType, type FeedItem } from "@/lib/server/notification-feed";

/** The list for the page and the side panel, with the chosen filters. */
export async function getFeed(type: string, range: string): Promise<FeedItem[]> {
  return loadFeed(parseType(type), parseRange(range));
}

/** Mark every notice read (row-level security keeps it to your own). */
export async function markAllRead(): Promise<boolean> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .is("read_at", null);
  revalidatePath("/", "layout");
  return !error;
}
