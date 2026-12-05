# Sewa Production Plan

A checklist from today to a working launch in one Colombo suburb. Tick items as they are done. Decisions already agreed are marked **Decided**.

## 1. Business Model

- [x] **Decided:** buyers pay a 5% service fee, sellers pay 10% commission. About 12% net after PayHere and bank fees.
- [x] **Decided:** one app with a buyer and seller switch; separate web admin console.
- [x] **Decided:** web app first, then the same code in a Capacitor shell for iPhone and Android.
- [x] **Decided:** launch with boosted listings, the Pro seller plan and a corporate section. Boosted listings and Pro stay behind console switches until each category has enough sellers.
- [x] **Decided:** no AdSense.
- [ ] Change the fee code from the old 5% / 12.5% to 5% / 10% (database comments, fee calculation, receipts).
- [ ] Per-seller commission rate stored as a setting (for Pro and repeat-booking rates later).
- [ ] Repeat-booking rates: to be discussed.
- [ ] Pricing model per category: fixed price, seller quote, or both.
- [ ] Allowed and banned service categories (nothing haram, dangerous or illegal).
- [ ] First category and first suburb chosen.

## 2. Money Flow

- [ ] **PayHere:** confirm they accept a services marketplace, settlement days, refunds, and whether authorise and capture is available (and for how many days).
- [ ] **Bank:** transfer fee per payout, bulk payment file format, payments API (later), second account for seller money (later).
- [ ] Flow built: buyer pays → PayHere → Half Motion account → seller paid on payout days (for example Monday and Thursday).
- [ ] Hold period after the end PIN: 72 hours for new sellers, shorter for trusted sellers.
- [ ] Seller balance in the app: Pending, Available, Paid, with payout reference.
- [ ] Payouts only to an account in the name on the verified NIC.
- [ ] Decide who pays the bank transfer fee and write it in the seller terms.
- [ ] Guarantee reserve: 2% of each booking set aside.

## 3. Admin Console (Web)

- [ ] Owner role now; limited Support and Finance roles later.
- [ ] Audit log of every admin action; typed confirmation for dangerous actions.
- [ ] Feature switches enforced on the server: sign-ups, bookings, payments, boosted listings, Pro, maintenance mode.
- [ ] NIC review queue (short-lived image links, photos deleted after the decision).
- [ ] Disputes and refunds queue.
- [ ] Payouts: due list, overdue alerts, payout file, mark paid with bank reference.
- [ ] Money dashboard: waiting from PayHere, owed to sellers, Guarantee reserve, refund buffer, profit ready to move.
- [ ] Monthly statement for the accountant.
- [ ] Reports, suspensions, bans (banned by hashed NIC).

## 4. Safety and Data

- [ ] Row-level security on every table; service key only on the server.
- [ ] Phone and contact details hidden until a booking is paid, enforced in the database, with a test.
- [ ] NIC numbers stored as a hash with a secret plus the last 4 digits; NIC photos deleted after verification (unless the lawyer says a retention period is required).
- [ ] Location data removed from uploaded photos.
- [ ] Start and end PIN with time and location logged.
- [ ] SOS button (119, 1990), Share My Job, in-app chat only, report and block.
- [ ] Account deletion that removes exactly what the privacy policy says.
- [ ] Two-step sign-in on Supabase, Vercel, PayHere, GitHub, domain and email.
- [ ] Daily backups (Supabase Pro), error alerts, uptime checks, budget alerts.

## 5. Legal and Tax

- [ ] **Before the first real booking:** one lawyer session covering the escrow question (Central Bank), Terms, privacy policy (Personal Data Protection Act No. 9 of 2022), Guarantee wording, sellers as independent providers.
- [ ] Accountant: income tax on commission, VAT once past the threshold.
- [ ] Receipts for buyers, monthly invoices for corporate clients, payout statements for sellers.

## 6. Service Rules

- [ ] Seller requirements to join; manual review of each new seller's first jobs.
- [ ] Cancellation fees by timing, and the "Arrived" lock.
- [ ] Disputes: evidence (before and after photos, chat), decision time, partial refunds.
- [ ] Reviews only after a completed job; no fake reviews; abusive review handling.
- [ ] "Sponsored" label on boosted listings; trust badges earned, never bought.

## 7. Operations

- [ ] Support on WhatsApp with set hours and response targets.
- [ ] Incident log from day one.
- [ ] SMS provider for sign-in codes chosen and budgeted.
- [ ] Running costs at launch: Vercel Pro, Supabase Pro, SMS, Resend when past the free limit.

## 8. Launch

- [ ] Concierge test: 30 paid bookings and repeat bookings before scaling.
- [ ] Seller recruitment targets per category for the first suburb.
- [ ] Honest launch messaging: real sellers, real reviews, no invented numbers.
- [ ] Local groups, posters with QR codes, referral credit.
- [ ] Two or three friendly corporate clients.
- [ ] Weekly numbers: bookings, repeat bookings, cancellations, disputes, payout speed.

## 9. Phone Apps (After the Web App Proves Itself)

- [ ] Capacitor shell with push notifications, camera, location and calls.
- [ ] Offline page and update prompts from the start.
- [ ] Store listings, privacy answers, review account, manual release (see the Half Motion Product Kit's stores playbook).

## 10. Rules Carried from the First Plan

Kept from the original working plan so nothing decided is lost.

**Why one-time jobs:** for jobs that do not repeat, neither side has much reason to leave the platform, and sellers depend on Sewa for new leads.

**Keeping jobs on Sewa (from day one):**
1. Payment and the Sewa Guarantee only cover bookings made in the app.
2. Ratings, reviews and badges live on Sewa.
3. Contact details stay hidden until a booking is paid; chat in the app only.
4. Later: loyalty rates that a seller loses by leaving.

**Cancellations:**
- More than 24 hours before: free. 2 to 24 hours before: about 25% fee. Under 2 hours, or after the seller taps Arrived: a heavy fee.
- After Arrived, cancelling still charges Sewa's full cut, so cancelling to be paid in cash saves nothing.
- The same buyer and seller cancelling repeatedly is flagged, warned, then banned.
- Cancellations lower a seller's ranking; repeat-cancelling buyers lose Guarantee cover, then get banned.

**Refunds:**
- Dispute window of 48 to 72 hours after the end PIN, before the seller can be paid.
- Quality disputes need evidence: before and after photos and the chat.
- Refund as in-app credit first; card or bank refund on request.
- Within the window, refunds come from the seller's held balance; after it, the Guarantee covers the buyer and Sewa recovers from the seller's future earnings.
- Partial refunds allowed; serial refunders are flagged.

**Safety layers:**
1. Identity: NIC and selfie check, phone codes for both sides, permanent ban by NIC, who, where and when logged at every PIN.
2. In the app: Share My Job, SOS (119 police, 1990 ambulance, then admin alerted), chat only, two-way ratings, report button.
3. Policy: sellers 18+ and verified, code of conduct, review of each new seller's first jobs, incident steps (report, suspend, freeze balance, keep logs, cooperate with police).
4. Sewa Guarantee: a goodwill fund from about 2% of each booking, capped (for example LKR 25,000 an incident), needs a police report and evidence, at Sewa's discretion. Never call it insurance.
5. Later: real insurance through a Sri Lankan insurer at volume.

**NIC verification:** the Department for Registration of Persons offers an official NIC check for registered organisations. Ask about registration and cost; manual review is the fallback.

**Growth stance:** self-fund the launch; raise money only after repeat bookings are proven, for support and marketing.
