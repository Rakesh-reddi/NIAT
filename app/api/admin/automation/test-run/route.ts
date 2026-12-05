import { NextResponse, type NextRequest } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";
import { PROBE_ACTION } from "@/lib/automation/evidence";
import { probeMessage, probeRegistrationWebhook } from "@/lib/automation/n8n-probe";

export async function POST(request: NextRequest) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await request.json().catch(() => null);
  if (body?.workflowCode !== "CGE-01") {
    return NextResponse.json({ error: "Only CGE-01 has a remote probe. Check other runs in n8n." }, { status: 400 });
  }

  try {
    const result = await probeRegistrationWebhook();
    if (result.status !== "unconfigured") {
      await getDataStore().logActivity({
        campaign_id: null,
        actor_id: auth.actor.profileId,
        entity_type: "n8n_integration",
        entity_id: null,
        action: PROBE_ACTION,
        status: result.status,
        metadata: result.executionId ? { executionId: result.executionId } : {},
        is_simulated: false,
      });
    }
    return NextResponse.json({
      ok: result.status === "verified",
      message: probeMessage[result.status],
    });
  } catch {
    return NextResponse.json({ error: "Could not record the probe result." }, { status: 500 });
  }
}
