import "server-only";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { findProblemIn } from "@/lib/content-filter";
import { getDictionary } from "@/i18n/server";

/** Words added in the console (public.blocked_words). Empty when the table cannot be read. */
export const getExtraWords = cache(async (): Promise<string[]> => {
  try {
    const { data } = await createAdminClient().from("blocked_words").select("word");
    return ((data ?? []) as { word: string }[]).map((r) => r.word);
  } catch {
    return [];
  }
});

/**
 * Check text a person typed before it is saved. Returns the message to show
 * (in their language) or null when the text is fine. With `contacts`, phone
 * numbers, email addresses, links and chat-app names are refused too: used
 * for ads, profiles and reviews, which anyone can read.
 */
export async function textProblem(
  texts: readonly (string | null | undefined)[],
  options: { contacts?: boolean } = {},
): Promise<string | null> {
  const list = texts.filter((t): t is string => Boolean(t && t.trim()));
  if (!list.length) return null;
  const problem = findProblemIn(list, { contacts: options.contacts, extra: await getExtraWords() });
  if (!problem) return null;
  const t = (await getDictionary()).common;
  return problem === "language" ? t.badWords : t.noContacts;
}
