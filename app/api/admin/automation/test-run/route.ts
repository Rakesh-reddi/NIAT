import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { notifyN8nWebhookNonBlocking } from "@/lib/automation/n8n-trigger";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";

const testRunSchema = z.object({
  workflowCode: z.string().min(2).max(40),
});

export async function POST(request: NextRequest) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = testRunSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Workflow code required." }, { status: 400 });
    }

    const webhookUrl = process.env.N8N_WEBHOOK_URL?.trim();
    const secretConfigured =
      (process.env.N8N_INTERNAL_SECRET?.trim()?.length ?? 0) >= 16;

    if (!webhookUrl || !secretConfigured) {
      return NextResponse.json(
        {
          ok: false,
          connected: false,
          message:
            "n8n is not connected. Set N8N_WEBHOOK_URL and N8N_INTERNAL_SECRET (16+ chars) in .env.local before running external workflow triggers.",
        },
        { status: 200 }
      );
    }

    const store = getDataStore();
    const snapshot = await store.getCampaignSnapshot();
    const campaignId = snapshot.campaign?.id ?? "";
    const result = await notifyN8nWebhookNonBlocking({
      eventType: `test_ping:${parsed.data.workflowCode}`,
      outboxId: "manual-connection-check",
      campaignId,
    });

    await store.logActivity({
      campaign_id: campaignId || null,
      actor_id: auth.actor.profileId,
      entity_type: "n8n_integration",
      entity_id: null,
      action: "manual_test_trigger",
      status: result.triggered ? "success" : "error",
      metadata: {
        workflowCode: parsed.data.workflowCode,
        reason: result.reason ?? "Webhook accepted test payload",
      },
      is_simulated: false,
    });

    return NextResponse.json({
      ok: result.triggered,
      connected: result.triggered,
      message: result.triggered
        ? `Webhook ping accepted by n8n for ${parsed.data.workflowCode}.`
        : `n8n webhook unreachable or rejected request: ${result.reason}`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Test trigger failed." },
      { status: 500 }
    );
  }
}
