import { AutomationClient } from "@/components/automation/automation-client";
import { requireStaffPage } from "@/lib/auth/staff-guard";
import { getDataStore } from "@/lib/db";
import { outboxSummary, workflowEvidence } from "@/lib/automation/evidence";
import { validateEnv } from "@/lib/env";

export default async function AutomationPage() {
  const actor = await requireStaffPage();
  const store = getDataStore();
  const [snapshot, activity] = await Promise.all([
    store.getCampaignSnapshot(),
    store.listAutomationActivity().catch(() => null),
  ]);
  const evidence = workflowEvidence(activity ?? []);
  const executionId = evidence.probe?.metadata.executionId;
  const env = validateEnv();

  return (
    <AutomationClient
      initialOutbox={snapshot.outbox.map(outboxSummary)}
      jobs={evidence.jobs}
      probe={evidence.probe ? {
        at: evidence.probe.created_at,
        status: evidence.probe.status,
        executionId: typeof executionId === "string" && /^\d{1,24}$/.test(executionId) ? executionId : null,
      } : null}
      evidenceAvailable={activity !== null}
      canTestWebhook={actor.role === "admin" || actor.role === "growth_manager"}
      n8nSecretConfigured={env.integrations.n8nConfigured}
      n8nWebhookConfigured={Boolean(process.env.N8N_WEBHOOK_URL?.trim())}
      emailDeliveryMode={env.emailDeliveryMode}
    />
  );
}
