# n8n Cloud setup

Campus Growth Engine registers students and records referrals directly in Supabase. The optional n8n workflows process the outbox and prepare Gmail drafts. The exports are inactive, and the deployed assessment uses `EMAIL_DELIVERY_MODE=disabled`.

## 1. Configure the Cloud workspace

Use the existing [n8n Cloud workspace](https://code-rakesh.app.n8n.cloud/) and [Vercel application](https://campus-growth-engine-rust.vercel.app/).

1. In **Variables**, confirm `CGE_APP_URL` is `https://campus-growth-engine-rust.vercel.app`. Use a global variable or place the variable in the same project as the workflows.
2. Keep `CGE_REPORT_RECIPIENT` as the intended internal growth-report mailbox. This is used in `draft` mode.
3. If you later enable `test_inbox` for **CGE-05**, also add `CGE_TEST_RECIPIENT` with the same approved mailbox as Vercel's `EMAIL_TEST_RECIPIENT`. The report requires both settings. The other four draft workflows get the approved inbox from each Vercel claim response.
4. If you intend to use **CGE-07**, set `CGE_GOOGLE_SHEET_ID` to the spreadsheet ID and create a `PartnerPerformance` tab. Use these header names: `partnerName`, `collegeName`, `status`, `target`, `registrations`, `targetAchievementPct`. Enable edit access for the connected Google account.

In **Credentials**, confirm **Campus Growth Engine API** is a **Header Auth** credential. The header name is `x-cge-internal-secret`. Set the value inside the credential to the same secret as Vercel's server-only `N8N_INTERNAL_SECRET`. If the credential exposes an allowed-domains setting, restrict outgoing requests to `campus-growth-engine-rust.vercel.app`. Store secrets in credentials or server-only environment settings.

## 2. Import and bind credentials

In each workflow editor, import its updated JSON from [`n8n/workflows`](../n8n/workflows). If import creates another copy, rename the previous copy so it is easy to distinguish and leave it unpublished. Keep the updated workflows unpublished while wiring their credentials.

| Workflow | Select manually after import |
| --- | --- |
| **CGE-01 Registration Confirmation** | **Campus Growth Engine API** on Claim Registration Events, Report Completion, Flag Needs Review, and Optional Instant Webhook. Select a **Gmail OAuth2** credential on Create Gmail Draft. |
| **CGE-02 Authorized Email Outreach** | **Campus Growth Engine API** on Claim Approved Outreach, Mark Drafted, and Report Needs Review. Select **Gmail OAuth2** on Create Gmail Outreach Draft. |
| **CGE-03 Campus Partner Onboarding** | **Campus Growth Engine API** on Claim Partner Onboarding, Mark Complete, and Mark Needs Review. Select **Gmail OAuth2** on Draft Partner Onboarding Email. |
| **CGE-04 Workshop Reminders** | **Campus Growth Engine API** on Enqueue 24h & 1h Reminders, Claim Reminder Events, Complete Reminder, and Flag Reminder Error. Select **Gmail OAuth2** on Create Reminder Draft. |
| **CGE-05 Daily Growth Report** | **Campus Growth Engine API** on Fetch Aggregate Report. Select **Gmail OAuth2** on Draft Internal Briefing. Read Application Delivery Mode uses the public health route and has no credential. |
| **CGE-06 Error Handler** | No credential. In **Settings → Error Workflow** on **CGE-01** and **CGE-02**, select this imported instance by name. The workspace assigns its own workflow ID. |
| **CGE-07 Optional Google Sheets Sync** | **Campus Growth Engine API** on Fetch Aggregate Metrics. Select **Google Sheets OAuth2** on Sync Partner Performance Sheet. |

Internal HTTP nodes are preset to **Generic Credential Type → Header Auth**. CGE-01's inbound **Optional Instant Webhook** is preset to **Header Auth**. The exports reference the credential name and leave its workspace ID unset, so confirm each selection in your editor. Gmail nodes use **Draft → Create**. Connect Gmail or Google Sheets only if you plan to use those nodes later.

## 3. Vercel settings and delivery behavior

| Setting | Assessment value |
| --- | --- |
| `N8N_INTERNAL_SECRET` | Existing server-only value shared with the Header Auth credential |
| `EMAIL_DELIVERY_MODE` | `disabled` |
| `EMAIL_TEST_RECIPIENT` | Approved mailbox, used only when test-inbox draft routing is intentionally enabled |
| `N8N_WEBHOOK_URL` | Leave unset for scheduled polling or while the workflows are inactive |

CGE-01 through CGE-04 use the delivery mode returned with the claimed event. CGE-05 reads the mode from the application's public `GET /api/health`. All five draft paths skip Gmail in `disabled` mode or when the relevant recipient is missing or invalid. In `test_inbox`, the only allowed recipient is the configured test inbox. In `draft` mode, the intended recipient is used. The outbox workflows acknowledge skipped jobs as completed, with the existing delivery-disabled marker. CGE-06 and CGE-07 have no email action. Supabase excludes isolated reviewer jobs from the live outbox claim RPC.

The optional inbound webhook on **CGE-01** remains `POST` at `cge-registration-confirmation`. Vercel sends the header already supported by the app. If webhook use is approved later, copy the production URL from the published node into `N8N_WEBHOOK_URL`. This adds executions beyond the schedule. CGE-01's export disables saved execution payloads because an incoming request includes an authentication header.

## 4. Trial execution budget

| Workflow | Schedule | Runs per day |
| --- | --- | ---: |
| CGE-01 | Every 30 minutes | 48 |
| CGE-02 | Every hour | 24 |
| CGE-03 | Every hour | 24 |
| CGE-04 | Every 30 minutes | 48 |
| CGE-05 | Daily | 1 |
| CGE-06 | Error-triggered | No scheduled runs |
| CGE-07 | Manual | No scheduled runs |
| **Total** | | **145** |

Continuous scheduling costs approximately **290 runs over two days** or **435 over three days**, leaving about **565** of the 1,000 trial executions at the three-day mark before any existing usage or extra runs. Manual runs, webhook calls, and error-handler runs also consume capacity. Check the workspace's remaining allowance and keep duplicate imports unpublished. This budget is for the assessment period. The same schedules running for the entire trial can exceed the allowance. [n8n Cloud trial limits](https://n8n.io/pricing/)

## 5. Verify the setup without running production workflows

Check that each credential selection is saved and all seven workflows remain unpublished. If you need an authenticated connection check, use a temporary manual HTTP Request with **Campus Growth Engine API** on the read-only `GET /api/internal/automation/report`. A successful response contains aggregate metrics. The same endpoint returns HTTP 401 without authentication when the app has its internal secret configured. Leave claim, reminder, completion, Gmail, and Sheets nodes unexecuted while verifying credentials. Validate the webhook in the editor by confirming **Header Auth**, the credential selection, and the expected path.

The repository tests exercise recipient routing, guard branches, schedules, unchanged claim bodies, and workflow references without contacting providers. See [n8n Header Auth](https://docs.n8n.io/integrations/builtin/credentials/httprequest/) and [Webhook authentication](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/).
