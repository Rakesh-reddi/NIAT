# Security Posture — Campus Growth Engine

## Implemented Controls

1. **Server-Side Authentication & Role-Based Access Control (RBAC)**
   - Every `/api/admin/*` and `/api/ambassador/*` route calls `requireActor(...)`.
   - `proxy.ts` and `(dashboard)/layout.tsx` gate UI pages server-side.
   - Users cannot self-assign roles; `profiles.role` is writable only by `admin` / `service_role`.
2. **Campus Ambassador Data Isolation**
   - Ambassadors cannot view `/students`, `/outreach`, `/colleges`, `/analytics`, `/automation`, or other partners' data.
   - `/api/ambassador/summary` scopes queries strictly to `actor.partnerId` and returns only aggregate counts + own tracking link.
3. **Row Level Security (RLS)**
   - Enabled across all 20 tables in `supabase/migrations/0002_rls_and_functions.sql`.
4. **Secret Hygiene**
   - `SUPABASE_SERVICE_ROLE_KEY`, `N8N_INTERNAL_SECRET`, and `GEMINI_API_KEY` are never exposed to client bundles.
   - Internal automation routes verify `x-cge-internal-secret` via SHA-256 `crypto.timingSafeEqual` (`lib/security/crypto.ts`).
5. **Input Validation, Rate Limiting & Injection Defenses**
   - Public registration (`POST /api/public/register`) uses Zod strict validation, sliding-window rate limiting, and atomic PostgreSQL execution.
   - CSV exports neutralize spreadsheet formula injection (`=`, `+`, `-`, `@`, `\t`, `\r` prefixed with `'`).
   - CSV uploads enforce 1 MB size and 2,000-row caps.
   - Email HTML previews escape HTML entities prior to safe `{{variable}}` token substitution.
   - Security response headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `CSP`) configured in `next.config.ts`.
