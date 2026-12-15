/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { PageHead, PublicShell } from "@/components/legal/legal-page";
import { Icon } from "@/components/ui/icon";
import { SUPPORT_EMAIL } from "@/lib/help-faqs";

export const metadata: Metadata = {
  title: "Safety · Sewa",
  description: "How Sewa checks providers, holds your money, protects your contact details and helps when something goes wrong.",
};

/** What Sewa does for you. Each line is something the app enforces. */
const CONTROLS: { icon: string; title: string; text: string }[] = [
  {
    icon: "badge",
    title: "Providers are Checked.",
    text: "Every provider passes an identity check with their National Identity Card. One person can hold only one seller account, so someone who is banned cannot simply come back.",
  },
  {
    icon: "lock",
    title: "Your Money is Held.",
    text: "You pay when you book, and Sewa holds the payment. The provider is paid only after you give them your End PIN when the job is done.",
  },
  {
    icon: "chat",
    title: "Contact Only When Booked.",
    text: "Messages open only once a booking is confirmed, and close 7 days after the job. Phone numbers and exact addresses are shared only for a confirmed booking.",
  },
  {
    icon: "home",
    title: "PINs at the Door.",
    text: "Give the Start PIN when the provider arrives and the End PIN only when you are happy the job is done. Never share a PIN before then, or anywhere but in person.",
  },
  {
    icon: "photo_camera",
    title: "Photos Without Hidden Details.",
    text: "Every photo uploaded to Sewa is cleaned of the hidden location data phones add, so a picture of your home does not give away where it is.",
  },
  {
    icon: "flag",
    title: "Help When You Need It.",
    text: "Report a problem from the booking or from Help, and block someone in a chat. Providers who cancel, do not come or are often late get strikes, and 3 strikes in 90 days pause their account.",
  },
];

const TIPS = [
  "Keep booking, paying and talking in the app. Sewa can only help with what happens there.",
  "Never share a sign-in code. Sewa never asks for one by phone, SMS or WhatsApp.",
  "Let someone know when a provider is coming, and keep valuables out of the way.",
  "If anything feels wrong at the door, you do not have to let anyone in. Cancel from the booking and tell us.",
];

export default function SafetyPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-3xl px-5 pb-16 pt-6">
        <PageHead title="Safety" sub="What Sewa does to keep you safe, and what you control." />

        <div className="mt-6 overflow-hidden rounded-2xl border border-border bg-brand-tint">
          <img
            src="/media/campaign-trusted-wide.webp"
            alt="A hand holding a provider's identity card with a green tick"
            width={1774}
            height={887}
            className="block aspect-[2/1] w-full object-cover"
          />
          <div className="p-5 sm:p-6">
            <h2 className="text-[24px] leading-tight sm:text-[30px]">
              Help at Home.
              <br />
              Without the Worry.
            </h2>
            <p className="mt-2 text-[15px] leading-relaxed text-brand-tint-foreground">
              Letting someone into your home, or going into someone else&apos;s, should start with trust. Here is what
              Sewa checks, what it keeps private and what it holds until the job is done.
            </p>
          </div>
        </div>

        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {CONTROLS.map((c) => (
            <li key={c.title} className="rounded-2xl border border-border bg-surface p-5">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-tint text-brand-tint-foreground">
                <Icon name={c.icon} className="text-[21px]" />
              </span>
              <h2 className="mt-3 text-[17px] leading-snug">{c.title}</h2>
              <p className="mt-1.5 text-[14px] leading-relaxed text-muted-foreground">{c.text}</p>
            </li>
          ))}
        </ul>

        <section className="mt-6 grid gap-6 rounded-2xl bg-[#163300] p-6 text-white sm:grid-cols-2 sm:p-8">
          <div>
            <h2 className="text-[24px] leading-tight">
              Take It at
              <br />
              Your Own Pace.
            </h2>
            <ul className="mt-4 space-y-2.5 text-[14px] leading-relaxed text-white/85">
              {TIPS.map((tip) => (
                <li key={tip} className="flex gap-2.5">
                  <Icon name="check" className="mt-0.5 flex-none text-[17px] text-[#9fe870]" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-[17px]">Have a Concern?</h3>
            <p className="mt-2 text-[14px] leading-relaxed text-white/85">
              Report it in the app so we can see the booking. For anything else about your account or your safety,
              write to us.
            </p>
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="mt-3 inline-flex min-h-11 items-center font-extrabold text-[#9fe870] underline underline-offset-2"
            >
              {SUPPORT_EMAIL}
            </a>
            <div className="mt-2 flex flex-col">
              <Link href="/community-guidelines" className="inline-flex min-h-11 items-center gap-1.5 font-extrabold hover:underline">
                Read Our Community Guidelines <Icon name="chevron_right" className="text-lg" />
              </Link>
              <Link href="/refund-policy" className="inline-flex min-h-11 items-center gap-1.5 font-extrabold hover:underline">
                Refund and Cancellation Policy <Icon name="chevron_right" className="text-lg" />
              </Link>
            </div>
          </div>
        </section>
      </div>
    </PublicShell>
  );
}
