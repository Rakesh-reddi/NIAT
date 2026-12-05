# Supabase Cloud Setup Guide

This guide configures the **dedicated Cloud PostgreSQL database and Supabase Auth** instance required by **Campus Growth Engine** in production (Vercel) or authenticated cloud development.

> [!IMPORTANT]
> Never enable `LOCAL_SANDBOX_MODE=true` in Vercel production (`lib/env.ts` explicitly rejects `LOCAL_SANDBOX_MODE=true` whenever `VERCEL=1` or `VERCEL_ENV` is present). Use a dedicated Supabase project with Row Level Security (RLS) enabled.

---

## 1. Create a Dedicated Supabase Project

1. Sign in at [supabase.com](https://supabase.com) and click **New Project**.
2. Name the project (e.g., `campus-growth-engine`), choose a nearby region (such as Mumbai `ap-south-1`), and generate a strong database password.
3. Wait for the PostgreSQL instance to become healthy.

---

## 2. Collect API Keys

Navigate to **Project Settings -> Data API / API** and copy:

- **Project URL** -> set as `NEXT_PUBLIC_SUPABASE_URL`
- **Publishable key** (`sb_publishable_...`, or legacy `anon` public key) -> set as `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- **Secret key** (`sb_secret_...`, or legacy `service_role` key) -> set as `SUPABASE_SECRET_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`)

> Both modern (`sb_publishable_...` / `sb_secret_...`) and legacy (`anon` / `service_role`) keys are resolved automatically via `getSupabasePublishableKey()` and `getSupabaseServerKey()` in `lib/env.ts`. Never expose `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY` in client components or commit them to Git.

---

## 3. Apply SQL Migrations in Order

Open the Supabase **SQL Editor** and run each migration file in strict numerical order:

1. `supabase/migrations/0001_initial_schema.sql` — Core CRM, campaign, college, partner, student, registration, outreach queue, outbox, budget/expense, experiment, and log tables plus constraints and indexes.
2. `supabase/migrations/0002_rls_and_functions.sql` — Helper functions (`public.is_staff()`, `public.is_admin()`), Row Level Security policies across all tables, atomic `public.register_student_for_campaign`, and `public.claim_automation_outbox_events`.
3. `supabase/migrations/0003_views.sql` — Safe analytics/reporting views.
4. `supabase/migrations/0004_demo_sessions.sql` — Isolated cloud demo sessions (`public.demo_sessions`), `demo_session_id` scoping columns and partial unique indexes on mutable tables so baseline seeded records (`347`) stay untouched while each anonymous reviewer tests registrations, referrals, outreach simulations, and planner edits in an isolated session (`24h` expiry). Also excludes `demo_session_id IS NOT NULL` rows from `public.claim_automation_outbox_events`.
5. `supabase/migrations/0005_cloud_access.sql` — Explicit Data API grants, caller-scoped reporting views, and server-only registration and outbox RPCs.

---

## 4. Seed the Simulated Assessment Dataset

For a new demo project, use the checked-in SQL to load the fictional dataset (`AI60-001`, 15 colleges, 20 campus partners, 450 students, 347 baseline registrations, ₹1,100 expenses, and 3 experiments).

### Option A — SQL Editor (Zero local CLI needed)
Run the contents of `supabase/seed.sql` directly inside the Supabase **SQL Editor**. It wraps all inserts in `BEGIN; ... COMMIT;` with `ON CONFLICT DO NOTHING;`.

### Option B — TypeScript Seed Script for a disposable environment
The script regenerates the SQL file and upserts existing fixture IDs. Use it in a separate test project. With the project URL and server key in `.env.local`, run:

```powershell
node --env-file=.env.local --import tsx scripts/seed.ts
```

To regenerate `supabase/seed.sql` from `lib/seed/demo-dataset.ts` without connecting to Supabase:

```powershell
npx tsx scripts/seed.ts --sql-only
```

---

## 5. Create Staff / Admin Users (Supabase Auth + `profiles`)

Public `/login` checks both Supabase Auth credentials **and** a matching active row in `public.profiles` (`role`: `admin`, `growth_manager`, or `campus_ambassador`).

Create an ignored `.env.admin.local` file containing `CGE_ADMIN_EMAIL` and `CGE_ADMIN_PASSWORD` (at least eight characters), then run the helper with both environment files:

```powershell
node --env-file=.env.local --env-file=.env.admin.local --import tsx scripts/create-admin.ts
```

Wait: Never commit real emails or passwords to Git or documentation. Alternatively, create a user in **Supabase Dashboard -> Authentication -> Users -> Add User** (check **Auto Confirm User**), then insert their profile row in SQL Editor:

```sql
INSERT INTO public.profiles (auth_user_id, full_name, email, role)
VALUES ('<auth-user-uuid>', 'Assessment Admin', '<admin-email>', 'admin')
ON CONFLICT (auth_user_id) DO NOTHING;
```

---

## 6. Configure Supabase Auth URLs

In **Authentication -> URL Configuration**:

- **Site URL:** `https://your-project.vercel.app` (replace with your actual deployed Vercel URL)
- **Redirect URLs:**
  - `https://your-project.vercel.app/**`
  - `http://localhost:3000/**` (for local development)

---

## 7. Verify Connection

- Run `npm run check:env` locally to inspect database, auth, and integration readiness.
- After deployment, open `https://your-project.vercel.app/api/health` to confirm `mode: "supabase"`, `databaseConfigured: true`, and `authenticationConfigured: true`.
- Sign in at `/login` and visit `/integrations`, then click **Verify Live Connections**.
