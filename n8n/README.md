# n8n Workflows — Campus Growth Engine

This folder contains the 7 workflow JSON templates (`CGE-01` through `CGE-07`) designed to pair with Campus Growth Engine's transactional `automation_outbox` endpoints.

The assessment deployment keeps these workflows inactive and email delivery disabled. Use a separate environment for workflow testing. See the [optional n8n setup guide](../docs/N8N_SETUP.md).

> **Security Notice:** No API keys, OAuth tokens, or secrets are stored inside these JSON files. Always configure credentials directly inside n8n Credentials and n8n Environment Variables.

## Included Workflows
1. `01-registration-confirmation.json` (**CGE-01**): Polls or receives webhooks, claims `registration_confirmation` events, prepares confirmation email + referral link + WhatsApp share link, creates a Gmail Draft, and calls `/api/internal/automation/complete` (or `/fail` with `needsReview: true`).
2. `02-email-outreach.json` (**CGE-02**): Claims approved `email_outreach` events, renders `{{variables}}`, and records the Gmail draft ID. In test-inbox mode, a configured `EMAIL_TEST_RECIPIENT` becomes the draft recipient.
3. `03-partner-onboarding.json` (**CGE-03**): Claims `partner_onboarding` events when partners move to `approved` and prepares welcome & kit drafts.
4. `04-workshop-reminders.json` (**CGE-04**): Scheduled trigger calling `/api/internal/automation/reminders` to enqueue 24h & 1h reminders for confirmed workshop dates without duplicates.
5. `05-growth-report.json` (**CGE-05**): Daily briefing calling `/api/internal/automation/report` (aggregate-only stats, zero student PII) and creating a draft internal report.
6. `06-error-handler.json` (**CGE-06**): Captures workflow exceptions and sanitizes error logs.
7. `07-sheets-sync.json` (**CGE-07**): Optional aggregate partner leaderboard sync to Google Sheets (zero student PII).

## Required n8n Environment Variables
Set these in your n8n Cloud or Docker environment:
- `CGE_APP_URL`: Public URL of your deployed Next.js app (e.g. `https://your-app.vercel.app`, or an ngrok/tunnel URL during local dev).
- `CGE_INTERNAL_SECRET`: Must match `N8N_INTERNAL_SECRET` in `.env.local` (16+ random characters).
- `CGE_GOOGLE_SHEET_ID`: Optional (only needed for `CGE-07`).
- `CGE_REPORT_RECIPIENT`: Optional internal recipient email for `CGE-05`.

## Step-by-Step Beginner Setup
1. Open your n8n workspace -> **Workflows** -> **Add Workflow** -> **Import from File** and select each JSON file in `n8n/workflows/`.
2. In n8n **Credentials**, add a **Gmail OAuth2 API** credential and attach it to the Gmail nodes in `CGE-01`..`CGE-05`.
3. For `CGE-07`, optionally attach a **Google Sheets OAuth2 API** credential.
4. Copy the Production Webhook URL from `CGE-01`'s `Optional Instant Webhook` node and paste it into `N8N_WEBHOOK_URL` in `.env.local` (if using webhook trigger).
5. Test with **Execute Workflow** manually first. Verify events move from `pending` -> `completed` in **Automation Center** (`/automation`).
6. Keep `EMAIL_DELIVERY_MODE=disabled` and the workflows inactive on the assessment deployment.

## Reliability & `needs_review` Behavior
Gmail does not offer universal exactly-once delivery. If a Gmail node fails or times out after potentially sending/drafting, the error branch calls `/api/internal/automation/fail` with `needsReview: true`, pausing automatic retries so a human can inspect Gmail Drafts before reconciling in the Automation Center UI.

## Troubleshooting
- **401 Unauthorized on claim**: Confirm `CGE_INTERNAL_SECRET` matches `N8N_INTERNAL_SECRET` character-for-character.
- **Connection refused to `localhost:3000`**: n8n Cloud cannot reach `localhost`; deploy to Vercel or expose `localhost:3000` via a secure HTTPS tunnel during local tests.
- **External status unverified**: Until you import these JSON files into a live n8n instance with Gmail OAuth2 credentials, Automation Center accurately reports n8n as **Not Connected**.
