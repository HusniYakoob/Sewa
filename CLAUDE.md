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

Written English, British spelling, no contractions, no idioms, no exclamation marks, no half-questions, no em or en dashes. Title Case for headings, buttons and labels (small words lowercase); toasts in sentence case. Dates as "20 Nov 2026". Currency as "LKR 5,000".

## This Repo

- Next.js 16 and React 19 (read `node_modules/next/dist/docs/` before writing code), Tailwind CSS 4, Supabase (Postgres, auth, storage), PayHere.
- Money logic runs on the server only: payment capture, holds, balances, payouts, refunds, PIN checks.
- Row-level security on every table; contact details hidden until a booking is paid, enforced in the database.
- Fees: buyers 5%, sellers 10%, stored per seller so rates can change by setting.
- Plans live in `docs/`. Record new decisions there in the same commit.
- Before pushing: type check, lint and production build.
