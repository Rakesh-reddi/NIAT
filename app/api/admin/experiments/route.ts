import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";
import { generateRandomCode } from "@/lib/security/crypto";

const createExperimentSchema = z.object({
  campaign_id: z.string().uuid(),
  name: z.string().trim().min(3).max(160),
  hypothesis: z.string().trim().min(5).max(800),
  channel: z.string().trim().default("campus"),
  audience_definition: z.string().trim().default(""),
  primary_metric: z.string().trim().default("registration_conversion_rate"),
  success_threshold: z.string().trim().default(""),
  status: z.enum(["draft", "running", "paused", "completed"]).default("draft"),
  variants: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(100),
        marketingCopy: z.string().trim().min(3).max(1000),
        trackingCode: z.string().trim().max(40).optional(),
        recordedReach: z.number().int().min(0).nullable().optional(),
        expenditurePaise: z.number().int().min(0).default(0),
      })
    )
    .min(2)
    .max(6),
});

export async function GET(request: NextRequest) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const campaignId = request.nextUrl.searchParams.get("campaignId") ?? undefined;
  const store = getDataStore();
  const snapshot = await store.getCampaignSnapshot(campaignId);
  return NextResponse.json({
    experiments: snapshot.experiments,
    variants: snapshot.experimentVariants,
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const body = await request.json();
    const parsed = createExperimentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid experiment payload." },
        { status: 400 }
      );
    }

    const store = getDataStore();
    const result = await store.createExperiment(
      {
        campaign_id: parsed.data.campaign_id,
        name: parsed.data.name,
        hypothesis: parsed.data.hypothesis,
        channel: parsed.data.channel,
        audience_definition: parsed.data.audience_definition,
        primary_metric: parsed.data.primary_metric,
        success_threshold: parsed.data.success_threshold,
        status: parsed.data.status,
        start_at:
          parsed.data.status === "running" ? new Date().toISOString() : null,
        end_at: null,
        decision: "",
        learning_notes: "",
      },
      parsed.data.variants.map((v) => ({
        name: v.name,
        marketingCopy: v.marketingCopy,
        trackingCode: v.trackingCode || generateRandomCode("EXP", 4),
        recordedReach: v.recordedReach ?? null,
        expenditurePaise: v.expenditurePaise,
      }))
    );

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create experiment." },
      { status: 500 }
    );
  }
}
