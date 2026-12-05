# Sewa journey states and acceptance criteria

Use the shared pilot to walk one local booking across `#pilot-buyer`, `#pilot-seller` and `#pilot-ops`. Each view has its own actions and projects the same booking, payment, refund and seller ledger. Its controls simulate actions that real users, PayHere, a scheduled job or Sewa staff perform in production.

The existing gallery gives examples for the remaining screens. Use the [screen inventory](SCREEN_INVENTORY.md) for route coverage and the acceptance criteria below for production readiness.

## Shared pilot walkthroughs

| Scenario | Walk across the three views | Expected outcome |
|---|---|---|
| Complete a booking | Buyer schedules and pays. Seller accepts, arrives and verifies the two PINs. Operator advances the hold and records the payout. | The same booking is complete for both parties. The seller balance moves from held to available, then to paid after a recorded transfer. |
| Decline, expire or withdraw | Start with a paid request. Decline it as seller, simulate the cutoff as operator, or withdraw as buyer. | The booking closes for the specific reason. The refund appears as owed until the operator records the send. The buyer sees the original method and correct amount. |
| Propose another time | Buyer proposes a new time on a confirmed booking. Seller decides on the proposal. | The original appointment stays confirmed during review. The accepted case uses the new slot. The declined case preserves the original. |
| Open a dispute | Complete a job, then submit a dispute as buyer. Operator records an approval or rejection. | The amount and decision agree across roles. The seller stays held while the case is open. A refund approval creates an amount owed, and a separate send action records the transfer. |
| Cancel after acceptance | Select an eligible cancellation timing or arrived state, then review and confirm. | The UI explains the retained fee and refund before confirmation. Once cancelled, both roles see the same booking outcome. |

Reset the sample case before starting a separate scenario. Keep the same browser session when you move between roles.

## State model

| Record | Source and meaning | UX rule |
|---|---|---|
| Booking | Server status for the service commitment, plus `paid_at` and `request_expires_at` | A pending unpaid record differs from a paid request awaiting a seller. Payment success alone does not confirm the appointment. |
| Payment | Provider result associated with the booking and original charge | A browser return, timeout or missing callback has an uncertain result. Check the existing attempt before offering payment again. |
| Refund | Own record with type, amount, decision, payment reference and send status | Show amount and the next action that remains. Approved, sent and credited to the buyer are distinct moments. |
| Reschedule proposal | Proposed date, time and note stored alongside the existing booking | Preserve the confirmed appointment until an authorised seller accepts a proposal. Seller response and proposal expiry require production confirmation. |
| Seller balance | Ledger entries, availability timestamp and withdrawal or batch status | Show estimated net before service, then held, available, queued and paid as separate labels where evidence supports them. |
| Notification | Own unread state and link to a record | Copy describes the event when it happened. Opening it reads the current record and uses the viewer’s current permissions. |

Use existing source statuses as implementation inputs. The UI state names below express what users need to know. Derive expiry from the close reason and dates when using the current booking status type.

## Seller setup and service discovery

| State | Owner and available action | Conditions and copy intent |
|---|---|---|
| Seller setup incomplete | Seller submits identity details and can return to the setup checklist | Explain what is collected and why. Use only sample identity information in the prototype. Confirm document requirements and publishing rules with policy and engineering. |
| Identity submitted | Operator reviews the permitted evidence and approves or rejects with a reason | “Verification under review.” Prevent duplicate submissions from creating two active reviews. Keep uploaded identity material and rejection details restricted to authorised views. |
| Approved, rejected or resubmission | Approved seller continues to a listing. Rejected seller sees the reason and next step if eligible to resubmit | Keep identity review, listing approval and payout account verification separate. Show what is actionable when one of them blocks progress. |
| Service discovery | Buyer sets service area, compares seller facts, checks times and selects package | Align search results to service coverage. Show scope, duration, price unit, package inclusions, ratings and next available time. Label fixture ads as examples and sponsored placements as sponsored. |
| No match or no time | Buyer changes area, category, date or chosen listing | Differentiate service unavailable in the area, no open slot, filtered-out results and connection failure. Preserve the buyer’s context. |
| Schedule and review | Buyer confirms the job address, time and package price | Confirm slot eligibility on the server before committing a charge. Keep package, quantity, time zone, service amount, fee and total consistent throughout checkout. Give a recovery option if quote or slot changed. |

