import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";

const updatePartnerSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().optional(),
  partner_type: z
    .enum([
      "student_ambassador",
      "tech_club_rep",
      "placement_coordinator",
      "community_admin",
      "event_organizer",
    ])
    .optional(),
  status: z
    .enum(["identified", "contacted", "interested", "approved", "active", "completed"])
    .optional(),
  next_action: z.string().optional(),
  notes: z.string().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { id } = await context.params;
  try {
    const body = await request.json();
    const parsed = updatePartnerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid partner update." },
        { status: 400 }
      );
    }
    const store = getDataStore();
    const partner = await store.updatePartner(id, parsed.data);
    if (!partner) {
      return NextResponse.json({ error: "Partner not found." }, { status: 404 });
    }

    // When partner moves to approved, enqueue optional onboarding outbox event
    if (parsed.data.status === "approved") {
      const snapshot = await store.getCampaignSnapshot();
      if (snapshot.campaign) {
        await store.enqueueOutboxEvent({
          eventType: "partner_onboarding",
          campaignId: snapshot.campaign.id,
          entityId: partner.id,
          payload: {
            partner_id: partner.id,
            partner_name: partner.name,
            partner_email: partner.email,
            campaign_name: snapshot.campaign.name,
            campaign_slug: snapshot.campaign.slug,
          },
          idempotencyKey: `partner-onboard:${snapshot.campaign.id}:${partner.id}`,
          isSimulated: snapshot.campaign.mode === "demo",
        });
      }
    }

    return NextResponse.json({ partner });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update partner." },
      { status: 500 }
    );
  }
}
