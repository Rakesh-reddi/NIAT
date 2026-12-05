import { NextResponse } from "next/server";
import { notifyN8nWebhookNonBlocking } from "@/lib/automation/n8n-trigger";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";
import { validateEnv } from "@/lib/env";

export async function POST() {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const env = validateEnv();
  let databaseStatus: "Connected and verified" | "Error" | "Simulated" =
    env.mode === "local_sandbox" ? "Simulated" : "Error";
  let databaseDetail = "";

  try {
    const store = getDataStore();
    const campaigns = await store.listCampaigns();
    databaseStatus =
      env.mode === "supabase" ? "Connected and verified" : "Simulated";
    databaseDetail = `Read ${campaigns.length} campaign(s) successfully.`;
  } catch (err) {
    databaseStatus = "Error";
    databaseDetail = err instanceof Error ? err.message : "Database check failed.";
  }

  let n8nStatus:
    | "Connected and verified"
    | "Configured but unverified"
    | "Not connected"
    | "Error" = "Not connected";
  let n8nDetail = "Set N8N_INTERNAL_SECRET and N8N_WEBHOOK_URL to connect.";

  if (env.integrations.n8nConfigured && env.integrations.n8nWebhookConfigured) {
    const ping = await notifyN8nWebhookNonBlocking({
      eventType: "integration_health_check",
      outboxId: "health-check",
      campaignId: "health-check",
    });
    if (ping.triggered) {
      n8nStatus = "Connected and verified";
      n8nDetail = "n8n webhook accepted signed verification ping.";
    } else {
      n8nStatus = "Error";
      n8nDetail = ping.reason ?? "Webhook ping failed.";
    }
  } else if (env.integrations.n8nConfigured) {
    n8nStatus = "Configured but unverified";
    n8nDetail =
      "N8N_INTERNAL_SECRET is set; N8N_WEBHOOK_URL is empty (polling-only mode).";
  }

  return NextResponse.json({
    ok: true,
    checkedAt: new Date().toISOString(),
    database: { status: databaseStatus, detail: databaseDetail },
    n8n: { status: n8nStatus, detail: n8nDetail },
  });
}