## From checkout to job completion

| UI state | Owner and eligible next action | Condition and user-facing label |
|---|---|---|
| Checkout ready | Buyer reviews and starts the payment | The package, date and address are valid. “Pay LKR {total}.” Explain that the seller still needs to accept. |
| Payment pending or uncertain | System verifies the current attempt. Buyer can check status, leave and return or contact support | “Checking your payment.” Keep one booking reference and avoid encouraging a second payment while the outcome is uncertain. This is separate from the seller response state. |
| Payment failed or cancelled | Buyer retries from the same review or abandons | Only label failure when the provider result confirms it. Retain the package, time and address. If a charge later appears on a closed request, route to late-payment recovery and a full refund. |
| Paid request awaiting seller | Seller accepts or declines. Buyer may withdraw | “Payment received. Waiting for {seller}.” Show the server cutoff as the earlier of 24 hours after payment and the scheduled start. Sellers receive the request only after confirmed payment. |
| Accepted or appointment confirmed | Buyer and seller prepare for the same scheduled slot and can use eligible contact options | “Booking confirmed for {date, time}.” Show the location and relevant job context within the booking’s access rules. Keep buyer verification PINs out of operator and notification copy. |
| Reschedule proposed | Buyer makes a proposal where the current route allows it. Seller accepts or declines in the proposed pilot behavior | “New time proposed. Your current time is still {original}.” The repo stores a proposal and its dedicated page permits accepted bookings. Verify who may decide, expiry, slot validation and notification behavior before wiring the simulated response. |
| Seller arrived | Seller marks arrival. Buyer starts only when willing to proceed | “Your seller has arrived.” Show the start PIN with instructions to share it in person. Use the arrived cancellation rules. Keep reschedule out of arrived and in-progress actions. |
| In progress | Buyer checks the work and decides when to share the end PIN. Seller enters it | “Job in progress.” Keep the two PINs distinct, allow retry on a wrong code, and show support options when work cannot proceed. Prompt the buyer to check the work before sharing the end PIN. |
| Completed | Seller submits a valid end PIN. Buyer can see the receipt, eligible review and any dispute deadline | “Job complete.” Show the booking and completion time. Earnings enter the seller’s hold at completion. A completed job does not imply a paid bank payout. |
| Declined | Seller declines a paid request before acceptance. Buyer can track the refund and choose another seller | “Seller declined. A full refund is due.” Remove the request from the actionable seller queue. |
| Expired | Scheduled system work closes a request once the server cutoff passes. Buyer sees next steps | “The request expired. A full refund is due” for a paid request. If no payment succeeded, show closure and a route back to booking. A later captured payment follows the separate refund recovery path. |
| Withdrawn before acceptance | Buyer withdraws an unanswered paid request | Display the full refund owed and where to see its progress. Keep the outcome distinct from declining and expiry. |
| Cancelled after acceptance or arrival | Buyer or seller confirms a cancellation with the correct policy for role and time | Show the estimated refund and fee before committing. Then show the cancelled job and live refund state. Once service is in progress, offer help for a service issue under the current rules. |

