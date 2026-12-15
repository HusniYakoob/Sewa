import type { Metadata } from "next";
import Link from "next/link";
import { ContactLine, LegalPage, Section } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Refund and Cancellation Policy · Sewa",
  description: "When a Sewa booking is refunded, what cancelling costs, and how refunds are paid.",
};

/**
 * The refund and cancellation rules on one page. They are also in Terms
 * section 4, which is enough legally and not enough in practice: a payment
 * provider checking a merchant looks for a linked refund policy, and a
 * customer who wants their money back should not have to read the whole
 * terms to find out. Every rule here is one the app enforces; keep them in
 * step with lib/help-faqs.ts and the Terms.
 */
export default function RefundPolicyPage() {
  return (
    <LegalPage
      title="Refund and Cancellation Policy"
      updated="15 December 2026"
      intro={
        <p>
          This page explains when you get money back for a booking on Sewa, what cancelling costs, and how refunds
          reach you. It is part of our <Link href="/terms" className="font-extrabold text-foreground underline">Terms of Service</Link>.
        </p>
      }
    >
      <Section title="1. What You Pay For">
        <p>
          You pay for a service when you book it: the provider&apos;s price and Sewa&apos;s service fee, both shown
          before you pay, in Sri Lankan rupees. Card payments are made on PayHere&apos;s secure page. Sewa holds the
          payment and releases it to the provider only after the job is done.
        </p>
      </Section>

      <Section title="2. Before the Provider Accepts">
        <p>
          The provider has 24 hours to accept your request. If they do not accept it in time, or they decline it, the
          request closes and you get a full refund automatically. You do not need to ask.
        </p>
      </Section>

      <Section title="3. Cancelling a Booking">
        <ul>
          <li>Free of charge until 24 hours before the job.</li>
          <li>Within 24 hours of the job, a cancellation fee of 25% applies.</li>
          <li>After the provider has arrived, a cancellation fee of 50% applies.</li>
        </ul>
        <p>The rest of what you paid is refunded.</p>
      </Section>

      <Section title="4. If the Provider Cancels, is Late or Does Not Come">
        <ul>
          <li>If the provider cancels, you get a full refund.</li>
          <li>
            If they are running late, the app shows their new arrival time. You can wait, or cancel free with a full
            refund.
          </li>
          <li>
            If they do not come, choose Provider Did Not Come on the booking. You get a full refund, and the provider
            gets a strike.
          </li>
        </ul>
      </Section>

      <Section title="5. If You are Not There">
        <p>
          If the provider waits 30 minutes and cannot reach you, the booking is cancelled. The 50% fee pays for their
          trip and the rest is refunded. If this is wrong, report a problem on the booking within 72 hours.
        </p>
      </Section>

      <Section title="6. Hourly Jobs, More Time and Extras">
        <p>
          For a job paid by the hour, time counts from the Start PIN to the End PIN, rounded to the nearest 30
          minutes, and hours you paid for but did not use are refunded automatically. More time or extra work is
          added only if you approve it and pay for it in the app.
        </p>
      </Section>

      <Section title="7. If the Job was Not Done as Agreed">
        <p>
          Report a problem on the booking. After the job, the provider&apos;s payment is held for 72 hours, so there is
          time to report it. Sewa reviews every report and may refund you in full or in part.
        </p>
      </Section>

      <Section title="8. How Refunds are Paid">
        <p>
          Refunds go back to the card or account you paid with. Once we send a refund, it can take a few working days
          to reach you, depending on your bank.
        </p>
      </Section>

      <Section title="9. Plans and Boosts for Providers">
        <p>
          Seller plans and boosts are charged as shown when you buy them. If one was charged but did not reach your
          account, or you were charged twice for the same thing, write to us with the date and the payment reference
          and we will put it right.
        </p>
        <ContactLine />
      </Section>

      <Section title="10. Payments Outside Sewa">
        <p>
          Refunds, holding and help cover only work booked and paid in the app and done at the booked time. Money paid
          to a provider directly, or for work arranged outside Sewa, cannot be refunded by Sewa.
        </p>
      </Section>

      <Section title="11. Contact">
        <p>Sewa is operated by Half Motion (Pvt) Ltd, registered in Sri Lanka.</p>
        <ContactLine label="Questions about a refund:" />
      </Section>
    </LegalPage>
  );
}
