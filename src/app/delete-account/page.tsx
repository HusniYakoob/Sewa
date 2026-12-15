import type { Metadata } from "next";
import Link from "next/link";
import { ContactLine, LegalPage, Section } from "@/components/legal/legal-page";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Delete Your Account · Sewa",
  description: "How to delete your Sewa account, what is removed and what is kept.",
};

/**
 * The account deletion page the app stores ask for: it has to be reachable
 * without the app and without signing in. Deleting itself happens in the app
 * (Settings, Delete Account), where we can check there is no open job and no
 * money owed. Someone who cannot sign in writes to us from the account's
 * address, so we know the request is theirs.
 */
export default function DeleteAccountInfoPage() {
  return (
    <LegalPage
      title="Delete Your Account"
      updated="15 December 2026"
      intro={<p>You can delete your Sewa account at any time. Here is how, and what happens to your data.</p>}
    >
      <Section title="1. Delete It in the App">
        <ul>
          <li>Sign in to Sewa.</li>
          <li>Open Account, then Settings, then Delete Account.</li>
          <li>Read what will be removed, then confirm.</li>
        </ul>
        <div>
          <Link href="/login" className={buttonVariants()}>
            Sign In to Sewa
          </Link>
        </div>
        <p>
          An account cannot be deleted while a job is open or money is still owed to you. Finish or cancel the job, or
          wait for your payout, then try again.
        </p>
      </Section>

      <Section title="2. If You Cannot Sign In">
        <p>
          Write to us from the email address on your Sewa account and ask us to delete it. Writing from that address
          shows us the request is yours, so nobody can delete an account that is not theirs. We reply to confirm.
        </p>
        <ContactLine label="Send your request to:" />
      </Section>

      <Section title="3. What is Removed">
        <p>
          Your name, photo, phone number, email address, description, bank details, NIC record and photos, saved ads
          and company memberships. You are signed out, and the account cannot be signed in to again.
        </p>
      </Section>

      <Section title="4. What is Kept">
        <p>
          Booking, payment and payout records are kept without your name, because the law requires them for
          accounting. Messages you sent stay in the other person&apos;s chat under &quot;Deleted account&quot;. Reports
          about the account are kept so we can act on repeat behaviour. See the{" "}
          <Link href="/privacy">Privacy Policy</Link> for more.
        </p>
      </Section>
    </LegalPage>
  );
}
