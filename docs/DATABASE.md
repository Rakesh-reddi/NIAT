# Database Architecture — Campus Growth Engine

Migrations live in `supabase/migrations/`:
- `0001_initial_schema.sql` — 20 relational tables, constraints, and indexes
- `0002_rls_and_functions.sql` — RLS policies and atomic PL/pgSQL functions
- `0003_views.sql` — Reporting SQL views (`v_campaign_metrics`, `v_partner_performance`)
- `0004_demo_sessions.sql` — Reviewer sessions, scoped uniqueness indexes, and an outbox claim function that excludes reviewer records
- `0005_cloud_access.sql` — Explicit grants, caller-scoped reporting views, and server-only registration and outbox functions

## Key Integrity Constraints

| Constraint | Purpose |
| :--- | :--- |
| `uq_students_baseline_email` and `uq_students_demo_session_email` | Separate student uniqueness for the shared baseline and for each reviewer session |
| `idx_students_college_roll_unique` | Unique `(college_id, UPPER(TRIM(roll_number)))` when roll exists |
| `uq_registrations_campaign_student` | Prevents duplicate registration for same student & campaign |
| `uq_reg_campaign_email_baseline` and `uq_reg_campaign_email_demo` | Enforces registration email uniqueness per campaign and scope |
| `chk_no_self_referral` | Database-level `referred_by_student_id <> student_id` |
| `uq_outreach_campaign_student` | Prevents duplicate outreach queue entries per campaign |
| `automation_outbox.idempotency_key UNIQUE` | Prevents duplicate outbox event insertion |
| `chk_expense_amount_direction` | Positive expenses only; negative entries allowed only as `reversal` referencing `reverses_expense_id` |

## Atomic Functions

1. `public.register_student_for_campaign(...)` — Resolves active campaign, upserts master student record, checks duplicate registration, validates campaign-scoped tracking link, blocks self-referrals, creates registration + personal referral tracking link + analytics event + outbox confirmation event inside a single atomic transaction.
2. `public.claim_automation_outbox_events(...)` — Uses `FOR UPDATE SKIP LOCKED`, a lease expiration, and a claim token to coordinate workers. Reviewer-scoped rows are excluded.

## Monetary Representation
All budgets, allocations, and expenses are stored as **integer paise** (`INR * 100`, e.g., `₹2,000 = 200000`) to eliminate floating-point rounding drift.
