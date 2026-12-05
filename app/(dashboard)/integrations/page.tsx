import { headers } from "next/headers";
import {
  IntegrationsClient,
  type IntegrationItem,
} from "@/components/automation/integrations-client";
import { requireStaffPage } from "@/lib/auth/staff-guard";
import { getDataStore } from "@/lib/db";
import { resolvePublicAppUrl, validateEnv } from "@/lib/env";

export default async function IntegrationsPage() {
  await requireStaffPage();
  const env = validateEnv();
  const reqHeaders = await headers();
  const appUrl = resolvePublicAppUrl(reqHeaders);

  let dbVerified = false;
  if (env.mode === "supabase") {
    try {
      const store = getDataStore();
      await store.listCampaigns();
      dbVerified = true;
    } catch {
      dbVerified = false;
    }
  }

  const items: IntegrationItem[] = [
    {
      key: "vercel",
      name: "Vercel / Hosting Runtime",
      status: env.isVercelHosted
        ? "Connected and verified"
        : "Configured but unverified",
      detail: env.isVercelHosted
        ? `Hosted deployment active at ${appUrl}.`
        : `Running outside Vercel (${appUrl}). Deploy to Vercel for public URL.`,
      required: "Public HTTPS hosting",
    },
    {
      key: "supabase_db",
      name: "Supabase PostgreSQL Database",
      status:
        env.mode === "local_sandbox"
          ? "Simulated"
          : env.database.configured
            ? dbVerified
              ? "Connected and verified"
              : "Error"
            : "Not connected",
      detail:
        env.mode === "local_sandbox"
          ? "Using local sandbox mode (not for hosted production)."
          : env.database.configured
            ? dbVerified
              ? `Verified connection using ${env.database.keyFormat}.`
              : "Credentials configured, but database query failed—check migrations."
            : "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY / SERVICE_ROLE_KEY.",
      required: "Core database persistence",
    },
    {
      key: "supabase_auth",
      name: "Supabase Authentication",
      status:
        env.mode === "local_sandbox"
          ? "Simulated"
          : env.authentication.configured
            ? "Connected and verified"
            : "Not connected",
      detail: env.authentication.configured
        ? "Publishable key configured for SSR cookie sessions."
        : "Missing NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
      required: "Admin & staff authentication",
    },
    {
      key: "n8n",
      name: "n8n Automation Engine",
      status:
        env.integrations.n8nConfigured && env.integrations.n8nWebhookConfigured
          ? "Configured but unverified"
          : env.integrations.n8nConfigured
            ? "Configured but unverified"
            : "Not connected",
      detail: env.integrations.n8nConfigured
        ? "N8N_INTERNAL_SECRET configured. Click Verify Live Connections to test webhook."
        : "Set N8N_INTERNAL_SECRET and N8N_WEBHOOK_URL, then import /n8n/workflows/*.json.",
      required: "Optional asynchronous workflows",
    },
    {
      key: "gmail",
      name: "Gmail Delivery (via n8n)",
      status:
        env.emailDeliveryMode === "disabled"
          ? "Disabled"
          : "Configured but unverified",
      detail:
        env.emailDeliveryMode === "disabled"
          ? "EMAIL_DELIVERY_MODE=disabled (safe default — no external emails or drafts triggered)."
          : `Delivery mode: ${env.emailDeliveryMode}. OAuth2 credentials are managed inside n8n.`,
      required: "Drafts / test inbox emails",
    },
    {
      key: "sheets",
      name: "Google Sheets Sync (via n8n)",
      status: "Not connected",
      detail:
        "Optional reporting sink via /n8n/workflows/07-sheets-sync.json (aggregate metrics only).",
      required: "Optional spreadsheet export",
    },
    {
      key: "gemini",
      name: "Gemini AI Growth Analyst",
      status: env.integrations.geminiConfigured
        ? "Configured but unverified"
        : "Simulated",
      detail: env.integrations.geminiConfigured
        ? "GEMINI_API_KEY configured — aggregate-only synthesis enabled."
        : "GEMINI_API_KEY absent — deterministic rule-based growth analyst active.",
      required: "Optional AI synthesis",
    },
  ];

  return <IntegrationsClient initialItems={items} />;
}
