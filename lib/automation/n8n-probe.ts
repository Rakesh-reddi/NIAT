import { randomUUID } from "node:crypto";
import { z } from "zod";

const receipt = z.object({
  workflowCode: z.literal("CGE-01"),
  probeId: z.uuid(),
  executionId: z.string().regex(/^\d{1,24}$/),
});

export type ProbeStatus = "verified" | "unavailable" | "rejected" | "invalid_receipt" | "failed" | "unconfigured";

export async function probeRegistrationWebhook(
  env: Record<string, string | undefined> = process.env
): Promise<{
  status: ProbeStatus;
  executionId?: string;
}> {
  const webhook = env.N8N_WEBHOOK_URL?.trim();
  const url = webhook && URL.canParse(webhook) ? new URL(webhook) : null;
  const secret = env.N8N_INTERNAL_SECRET?.trim();
  if (!url || url.protocol !== "https:" || url.username || url.password || url.search || url.hash ||
      url.pathname !== "/webhook/cge-registration-confirmation" || !secret || secret.length < 16) {
    return { status: "unconfigured" };
  }

  url.pathname += "-probe";
  const probeId = randomUUID();
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-cge-internal-secret": secret },
      body: JSON.stringify({ probeId }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    if (response.status === 404 || response.status === 410) return { status: "unavailable" };
    if (response.status === 401 || response.status === 403) return { status: "rejected" };
    if (!response.ok) return { status: "failed" };
    const data = receipt.safeParse(await response.json().catch(() => null));
    if (!data.success || data.data.probeId !== probeId) return { status: "invalid_receipt" };
    return { status: "verified", executionId: data.data.executionId };
  } catch {
    return { status: "failed" };
  }
}

export const probeMessage: Record<ProbeStatus, string> = {
  verified: "CGE-01 returned a verified execution receipt. The probe did not claim outbox jobs.",
  unavailable: "CGE-01 probe is unavailable. Confirm the probe branch is published on the configured workflow.",
  rejected: "CGE-01 rejected the shared Header Auth credential.",
  invalid_receipt: "CGE-01 returned no matching execution receipt.",
  failed: "CGE-01 probe failed or timed out.",
  unconfigured: "Configure the HTTPS CGE-01 production webhook and shared internal secret.",
};
