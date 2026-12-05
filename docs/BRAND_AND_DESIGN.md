# Sewa Brand and Design Plan

What to decide and build for Sewa's look, words and screens. Built on the Half Motion Product Kit (`branding/BRANDING.md`, `design/DESIGN_SYSTEM.md`), adapted for a trusted local services marketplace.

## 1. Brand Direction

Sewa should feel **trustworthy, local and calm**: a service you let into your home. Not playful like a dating app, not cold like a bank.

| Item | Recommendation | Decide |
| --- | --- | --- |
| Name | Sewa (service, understood in Sinhala and Tamil) | Keep |
| One line | For example "Trusted help at home, paid safely" | Choose the wording |
| Brand colour | A calm, trustworthy colour (deep teal, green or blue) rather than Crossed's violet | Pick one |
| Accent | One warm colour for calls to action, used sparingly | Pick one |
| State colours | Green done, red failed, amber warning, brand colour for news | Keep fixed |
| Type | One display face and one readable text face with Sinhala and Tamil support (for example Noto Sans Sinhala and Noto Sans Tamil next to the Latin face) | Confirm |
| Mark | A simple symbol that reads at 16px: a house, a hand or a check, in the brand colour | Design 3 options |
| Language | English first; Sinhala and Tamil soon after launch | Confirm |

## 2. Brand Kit to Produce

- [ ] Logo for dark and light, monochrome version, app icon, favicon
- [ ] Palette with exact hex values for dark and light
- [ ] Fonts with licences
- [ ] Icon set (one line style) and 3D icons re-rendered in Sewa's colours (kit `tools/icons3d`)
- [ ] Photography rules: real local workers and homes, respectful and modest, no stock smiles; label any generated image as illustrative
- [ ] Voice and writing rules (kit house style: written English, Title Case labels, no dashes)
- [ ] Trust visuals: Verified badge, PIN and payment-protected icons (a Guarantee mark only once a funded Guarantee exists)

## 3. Design System

- [ ] Start from the kit's tokens and components, rebuilt for Sewa's Tailwind 4 and React 19 set-up
- [ ] Light mode first (daytime use, outdoors); dark mode supported
- [ ] Large touch targets (at least 44 points), readable sizes for older users
- [ ] One status screen design, empty versus error states, toasts, bottom sheets, skeletons
- [ ] Reduce Motion respected; motion small and calm

## 4. Screens to Design

**Buyer**
- [ ] Home: categories, search, area, boosted listings marked "Sponsored"
- [ ] Service and seller profile: price, reviews, Verified and Pro badges
- [ ] Booking: date, time, address, price with the 5% fee shown clearly
- [ ] Payment and confirmation
- [ ] Job day: seller arriving, start PIN, SOS, Share My Job
- [ ] Completion: end PIN, review, Book Again
- [ ] Disputes and refunds

**Seller**
- [ ] Onboarding: phone, NIC and selfie, services, areas, bank account
- [ ] Leads and requests: accept or decline
- [ ] Job day: Arrived, PINs, photos
- [ ] Earnings: Pending, Available, Paid, payout dates
- [ ] Boost a listing; Pro plan

**Corporate**
- [ ] Company account, staff members, monthly invoice, priority booking

**Shared**
- [ ] Sign-in with phone code, role switch, chat, notifications, account and deletion

**Admin console (web)**
- [ ] Dashboard with the money summary, NIC queue, disputes, payouts, reports, switches, audit log

## 5. Store and Website Assets (Later)

- [ ] Website: home, how it works, safety, for sellers, for companies, FAQ, legal pages
- [ ] Store screenshots from the real app with made-up data (kit `tools/store-screenshots`)

## 6. Order

1. Brand direction decisions (section 1)
2. Logo and palette options, pick one
3. Design system tokens and core components
4. Buyer booking flow screens, then seller flow, then admin console
5. Website and store assets
