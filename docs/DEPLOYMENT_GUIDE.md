# Vercel & Cloud Production Deployment Guide

The assessment runs at [campus-growth-engine-rust.vercel.app](https://campus-growth-engine-rust.vercel.app/) and deploys from the public repository's `main` branch. This guide covers redeployments and additional environments.

---

## 1. Pre-Deployment Repository Check

1. Ensure `.env.local` and `.local-demo-db.json` are excluded from version control (`.gitignore` already ignores `.env*` except `.env.example`, plus `.local-demo-db.json`).
2. Never commit Supabase keys, n8n secrets, or test passwords.
3. Run verification checks before pushing:

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

4. Review the staged changes and scan Git history for secrets and real student data. Push to `main` on the existing public GitHub repository using an account with write access:

```powershell
git remote get-url origin
git push origin main
```

---

## 2. Configure Vercel Environment Variables

1. Link the existing public GitHub repository in Vercel and select **Next.js** as the framework preset. Set `main` as the production branch.
2. Add the following **Environment Variables** to the intended Vercel environment. Use the matching Supabase project keys for each environment. Set the server key's Vercel type to **Secret**.

| Variable | Value / Guidance | Required |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<project-ref>.supabase.co` | Yes |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase `sb_publishable_...` (or legacy `anon`) key | Yes |
| `SUPABASE_SECRET_KEY` | Supabase `sb_secret_...` (or set `SUPABASE_SERVICE_ROLE_KEY`) | Yes |
| `LOCAL_SANDBOX_MODE` | `false` (strictly required; `true` is rejected on Vercel) | Yes |
| `DEMO_MODE` | `true` | Yes |
| `PUBLIC_DEMO_ENABLED` | `true` (enables isolated `/demo` experience) | Yes |
| `EMAIL_DELIVERY_MODE` | `disabled` (safe default; prevents unintended outbound emails) | Yes |
| `NEXT_PUBLIC_APP_URL` | Set after first deploy to `https://<your-project>.vercel.app` | Recommended |
| `N8N_INTERNAL_SECRET` | Random 32+ character token shared with n8n | Optional |
| `N8N_WEBHOOK_URL` | Hosted n8n Cloud Webhook URL | Optional |
| `GEMINI_API_KEY` | Google AI Studio key (optional; falls back to rule-based engine) | Optional |
| `EMAIL_TEST_RECIPIENT` | Authorized draft recipient for intentionally configured n8n test workflows | Optional |

> **Domain Resolution Note:** Even before setting `NEXT_PUBLIC_APP_URL`, `resolvePublicAppUrl(headers)` in `lib/env.ts` resolves the active `x-forwarded-host`, `host`, `VERCEL_PROJECT_PRODUCTION_URL`, or `VERCEL_URL` and never falls back to `localhost` on Vercel. Setting `NEXT_PUBLIC_APP_URL` after the first deploy guarantees consistent canonical referral URLs in every server action, background job, and exported template.

---

## 3. Deploy & Finalize URLs

1. Click **Deploy** in Vercel and note the live `https://your-project.vercel.app` URL.
2. Set `NEXT_PUBLIC_APP_URL=https://your-project.vercel.app` in **Vercel -> Settings -> Environment Variables**, then click **Redeploy**.
3. Update **Supabase -> Authentication -> URL Configuration** with your live domain (`https://your-project.vercel.app` and `https://your-project.vercel.app/**`).
4. If connecting n8n Cloud, update n8n's `CGE_APP_URL` environment variable to `https://your-project.vercel.app` (see [docs/N8N_SETUP.md](./N8N_SETUP.md)).

---

## 4. Production Smoke Test Checklist

Run these checks against your live HTTPS domain:

1. `GET /api/health` -> returns HTTP `200`, `mode: "supabase"`, `databaseConfigured: true`, `authenticationConfigured: true`, `isVercelHosted: true`.
2. Open `/` -> verify assessment disclaimer, campaign overview, and CTA buttons load quickly.
3. Open `/demo` -> confirm baseline shows `347` unique registrations (`Baseline 347 Protected · Session +0`).
4. Register a fictional student on `/workshops/ai-project-60?code=CAMP-7KD29` -> confirm referral link uses `https://your-project.vercel.app/...`, copy it, register a peer student via `?code=REF-...`, then return to `/demo` to confirm isolated count increased to `349`.
5. Open `/demo` in a separate browser profile -> verify the other session still sees `347` (`Baseline 347 Protected · Session +0`).
6. Attempt to visit `/dashboard` unauthenticated -> confirm automatic redirect to `/login`.
7. Sign in at `/login` using the admin user created via `scripts/create-admin.ts` -> verify `/dashboard` and `/integrations` -> click **Verify Live Connections** -> PostgreSQL shows `Connected and verified`.
