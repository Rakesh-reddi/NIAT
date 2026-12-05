# n8n Automation Setup Guide (Cloud / Hosted)

This guide explains how **Campus Growth Engine** integrates with **n8n Cloud** (or a hosted HTTPS n8n instance) using the transactional outbox pattern.

---

## 1. Architecture Summary

```text
Student / Reviewer Action
  -> Next.js App Router API (/api/public/register or /api/admin/outreach/approve)
    -> Supabase PostgreSQL (record + automation_outbox row in same transaction)
      -> Optional non-blocking n8n Webhook ping (skipped for isolated /demo sessions)
        -> Hosted n8n Workflow polls /api/internal/automation/claim
          -> Checks EMAIL_DELIVERY_MODE & skipEmail guard
            -> Creates Gmail Draft / Sends to Test Inbox (only if explicitly enabled)
              -> Calls /api/internal/automation/complete or /api/internal/automation/fail
```

**Reliability guarantees:**
- If n8n is turned off or unconfigured (`N8N_WEBHOOK_URL` unset), student registration still succeeds in PostgreSQL and outbox items stay safely queued as `pending`.
- Anonymous `/demo` test registrations set `demo_session_id` in PostgreSQL. `claim_automation_outbox_events` (`0004_demo_sessions.sql`) excludes `demo_session_id IS NOT NULL` rows so reviewer tests **never** dispatch real emails or pollute production queues.

---

## 2. Included Workflow Exports (`n8n/workflows/`)

All 7 workflow JSON files live in `n8n/workflows/`:

1. `01-registration-confirmation.json` — Registration confirmation flow (includes `skipEmail` IF guard when `EMAIL_DELIVERY_MODE=disabled`).
2. `02-email-outreach.json` — Approved roll-number outreach batch flow (includes `skipEmail` IF guard when `EMAIL_DELIVERY_MODE=disabled`).
3. `03-partner-onboarding.json` — Partner onboarding notification flow.
4. `04-workshop-reminders.json` — Scheduled T-24h / T-1h workshop reminder generator & dispatcher.
5. `05-growth-report.json` — Scheduled aggregate campaign performance digest.
6. `06-error-handler.json` — Failure capture & alerting handler (`needs_review` safety routing + `skipEmail` guard).
7. `07-sheets-sync.json` — Optional Google Sheets summary reporting sync (secondary reporting only; PostgreSQL stays source of truth).

---

## 3. Configure Hosted n8n Environment Variables

In your **n8n Cloud Workspace -> Settings -> Variables / Environments**, configure:

- `CGE_APP_URL` = `https://your-project.vercel.app` (no trailing slash; **never** `localhost` in cloud automation)
- `CGE_INTERNAL_SECRET` = exact 32+ character string matching `N8N_INTERNAL_SECRET` in Vercel

---

## 4. Configure Next.js / Vercel Environment Variables

- `N8N_INTERNAL_SECRET` = same secret set in `CGE_INTERNAL_SECRET`
- `N8N_WEBHOOK_URL` = Production Webhook URL from `01-registration-confirmation.json`
- `EMAIL_DELIVERY_MODE` =
  - `disabled` *(default for assessment)* — claim/outbox returns `emailDeliveryMode: "disabled"`, workflows mark simulated/completed safely without Gmail drafts or sends.
  - `draft` — Gmail node creates **Drafts** only for manual operator inspection (`01` / `02`).
  - `test_inbox` — Sends only to `EMAIL_TEST_RECIPIENT`.

---

## 5. Internal Endpoints Secured by Constant-Time Secret Verification

Every internal automation route validates the `x-cge-internal-secret` header using `crypto.timingSafeEqual` via `verifyInternalAutomationRequest()` in `lib/automation/auth.ts`:

- `POST /api/internal/automation/claim` — Leases pending non-demo outbox rows (`lease_seconds`, `limit`, `eventType`) and returns `{ emailDeliveryMode, skipEmail, appUrl, events }`.
- `POST /api/internal/automation/complete` — Marks leased event `completed` with `providerReference`.
- `POST /api/internal/automation/fail` — Marks retryable failure with exponential backoff, or `needs_review` on uncertain provider timeouts to prevent duplicate email sends.
- `POST /api/internal/automation/reminders` — Enqueues idempotent T-24h / T-1h reminder jobs.
- `POST /api/internal/automation/report` — Returns sanitized aggregate metrics for `05-growth-report.json` and `07-sheets-sync.json` with zero student PII.
