# n8n Cloud setup

Campus Growth Engine registers students and records referrals directly in Supabase. The optional n8n workflows process the outbox, prepare Gmail drafts, and support a single-inbox confirmation demo. The exports are inactive, and the deployed assessment uses `EMAIL_DELIVERY_MODE=disabled`.

## 1. Configure the Cloud workspace

Use the existing [n8n Cloud workspace](https://code-rakesh.app.n8n.cloud/) and [Vercel application](https://campus-growth-engine-rust.vercel.app/).

1. In **Variables**, confirm `CGE_APP_URL` is `https://campus-growth-engine-rust.vercel.app`. Use a global variable or place the variable in the same project as the workflows.
2. Keep `CGE_REPORT_RECIPIENT` as the intended internal growth-report mailbox. This is used in `draft` mode.
3. If you later enable `test_inbox` for **CGE-05**, also add `CGE_TEST_RECIPIENT` with the same approved mailbox as Vercel's `EMAIL_TEST_RECIPIENT`. The report requires both settings. CGE-02 through CGE-04 get the approved draft inbox from Vercel claim responses. CGE-01 gets its send recipient only after Vercel reserves the send.
4. If you intend to use **CGE-07**, set `CGE_GOOGLE_SHEET_ID` to the spreadsheet ID and create a `PartnerPerformance` tab. Use these header names: `partnerName`, `collegeName`, `status`, `target`, `registrations`, `targetAchievementPct`. Enable edit access for the connected Google account.

In **Credentials**, confirm **Campus Growth Engine API** is a **Header Auth** credential. The header name is `x-cge-internal-secret`. Set the value inside the credential to the same secret as Vercel's server-only `N8N_INTERNAL_SECRET`. If the credential exposes an allowed-domains setting, restrict outgoing requests to `campus-growth-engine-rust.vercel.app`. Store secrets in credentials or server-only environment settings.

## 2. Import and bind credentials

In each workflow editor, import its updated JSON from [`n8n/workflows`](../n8n/workflows). If import creates another copy, rename the previous copy so it is easy to distinguish and leave it unpublished. Keep the updated workflows unpublished while wiring their credentials.

| Workflow | Select manually after import |
| --- | --- |
| **CGE-01 Registration Confirmation** | **Campus Growth Engine API** on Claim Registration Events, Report Completion, Flag Needs Review, Reserve Test Confirmation, Record Gmail Message ID, Optional Instant Webhook, and Automation Center Probe. Select the existing **Gmail OAuth2** credential on Create Gmail Draft and Send Test Confirmation. |
| **CGE-02 Authorized Email Outreach** | **Campus Growth Engine API** on Claim Approved Outreach, Mark Drafted, and Report Needs Review. Select **Gmail OAuth2** on Create Gmail Outreach Draft. |
| **CGE-03 Campus Partner Onboarding** | **Campus Growth Engine API** on Claim Partner Onboarding, Mark Complete, and Mark Needs Review. Select **Gmail OAuth2** on Draft Partner Onboarding Email. |
| **CGE-04 Workshop Reminders** | **Campus Growth Engine API** on Enqueue 24h & 1h Reminders, Claim Reminder Events, Complete Reminder, and Flag Reminder Error. Select **Gmail OAuth2** on Create Reminder Draft. |
| **CGE-05 Daily Growth Report** | **Campus Growth Engine API** on Fetch Aggregate Report. Select **Gmail OAuth2** on Draft Internal Briefing. Read Application Delivery Mode uses the public health route and has no credential. |
| **CGE-06 Error Handler** | No credential. In **Settings → Error Workflow** on **CGE-01** through **CGE-05**, select this imported instance by name. The workspace assigns its own workflow ID. |
| **CGE-07 Optional Google Sheets Sync** | **Campus Growth Engine API** on Fetch Aggregate Metrics. Select **Google Sheets OAuth2** on Sync Partner Performance Sheet. |

Internal HTTP nodes are preset to **Generic Credential Type → Header Auth**. Both inbound CGE-01 webhooks use **Header Auth**. The exports reference the credential name and leave its workspace ID unset, so confirm each selection in your editor. Only CGE-01 has a **Message → Send** node. Every other Gmail operation uses **Draft → Create**. Connect Gmail or Google Sheets only if you plan to use those nodes later.

## 3. Vercel settings and delivery behavior

| Setting | Assessment value |
| --- | --- |
| `N8N_INTERNAL_SECRET` | Existing server-only value shared with the Header Auth credential |
| `EMAIL_DELIVERY_MODE` | `disabled` |
| `EMAIL_TEST_RECIPIENT` | Designated Gmail inbox for the demonstration and test-inbox draft routing |
| `N8N_WEBHOOK_URL` | Use the published CGE-01 production URL ending in `/webhook/cge-registration-confirmation` for immediate registration processing and the Automation Center probe |

CGE-01 sends only when an administrator explicitly opts in during a new fictional workshop registration and the production deployment is in `test_inbox` mode. The app accepts `@example.com` details for this demonstration, then queues a separate job without the student name or email address. The job expires after ten minutes, and only the configured inbox can receive the message. Existing registrations, regular demo submissions, and repeat submissions of the same fictional email for the same campaign cannot queue another send. In `draft` mode, CGE-01 retains its ordinary draft branch. CGE-02 through CGE-05 create drafts only when enabled. All Gmail paths skip Gmail in `disabled` mode.

CGE-01 retains the worker webhook and the 30-minute schedule. The isolated Automation Center probe uses the sibling path `/webhook/cge-registration-confirmation-probe`. Keep `N8N_WEBHOOK_URL` pointed at the worker webhook. Keep success, error, manual, and progress execution saving off on CGE-01 through CGE-06. Configure the published **CGE-06** as the Error Workflow for CGE-01 through CGE-05. Leave **CGE-07** unpublished unless you intend to run a Sheets sync.

On an existing workspace, edit CGE-01 in place using [its workflow export](../n8n/workflows/01-registration-confirmation.json) as a reference. Update **Prepare Email Content** and connect the non-skipped branch to **Route Authorized Test Send**. Connect its true output to **Reserve Test Confirmation → Send Test Confirmation → Record Gmail Message ID**. Its false output leads to the existing **Create Gmail Draft**. Bind the new HTTP nodes to the existing Header Auth credential and the Gmail Send Message node to the existing Gmail account. Keep Gmail Send Message retries off. A failed reservation cannot reach Gmail. Once reserved, a send can never be reclaimed or retried through the app.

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

## 5. Verify the production integration

In **Automation Center**, select **Test webhook** for CGE-01. The authenticated probe echoes a unique challenge and an n8n execution ID. It does not claim jobs, draft email, or write to Sheets. The application saves only the outcome and execution ID in its audit log. The Integrations connection check uses the same isolated probe. Both production webhook paths should reject a request without the shared credential.

The Automation Center reports configuration, the last authenticated CGE-01 probe, and available outbox acknowledgments separately. A completed simulated job confirms that the worker acknowledged an event. It does not establish that Gmail ran. An unavailable probe can also mean the probe branch is missing. Use the n8n workspace for current publication status and for workflows with no app-side execution receipt.

The earlier disabled-mode test results were reported by the workspace owner:

- **CGE-01 and CGE-02** acknowledged simulated jobs with email delivery disabled.
- **CGE-03 and CGE-04** ran with no eligible jobs.
- **CGE-05** generated the aggregate report and skipped Gmail.
- **CGE-06** was manually tested. It classifies errors in n8n and does not notify anyone or update outbox rows. n8n requires the Error Trigger workflow to be published for automatic production error handling. Originating draft workflows still report uncertain draft outcomes to the app for manual review. [n8n Error Trigger documentation](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.errortrigger/)
- **CGE-07** synced 15 campus partner records to Google Sheets.

The regression tests cover referral generation, legacy claim payloads, probe authentication and receipt validation, independent probe wiring, delivery guards, and workflow references. [n8n Webhook documentation](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/)


## 6. Demonstrate one real confirmation

1. In **Vercel → Project Settings → Environment Variables**, confirm **Production** `EMAIL_TEST_RECIPIENT` is the Gmail inbox you control. Set Production `EMAIL_DELIVERY_MODE=test_inbox` when ready and redeploy the latest production deployment.
2. Sign in to the live app as an administrator, then open the [demo workshop registration form](https://campus-growth-engine-rust.vercel.app/workshops/ai-project-60#register).
3. Use **Fill Test Student** or enter a new, unique `@example.com` address. Keep **Receive workshop schedule & joining link reminders for this session** checked. Select **Send this demo confirmation to the configured test inbox** and click **Complete Free Registration** once. The inbox comes from Vercel, independent of the fictional address.
4. Open Gmail and search for **Demo confirmation**. Refresh **Automation Center** and look for **sent** and the Gmail message ID on the **Demo confirmation** outbox row. That status means Gmail accepted the message. Checking the receiving inbox verifies arrival.
5. If the job stays at **Delivery unconfirmed**, search the sending account’s Gmail Sent folder using the `CGE-` reference shown under **Inspect**. Do not retry the same confirmation. For a timed-out or disabled job, use a fresh fictional registration after checking the inbox and configuration.
6. After the demonstration, restore Production `EMAIL_DELIVERY_MODE=disabled` and redeploy.
