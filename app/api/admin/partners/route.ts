import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";
import { generatePartnerTrackingCode } from "@/lib/security/crypto";

const createPartnerSchema = z.object({
  college_id: z.string().uuid(),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  partner_type: z.enum([
    "student_ambassador",
    "tech_club_rep",
    "placement_coordinator",
    "community_admin",
    "event_organizer",
  ]),
  status: z
    .enum(["identified", "contacted", "interested", "approved", "active", "completed"])
    .default("identified"),
  next_action: z.string().default(""),
  notes: z.string().default(""),
  campaign_id: z.string().uuid().optional(),
  registration_target: z.number().int().min(0).default(20),
});

export async function GET() {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const store = getDataStore();
  const snapshot = await store.getCampaignSnapshot();
  return NextResponse.json({
    partners: snapshot.partners,
    campaignPartners: snapshot.campaignPartners,
    trackingLinks: snapshot.trackingLinks.filter((t) => t.owner_type === "partner"),
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const body = await request.json();
    const parsed = createPartnerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid partner data." },
        { status: 400 }
      );
    }
    const store = getDataStore();
    const partner = await store.createPartner({
      college_id: parsed.data.college_id,
      name: parsed.data.name,
      email: parsed.data.email.toLowerCase(),
      partner_type: parsed.data.partner_type,
      status: parsed.data.status,
      assigned_user_id: auth.actor.profileId,
      last_contact_at: new Date().toISOString(),
      next_action: parsed.data.next_action,
      notes: parsed.data.notes,
      is_simulated: false,
    });

    let assignment = null;
    let trackingLink = null;
    if (parsed.data.campaign_id) {
      const assigned = await store.assignPartnerToCampaign({
        campaignId: parsed.data.campaign_id,
        partnerId: partner.id,
        registrationTarget: parsed.data.registration_target,
        status: partner.status,
        trackingCode: generatePartnerTrackingCode(),
      });
      assignment = assigned.assignment;
      trackingLink = assigned.trackingLink;
    }

    return NextResponse.json(
      { partner, assignment, trackingLink },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create partner." },
      { status: 500 }
    );
  }
}
