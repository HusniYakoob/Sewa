@AGENTS.md

# Instructions for Claude: Sewa

Sewa is Half Motion's service marketplace. The full working agreement is the Half Motion Product Kit's `CLAUDE.md` (github.com/HusniYakoob/Half-Motion-Product-Kit); the essentials for this repo are below.

## Values and Rules

- Halal and honest: no fake sellers, reviews or numbers; banned categories include anything haram, dangerous or illegal.
- Never ask for, show or repeat keys, passwords or service keys. They live only in Supabase, Vercel, PayHere and the build service.
- Ask before anything outward-facing or hard to undo. "Show me first" means screenshots and no push to main until approved. Push only when the owner says "push".
- Change only what was asked; mention anything else in one line.

## Communication

Short, step-by-step answers with exact button names and links. No fluff, no extra worries. Screenshots (light and dark, phone size) after every visible change.

## House Style for Copy

Written English, British spelling, no contractions, no idioms, no exclamation marks, no half-questions, no em or en dashes. Title Case for headings, buttons and labels (small words lowercase, and forms of "to be" (is, are, be, was) lowercase in the middle: "What is Included", "Your Money is Held Until the Job is Done"); toasts in sentence case. Dates as "20 Nov 2026". Currency as "LKR 5,000".

## This Repo

- Next.js 16 and React 19 (read `node_modules/next/dist/docs/` before writing code), Tailwind CSS 4, Supabase (Postgres, auth, storage), PayHere.
- Money logic runs on the server only: payment capture, holds, balances, payouts, refunds, PIN checks.
- Row-level security on every table; contact details hidden until a booking is paid, enforced in the database.
- Fees: buyers 5%, sellers 10%, stored per seller so rates can change by setting.
- Plans live in `docs/`. Record new decisions there in the same commit.
- Security rules (migrations 0012 and 0013): browsers may change only harmless columns, enforced by database triggers and column grants; anything about money, trust or identity is written by the server with the service role after its own checks. Phone, email and bank details are never readable from the browser. Every uploaded photo goes through `cleanImage` on the server. New server actions validate input, check the caller, rate-limit with `allow()`, and never return raw database errors.
- Before shipping a migration, run `supabase/tests/run.sh` against a local Postgres and add a check for each new rule to `supabase/tests/rules_test.sql`.
- Setup steps for the owner live in `docs/SETUP_STEPS.md`.
- Before pushing: type check, lint and production build.

## Sign-in Emails Live in Supabase Too

Supabase sends the sign-up, sign-in and password reset emails itself, from copies the owner pastes in by hand (Supabase, Authentication, Emails, Templates). They are built from `src/lib/email/layout.ts` by `node scripts/auth-emails.mts` into `supabase/templates/`. Whenever the email layout, footer, logo, banners or sign-in wording change, rerun the script, commit the new files, and tell the owner in the reply which templates to paste again and their subjects (listed in `supabase/templates/README.md`). Until they are pasted, the live sign-in emails keep the old look.

## Company Name

Sewa is run by Half Motion (Pvt) Ltd. Name the company only where it is legally needed: the Privacy Policy and the Terms of Service. Everywhere else (email footers, page footers, auth screens) use "© {year} Sewa. All rights reserved." and its Sinhala and Tamil versions in `src/lib/email/layout.ts`.

## Screens Gallery

The owner reviews every built screen in the "Sewa screens" gallery (light and dark, app and console, sample data). After each build item, add its new screens to `tools/screens/gallery/screens.js`, capture them, rebuild the gallery with those screens marked New, and republish it to the same link. How to run it is in `tools/screens/README.md`.
