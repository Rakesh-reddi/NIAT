# Campus Growth Engine

**Acquire. Engage. Convert. Scale.**

An end-to-end growth operating system SaaS prototype built with **Next.js 16 App Router, TypeScript, Tailwind CSS, Supabase PostgreSQL (RLS + Auth SSR), Recharts, React Hook Form + Zod, and n8n workflow blueprints** for the NxtWave Growth Intern Challenge (*Build Your First AI Project in 60 Minutes*).

> [!IMPORTANT]
> **Assessment Prototype Disclaimer:** This software is an independent portfolio and assessment simulation prototype, **not an official NxtWave product**. All seeded colleges, partners, 450 students, 347 baseline registrations, roll numbers, and ₹1,100 expenses are fictional demonstration data. No real student outreach is sent by default (`EMAIL_DELIVERY_MODE=disabled`).

---

## Key Capabilities & Public Reviewer Experience

- **Public Product Landing Page (`/`):** Presents the campaign brief (500 final-year engineering registrations in 7 days across Telangana & Andhra Pradesh under a ₹2,000 budget, ≤ ₹4 target CPR), system workflow, growth strategy model, and direct launch actions.
- **No-Login Interactive Live Demo (`/demo`):** Reviewers explore all 13 SaaS modules immediately—seeded with the protected **347-registration** Day 5 snapshot—inside an **isolated cloud session (`cge_demo_session` -> `public.demo_sessions`)**. Test registrations increment `347 -> 348 -> 349` for your browser alone while concurrent visitors and the shared baseline stay untouched.
- **Public Workshop Registration & Referral Tracking (`/workshops/ai-project-60`):** Validates final-year eligibility, attributes campus links (`?code=CAMP-*`) and peer referrals (`?code=REF-*`), prevents duplicates/self-referrals, provides a **Fill Test Student** helper for reviewers, and generates `wa.me` share links plus a private referral status tracker (`/workshops/[slug]/referral/[token]`).
- **Staff CRM & Growth Operations (`/login` -> `/dashboard`):** Protected by `proxy.ts`, Supabase SSR Auth, `public.profiles` RBAC (`admin`, `growth_manager`, `campus_ambassador`), and PostgreSQL RLS across Campus Partners, Roll-Number CSV Outreach Matching, Growth Planner, Automation Outbox, Integrations Health (`/integrations`), Analytics, and Aggregate-Only AI Growth Analyst (`/ai-analyst`).

---

## Architecture

```text
Public Pages (/, /demo, /workshops/[slug])
  -> Next.js App Router API Routes (/api/public/register, /api/demo/*)
    -> Supabase PostgreSQL + RLS (0001..0004.sql)
      -> Transactional Registration + automation_outbox + isolated demo_session_id
        -> Optional Hosted n8n Workflows (skipEmail guard + constant-time x-cge-internal-secret)
```

- **Database Source of Truth:** Supabase PostgreSQL (`SupabaseStore` in production/cloud mode). `LOCAL_SANDBOX_MODE=true` is strictly intended for offline unit/E2E testing and is explicitly blocked on Vercel (`lib/env.ts`).
- **Safe Email Defaults:** `EMAIL_DELIVERY_MODE` defaults to `disabled`. Outbound Gmail actions only trigger when explicitly changed to `draft` or `test_inbox` alongside hosted n8n credentials, and isolated demo sessions (`demo_session_id IS NOT NULL`) are automatically excluded from `claim_automation_outbox_events`.

---

## Repository Map

- `app/` — Public routes (`/`, `/demo`, `/workshops/[slug]`, `/login`), staff dashboard (`(dashboard)/*`), and App Router API endpoints (`/api/public/*`, `/api/demo/*`, `/api/admin/*`, `/api/internal/automation/*`, `/api/health`).
- `features/` — Domain logic: `analytics/metrics.ts`, `growth-planner/model.ts`, `outreach/csv-matcher.ts`, `registrations/validation.ts`, `ai-analyst/analyzer.ts`.
- `lib/` — Environment validation (`env.ts`), Supabase clients (`supabase/*`), data store adapters (`db/local-store.ts`, `db/supabase-store.ts`), demo session signing (`demo/session.ts`), and security helpers (`security/*`).
- `supabase/` — Ordered migrations (`0001_initial_schema.sql` through `0004_demo_sessions.sql`) and deterministic dataset seed (`seed.sql`).
- `n8n/workflows/` — Exported workflows (`01` through `07`).
- `scripts/` — CLI diagnostics and setup (`check-env.ts`, `seed.ts`, `create-admin.ts`).
- `tests/` — Vitest unit/integration tests (`tests/unit/`, `tests/integration/`) and Playwright desktop/mobile E2E tests (`tests/e2e/`).

---

## Quick Setup & Deployment Guides

1. **Cloud Database & Auth:** Follow [docs/SUPABASE_SETUP.md](./docs/SUPABASE_SETUP.md) (`0001..0004.sql`, `seed.sql`, Auth URLs, and `scripts/create-admin.ts`).
2. **Vercel Live Hosting:** Follow [docs/DEPLOYMENT_GUIDE.md](./docs/DEPLOYMENT_GUIDE.md) (Vercel env vars including `SUPABASE_SECRET_KEY` + `LOCAL_SANDBOX_MODE=false`, private GitHub deployment, and smoke tests).
3. **Optional Hosted n8n & Gmail:** Follow [docs/N8N_SETUP.md](./docs/N8N_SETUP.md).
4. **Reviewer Walkthrough & Case Study:** See [docs/DEMO_SCRIPT.md](./docs/DEMO_SCRIPT.md) and [docs/ASSESSMENT_SUBMISSION.md](./docs/ASSESSMENT_SUBMISSION.md).

---

## Local Verification Commands

```powershell
npm install
npm run check:env
npm run lint
npm run typecheck
npm test
npm run build
```

For end-to-end verification in a local sandbox harness:

```powershell
# Runs tests\e2e\campus-growth.spec.ts across Desktop Chrome and Pixel 7 mobile
npx playwright test --reporter=list
```

See [docs/TEST_REPORT.md](./docs/TEST_REPORT.md) and [docs/IMPLEMENTATION_STATUS.md](./docs/IMPLEMENTATION_STATUS.md) for current verification outputs and remaining manual cloud provisioning steps.
