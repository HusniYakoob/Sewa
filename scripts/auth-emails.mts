/**
 * Builds the emails Supabase sends for sign-in (supabase/templates) from the
 * same layout as every other Sewa email, so they cannot drift apart.
 *
 *   node scripts/auth-emails.mts
 *
 * Then paste each file into Supabase: Authentication, Emails, Templates
 * (subjects are in supabase/templates/README.md). {{ .Token }} is the
 * 6-digit code Supabase fills in. These go out in English only, because
 * Supabase sends one template to everyone.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import {
  bannerFor,
  emailBase,
  emailCode,
  emailLead,
  emailNote,
  emailTitle,
} from "../src/lib/email/layout.ts";

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://sewa-two.vercel.app").replace(/\/$/, "");
const NEVER_SHARE =
  "Do not share this code with anyone. Sewa never asks for it by phone, SMS or WhatsApp. If you did not ask for it, you can ignore this email.";

const templates: { file: string; subject: string; title: string; banner: Parameters<typeof bannerFor>[1]; content: string; preheader: string }[] = [
  {
    file: "confirm-signup.html",
    subject: "{{ .Token }} is your Sewa confirmation code",
    title: "Welcome to Sewa",
    banner: "welcome",
    preheader: "Your code to finish creating your Sewa account",
    content: [
      emailTitle("Welcome to Sewa"),
      emailLead("Enter this code on the Sewa screen that asked for it to confirm your email and finish creating your account."),
      emailCode("{{ .Token }}"),
      emailNote(NEVER_SHARE),
    ].join("\n"),
  },
  {
    file: "magic-link.html",
    subject: "{{ .Token }} is your Sewa sign-in code",
    title: "Your Sign-in Code",
    banner: "verification",
    preheader: "Your code to sign in to Sewa",
    content: [
      emailTitle("Your Sign-in Code"),
      emailLead("Enter this code on the Sewa screen that asked for it to sign in."),
      emailCode("{{ .Token }}"),
      emailNote(NEVER_SHARE),
    ].join("\n"),
  },
  {
    file: "reset-password.html",
    subject: "{{ .Token }} is your Sewa password reset code",
    title: "Reset Your Password",
    banner: "reset",
    preheader: "Your code to choose a new Sewa password",
    content: [
      emailTitle("Reset Your Password"),
      emailLead("Enter this code on the Sewa screen that asked for it, then choose a new password."),
      emailCode("{{ .Token }}"),
      emailNote(
        "If you did not ask to reset your password, you can ignore this email and your password stays the same. Do not share this code with anyone.",
      ),
    ].join("\n"),
  },
];

const dir = new URL("../supabase/templates/", import.meta.url);
mkdirSync(dir, { recursive: true });
for (const t of templates) {
  const html = emailBase({
    site: SITE,
    title: t.title,
    preheader: t.preheader,
    content: t.content,
    banner: bannerFor(SITE, t.banner),
    reason: "You got this email because someone entered this address on Sewa.",
  });
  writeFileSync(new URL(t.file, dir), html);
  console.log(`${t.file}  subject: ${t.subject}`);
}
