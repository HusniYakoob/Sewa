# Sewa UI development handover

This package is the editable review baseline for the Sewa UI redesign. It covers buyer, seller, company, support, onboarding and operator interfaces. The shared sample flow follows one Colombo 05 booking across three roles using fictional records. The live application and backend are outside this package.

## Open the prototype

Open `prototype/index.html#handoff` for the review hub. If your browser restricts local scripts, run `python -m http.server 3000` from this directory, then open `http://localhost:3000/prototype/#handoff`. The prototype requires no build, credentials or network APIs. The same window shares the pilot record between Buyer, Seller and Operator. Use **Reset demo** to start a new booking or start at seller identity setup.

Use the **Illustrations** tab to review the worker-led service art, welcome and authentication screens, home carousels, empty states and email banners.

## Files

| Path | Contents |
| --- | --- |
| `prototype/` | Editable HTML, CSS, JavaScript, sample media and browser-readable handoff notes |
| `docs/` | Screen inventory, booking state and acceptance criteria, design system, artwork notes, implementation sequence and verification |
| `design/` | Both theme palettes, component metrics, screen and media manifests, and individual SVG icons |
| `reference/screens/` | One reference capture per view, selected dark variants and extra pilot decision states |
| `qa/` | Prototype state and browser checks |

## Handover sequence

1. Review the visual baseline with the product and design owners using [the screen inventory](docs/SCREEN_INVENTORY.md). Approve the established Sewa assets, responsive examples and both themes.
2. Review normal completion and an exception in the shared pilot. Agree on the role, exact deadline, allowed action, money status and copy for each real state. Record decisions on reschedule response, payment recovery, support, payouts and localization in [the journey spec](docs/JOURNEY_STATES.md).
3. Port the approved tokens and reusable components into the current application. Wire the pilot on the repo’s existing routes, permissions, localization and server actions, then extend the same patterns to the wider inventory. Follow [the development guide](docs/DEVELOPMENT.md) and [the design system guide](docs/DESIGN_SYSTEM.md).
4. Obtain design, product, engineering and operations sign-off in staging with real test accounts and verified provider flows. Refer to [prototype verification](docs/TEST_RESULTS.md) to separate completed reference checks from the staging plan.

The review used GitHub revision `283e90052b2dfd73bf7ff80923bf20c475789069`. Use the [source snapshot](https://github.com/HusniYakoob/Sewa/tree/283e90052b2dfd73bf7ff80923bf20c475789069) to reconcile route, policy or component changes before development. The GitHub handoff includes the [original artwork](https://github.com/HusniYakoob/Sewa/tree/main/Design%20V2/design/illustration-masters) and [4K exports](https://github.com/HusniYakoob/Sewa/tree/main/Design%20V2/design/illustration-4k) alongside the smaller development archive. Sample provider portraits remain fictional. The font license accompanies the font file.
