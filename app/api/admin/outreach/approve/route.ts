import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { notifyN8nWebhookNonBlocking } from "@/lib/automation/n8n-trigger";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";

const approveSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(200),
  templateId: z.string().uuid().nullable().optional(),
});

export async function POST(request: NextRequest) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = approveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Select at least one outreach item." },
        { status: 400 }
      );
    }

    const store = getDataStore();
    const result = await store.approveOutreachItems(
      parsed.data.ids,
      auth.actor.profileId,
      parsed.data.templateId ?? null
    );

    if (result.outboxCreated > 0) {
      const snapshot = await store.getCampaignSnapshot();
      await notifyN8nWebhookNonBlocking({
        eventType: "email_outreach",
        outboxId: snapshot.outbox[0]?.id ?? "batch",
        campaignId: snapshot.campaign?.id ?? "",
      });
    }

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Approval failed." },
      { status: 500 }
    );
  }
}
