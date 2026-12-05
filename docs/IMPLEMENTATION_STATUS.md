# Implementation and deployment status

The assessment application is live on [Vercel](https://campus-growth-engine-rust.vercel.app/). The verified application release is [`7487425`](https://github.com/Rakesh-reddi/NIAT/commit/74874253a46228ca692b90d003aa863e7bc0de8e). Supabase Cloud has migrations `0001` through `0005`, the fictional 347-registration baseline, and a staff account. The public repository deploys from `main` through its GitHub connection.

| Area | Status |
| --- | --- |
| Reviewer experience | Public demo, workshop registration, referral attribution, analytics, planner persistence, and session isolation verified on the live deployment |
| Staff workspace | Supabase Auth, admin role, and 19 staff routes verified across the production run and browser retries. Local coverage includes ambassador restrictions. |
| Data and privacy | Hosted sandbox disabled. Supabase RLS, server-side roles, protected baseline data, and private campaign drafts in place. |
| Automation | n8n inactive, email delivery disabled, and reviewer outreach simulated in the isolated demo outbox |
| Optional services | Gmail drafts, Google Sheets workflow, and Gemini configuration documented for separate environments |

See the [production test report](TEST_REPORT.md) for the full-run failures, successful targeted retries, and remaining coverage. Use the [Supabase setup guide](SUPABASE_SETUP.md) and [deployment guide](DEPLOYMENT_GUIDE.md) when provisioning a separate environment.
