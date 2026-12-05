export async function notifyN8nWebhookNonBlocking(payload: {
  eventType: "registration_confirmation";
  outboxId: string;
  campaignId: string;
}): Promise<{ triggered: boolean; reason?: string }> {
  const webhookUrl = process.env.N8N_WEBHOOK_URL?.trim();
  if (!webhookUrl) {
    return { triggered: false, reason: "N8N_WEBHOOK_URL is not configured." };
  }

  try {
    const secret = process.env.N8N_INTERNAL_SECRET?.trim() ?? "";
    if (secret.length < 16 || new URL(webhookUrl).protocol !== "https:") {
      return { triggered: false, reason: "HTTPS webhook and internal credential required." };
    }
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(secret ? { "x-cge-internal-secret": secret } : {}),
      },
      body: JSON.stringify(payload),
      redirect: "error",
      signal: AbortSignal.timeout(2500),
    });
    return {
      triggered: res.ok,
      reason: res.ok ? undefined : `Webhook returned HTTP ${res.status}`,
    };
  } catch {
    return {
      triggered: false,
      reason: "Webhook unreachable",
    };
  }
}
