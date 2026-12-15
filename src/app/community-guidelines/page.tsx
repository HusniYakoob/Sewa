import type { Metadata } from "next";
import Link from "next/link";
import { PageHead, PublicShell } from "@/components/legal/legal-page";
import { Icon } from "@/components/ui/icon";
import { SUPPORT_EMAIL } from "@/lib/help-faqs";

export const metadata: Metadata = {
  title: "Community Guidelines · Sewa",
  description: "A few clear expectations for everyone who books or offers a service on Sewa.",
};

/** The rules both sides share. Each one is backed by the Terms of Service. */
const RULES: [title: string, text: string][] = [
  [
    "Be Who You Say You Are.",
    "Sewa is for people aged 18 and over. Use your real name and true details, and do not use someone else's account. One person can have only one seller account, and every provider passes an NIC check.",
  ],
  [
    "Keep It on Sewa.",
    "Book and pay in the app. Do not ask for, or offer, payment outside Sewa, and do not swap contact details to get around it. Sewa can only protect money and work that stay in the app.",
  ],
  [
    "Turn Up, On Time.",
    "Accept only the jobs you can do. If you are running late, say so in the app. Cancelling an accepted job, not coming and being late 3 times in 90 days each give a strike, and 3 strikes in 90 days pause a seller account.",
  ],
  [
    "Describe It Honestly.",
    "Ads, prices and photos must show your own work and what you really offer. Reviews must be about a real booking and say what really happened.",
  ],
  [
    "Respect Every Home and Every Worker.",
    "Harassment, threats, hate, discrimination and sexual messages do not belong here, from either side. Keep someone's address, phone number and anything you see in their home to yourself.",
  ],
  [
    "Keep It Legal.",
    "Offer and book only lawful services, with any licence the work needs. Do not post words or photos that are abusive, misleading or not yours to share.",
  ],
  [
    "Raise a Concern.",
    "Report a problem from the booking or from Help, and block someone in a chat. We review reports and may remove content, give strikes, or pause or close accounts under the Terms of Service.",
  ],
];

export default function CommunityGuidelinesPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-3xl px-5 pb-16 pt-6">
        <PageHead title="Community Guidelines" sub="What everyone on Sewa can expect from each other." />

        <div className="mt-6 rounded-2xl bg-brand-tint p-5 sm:p-6">
          <h2 className="text-[24px] leading-tight text-brand-tint-foreground sm:text-[30px]">
            A Little Respect.
            <br />
            A Job Well Done.
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-brand-tint-foreground">
            Every booking puts two people together, often in someone&apos;s home. These are the expectations we all
            share, customers and providers alike.
          </p>
        </div>

        <ol className="mt-6 flex flex-col gap-3">
          {RULES.map(([title, text], i) => (
            <li key={title} className="flex gap-4 rounded-2xl border border-border bg-surface p-5">
              <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-control text-[15px] font-extrabold tabular-nums text-control-foreground">
                {String(i + 1).padStart(2, "0")}
              </span>
              <div className="min-w-0">
                <h2 className="text-[17px] leading-snug">{title}</h2>
                <p className="mt-1.5 text-[14px] leading-relaxed text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-6 flex flex-col text-[15px]">
          <Link href="/terms" className="inline-flex min-h-11 items-center gap-1.5 font-extrabold hover:underline">
            Read the Terms of Service <Icon name="chevron_right" className="text-lg" />
          </Link>
          <Link href="/safety" className="inline-flex min-h-11 items-center gap-1.5 font-extrabold hover:underline">
            How Sewa Keeps You Safe <Icon name="chevron_right" className="text-lg" />
          </Link>
          <p className="mt-2 text-muted-foreground">
            Questions?{" "}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="font-extrabold text-foreground underline underline-offset-2">
              {SUPPORT_EMAIL}
            </a>
          </p>
        </div>
      </div>
    </PublicShell>
  );
}
