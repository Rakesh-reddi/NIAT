export async function notifyN8nWebhookNonBlocking(payload: {
  eventType: string;
  outboxId: string;
  campaignId: string;
}): Promise<{ triggered: boolean; reason?: string }> {
  const webhookUrl = process.env.N8N_WEBHOOK_URL?.trim();
  if (!webhookUrl) {
    return { triggered: false, reason: "N8N_WEBHOOK_URL is not configured." };
  }

  try {
    const secret = process.env.N8N_INTERNAL_SECRET?.trim() ?? "";
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(secret ? { "x-cge-internal-secret": secret } : {}),
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(2500),
    });
    return {
      triggered: res.ok,
      reason: res.ok ? undefined : `Webhook returned HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      triggered: false,
      reason: err instanceof Error ? err.message : "Webhook unreachable",
    };
  }
}
