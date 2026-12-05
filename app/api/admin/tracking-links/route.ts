import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";
import { generateRandomCode } from "@/lib/security/crypto";

const createLinkSchema = z.object({
  campaign_id: z.string().uuid(),
  code: z.string().trim().min(3).max(40).optional(),
  source: z.enum([
    "campus",
    "student_referral",
    "email",
    "whatsapp",
    "instagram",
    "organic",
    "direct",
    "other",
  ]),
  medium: z.string().trim().min(1).max(60).default("link"),
  content_variant: z.string().trim().max(80).nullable().optional(),
  owner_type: z
    .enum(["campaign", "partner", "student", "experiment_variant", "channel"])
    .default("channel"),
  owner_id: z.string().uuid().nullable().optional(),
});

export async function GET(request: NextRequest) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const campaignId = request.nextUrl.searchParams.get("campaignId") ?? undefined;
  const store = getDataStore();
  const snapshot = await store.getCampaignSnapshot(campaignId);
  return NextResponse.json({ trackingLinks: snapshot.trackingLinks });
}

export async function POST(request: NextRequest) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const body = await request.json();
    const parsed = createLinkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid tracking link." },
        { status: 400 }
      );
    }
    const prefix = parsed.data.source.slice(0, 4).toUpperCase();
    const store = getDataStore();
    const link = await store.createTrackingLink({
      campaign_id: parsed.data.campaign_id,
      code: parsed.data.code || generateRandomCode(prefix, 5),
      source: parsed.data.source,
      medium: parsed.data.medium,
      content_variant: parsed.data.content_variant ?? null,
      owner_type: parsed.data.owner_type,
      owner_id: parsed.data.owner_id ?? null,
      active: true,
    });
    return NextResponse.json({ trackingLink: link }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create tracking link." },
      { status: 500 }
    );
  }
}
