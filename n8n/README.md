# Campus Growth Engine workflow exports

The seven JSON files in [workflows/](workflows/) are inactive n8n Cloud templates. Use the [Cloud setup and credential checklist](../docs/N8N_SETUP.md) to import them. Campus Growth Engine can run its assessment with n8n inactive and email delivery disabled.

| Export | Purpose |
| --- | --- |
| `01-registration-confirmation.json` | Claims registration confirmation events, builds referral links, and optionally creates a Gmail draft. Includes the Header Auth-protected webhook. |
| `02-email-outreach.json` | Claims approved outreach, renders the campaign template, and optionally creates a Gmail draft. |
| `03-partner-onboarding.json` | Prepares a welcome and campus kit draft for partner onboarding. |
| `04-workshop-reminders.json` | Enqueues timed workshop reminder jobs and optionally creates drafts. |
| `05-growth-report.json` | Reads aggregate campaign metrics and prepares an internal briefing draft when permitted. |
| `06-error-handler.json` | Records workflow and execution identifiers plus an error category, omitting raw provider error text. |
| `07-sheets-sync.json` | Manually syncs aggregate partner performance to Google Sheets. |

All Gmail operations create drafts when allowed. Test mode requires an explicit test inbox. When a draft outcome is uncertain, the outbox failure branch retains the existing manual-review behavior.
