# Sewa screen inventory

This inventory maps the standalone Sewa prototype to the 61 Next.js page routes at revision `283e90052b2dfd73bf7ff80923bf20c475789069`.
A mapping identifies a place to review the UI. The shared pilot runs on sample data. The broader gallery retains illustrative screens for review.

[Repository snapshot](https://github.com/HusniYakoob/Sewa/tree/283e90052b2dfd73bf7ff80923bf20c475789069) · [Journey states and acceptance criteria](JOURNEY_STATES.md)

## How to use this inventory

- Open the standalone preview with a hash from the **Prototype screens** column. Bracketed route segments such as `[id]` represent real record IDs on the production route.
- Use the shared pilot for buyer, seller and operator walkthroughs. Use an existing route and real server state for production integration.
- No source route is assigned to a concept-only screen. Read the production follow-up before treating a gallery example as complete.

## Buyer

| Repo route | Prototype screens | Production follow-up |
|---|---|---|
| `/home` | `#home` · `#dashboard` | A browse and dashboard specimen. Confirm real coverage, appointment availability, role switching and empty or unavailable states. |
| `/categories` | `#categories` | Sample categories. Review launch category and subcategory taxonomy against pilot supply. |
| `/categories/[slug]` | `#category` | Sample results and counts. Check categories with thin or zero supply. |
| `/browse` | `#browse` | Sample search and filters. Confirm serviceable areas, real slot filters, ranking and no-results recovery. |
| `/service/[id]` | `#service` | Sample sellers, ratings, inclusions and tier prices. Use approved live listing facts and saved state. |
| `/saved` | `#saved` | Sample saved listings. Confirm signed-out, removed and unavailable cases. |
| `/book/[id]` | `#book-schedule` · `#book` | Gallery and pilot illustrate schedule through review. Confirm price/unit/fees and revalidate availability at checkout. |
| `/pay/[id]` | `#pay` | Simulated payment. Verify PayHere handoff, cancel return, late confirmation and retry in staging. |
| `/booking/[id]/requested` | `#payment-pending` · `#payment-failed` · `#requested` · `#expired` | Simulated payment and seller-response cases. Verify the server cutoff, changed outcomes, and retry behavior. |
| `/booking/[id]` | `#confirmed` · `#arrived` · `#job` · `#complete` · `#declined` · `#cancel` · `#refund` · `#review` · `#seller-request` · `#seller-job` | Role and state variants in the gallery. Refer to the shared pilot for synchronized actions and the state contract for open cases. |
| `/bookings` | `#bookings` | Sample history and records. Sort, filter and deep-link to the same booking, refund and original receipt. |
| `/bookings/[id]/receipt` | `#receipt` | Sample receipt. Verify the saved amounts, payment reference and refund status for the same booking. |
| `/bookings/[id]/reschedule` | `#reschedule` | Repo records a proposal. Pilot seller response is a design proposal and requires workflow verification. |

## Seller

| Repo route | Prototype screens | Production follow-up |
|---|---|---|
| `/become-seller` | `#become` | Seller introduction specimen. Validate qualification, document disclosure and allow-return behavior. |
| `/verify-nic` | `#nic` | Review and rejection are simulated. Verify photo permissions, access, retained data, and resubmission. |
| `/seller-profile` | `#seller-profile` | Profile form specimen. Verify which attributes are public and what happens while verification is pending. |
| `/services` | `#services` | Sample ad list and statuses. Verify listing limits and active, draft, paused and rejected behavior. |
| `/services/new` | `#new-service` · `#ad-photos` · `#ad-pricing` · `#ad-review` | Four-step gallery wizard. Verify upload failures, drafts and prices against the existing form and limits. |
| `/earnings` | `#wallet-activity` · `#earnings` | Fixture charts and ledger. Pilot separates held, available and paid. Verify adjustments, payout cutoffs and statement parity. |
| `/earnings/bank` | `#bank` | Illustrated bank form. Verify review, failure, masked results and payout account eligibility. |
| `/boost/[serviceId]` | `#boost` | Sample offer and placement. Check feature-switch behavior, actual price and active/ended states. |
| `/boost/pay/[boostId]` | `#boost-pay` | Simulated checkout. Check retry, pending and success using the existing payment state. |
| `/plans` | `#plans` | Sample tiers. Verify availability and app entitlement sources. |
| `/plans/checkout/[purchaseId]` | `#plan-pay` | Simulated checkout. Check activation, pending state, cancellation and downgrade policy. |

## Account & support

| Repo route | Prototype screens | Production follow-up |
|---|---|---|
| `/account` | `#account` | Sample account. Role switching must preserve the intended active context and safe return route. |
| `/account/edit` | `#edit-account` | Form specimen. Verify validation, avatar failure, saved state and displayed identity. |
| `/account/delete` | `#delete-account` | Illustrated flow. Confirm re-authentication, ongoing bookings, retention disclosure and final confirmation. |
| `/chats` | `#chats` | Single fixture thread. Verify unread, empty, stale and unauthorised conversation states. |
| `/chats/[id]` | `#chat` | Sample text thread. Repo has photo and quick-reply behavior. Verify attachment failure and access after blocking. |
| `/chats/[id]/options` | `#chat-options` | Gallery mute and report preview. Repo also provides block. Confirm scope and consequences before masking a thread. |
| `/settings` | `#settings` · `#notification-settings` | Sample screen. Verify notification preference source and persistence. |
| `/settings/language` | `#language` | Language picker saves a fixture preference. Review every primary journey in English, Sinhala and Tamil. |
| `/settings/password` | `#password` | Form specimen. Verify credential errors, show/hide, saving and timeout recovery. |
| `/help` | `#help` | Sample FAQ. Agree support channels, availability and escalation expectations. |
| `/help/report` | `#report` | Form specimen. Verify case context, validation, duplicate submit and system errors. |
| `/help/report/sent` | `#report-sent` | Sample case confirmation. Use the true case identifier and follow-up route. |
| `/notifications` | `#notifications-inbox` | Inbox specimen. Verify current event timestamps, unread state, empty and stale deep-link behavior. |

## Sign-in & onboarding

| Repo route | Prototype screens | Production follow-up |
|---|---|---|
| `/` | `#landing` | Landing specimen. Verify context-sensitive routing and resume behavior. |
| `/welcome` | `#welcome` | Sample choice screen. Test return-to-task after sign-in. |
| `/login` | `#login` | Fixture sign-in. Verify invalid credentials, timeout, recovery and post-auth redirect. |
| `/signup` | `#signup` | Fixture sign-up. Verify duplicate account and email or phone verification expectations. |
| `/phone` | `#phone` | Fixture number. Check +94 formatting, delivery failure and edit-number recovery. |
| `/verify-phone` | `#verify-phone` | Fixed demo code. Verify expiry, resend, rate limit, wrong code and welcome/booking return. |
| `/choose-role` | `#choose-role` | Sample role selector. Verify eligibility, active role and labels for role switching. |
| `/notifications-permission` | `#notifications` | Sample permission prompt. Check denied, unavailable and later-enable states. |
| `/forgot-password` | `#forgot` | Fixture request. Verify privacy-safe wording and resend. |
| `/forgot-password/sent` | `#forgot-sent` | Fixture confirmation. Verify expiry, leading to recovery if delivery fails. |
| `/reset-password` | `#reset` | Fixture password reset. Verify expired link, strength and app return. |

## Company

| Repo route | Prototype screens | Production follow-up |
|---|---|---|
| `/company` | `#company` | Sample company account. Repo represents approval and team access. Confirm corporate scope for the pilot. |

## Admin

| Repo route | Prototype screens | Production follow-up |
|---|---|---|
| `/admin` | `#admin` | Sample counters. Verify queue definitions, permission scope and drill-down totals. |
| `/admin/nic` | `#admin-nic` | Review specimen plus pilot approval/rejection. Verify role restrictions, source files and reason handling. |
| `/admin/refunds` | `#admin-refunds` | Sample queue plus pilot decisions and send reference. Verify amount caps, permission checks and agent-facing case history. |
| `/admin/payouts` | `#admin-payouts` | Sample batch list. Verify due logic, eligible sellers and separate bank-file handoff. |
| `/admin/payouts/[runId]` | `#admin-run` | Sample batch details. Verify file generation, bank reference, failed row recovery, reconciliation and audit. |
| `/admin/sellers` | `#admin-sellers` | Sample table. Confirm moderation permissions, reversible actions and reasons. |
| `/admin/companies` | `#admin-companies` | Sample table. Confirm roles, decision and review of pending applications. |
| `/admin/prices` | `#admin-prices` | Sample price guidance. Confirm server validation and data-driven display on free and sponsored listings. |
| `/admin/boosts` | `#admin-boosts` | Sample paid placement oversight. Check actual activation, duration and scheduler. |
| `/admin/settings` | `#admin-settings` | Sample switches. Map server-enforced state, safe confirmation and maintenance feedback. |
| `/admin/audit` | `#admin-audit` | Sample log. Verify trusted actor, event, record ID and server timestamp. |

## Design

| Repo route | Prototype screens | Production follow-up |
|---|---|---|
| `/style-guide` | `#guide` | Prototype design reference. Map named tokens and documented variants to the production component library. |

## Shared route variants and review screens

| Prototype screens | Scope |
|---|---|
| `#pilot-buyer` · `#pilot-seller` · `#pilot-ops` | Shared local case simulation. One booking and the same money and lifecycle events from three roles. |
| `#handoff` | Developer handoff entry point. |
| `#provider` · `#offer` | Public seller profile and fictional campaign detail. Gallery specimens without standalone page routes. |
| `#company-team` · `#company-invoice` | sample team administration and paid-bookings statement. Scope to confirm for the rollout. |
| `#splash` | Opening state via a component. |
| `#patterns` · `#overlays` · `#icons` · `#coverage` | Components, motion, icons and catalogue for design review. |

## Integration surfaces without a page route

| Existing surface | What to verify in the corresponding UI |
|---|---|
| `/chats/start` and `/chats/photo/[messageId]` | Conversation creation and media access are permission-gated. Preview locked, uploading, failed, removed and blocked states. |
| `/api/payments/payhere/webhook` | Reconcile display with server confirmation, expiry, retries and refund accounting. |
| `/api/notify/outbox` and notification delivery | Check preference handling, deduplication, delivery failure and deep links without changing confirmed booking status. |
| `/admin/payouts/[runId]/file` and `/admin/statement` | Verify export permissions, errors and the immutable financial run reference. |
| `/auth/callback` and `/api/auth/sms-hook` | Verify session and OTP recovery, including expired or malformed return links. |
| `/plans/switch-to-starter` | Verify downgrade confirmation, current entitlement and any effects on existing listings. |

## Release checks that span routes

- Keep identity, booking, payment, refunds, wallet and notifications coherent across role switching, browser reload and deep links. Share or copy URLs only when recipients can access the intended view.
- Test production pages with Sinhala and Tamil content, zoom and text scaling, keyboard and screen reader navigation, reduced motion, both themes, interrupted connections and denied permissions. The gallery gives display examples for these requirements.
- Review launch decisions for the service footprint, availability source, cancellations, refunds, settlement and support ownership before styling unattended pilot exceptions.

[Production plan](https://github.com/HusniYakoob/Sewa/blob/283e90052b2dfd73bf7ff80923bf20c475789069/docs/PRODUCTION_PLAN.md)