The PayHere webhook sets the deadline using server time and creates an approved full refund if payment arrives after a booking closes. The reviewed webhook returns early on non-success notifications and separately logs chargebacks. Confirm where a definitive payment failure, cancellation or retry decision comes from before promoting the simulated failure screen. The repo’s dedicated reschedule route requires an accepted booking, while its submission action checks pending or accepted and records a proposal. Treat the route/action mismatch and seller response as integration questions. [Payment webhook](https://github.com/HusniYakoob/Sewa/blob/283e90052b2dfd73bf7ff80923bf20c475789069/src/app/api/payments/payhere/webhook/route.ts) · [Reschedule page](https://github.com/HusniYakoob/Sewa/blob/283e90052b2dfd73bf7ff80923bf20c475789069/src/app/%28app%29/bookings/%5Bid%5D/reschedule/page.tsx) · [Reschedule action](https://github.com/HusniYakoob/Sewa/blob/283e90052b2dfd73bf7ff80923bf20c475789069/src/app/%28app%29/bookings/%5Bid%5D/reschedule/actions.ts)

## Cancellation amounts

Use the server-authorised amount. The examples use a service subtotal of LKR 4,800, service fee of LKR 240 and original charge of LKR 5,040.

| Case | Current code | Estimated refund on the example charge |
|---|---|---:|
| Buyer withdraws before seller accepts, or seller declines or cancels | Full refund of successful charge | LKR 5,040.00 |
| Buyer cancels an accepted booking at least 24 hours before start, before arrival | 0% retained | LKR 5,040.00 |
| Buyer cancels an accepted booking from 2 hours inclusive to under 24 hours, before arrival | 25% retained | LKR 3,780.00 |
| Buyer cancels less than 2 hours before the start or after arrival | 50% retained | LKR 2,520.00 |

Current pricing computes amounts to two decimals. The production plan still calls the precise cancellation rates a decision to confirm. Align the policy, translations and tests with product and support before release. Seller late-cancellation earnings follow their server-recorded share of the retained fee. [Pricing rules](https://github.com/HusniYakoob/Sewa/blob/283e90052b2dfd73bf7ff80923bf20c475789069/src/lib/pricing.ts) · [Cancellation action](https://github.com/HusniYakoob/Sewa/blob/283e90052b2dfd73bf7ff80923bf20c475789069/src/app/%28app%29/booking/%5Bid%5D/booking-actions.ts) · [Production plan](https://github.com/HusniYakoob/Sewa/blob/283e90052b2dfd73bf7ff80923bf20c475789069/docs/PRODUCTION_PLAN.md)

## Disputes, refund progress and payout

| UI state | Owner and action | Conditions and copy intent |
|---|---|---|
| Earnings held | Seller sees expected net and the hold end. Buyer may request a refund while eligible | Hold starts at completion and lasts 72 hours. “Available after {date, time}, subject to any dispute.” Show separate payout timing. |
| Dispute under review | Buyer submits reason and explanation. Operator reviews. Seller can see the hold and the case status they may access | A qualifying request is linked to the booking and payment. Preserve the record and avoid duplicate requests. Show a case reference and next step. Evidence UX and response time require policy confirmation. |
| No refund approved | Operator records decision and an internal reason | Close the dispute. Show the buyer the published decision and any applicable support path. Seller earnings follow their ordinary release rules. |
| Full or partial refund approved and owed | Operator decides amount and records a reason, or a policy rule approves the refund automatically | “Refund approved” or “Refund due.” Give the exact LKR amount and original method. Seller ledger exposes any adjustment separately. Refund owed and money sent remain separate. |
| Refund in process | Operator sends the approved amount using PayHere | Show the expected next update according to the agreed support policy. Preserve the PayHere reference for reconciliation. Avoid promising buyer bank timing without evidence. |
| Refund sent | Operator records a valid PayHere reference once the refund has been sent | The repo marks the refund record completed. Buyer copy can say “Refund sent to your original payment method” with amount and send time. Account credit may take longer. |
| Earnings available | Hold elapsed with no unresolved dispute and funds satisfy ledger rules | “Available for payout.” Show balance, payout-account eligibility and next eligible batch. Keep it separate from pending earnings or a completed transfer. |
| Payout queued or bank file prepared | Operator reviews an eligible batch and verifies totals before using the authorised bank workflow | Payout-run state is separate from a confirmed bank transfer. Minimum payout in current pricing is LKR 1,000. The plan schedules payouts on Mondays and Thursdays. |
| Payout paid | Operator marks the bank transfer with a valid reference, then audit and seller history reflect it | “Paid” means the payout has been confirmed by the authorised operator. Include amount, date and reference. |
| Payout failed or unresolved | Operator reviews the failure and agrees the next release or retry with Finance | Show affected entries, masked bank details where permitted, and the safe next action. Seller copy explains how to verify or update the payout account without losing the original ledger history. |

The repo records a dispute as pending, a decision to refund as approved, and a separate send confirmation with a PayHere reference. A partial approved refund withdraws the proportional seller share. For example, LKR 2,520 of a LKR 5,040 charge is half the original charge, so an original net of LKR 4,320 has a LKR 2,160 adjustment. Confirm evidence, communication and account credit timing separately. [Refund and payout actions](https://github.com/HusniYakoob/Sewa/blob/283e90052b2dfd73bf7ff80923bf20c475789069/src/app/admin/actions.ts) · [Refund queue](https://github.com/HusniYakoob/Sewa/blob/283e90052b2dfd73bf7ff80923bf20c475789069/src/app/admin/refunds/page.tsx) · [Operations migration](https://github.com/HusniYakoob/Sewa/blob/283e90052b2dfd73bf7ff80923bf20c475789069/supabase/migrations/0013_operations.sql)

## Walkthrough and release acceptance

The shared pilot targets sample scenarios and role handoffs. The following production criteria are test instructions for staging. Cases outside the pilot remain design and integration work.

### Buyer

- Select an area and compare two valid options in the same category. Verify an unavailable time or changed price preserves the rest of the booking, identifies what changed and offers a valid next action.
- Choose a package, enter an address and review. Verify the same quoted amount, service fee, total, seller, address and time on checkout, history and receipt.
- Return from a pending payment, refresh, then follow a success or failure outcome. Verify the same booking survives and that reopening checkout cannot duplicate the charge or the seller request. Simulate late success after closure and verify the refund path.
- See a pending request with its exact cutoff. Repeat with a booking less than 24 hours away. Make sure seller view and notification show the same shorter cutoff. Switch to seller, decline or let it expire, then return to buyer and verify the reason, amount, original method, status and next step. “Sent” appears only after an authorised send update.
- Create a reschedule proposal from an eligible booking. The confirmed date persists while the proposal is pending and after rejection. The appointment changes only after an authorised acceptance and valid slot check. Accepting this does not reopen checkout unless product policy explicitly requires it.
- Verify the two PINs in sequence and report a job issue. Confirm one review and one eligible dispute per booking. After the dispute window, show a clear support option without promising eligibility.

### Seller

- From identity submission and a rejected case, verify the visible status and retry path. Sensitive documents and payout account numbers remain restricted to authorised staff and owner views.
- Verify an unpaid request is absent from the active queue. After payment succeeds, the job appears once with response cutoff, schedule, scope, estimated net and clear accept and decline actions. When the cutoff passes, accepting is unavailable even from a previously open tab.
- Mark arrival, then test wrong and valid start PINs and a repeated end PIN submission. A wrong code leaves the job state intact. A valid end PIN creates one completion and one held earning. The seller sees release time and what to do if a dispute opens.
- Verify that the wallet statement, calendar entry and job agree on amount and state. Check the 72-hour boundary, the minimum eligibility threshold, an open dispute and a partial adjustment. Paid status comes from a confirmed payout reference.

### Operator and support

- Find one case by booking reference. Match the buyer’s charge and refund records and the seller’s ledger. Staff can see why an action is available and who owns the next step.
- Test denial of a refund, full approval and partial approval. The adjustment uses an amount no greater than the original charge. A refund decision and a PayHere send each create a separate durable record with actor, timestamp and link to the case. A repeated submit does not credit or claw back twice.
- Open a payout batch, verify eligibility and totals, enter the transfer reference and confirm the seller’s view. Simulate a failed line and verify that paid lines retain their status and failed ones have a separate safe follow-up path.
- Cross-check the inbox and linked records for request, acceptance, expiry, arrival, dispute, refund sent and payout. A stale deep link resolves to the current state or a permission-safe recovery message. Notification delivery failure leaves durable booking state intact.

### Across all roles

- Keep one booking reference and timestamps consistent across role switching, history, deep links and refresh. Another account cannot read the booking, private media or staff-only case notes.
- Check English, Sinhala and Tamil copy and date/price formatting on a narrow phone, with text scaling. Repeat the core task with keyboard, screen reader, light and dark themes, reduced motion, interrupted connection and delayed server response.
- Before the pilot uses real money, confirm PayHere capture and settlement behavior, refund handling and timings, Finance ownership, the cancellation bands, support escalation and evidence handling. Run provider-sandbox and reconciliation tests on the existing app. The standalone pilot uses sample money and identities.

[Notification inbox](https://github.com/HusniYakoob/Sewa/blob/283e90052b2dfd73bf7ff80923bf20c475789069/src/app/%28app%29/notifications/page.tsx) · [Notification rules](https://github.com/HusniYakoob/Sewa/blob/283e90052b2dfd73bf7ff80923bf20c475789069/supabase/migrations/0014_notifications.sql) · [Database state types](https://github.com/HusniYakoob/Sewa/blob/283e90052b2dfd73bf7ff80923bf20c475789069/src/lib/supabase/types.ts)
