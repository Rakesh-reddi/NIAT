import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";

const updateCampaignSchema = z.object({
  name: z.string().trim().min(3).max(160).optional(),
  description: z.string().trim().min(5).max(1000).optional(),
  target_registrations: z.number().int().min(1).max(100000).optional(),
  budget_paise: z.number().int().min(0).max(100_000_000).optional(),
  start_at: z.string().optional(),
  end_at: z.string().optional(),
  workshop_at: z.string().nullable().optional(),
  workshop_url: z.string().nullable().optional(),
  status: z.enum(["draft", "active", "paused", "completed", "archived"]).optional(),
  mode: z.enum(["demo", "live"]).optional(),
  settings: z.record(z.string(), z.unknown()).optional(),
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
    const parsed = updateCampaignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update." },
        { status: 400 }
      );
    }
    const store = getDataStore();
    const updated = await store.updateCampaign(id, parsed.data as never);
    if (!updated) {
      return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
    }
    return NextResponse.json({ campaign: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update campaign." },
      { status: 500 }
    );
  }
}
