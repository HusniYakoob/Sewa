# Sewa Production Plan

A checklist from today to a working launch in one Colombo suburb. Tick items as they are done. Decisions already agreed are marked **Decided**.

## 1. Business Model

- [x] **Decided:** buyers pay a 5% service fee, sellers pay 10% commission. About 12% net after PayHere and bank fees.
- [x] **Decided:** one app with a buyer and seller switch; separate web admin console.
- [x] **Decided:** web app first, then the same code in a Capacitor shell for iPhone and Android.
- [x] **Decided:** launch with boosted listings, the Pro seller plan and a corporate section. Boosted listings and Pro stay behind console switches until each category has enough sellers.
- [x] **Decided:** no AdSense.
- [x] Change the fee code from the old 5% / 12.5% to 5% / 10% (database comments, fee calculation, receipts).
- [x] Remove "Sewa Guarantee" from the app's copy until a funded Guarantee exists (choose-role and booking screens mention it today).
- [x] Per-seller commission rate stored as a setting (for Pro and repeat-booking rates later).
- [ ] Repeat-booking rates: to be discussed.
- [x] **Decided:** sellers set their own price when posting. Buyers and sellers see a Low, Good or High guide (like Airtasker), from admin-set ranges per category at launch, then from real booking prices.
- [ ] Category list: everyday, common services (owner to send the list).
- [x] **Decided:** banned: anything haram, adult or massage services, weapons, medical treatment, anything illegal or dangerous.
- [x] **Decided:** launch area Colombo and suburbs.
- [x] **Decided:** English, Sinhala and Tamil from launch (fonts for all three; native speaker checks every translation).

## 2. Money Flow

- [ ] **PayHere:** confirm they accept a services marketplace, settlement days, refunds, and whether authorise and capture is available (and for how many days).
- [ ] **Bank:** transfer fee per payout, bulk payment file format, payments API (later), second account for seller money (later).
- [x] Flow built: buyer pays → PayHere → Half Motion account → seller paid on payout days.
- [x] **Decided:** payout days Monday and Thursday, by bulk transfer file upload.
- [x] **Decided:** hold period 72 hours after the end PIN for everyone at launch; 24 hours for trusted sellers later.
- [x] Seller balance in the app: Pending, Available, Paid, with payout reference.
- [x] Payouts only to an account in the name on the verified NIC.
- [x] **Decided:** Sewa pays the bank transfer fee; write it in the seller terms.
- [x] **Decided:** no Sewa Guarantee and no reserve at launch. Quality problems are settled in the 72-hour dispute window from the seller's held money; rare serious cases decided one by one. A real, funded Guarantee is launched publicly only after raising money.

## 3. Admin Console (Web)

