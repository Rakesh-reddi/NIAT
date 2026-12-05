import { createHash } from "node:crypto";
import type { AutomationOutboxEvent } from "@/types/domain";

export const demoConfirmationKey = "demo-confirmation:";
export const demoConfirmationWindowMs = 10 * 60_000;
export const demoConfirmationReserved = "Gmail send reserved. Delivery is unconfirmed.";
export const gmailMessageId = /^[a-zA-Z0-9_-]{8,128}$/;

export function getConfirmationInbox(env: Record<string, string | undefined> = process.env) {
  const recipient = env.EMAIL_TEST_RECIPIENT?.trim();
  return env.EMAIL_DELIVERY_MODE?.trim() === "test_inbox" &&
    recipient && /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(recipient)
    ? recipient : null;
}

export function inboxFingerprint(recipient: string) {
  return createHash("sha256").update(recipient.toLowerCase()).digest("hex");
}

export function isDemoConfirmation(event: Pick<AutomationOutboxEvent, "event_type" | "idempotency_key" | "is_simulated">) {
  return event.event_type === "registration_confirmation" && event.is_simulated &&
    event.idempotency_key.startsWith(demoConfirmationKey);
}

export function isFreshDemoConfirmation(event: AutomationOutboxEvent, recipient: string, now = Date.now()) {
  const createdAt = Date.parse(event.created_at);
  return isDemoConfirmation(event) && event.demo_session_id == null &&
    createdAt <= now && createdAt > now - demoConfirmationWindowMs &&
    event.payload.inbox_fingerprint === inboxFingerprint(recipient);
}
