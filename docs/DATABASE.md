# Database Architecture — Campus Growth Engine

Migrations live in `supabase/migrations/`:
- `0001_initial_schema.sql` — 20 relational tables, constraints, and indexes
- `0002_rls_and_functions.sql` — RLS policies and atomic PL/pgSQL functions
- `0003_views.sql` — Reporting SQL views (`v_campaign_metrics`, `v_partner_performance`)

## Key Integrity Constraints

| Constraint | Purpose |
| :--- | :--- |
| `students.normalized_email UNIQUE` | Single master student record across campaigns |
| `idx_students_college_roll_unique` | Unique `(college_id, UPPER(TRIM(roll_number)))` when roll exists |
| `uq_registrations_campaign_student` | Prevents duplicate registration for same student & campaign |
| `uq_registrations_campaign_email` | Prevents concurrent race duplicates even before student lookup |
| `chk_no_self_referral` | Database-level `referred_by_student_id <> student_id` |
| `uq_outreach_campaign_student` | Prevents duplicate outreach queue entries per campaign |
| `automation_outbox.idempotency_key UNIQUE` | Prevents duplicate outbox event insertion |
| `chk_expense_amount_direction` | Positive expenses only; negative entries allowed only as `reversal` referencing `reverses_expense_id` |

## Atomic Functions

1. `public.register_student_for_campaign(...)` — Resolves active campaign, upserts master student record, checks duplicate registration, validates campaign-scoped tracking link, blocks self-referrals, creates registration + personal referral tracking link + analytics event + outbox confirmation event inside a single atomic transaction.
2. `public.claim_automation_outbox_events(...)` — Uses `FOR UPDATE SKIP LOCKED` with lease expiration (`lease_until`) and unique `claim_token` so concurrent n8n workers never double-claim an event.

## Monetary Representation
All budgets, allocations, and expenses are stored as **integer paise** (`INR * 100`, e.g., `₹2,000 = 200000`) to eliminate floating-point rounding drift.
