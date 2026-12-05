# Sewa design system handoff

This guide defines design intent and component behavior for Sewa's marketplace. The HTML reference includes live component demonstrations, sample data and two appearance modes. The packaged tokens and icons provide implementation inputs and require integration into the current app's semantic styles and accessible controls.

## Open the working examples

Open `prototype/index.html` from the development handoff and select **Design** in the catalog, or append a route below. If local file execution is restricted by your browser, serve the extracted archive root and open `/prototype/#handoff`. The separate offline download contains a standalone HTML file.

| Route | Use it to review |
| --- | --- |
| `#handoff` | Pilot walkthrough and developer handoff entry |
| `#guide` | Foundations, palette, appearance, type, spacing and artwork |
| `#patterns` | Buttons, chips, fields, switches, listing cards, navigation, payment and loading/empty states |
| `#overlays` | Quick view and filters, confirmation dialog, success/error/info, reduced motion and confetti |
| `#icons` | Searchable line icons and SVG inspection |
| `#coverage` | Existing application routes and prototype variants |

The archive uses `docs/` for handoff notes, `design/` for token and icon exports, `prototype/` for the implementation reference, and `reference/screens/` for screenshots. Inspect actual UI and interaction in the running demo, including responsive and theme variants.

## Foundations

### Color and appearance

Use neutral surfaces to make the next action and the subject of an illustration easy to find. Reserve the moss accent for high-value highlights such as the selected package or indicative available balance. Use semantic status colors for a defined meaning and include text or an icon with each color cue.

| Role | Light | Dark | Prototype reference |
| --- | --- | --- | --- |
| Primary text and action | `#161814` | `#F2F3EF` | `--ink` |
| Secondary text | `#52594F` | `#B8C0B4` | `--muted` |
| Card and dialog surface | `#FFFFFF` | `#1B1E1A` | `--paper` |
| Muted surface | `#F2F3EF` | `#242823` | `--surface` |
| Page canvas | `#F3F4EF` | `#141713` | `--canvas` |
| Moss highlight and its ink | `#DDEA9F` / `#25311B` | `#DDEA9F` / `#25311B` | `--brand`, `--brand-ink` |
| Success | `#176342` on `#E8F4E8` | `#A2E3B7` on `#22382A` | `--success-ink`, `--success-bg` |
| Info | `#2C4E82` on `#EBF1FD` | `#B6D2FF` on `#253348` | `--info-ink`, `--info-bg` |
| Warning | `#795019` on `#FFF0D6` | `#F6C274` on `#3B3023` | `--warning-ink`, `--warning-bg` |
| Error and danger | `#9B302E` on `#FBECE8` | `#FFA9A2` on `#432B27` | `--error-ink`, `--error-bg` |

Use the exported token values and app implementation to verify text, icons, focus and separation on actual surfaces. The existing app uses Tailwind semantic slots and a `.dark` class, so port by role. For example, `--canvas` maps to app background, `--paper` to app surface, and `--ink` to app foreground. Map the prototype's neutral primary action to a paired action and foreground token and its moss highlight to the app's accent. The prototype's use of `--brand` for moss and `--muted` for secondary text differs from current app usage. Migrate generic brand and muted classes with their original intent visible in each component. Apply semantic foreground and background as a pair. The listed solid text combinations compute to at least 6.3:1. Check actual component contrast, keyboard focus, borders, illustration overlays and interaction states separately. Keep Light, Dark and System in the existing theme provider. [Application stylesheet](https://github.com/HusniYakoob/Sewa/blob/main/src/app/globals.css) · [Theme provider](https://github.com/HusniYakoob/Sewa/blob/main/src/components/theme-provider.tsx)

### Type, layout and touch

- The prototype uses Manrope and includes the font license. The repo uses Schibsted Grotesk with Noto Sans Sinhala and Noto Sans Tamil. Design should approve the Latin font before changing production assets. Test native script line height, wrapping and mixed-script numbers without applying Latin letter spacing to Sinhala or Tamil.
- The reference typography uses approximately 31–42 px headlines, 25 px sections, 17 px card titles, and 14 px body copy. Treat these as visual starting values. Increase small metadata where the content is necessary for booking, money or identity. Use consistent currency grouping and a numeral style that stays aligned in price and ledger rows.
- Start with 8, 16, 24 and 32 px spacing. Use closer spacing for a heading and its metadata, then use larger gaps between cards or steps. Reference containers use about 8–14 px small/control corners, 12–16 px card corners and 20–25 px floating/overlay corners. Reuse semantic radius and elevation rather than styling individual routes by hand.
- Use 44 px minimum targets for primary touch controls, including icon-only save and close buttons. Preserve a visible focus indication on both themes. Reserve safe-area and bottom-dock space around forms and controls. Let long localized buttons wrap or reflow instead of hiding a price, status or primary action.

### Wordmark, icons and illustration

