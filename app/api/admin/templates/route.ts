import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";

const createTemplateSchema = z.object({
  campaign_id: z.string().uuid(),
  channel: z.enum(["email", "whatsapp", "instagram", "poster", "campus_kit"]),
  name: z.string().trim().min(2).max(160),
  subject: z.string().trim().max(240).nullable().optional(),
  body: z.string().trim().min(5).max(5000),
  variant_label: z.string().trim().max(60).nullable().optional(),
});

export async function GET(request: NextRequest) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const campaignId = request.nextUrl.searchParams.get("campaignId") ?? undefined;
  const store = getDataStore();
  const snapshot = await store.getCampaignSnapshot(campaignId);
  return NextResponse.json({ templates: snapshot.templates });
}

export async function POST(request: NextRequest) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const body = await request.json();
    const parsed = createTemplateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid template." },
        { status: 400 }
      );
    }
    const store = getDataStore();
    const template = await store.createTemplate({
      campaign_id: parsed.data.campaign_id,
      channel: parsed.data.channel,
      name: parsed.data.name,
      subject: parsed.data.subject ?? null,
      body: parsed.data.body,
      variant_label: parsed.data.variant_label ?? null,
    });
    return NextResponse.json({ template }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save template." },
      { status: 500 }
    );
  }
}
