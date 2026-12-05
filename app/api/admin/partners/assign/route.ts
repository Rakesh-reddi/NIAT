import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";
import { generatePartnerTrackingCode } from "@/lib/security/crypto";

const assignSchema = z.object({
  campaignId: z.string().uuid(),
  partnerId: z.string().uuid(),
  registrationTarget: z.number().int().min(0).default(20),
  status: z
    .enum(["identified", "contacted", "interested", "approved", "active", "completed"])
    .default("approved"),
});

export async function POST(request: NextRequest) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const body = await request.json();
    const parsed = assignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid assignment payload." },
        { status: 400 }
      );
    }
    const store = getDataStore();
    const result = await store.assignPartnerToCampaign({
      ...parsed.data,
      trackingCode: generatePartnerTrackingCode(),
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Assignment failed." },
      { status: 500 }
    );
  }
}
