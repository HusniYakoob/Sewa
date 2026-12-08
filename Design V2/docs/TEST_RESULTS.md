# Prototype verification

The standalone preview was checked against the 61 Next.js page routes listed in the inventory. A browser smoke test rendered and decoded imagery on all 94 preview views in light and dark mode. Key pages were checked at 320, 390, 768 and 1440 px for horizontal page overflow.

The shared booking was run through seller identity rejection and resubmission, approval, listing publication, area filtering, failed payment and retry, seller acceptance, a reschedule proposal and refusal, invalid and valid PINs, completion, release, a payout batch and bank reference. A second booking covered a dispute, a partial refund, a distinct PayHere send step and buyer status after reload.

The state tests covered role permissions, the request deadline, cancellation fee bands, withdrawal, decline, expiry, both reschedule outcomes, release blocked during a dispute, and full or rejected refund decisions. These checks use local fixtures. The production sign-off process is in [Development](DEVELOPMENT.md), with acceptance criteria in [Journey states](JOURNEY_STATES.md).

The provided QA script uses Node, Playwright and Chromium against a running static copy of the prototype. It accepts the prototype directory as an argument with `SEWA_TEST_URL` and `CHROMIUM_PATH` available as overrides.

The grain artwork update was checked in the responsive illustration gallery, the six pictured auth views, and the expandable email examples. Four public Next.js auth pages and nine marketplace image URLs were checked against the local app. The six email banners were verified as separate 720 × 360 JPEGs.
