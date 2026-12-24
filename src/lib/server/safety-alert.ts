import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendSms } from "./sms";
import { sendEmail, emailLayout } from "./email";

const SITE = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://sewa-two.vercel.app").replace(/\/$/, "");

/**
 * Tell the person on call that someone pressed SOS or opened a safety chat:
 * a text to SOS_ONCALL_PHONE and an email to SOS_ONCALL_EMAIL, whichever are
 * set in Vercel. It goes straight out (not through the notification queue)
 * and never throws; the console shows the alert either way.
 */
export async function alertOnCall(opts: { ticketId: string; userId: string; sos: boolean; lat?: number | null; lng?: number | null }) {
  try {
    const admin = createAdminClient();
    const { data: who } = await admin.from("profiles").select("full_name").eq("id", opts.userId).maybeSingle();
    const name = who?.full_name ?? "Someone";
    const link = `${SITE()}/admin/support/${opts.ticketId}`;
    const map = opts.lat != null && opts.lng != null ? `https://maps.google.com/?q=${opts.lat},${opts.lng}` : null;
    const what = opts.sos ? "pressed SOS" : "opened a safety chat";
    const text = `Sewa Safety: ${name} ${what}. ${map ? `Place: ${map} ` : ""}Open: ${link}`;

    const phone = process.env.SOS_ONCALL_PHONE;
    if (phone) await sendSms(phone, text.slice(0, 300));

    const email = process.env.SOS_ONCALL_EMAIL;
    if (email) {
      const mail = emailLayout({
        lang: "en",
        hello: "",
        title: opts.sos ? "SOS Pressed" : "New Safety Chat",
        body: `${name} ${what}.${map ? ` Their place: ${map}` : ""}`,
        buttonLabel: "Open in the Console",
        buttonUrl: link,
        footer: "Safety chats are answered first, at any hour.",
        reason: "You get this because your address is set as Sewa's on-call safety contact.",
      });
      await sendEmail({ to: email, subject: `Sewa Safety: ${name} ${what}`, html: mail.html, text: mail.text });
    }
  } catch {
    // The alert row in the console is the record.
  }
}
