# Sewa

A service marketplace for Sri Lanka by Half Motion (Pvt) Ltd: buyers book local providers for one-time jobs, pay safely in the app, and the provider is paid after the job is verified with start and end PINs.

- `docs/PRODUCTION_PLAN.md`: the plan and checklist from today to launch
- `docs/BRAND_AND_DESIGN.md`: brand, design system and screens
- `supabase/`: database schema (migrations, in order) and seed data
- `src/`: the web app (Next.js) and the admin area

## Run Locally

```bash
cp .env.example .env.local   # fill in the Supabase and PayHere values
npm install
npm run dev
```

Database set-up steps are in `supabase/README.md`.
