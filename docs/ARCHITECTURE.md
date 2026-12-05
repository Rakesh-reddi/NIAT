# System Architecture — Campus Growth Engine

## Architectural Principles

1. **PostgreSQL as Single Source of Truth:** All campaigns, colleges, students, partners, registrations, tracking links, expenses, experiments, and automation outbox events live in Supabase PostgreSQL. Google Sheets is strictly an optional reporting sink.
2. **Synchronous Core, Asynchronous Delivery:** Public student registration (`POST /api/public/register`) completes inside one atomic PostgreSQL transaction (`register_student_for_campaign`), simultaneously recording the registration, issuing a personal referral code, and writing a `registration_confirmation` row into `automation_outbox`. External email drafting via n8n happens asynchronously so n8n/Gmail outages never drop a registration.
3. **Server-Side RBAC & RLS Defense-in-Depth:** Every protected API handler calls `requireActor(...)`, every dashboard layout verifies the server session (`getAuthenticatedActor()`), `proxy.ts` gates routes at the edge/request layer, and PostgreSQL RLS policies isolate tables by role (`admin`, `growth_manager`, `campus_ambassador`).
4. **Aggregate-Only AI Privacy Boundary:** `features/ai-analyst/analyzer.ts` serializes only aggregate campaign metrics (`buildAggregateOnlyPayload`) — never student names, emails, phones, or roll numbers.
5. **Dual-Backend Clean Repository:** Core domain logic (`features/*`, `lib/security/*`) operates against a unified `DataStore` interface (`SupabaseStore` for Supabase PostgreSQL, and `LocalSandboxStore` only when `LOCAL_SANDBOX_MODE=true` for offline evaluation and automated E2E verification).
