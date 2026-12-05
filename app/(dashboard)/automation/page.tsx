import { AutomationClient } from "@/components/automation/automation-client";
import { requireStaffPage } from "@/lib/auth/staff-guard";
import { getDataStore } from "@/lib/db";
import { validateEnv } from "@/lib/env";

export default async function AutomationPage() {
  await requireStaffPage();
  const store = getDataStore();
  const snapshot = await store.getCampaignSnapshot();
  const env = validateEnv();

  return (
    <AutomationClient
      initialOutbox={snapshot.outbox}
      n8nSecretConfigured={env.integrations.n8nConfigured}
      n8nWebhookConfigured={Boolean(process.env.N8N_WEBHOOK_URL?.trim())}
      emailDeliveryMode={env.emailDeliveryMode}
    />
  );
}