- [ ] Owner role now; limited Support and Finance roles later.
- [x] Audit log of every admin action; typed confirmation for dangerous actions.
- [x] Feature switches enforced on the server: sign-ups, bookings, payments, boosted listings, Pro, maintenance mode.
- [x] NIC review queue (short-lived image links, photos deleted after the decision).
- [x] Disputes and refunds queue.
- [x] Payouts: due list, payout file, mark paid with bank reference. (Overdue alerts later.)
- [x] Money dashboard: owed to sellers, refund buffer, refunds to send, open disputes, profit ready to move. (No Guarantee reserve at launch; money PayHere has not settled yet is not shown separately until PayHere's settlement report is connected.)
- [x] Monthly statement for the accountant.
- [x] Reports, suspensions, bans (banned by hashed NIC).

## 4. Safety and Data

- [x] Row-level security on every table; service key only on the server.
- [x] Phone and contact details hidden until a booking is paid, enforced in the database, with a test.
- [x] NIC numbers stored as a hash with a secret plus the last 4 digits; NIC photos deleted after verification (unless the lawyer says a retention period is required).
- [x] Location data removed from uploaded photos.
- [ ] Start and end PIN with time and location logged.
- [ ] SOS button (119, 1990), Share My Job, in-app chat only, report and block.
- [x] Account deletion that removes exactly what the privacy policy says.
- [ ] Two-step sign-in on Supabase, Vercel, PayHere, GitHub, domain and email.
- [ ] Daily backups (Supabase Pro), error alerts, uptime checks, budget alerts.

## 5. Legal and Tax

- [ ] **Before the first real booking:** one lawyer session covering the escrow question (Central Bank), Terms, privacy policy (Personal Data Protection Act No. 9 of 2022), Guarantee wording, sellers as independent providers.
- [ ] Accountant: income tax on commission, VAT once past the threshold.
- [ ] Receipts for buyers, monthly invoices for corporate clients, payout statements for sellers.

## 6. Service Rules

**Decided: requests and cancellations**
- Seller does not respond within 24 hours: buyer refunded in full, and the request disappears from the seller's list automatically.
- Seller accepts, then cancels: buyer refunded in full; the seller gets a strike and a lower ranking, and repeat strikes mean suspension.
- Buyer cancels after acceptance: more than 24 hours before the job, full refund; 2 to 24 hours before, about 25% kept (most of it to the seller for the held slot, Sewa keeps its usual share); under 2 hours before or after the seller taps Arrived, a larger part goes to the seller and Sewa keeps its cut. Exact percentages to confirm.


- [ ] Seller requirements to join; manual review of each new seller's first jobs.
- [x] Cancellation fees by timing, and the "Arrived" lock.
- [ ] Disputes: evidence (before and after photos, chat), decision time, partial refunds.
- [ ] Reviews only after a completed job; no fake reviews; abusive review handling.
- [x] "Sponsored" label on boosted listings; trust badges earned, never bought.

## 7. Operations

- [ ] Support on WhatsApp with set hours and response targets.
- [ ] Incident log from day one.
- [x] **Decided:** SMS provider Text.lk (about Rs 0.64 to 0.84 per text); sender ID "Sewa" to be approved before launch.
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

**Cancellations (superseded by section 6 where they differ):**
- More than 24 hours before: free. 2 to 24 hours before: about 25% fee. Under 2 hours, or after the seller taps Arrived: a heavy fee.
- After Arrived, cancelling still charges Sewa's full cut, so cancelling to be paid in cash saves nothing.
- The same buyer and seller cancelling repeatedly is flagged, warned, then banned.
- Cancellations lower a seller's ranking; repeat-cancelling buyers lose Guarantee cover, then get banned.

**Refunds:**
- Dispute window of 48 to 72 hours after the end PIN, before the seller can be paid.
- Quality disputes need evidence: before and after photos and the chat.
- Refund as in-app credit first; card or bank refund on request.
- Within the window, refunds come from the seller's held balance. After it, serious cases are decided one by one (no Guarantee at launch).
- Partial refunds allowed; serial refunders are flagged.

**Safety layers:**
1. Identity: NIC and selfie check, phone codes for both sides, permanent ban by NIC, who, where and when logged at every PIN.
2. In the app: Share My Job, SOS (119 police, 1990 ambulance, then admin alerted), chat only, two-way ratings, report button.
3. Policy: sellers 18+ and verified, code of conduct, review of each new seller's first jobs, incident steps (report, suspend, freeze balance, keep logs, cooperate with police).
4. Sewa Guarantee (later, not at launch): a goodwill fund from about 2% of each booking, capped (for example LKR 25,000 an incident), needs a police report and evidence, at Sewa's discretion. Never call it insurance.
5. Later: real insurance through a Sri Lankan insurer at volume.

**NIC verification:** the Department for Registration of Persons offers an official NIC check for registered organisations. Ask about registration and cost; manual review is the fallback.

**Growth stance:** self-fund the launch; raise money only after repeat bookings are proven, for support and marketing.

## 10. Built in December 2026

What the code does now (details in the migrations `0012_security.sql` and `0013_operations.sql`):

- **Booking flow:** the buyer pays when booking; the seller sees the request only once it is paid and has 24 hours (or until the job time, if sooner) to accept. No answer, a decline or a withdrawal refunds the buyer in full. Unpaid requests close after 24 hours. A database job runs every 10 minutes.
- **Refunds:** refunds Sewa owes by its rules are created automatically and listed in the console under Refunds to Send; the owner sends each in PayHere and marks it sent with the reference. Disputes (within 72 hours of the job) wait for a decision, with partial refunds possible; the seller's money stays held while a dispute is open.
- **Strikes:** a seller who cancels an accepted booking gets a strike; strikes lower their ads in lists and expire after 90 days; 3 strikes pause the seller until an admin restores them.
- **Late buyer cancellations:** the fee is shared like a normal job (the seller's usual share goes to the seller).
- **NIC:** only a keyed hash and the last 4 digits are kept; one account per NIC; bans by hash; photos deleted on approve or reject.
- **Payouts:** the console lists who is due, creates a payout run, gives a bank file (CSV), and marks the run paid with the bank reference. Bank accounts are checked against the NIC name once, and again after any change.
- **Money view:** what should be in the account, what is set aside (owed to sellers, refund buffer, refunds to send, open disputes), profit ready to move, and a record of profit moved. Monthly statement download.
- **Switches:** sign-ups, bookings, payments, boosted listings, paid plans, company accounts, maintenance. Boosted listings and paid plans start switched off.
- **Price guide:** admin sets Low and High per category or subcategory; sellers see Low, Good or High while pricing.
- **Boosted listings:** sellers pay for 7 or 14 days (prices set in the console); up to two Sponsored ads lead a category list, one leads Home, rotated fairly.
- **Company accounts:** apply, admin approval, members, company bookings, monthly statement. Each booking is still paid by card; monthly invoicing on credit is for later.
- **Languages:** English, Sinhala and Tamil picker with fonts; navigation, booking statuses and maintenance are translated. The other screens are translated during the redesign, and a native speaker checks every translation.
- **Phone sign-in:** a Supabase Send SMS hook sends codes through Text.lk (Notify.lk kept as a fallback) (setup in `docs/SETUP_STEPS.md`).
- **Security:** clients can no longer change roles, verification, strikes, ratings or money rows; contact details and bank details are private; every photo is re-encoded on the server (location removed); rate limits on sign-in, codes, bookings, messages, uploads and reports; phone numbers and emails in chat are hidden until the pair has a paid booking; security headers on every page.

## 11. Notifications (December 2026)

- In-app list behind the bell, unread count, opened list marks all read.
- Emails through Resend for every booking, payment, refund, payout, verification, dispute and company event, in the person's language; texts through Text.lk for urgent booking events, behind the console switch Text Message Alerts.
- Reminders: seller 6 hours before a request closes; both people the day before a job. Chat: one email if a message is still unread after 10 minutes.
- Settings, Notifications switches are saved: Bookings (emails and texts), Messages (chat emails), Offers (nothing sent yet). Account notices always send.
- Plain email design for now; branded in the redesign.
