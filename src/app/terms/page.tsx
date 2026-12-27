import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Section } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Terms of Service · Sewa",
  description: "The terms for using Sewa to book and offer services in Sri Lanka.",
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      updated="27 December 2026"
      intro={
        <p>
          These terms apply when you use Sewa, the marketplace operated by Half Motion (Pvt) Ltd (&quot;we&quot;) that
          connects people who need a service (&quot;buyers&quot;) with people who provide it (&quot;sellers&quot;). By
          creating an account or using Sewa, you agree to them. Please also read our{" "}
          <Link href="/privacy" className="font-extrabold text-foreground underline">
            Privacy Policy
          </Link>
          .
        </p>
      }
    >
      <Section title="1. Your Account">
        <ul>
          <li>You must be 18 or over and give true, current details.</li>
          <li>Keep your sign-in details private. You are responsible for what happens in your account.</li>
          <li>One person, one seller account. Sellers must pass an identity check with their National Identity Card.</li>
        </ul>
      </Section>

      <Section title="2. How Sewa Works">
        <p>
          Sellers list their services and prices. Buyers book and pay through Sewa. The service itself is a contract
          between the buyer and the seller; Sewa provides the marketplace, holds the payment, and helps when something
          goes wrong.
        </p>
        <p>
          <strong>Service hours.</strong> Jobs booked through Sewa start between 7:00 AM and 8:00 PM and end, extra
          time included, by 10:00 PM, Sri Lanka time. Sellers may set narrower working hours and days away, and the
          app only offers times inside them.
        </p>
        <p>
          Sewa&apos;s payment holding, refunds, reports and help cover only work that is booked and paid in the app
          and done at the booked time. Work done outside these hours, past the booked time without extra time paid in
          the app, or arranged or paid outside Sewa is a private matter between the buyer and the seller, and Sewa is
          not responsible for it.
        </p>
        <p>
          <strong>Messages.</strong> Buyers and sellers can message each other in the app only once a booking is
          confirmed, and for 7 days after the job is done. Contact details are shared only for a confirmed booking.
        </p>
      </Section>

      <Section title="3. Payments, Holding and Release">
        <ul>
          <li>The buyer pays when booking. Sewa holds the payment until the job is done.</li>
          <li>
            The seller has 24 hours to accept a request. If they do not accept, or they decline, the buyer gets a full
            refund automatically.
          </li>
          <li>
            When the job is finished and confirmed, Sewa releases the payment to the seller, less Sewa&apos;s commission
            for the seller&apos;s plan. Sellers are paid to their bank account on Mondays and Thursdays once the amount
            available meets the minimum shown in their wallet.
          </li>
          <li>Card payments are processed by PayHere. Prices are in Sri Lankan rupees.</li>
        </ul>
      </Section>

      <Section title="4. Cancellations and Refunds">
        <ul>
          <li>Buyers may cancel free of charge until 24 hours before the job.</li>
          <li>Within 24 hours of the job, a cancellation fee of 25% applies; after the seller has arrived, 50%.</li>
          <li>If a seller cancels, the buyer gets a full refund.</li>
          <li>
            If a job is not done as agreed, report it in the booking. We review reports and may refund the buyer in
            full or in part.
          </li>
        </ul>
      </Section>

      <Section title="5. Sewa Credit and Invite Friends">
        <ul>
          <li>
            Sewa Credit is a balance in your account that pays for bookings in Sewa. It is not money: it cannot be paid
            out, moved to another account or exchanged for cash, and it has no end date while your account is open.
          </li>
          <li>
            Credit comes from refunds you choose to take as credit, from Invite Friends, and from Sewa Support. If a
            booking paid partly or fully with credit is refunded, the credit part goes back to your Sewa Credit and the
            card part to your card.
          </li>
          <li>
            Invite Friends: when a friend joins with your code and finishes their first job paid by card above the
            smallest amount shown on the Invite Friends page, within the time shown there, you both get the credit
            shown there, 72 hours after the job is done. The amounts and limits on that page apply on the day your
            friend joins.
          </li>
          <li>
            Credit is not given for your own bookings, a booking with the person who invited you, accounts that share
            a phone number, a phone number that has already earned an invite, a job that is refunded or disputed, or
            above the yearly limit. We may hold, remove or refuse credit gained by misuse, and close accounts that
            misuse it.
          </li>
          <li>Credit is lost when you delete your account. We may change or end Invite Friends; credit already given stays.</li>
        </ul>
      </Section>

      <Section title="6. Sellers">
        <ul>
          <li>Describe your services, prices and areas truthfully, and do the work you accept with care and skill.</li>
          <li>Hold any licence the work needs and follow the law, including tax.</li>
          <li>
            Paid plans and promotions are charged as shown when you buy them. Cancelling or not turning up without a
            good reason can lead to strikes, a lower position in search, or suspension.
          </li>
        </ul>
      </Section>

      <Section title="7. What is Not Allowed">
        <ul>
          <li>Taking payment for a Sewa booking outside Sewa, or asking for contact details to avoid Sewa.</li>
          <li>False, misleading or illegal listings, reviews or messages, harassment, or discrimination.</li>
          <li>Using someone else&apos;s account or identity, or trying to break or misuse Sewa.</li>
        </ul>
        <p>We may remove content, suspend or close accounts that break these terms, and keep payment records as the law requires.</p>
      </Section>

      <Section title="8. Responsibility">
        <p>
          Sewa checks sellers&apos; identity, but we do not employ sellers and do not guarantee their work. To the extent
          the law allows, we are not responsible for indirect losses, and our responsibility for any booking is limited
          to the amount paid through Sewa for it. Nothing in these terms limits rights you have by law as a consumer.
        </p>
      </Section>

      <Section title="9. Changes and Ending">
        <p>
          We may update these terms; the date above shows the latest version, and we will tell you of important
          changes. You may stop using Sewa and delete your account at any time in Settings.
        </p>
      </Section>

      <Section title="10. Law">
        <p>These terms are governed by the laws of Sri Lanka, and the courts of Colombo have jurisdiction.</p>
      </Section>
    </LegalPage>
  );
}