- Use the Sewa wordmark and mark in the brand guide for layout review. Keep logo and icons accessible with existing app patterns. Establish approved lockups, clear space, minimum size and external usage before publishing permanent brand assets.
- Use one consistent line icon family and size on a screen. Map exported icon names to the app's existing Material Symbols wrapper or adopt the provided set as a library after design approval. Use text labels for navigation, status and risk. Mark decorative icons hidden from accessibility tools. Provide an accessible name for each icon-only control. [Existing icon primitive](https://github.com/HusniYakoob/Sewa/blob/main/src/components/ui/icon.tsx)
- Keep the earlier editorial scenes, protagonists and story beats. Rebalance background color and contrast to make the person, tool or service action read first. Lower competing background saturation and value contrast, reduce detail around the subject, and use a clear edge and selective accent near the focal point. Test the edit at marketplace card, category thumbnail and wide hero crops. Keep the face, working hands and tool legible at their intended size. Review the image in both appearance modes.
- Use illustrations for category and campaign storytelling. Use genuine, authorized photos for production seller identities and work. Keep artwork, avatar and evidence assets in their appropriate contexts. Check the reference media identities and crops before moving any asset into a production repository.

## Components and states

| Pattern | Design and interaction specification | App integration point |
| --- | --- | --- |
| Buttons and links | Use a clearly named primary action, quieter secondary or outline, and a distinct destructive style. Cover focus, hover, press, pending and disabled. Preserve the label or a descriptive pending label during submit. Use links for destinations and buttons for actions. | Shared `ui/button.tsx`, existing Next links and form actions |
| Fields, switches and selectors | Keep persistent label, helper text, inline error and correct input type. Bind errors to fields and preserve entered values where possible. Mark on/off state on switches. Prefer radio semantics for exclusive package selection and checked/pressed semantics for toggles. | `ui/input.tsx`, `ui/password-input.tsx`, shared form patterns and localization |
| Mobile bottom navigation | Maintain buyer and seller destinations with a clearly selected tab and readable label. Preserve active nested routes and correct back navigation. Avoid keyboard and safe-area overlap. Use the desktop admin layout for admin. | `nav/bottom-nav.tsx` and authorized app shell |
| Service card, quick view and saved state | Present real image or category fallback, service, provider, price, rating if available, and verified/sponsored disclosure. Keep card, quick-view and save controls individually reachable. Quick view preserves browsing context and links to canonical details. A failed save leaves a recoverable action. | Browse/category/Home/service routes and `save-button.tsx` |
| Package and price summary | Use actual package ID and inclusions. Display selected price and fee breakdown before payment. Keep pending payment separate from seller acceptance. Use the server quote wherever money changes. | Service package picker, booking schedule and review, `src/lib/pricing.ts` |
| Status, empty, loading and errors | Use concise status labels and action-focused messages. Distinguish empty, loading, unavailable and failed. Provide retry or a route out where applicable. Keep money and safety failures visible inline even when also announced in a toast. | `ui/badge.tsx`, `ui/empty-state.tsx`, booking and payment state views |
| Sheet and modal | Use a sheet for filters, picker or quick view, and a confirmation dialog for a consequential choice. Give both a name, sensible initial focus, a close path, scroll containment and focus restoration. Verify Escape and safe-area behavior. Use an appropriate trigger label and keep long sheets navigable with the soft keyboard. | Shared overlay primitive over current flows and forms |
| Notification inbox | Keep unread, read and empty states visually distinct. The bell conveys unread state without relying on color. Titles should identify the event and links should take the user to the associated record or a useful recovery state. | `src/app/(app)/notifications/page.tsx`, `components/notification-bell.tsx`, translated notifications |
| Toast and motion | Use toast for short confirmation or recoverable information and keep essential state in the page. Announce success and info politely. Reserve urgent announcements for errors that require attention. Use small transitions and one optional celebration after confirmed completion. Respect reduced motion without removing content or creating a repeated announcement. | Shared feedback and existing route transitions |
| Ledger and calendar | Put available amount, next action, hold reason and payout timing first. Provide numeric chart labels and a readable data view for values and status. Keep period, currency and selected date visible. Include no earnings, blocked payout, dispute hold, payout failed and changed bank details. | Seller `earnings/`, finance data and existing payout states |
| Admin review and batch work | Show queue filters and ownership, inspect evidence using authorized views, display effects before committing, and show audit results. Keep retry, failure and external reference entry distinct. | Existing admin queues and typed confirmations |

## Pilot pattern mapping

- Start the joined walkthrough from `#handoff` as directed in the prototype. Use `pilot.js` for the linked view and control reference and `pilot-state.js` for the demo transition model. Use story cases from the handoff to verify the correct role, visible state, primary action and next actor at each step.
- Reuse visual patterns across buyer, seller and operator presentations of the same underlying booking. Keep one recognizable booking and payment reference throughout. Design should approve how the status, amount and last action read on each side.
- Build the production read model on current app states and server queries. Prototype flags, role selection and transition buttons serve inspection. Validate the presentation of actual expected and recovery states in staging before shipping.

## Accessibility review

Target WCAG 2.2 AA for web. Check contrast and focus in light and dark, legibility at 200% zoom, keyboard and screen-reader access to every control, clear label spelling in all scripts, and a usable path through overlays and the mobile dock. In addition, test card reflow, meaningful chart text, field errors and announced async feedback with long Sinhala and Tamil content. Design review can confirm interaction intent. QA records test evidence and exceptions against the running application.
