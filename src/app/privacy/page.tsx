import type { Metadata } from "next";
import { ContactLine, LegalPage, Section } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Privacy Policy · Sewa",
  description: "How Sewa collects, uses and protects your personal data.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="30 December 2026"
      intro={
        <p>
          This policy explains what personal data Sewa collects, why, who it is shared with, how long it is kept and
          the choices you have. Sewa follows Sri Lanka&apos;s Personal Data Protection Act, No. 9 of 2022. Sewa is
          operated by Half Motion (Pvt) Ltd (&quot;we&quot;).
        </p>
      }
    >
      <Section title="1. What We Collect">
        <ul>
          <li>
            <strong>Account details:</strong> your name, email address, mobile number and password (stored only as a
            secure hash by our sign-in provider). If you sign in with Google, we receive your name, email address and
            profile picture from Google.
          </li>
          <li>
            <strong>Profile:</strong> your photo, a short description, your language, and for sellers the services you
            offer, the areas you serve and the photos of your work.
          </li>
          <li>
            <strong>Identity checks for sellers:</strong> photos of your National Identity Card are used only to check
            who you are and are deleted after the decision. We keep a coded, one-way record of the NIC number and its
            last four digits so that one person cannot open several seller accounts or return after a ban.
          </li>
          <li>
            <strong>Payout details for sellers:</strong> your bank account name, number, bank and branch, visible only
            to you and to our payouts team.
          </li>
          <li>
            <strong>Bookings and payments:</strong> what you booked or provided, dates, addresses you enter for a job,
            amounts, fees, refunds and payouts. Card payments are made on PayHere&apos;s secure page; we never see or
            store your card number.
          </li>
          <li>
            <strong>Sewa Credit, invites and reminders:</strong> your credit balance and what added or used it, your
            invite code, who joined with it and whether they earned credit, and the Remind Me reminders you set. To stop
            one person earning invite credit many times, we compare a coded, one-way form of the phone numbers on the two
            accounts. The person who invited you sees only your first name and whether the invite is waiting, rewarded
            or not eligible.
          </li>
          <li>
            <strong>Home visits:</strong> if you are a provider, you may say whether you are a woman or a man. It is
            optional, is never shown on your profile, and is used only so customers who ask for women or men providers
            for visits to their home can find you. If you are a customer, we keep the choice you save in Settings, Home
            Visits, and use it only to filter your searches. You can change or remove either at any time.
          </li>
          <li>
            <strong>Phone app alerts:</strong> if you use the Sewa app on Android or iPhone and allow notifications, we
            keep a code that your phone&apos;s maker (Google or Apple) gives for sending alerts to that phone, with the
            kind of phone and the app version. We use it only to send you the alerts you choose in Settings,
            Notifications. Signing out on that phone, removing the app or turning notifications off in your phone&apos;s
            settings stops them, and we delete codes that no longer work.
          </li>
          <li>
            <strong>Messages and reviews:</strong> chat messages and photos you send to the other person in a booking,
            reviews you write, a provider&apos;s replies to reviews, and the private rating a provider gives a customer
            after a job.
          </li>
          <li>
            <strong>Sign-in and security records:</strong> the kind of device and browser you sign in from, the
            approximate town given by the network, and the times of sign-in, so we can alert you to a sign-in from a
            new device and let you sign out other devices. We also keep counts of attempts to stop misuse.
          </li>
          <li>
            <strong>Location:</strong> the area you choose with the Location button is kept in a cookie on your device.
            If you tap Use My Location, your device&apos;s approximate position is sent once to find the nearest town and
            is not stored.
          </li>
        </ul>
      </Section>

      <Section title="2. Why We Use It">
        <ul>
          <li>To create and secure your account, and to let you sign in.</li>
          <li>To show services, take bookings, hold payments until a job is done, pay sellers and handle refunds.</li>
          <li>To let buyers and sellers talk about a booking and to show reviews.</li>
          <li>
            To decide the order sellers appear in search: from their shown reviews, finished and cancelled jobs, how
            quickly they answer requests, how complete their profile is, and any refunds or strikes. New sellers get a
            short lift. Sellers can see their own score and what lowers it.
          </li>
          <li>To check sellers&apos; identity and keep the marketplace safe, including handling reports and bans.</li>
          <li>To send you messages about your bookings, account and security by email, SMS or in the app. You can
            turn off optional messages in Settings.</li>
          <li>To meet our legal duties, such as keeping payment records.</li>
        </ul>
        <p>
          We use your data because it is needed to provide the service you asked for, because the law requires it, or
          because it is in our legitimate interest to keep Sewa safe. Where we rely on your consent, you can withdraw
          it at any time.
        </p>
      </Section>

      <Section title="3. Who Sees Your Data">
        <ul>
          <li>
            <strong>The other person in a booking:</strong> sellers see a buyer&apos;s name and the job details; phone
            numbers and exact addresses are shared only after a booking is paid and accepted.
          </li>
          <li>
            <strong>Everyone using Sewa:</strong> a seller&apos;s public profile, ads, photos of work, service areas,
            ratings, badges, reviews and the seller&apos;s replies. Reviews show the reviewer&apos;s name. A review
            shows once the seller has rated the customer too, or 14 days after the job. Sewa may hide a review that
            breaks the Community Guidelines.
          </li>
          <li>
            <strong>Sellers you send a request to:</strong> your average customer rating from other sellers and how
            many rated you. A seller&apos;s individual rating of you and any note they write are seen only by that
            seller and Sewa staff. Download My Data shows your average.
          </li>
          <li>
            <strong>Our service providers</strong>, only to run Sewa for us: Supabase (database and sign-in, hosted in
            India), Vercel (website hosting), PayHere (card payments), Text.lk (SMS codes and alerts), Resend (email),
            Google (Google sign-in, if you use it, and alerts to Android phones), Apple (alerts to iPhones) and Cloudflare (a check that stops automated sign-ups). If you tap
            Translate in a chat, the message text opens in Google Translate.
          </li>
          <li>
            <strong>Authorities</strong>, when the law requires it or to protect people from harm.
          </li>
        </ul>
        <p>We do not sell your personal data and we do not use advertising trackers.</p>
      </Section>

      <Section title="4. Emails, Texts and Notifications">
        <p>
          We send what you need to use Sewa: codes to confirm your email, sign in or reset your password, booking
          requests, answers, reminders and changes, refund and payout notices, a receipt when you ask for one, an
          alert when your account is opened on a new device, a note to your old address when your email changes, notices
          when Sewa Credit is added, and the Remind Me reminders you ask for.
          Urgent booking updates can also come by SMS to your verified mobile number.
        </p>
        <p>
          You can turn optional notifications off in Settings. Codes, security alerts, refunds and payouts are always sent.
          We do not send advertising, and we do not give your email address or number to anyone who does.
        </p>
      </Section>

      <Section title="5. Reports and Moderation">
        <p>
          When you report a problem, we keep what you reported, the reason you chose, anything you wrote and that the
          report came from you. The person you report is not told who reported them. We keep reports after an account
          is blocked or deleted, so we can act on repeat behaviour and settle payment disputes.
        </p>
      </Section>

      <Section title="6. Access by Our Team">
        <p>
          Sewa staff see personal data only when a task needs it, such as checking an NIC, reviewing a report,
          settling a refund, answering a help chat or sending a payout. Actions taken in the Sewa console are recorded in a log.
        </p>
        <p>
          Chats between a customer and a provider are private. Sewa staff can open a chat to look into a report, a
          dispute, a payment problem or a safety worry, or to check the quality of service on Sewa. They must give a
          reason each time, and their name, the time and the reason are recorded in the log. When a message asks
          for payment outside Sewa, shares bank details or contains a link, the app shows a safety note under it.
        </p>
      </Section>

      <Section title="7. How Long We Keep It">
        <p>
          We keep your data while your account is open. When you delete your account in Settings, we remove your
          name, photo, phone number, email address, description, bank details, NIC record and photos, saved ads and
          company memberships, your invite code and reminders; any Sewa Credit left ends. Booking, payment and payout records are kept without your name, because the law
          requires them for accounting. Messages you sent stay in the other person&apos;s chat under &quot;Deleted
          account&quot;. When you unsend a message, it disappears from the chat, but we keep a copy for 90 days in
          case of a dispute and then erase it. Delete for Me only hides a message from your own chat. Help chats with Sewa are kept for one year after they are solved and then erased; staff notes in them are seen only by staff. When you press SOS, we keep the alert, and your place if you chose to share it, with the help chat. An account cannot be deleted while a job is open or money is still owed to you.
        </p>
        <p>
          When a provider enters a job PIN, we save where their phone was, if the phone allows it, so we can settle a
          claim that they did not come. That place is erased one year after the PIN was entered. A map pin you add to
          a saved address stays until you remove the pin or the address. Devices that have not signed in for 90 days
          are removed from Signed-In Devices. A job keeps the pin of its address with the booking record. Every night
          an automatic job erases what has passed these times.
        </p>
      </Section>

      <Section title="8. Keeping It Safe">
        <p>
          Data is encrypted in transit, access to personal data inside Sewa is limited to the person it belongs to
          and the staff who need it, every uploaded photo is cleaned of hidden location data, and sign-in is protected
          by attempt limits, codes and alerts. No system is perfectly secure; if we learn of a breach that affects
          you, we will tell you and the authorities as the law requires.
        </p>
      </Section>

      <Section title="9. Your Choices and Rights">
        <ul>
          <li>See and correct your details in Account and Settings.</li>
          <li>See the devices signed in to your account, and sign any of them out, in Settings, Signed-In Devices.</li>
          <li>Download a copy of your data in Settings, Privacy Choices.</li>
          <li>Delete your account in Settings.</li>
          <li>Turn optional notifications on or off in Settings.</li>
          <li>
            Ask us for a copy of your data, to correct or erase it, to stop a use you object to, or to withdraw your
            consent, in Settings, Privacy Choices, Make a Privacy Request, or by writing to support@sewa.lk. We aim to
            answer within 21 days, and always within the time the law allows. If we cannot do what you ask, we will
            say why, and you may appeal to the Data Protection Authority of Sri Lanka.
          </li>
          <li>If you are not satisfied with our answer, you may complain to the Data Protection Authority of Sri Lanka.</li>
        </ul>
      </Section>

      <Section title="10. Cookies">
        <p>
          Sewa uses only the cookies and device storage it needs to work: to keep you signed in, to remember your
          language, theme and chosen area, to keep a friend&apos;s invite code for 30 days after you open their invite
          link, and to protect sign-in forms. We do not use advertising cookies.
        </p>
      </Section>

      <Section title="11. Age">
        <p>Sewa is for people aged 18 and over.</p>
      </Section>

      <Section title="12. Changes">
        <p>
          If we change this policy, we will update the date above, and tell you in the app or by email when a change
          matters to how your data is used.
        </p>
      </Section>
      <Section title="13. Contact">
        <p>Sewa is operated by Half Motion (Pvt) Ltd, registered in Sri Lanka.</p>
        <ContactLine label="For privacy questions:" />
      </Section>
    </LegalPage>
  );
}
