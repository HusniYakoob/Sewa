"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { allow, tooMany } from "@/lib/server/rate-limit";
import { alertOnCall } from "@/lib/server/safety-alert";
import { getDictionary } from "@/i18n/server";
import { fill } from "@/i18n/format";
import { isSupportTopic } from "@/lib/support";

export interface HelpState {
  error?: string;
}

async function me() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

function cleanBody(raw: FormDataEntryValue | string | null, t: Awaited<ReturnType<typeof getDictionary>>): { body?: string; error?: string } {
  const body = String(raw ?? "").trim();
  if (!body) return { error: t.support.writeSomething };
  if (body.length > 2000) return { error: t.support.tooLong };
  return { body };
}

/** Open a help chat with its first message, then go to it. */
export async function startHelpChat(_prev: HelpState, formData: FormData): Promise<HelpState> {
  const t = await getDictionary();
  const topic = String(formData.get("topic") ?? "");
  const bookingRaw = String(formData.get("booking") ?? "");
  const booking = /^[0-9a-f-]{36}$/i.test(bookingRaw) ? bookingRaw : null;
  if (!isSupportTopic(topic)) return { error: t.common.genericError };
  const { body, error } = cleanBody(formData.get("body"), t);
  if (error || !body) return { error };

  const { supabase, user } = await me();
  if (!user) return { error: t.common.signedOut };
  if (!(await allow(`support-open:${user.id}`, 10, 86400))) return { error: await tooMany() };

  const { data, error: rpcError } = await supabase.rpc("open_support_ticket", {
    p_topic: topic,
    p_booking: booking,
    p_body: body,
  });
  if (rpcError || !data) {
    if (rpcError?.message?.includes("too_many")) return { error: t.support.tooMany };
    return { error: t.common.genericError };
  }
  const id = data as string;
  if (topic === "unsafe") after(() => alertOnCall({ ticketId: id, userId: user.id, sos: false }));
  redirect(`/help/support/${id}`);
}

/** Write again in one's own help chat. */
export async function replyHelpChat(ticketId: string, raw: string): Promise<HelpState> {
  const t = await getDictionary();
  const { body, error } = cleanBody(raw, t);
  if (error || !body) return { error };
  const { supabase, user } = await me();
  if (!user) return { error: t.common.signedOut };
  if (!(await allow(`support-reply:${user.id}`, 60, 3600))) return { error: await tooMany() };
  const { error: rpcError } = await supabase.rpc("reply_support", { p_ticket: ticketId, p_body: body });
  if (rpcError) return { error: t.common.genericError };
  revalidatePath(`/help/support/${ticketId}`);
  return {};
}

/** Rate the help once the chat is solved. */
export async function rateHelpChat(ticketId: string, rating: number, note: string): Promise<HelpState> {
  const t = await getDictionary();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: t.support.chooseStars };
  if (note.length > 500) return { error: t.support.tooLong };
  const { supabase, user } = await me();
  if (!user) return { error: t.common.signedOut };
  const { error } = await supabase.rpc("rate_support", { p_ticket: ticketId, p_rating: rating, p_note: note.trim() || null });
  if (error) return { error: t.common.genericError };
  revalidatePath(`/help/support/${ticketId}`);
  return {};
}

/** SOS on a booking: a safety chat, an alert in the console, and a text to the person on call. */
export async function raiseSos(
  bookingId: string,
  place: { lat: number; lng: number } | null,
): Promise<{ error?: string; ticketId?: string }> {
  const t = await getDictionary();
  const { supabase, user } = await me();
  if (!user) return { error: t.common.signedOut };
  if (!(await allow(`sos:${user.id}`, 10, 3600))) return { error: await tooMany() };
  const ok = place && Number.isFinite(place.lat) && Number.isFinite(place.lng) && Math.abs(place.lat) <= 90 && Math.abs(place.lng) <= 180;
  const lat = ok ? Math.round(place.lat * 1e5) / 1e5 : null;
  const lng = ok ? Math.round(place.lng * 1e5) / 1e5 : null;
  const note = [t.support.sosMessage, lat != null ? fill(t.support.sosPlace, { link: `https://maps.google.com/?q=${lat},${lng}` }) : ""]
    .filter(Boolean)
    .join("\n");
  const { data, error } = await supabase.rpc("raise_sos", { p_booking: bookingId, p_lat: lat, p_lng: lng, p_note: note });
  if (error || !data) return { error: t.common.genericError };
  const ticketId = data as string;
  after(() => alertOnCall({ ticketId, userId: user.id, sos: true, lat, lng }));
  return { ticketId };
}
