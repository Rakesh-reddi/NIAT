# Campus Growth Engine

Campus Growth Engine is a campaign operations prototype for recruiting final-year engineering students to an online workshop. It brings campus partner management, consent-aware outreach, registration, referral attribution, and cost reporting into one application.

**[Open the live application](https://campus-growth-engine-rust.vercel.app/)** · **[Try the reviewer demo](https://campus-growth-engine-rust.vercel.app/demo)** · [3–5 minute walkthrough](docs/DEMO_SCRIPT.md) · [Assessment case study](docs/ASSESSMENT_SUBMISSION.md)

The reviewer demo requires no login. Campus Growth Engine is an independent assessment prototype. The seeded colleges, students, registrations, and campaign figures are fictional.

## Problem and solution

The assessment campaign aims to attract **500 unique final-year B.Tech or B.E. students in seven days** across Telangana and Andhra Pradesh, with a **₹2,000 budget** and a target cost per registration of **₹4 or less**. Spreadsheet handoffs make it difficult to attribute signups, catch duplicates, respect outreach preferences, and connect campaign spend to results.

Campus Growth Engine gives reviewers a complete signup and referral loop and staff a protected workspace for managing it. PostgreSQL records registration, referral attribution, and the related outbox event in one transaction. The dashboard connects channel and partner performance to registrations and spend. The fictional Day 5 snapshot contains **347 registrations**, **₹1,100 spent**, and a **₹3.17 blended cost per registration**. Growth Planner projections are hypothetical and displayed separately from that snapshot.

## Implemented features

| Area | Capabilities |
| --- | --- |
| Public acquisition | Campaign landing and workshop registration pages, final-year eligibility and privacy validation, duplicate and self-referral checks, campus and peer attribution, personal referral links, private referral status, and WhatsApp sharing links |
| Reviewer workspace | 13 interactive modules for overview, partners, referrals, CSV outreach, planner, student CRM, colleges, campaigns, assets, experiments, automation, analytics, and the growth analyst. Each reviewer has an isolated session for signups, outbox simulations, and saved planner assumptions. |
| Staff access and campaign operations | Supabase Auth sessions, admin/growth-manager/ambassador roles, dashboard, campaign drafts and lifecycle, colleges, campus partner assignments, tracking links, and an ambassador portal with scoped aggregate metrics |
| Student and registration CRM | Student and registration lists, search and filters, student import and export, notes, permission and do-not-contact controls, and registration and attendance management |
| Outreach and automation | Roll-number CSV matching, permission checks, approval and rejection, message templates and marketing assets, transactional outbox, execution logs, retry and manual reconciliation controls, and integration health checks |
| Planning, analytics and finance | Growth scenarios, channel and college performance, referral and conversion reporting, experiments with variants, budgets, expense reversals, and analytics export |
| Growth analyst | Deterministic recommendations from aggregate metrics, with optional Gemini analysis when configured |

## Reviewer demo

Use fictional names and `@example.com` addresses. Begin in a fresh browser or private window.

1. Open [the demo](https://campus-growth-engine-rust.vercel.app/demo). Verify **Baseline 347 Protected · Session +0**.
2. Click **Test Registration**, then **Fill Test Student** on the workshop page. Acknowledge the privacy notice and submit. The confirmation shows **campus** attribution. Click **View Live Update in /demo** and verify **348** registrations and **Session +1**.
3. Click **Test Referral Signup** and submit a different fictional student using the generated referral link. Verify **student_referral** attribution. Return to the demo and confirm **349** registrations and **Session +2**.
4. Open **Referrals** and **Analytics** to inspect the referral credit and channel results. Refresh the original session and verify it still shows **349**.
5. Open `/demo` in an independent browser profile or a separate browser. It should show **347** and **Session +0**. The shared baseline is protected.

For a short presentation, use the [timed demo script](docs/DEMO_SCRIPT.md).

## Screenshots

| Public landing page | Reviewer dashboard | Workshop registration |
| --- | --- | --- |
| [![Campus Growth Engine landing page](docs/screenshots/home.jpg)](docs/screenshots/home.jpg) | [![Reviewer dashboard showing the protected 347-registration baseline](docs/screenshots/reviewer-demo.jpg)](docs/screenshots/reviewer-demo.jpg) | [![Workshop registration landing page](docs/screenshots/workshop.jpg)](docs/screenshots/workshop.jpg) |

## Technology and architecture

**Application:** Next.js 16 App Router, React, TypeScript, Tailwind CSS, Radix UI, Recharts, React Hook Form, and Zod. **Data and hosting:** Supabase PostgreSQL, Supabase Auth with SSR sessions, row-level security, and Vercel. **Verification:** Vitest, Playwright, ESLint, and TypeScript.

```mermaid
flowchart LR
    Reviewer["Anonymous reviewer"] --> Public["Landing, workshop and demo"]
    Staff["Staff or campus ambassador"] --> Protected["Protected staff workspace"]
    Public --> App["Next.js route handlers on Vercel"]
    Protected --> App
    Protected --> Auth["Supabase Auth and role profiles"]
    App --> DB["Supabase PostgreSQL and RLS"]
    DB --> Session["Protected baseline and session-scoped records"]
    DB --> Outbox["Transactional automation outbox"]
    Outbox -.-> Worker["Optional n8n registration worker"]
    Worker -.-> Gmail["Gmail draft and test confirmation workflows"]
```

The server validates eligibility, permissions, and session scope. The database stores the shared seed and each reviewer's changes separately. The Supabase server key is used by server-side code. See [system architecture](docs/ARCHITECTURE.md) and [database notes](docs/DATABASE.md).

## Run locally

Use Node.js 22 and npm. For cloud-backed development, use a dedicated Supabase project and apply migrations `0001` through `0005` and `supabase/seed.sql` in order. The [Supabase setup guide](docs/SUPABASE_SETUP.md) also covers creating a staff account and configuring Auth URLs.

```sh
npm ci
cp .env.example .env.local
# Fill the required values in .env.local before starting cloud-backed mode.
npm run check:env
npm run dev
```

Open `http://localhost:3000`. For offline development, set `LOCAL_SANDBOX_MODE=true` and leave the Supabase keys unset. Hosted Vercel runs with sandbox mode disabled.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Project URL and public client key. The legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` is also accepted. |
| `SUPABASE_SECRET_KEY` | Server-only Supabase key. `SUPABASE_SERVICE_ROLE_KEY` is the legacy alternative. |
| `NEXT_PUBLIC_APP_URL` | Use `http://localhost:3000` locally and the deployed HTTPS URL on Vercel for generated links. |
| `LOCAL_SANDBOX_MODE` | `false` for Supabase and production. `true` for offline use with the cloud keys unset. |
| `DEMO_MODE` and `PUBLIC_DEMO_ENABLED` | Both are `true` for the hosted assessment. |
| `EMAIL_DELIVERY_MODE` | `disabled` in the deployed assessment. |
| `N8N_INTERNAL_SECRET`, `N8N_WEBHOOK_URL`, `EMAIL_TEST_RECIPIENT`, `GEMINI_API_KEY` | Optional integration configuration. Leave blank for the assessment setup. |

Keep `.env.local` and staff provisioning credentials out of Git. Use server-only environment variables in Vercel for privileged keys. See the [deployment guide](docs/DEPLOYMENT_GUIDE.md) and [optional n8n setup](docs/N8N_SETUP.md).

## Verification and deployment status

The assessed application release, [`7487425`](https://github.com/Rakesh-reddi/NIAT/commit/74874253a46228ca692b90d003aa863e7bc0de8e), was deployed from the public `main` branch. Lint, TypeScript, and the production build passed. **16 unit and integration tests** and **4 local Playwright tests** passed. On the **12-case live run, 9 passed and 3 failed initially**. The desktop layout and planner cases passed on isolated reruns. The combined staff run still records two navigation timeouts, although both routes rendered in targeted browser retries.

The demo readiness assessment was **91/100**, with intermittent production asset and staff-navigation timeouts remaining. See the [test report](docs/TEST_REPORT.md) for the original results, production rechecks, performance samples, and unverified areas.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

**Optional integrations.** Email delivery is disabled for normal assessment use. An administrator can enable a test-inbox demonstration for a fresh fictional registration. CGE-01 is the only workflow that can send. The other email workflows create drafts when enabled. Automation Center shows the verified webhook receipt, job status, and Gmail message ID after Gmail accepts a demo confirmation. Registration, referrals, analytics, and the rules-based growth analyst work independently of n8n. [Setup and demo instructions](docs/N8N_SETUP.md).
