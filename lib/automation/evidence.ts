import { gmailMessageId, isDemoConfirmation } from "@/lib/automation/demo-confirmation";
import type { ActivityLog, AutomationOutboxEvent } from "@/types/domain";

export const WORKFLOW_EVENTS = {
  "CGE-01": "registration_confirmation",
  "CGE-02": "email_outreach",
  "CGE-03": "partner_onboarding",
  "CGE-04": "workshop_reminder",
} as const;

export const PROBE_ACTION = "registration_webhook_probe";

export function workflowEvidence(activity: ActivityLog[]) {
  const ordered = [...activity].sort((a, b) => b.created_at.localeCompare(a.created_at));
  return {
    probe: ordered.find(row => row.entity_type === "n8n_integration" && row.action === PROBE_ACTION),
    jobs: Object.fromEntries(Object.entries(WORKFLOW_EVENTS).map(([code, event]) => {
      const row = ordered.find(item =>
        item.entity_type === "automation_outbox" && item.actor_id === null &&
        item.demo_session_id == null && item.entity_id &&
        (item.action === event + "_completed" || item.action === event + "_failed" ||
          item.action === event + "_needs_review")
      );
      return [code, row ? {
        at: row.created_at,
        result: row.action.endsWith("_completed") ? "completed" as const : "failed" as const,
        simulated: row.is_simulated,
        sent: row.metadata.delivery_status === "sent",
      } : null];
    })),
  };
}

export function outboxSummary(row: AutomationOutboxEvent) {
  const demoConfirmation = isDemoConfirmation(row);
  const messageId = row.provider_reference ?? "";
  return {
    demoConfirmation,
    gmailMessageId: demoConfirmation && row.status === "completed" && gmailMessageId.test(messageId)
      && messageId !== "delivery-disabled-acknowledged" ? messageId : null,
    id: row.id,
    event_type: row.event_type,
    status: row.status,
    attempts: row.attempts,
    is_simulated: row.is_simulated,
    created_at: row.created_at,
    updated_at: row.updated_at,
    next_attempt_at: row.next_attempt_at,
    acknowledgedWithoutDraft: row.provider_reference === "delivery-disabled-acknowledged",
    hasFailure: Boolean(row.last_error),
  };
}

export type OutboxSummary = ReturnType<typeof outboxSummary>;
export type WorkflowJobs = ReturnType<typeof workflowEvidence>["jobs"];
