# Test & Verification Report

All checks listed below were executed against the repaired codebase in `C:\Users\Rakesh\.gemini\antigravity\scratch\campus-growth-engine` after final source edits.

---

## 1. Automated Verification Results

| Check | Command | Outcome | Notes |
| --- | --- | --- | --- |
| **ESLint** | `npm run lint` | **Passed** (`0` errors, `0` warnings) | Strict Next.js Core Web Vitals + TypeScript rules |
| **TypeScript** | `npm run typecheck` (`tsc --noEmit`) | **Passed** (`0` errors) | Strict mode across `app/`, `components/`, `features/`, `lib/`, `tests/` |
| **Vitest Unit & Integration** | `npm test` (`vitest run`) | **Passed** (`2` files, `15/15` tests passed) | `tests/unit/domain-and-security.test.ts` (9 tests) + `tests/integration/api-and-store.test.ts` (6 tests) |
| **Production Build** | `npm run build` (`next build`) | **Passed** (`0` errors) | Next.js 16.5.0 Turbopack built all static, dynamic, API, and proxy routes |
| **Playwright E2E** | `npx playwright test --timeout=30000 --reporter=list` | **Passed** (`4/4` tests in `14.3s`) | `chromium-desktop` (2/2) + `chromium-mobile` Pixel 7 (2/2) |

---

## 2. Coverage Breakdown

### Unit Tests (`tests/unit/domain-and-security.test.ts` — 9 tests)
- Exact seeded analytics calculations (`347` registrations: `207` campus, `108` referral, `32` email; `₹1,100` expenditure; `₹3.17` blended CPR).
- Growth Planner projection accuracy (`calculateGrowthProjection`, conservative / baseline / optimistic scenario bounds).
- Strict validation blocking non-final-year applicants (`graduation_year` / `academic_year`), blank names, and missing privacy consent.
- Roll-number CSV parser & permission/eligibility matching (`eligibleForApproval`, `duplicate`, `withoutPermission`, `ineligible`, `unmatched`).
- Environment validation (`SUPABASE_SECRET_KEY`, legacy `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EMAIL_DELIVERY_MODE` default `disabled`, `VERCEL=1` rejecting `LOCAL_SANDBOX_MODE=true`, `resolvePublicAppUrl` HTTPS resolution).
- Constant-time `x-cge-internal-secret` signature verification (`verifyInternalAutomationRequest`).
- CSV formula injection neutralization (`=`, `+`, `-`, `@` prefix escaping) and XSS HTML template escaping.
- AI Growth Analyst PII stripping (`@example.com`, roll numbers omitted from payload) and deterministic rule-based budget constraints.

### Integration Tests (`tests/integration/api-and-store.test.ts` — 6 tests)
- Student registration via `POST /api/public/register` with `CAMP-7KD29` attribution while n8n is unreachable (`n8nNotified: false`, outbox queued cleanly), peer `REF-*` referral attribution across session cookies, and fallback to `direct` on invalid tracking code.
- Closed/paused campaign blocking, duplicate email blocking (`409`), concurrent duplicate rejection, and self-referral prevention.
- Automation outbox lease claiming, uncertain failure isolation (`needs_review`), retry refusal until reconciled, and manual resolution.
- Unauthorized API blocking (`401`) and Campus Ambassador RBAC isolation (`403` on `/api/admin/students`, zero student PII in `/api/ambassador/summary`).
- Explicit negative expense ledger reversals vs. rejecting direct negative expense inserts.
- Concurrent `/demo` reviewer session isolation (`347 -> 348 -> 349` inside `sessionA` while `sessionB` and baseline stay `347`), `claimOutboxEvents` excluding `demo_session_id` events, simulated outreach outbox creation, and `resetDemoSession` restoring `347`.

### End-to-End Browser Tests (`tests/e2e/campus-growth.spec.ts` — 4 runs across Desktop & Mobile)
- Public workshop registration (`/workshops/ai-project-60?code=CAMP-7KD29`), personal `REF-*` creation, encoded `wa.me` share URL, peer signup referral credit, duplicate registration blocking banner, Admin quick sign-in in sandbox test harness, `/dashboard`, and `/outreach` CSV matcher.
- Public homepage (`/`) -> **Explore Live Demo** (`/demo`, baseline `347`) -> **Test Registration** -> isolated counter update (`348`) -> **Test Referral Signup** -> isolated counter update (`349`) -> **Outreach CSV** validation & **Simulate Approved Outbox** -> unauthenticated `/dashboard` redirect to `/login`.

---

## 3. Environment Scope Note

- Playwright E2E and API integration tests executed against the local production Next.js server (`127.0.0.1:3100`) and in-memory / local store harness (`LOCAL_SANDBOX_MODE=true` locally in test runner only) because live Supabase and Vercel credentials are not yet configured in `.env.local` on this machine.
- Live Cloud Supabase PostgreSQL RPC execution, RLS policies, and Vercel HTTPS routing must be verified once Supabase project credentials and Vercel environment variables are supplied using [docs/SUPABASE_SETUP.md](./SUPABASE_SETUP.md) and [docs/DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md).
