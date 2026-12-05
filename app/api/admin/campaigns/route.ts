import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";

const createCampaignSchema = z.object({
  code: z.string().trim().min(2).max(40),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Slug must contain lowercase letters, numbers, and hyphens only."),
  name: z.string().trim().min(3).max(160),
  description: z.string().trim().min(5).max(1000),
  target_registrations: z.number().int().min(1).max(100000),
  budget_paise: z.number().int().min(0).max(100_000_000),
  start_at: z.string().min(4),
  end_at: z.string().min(4),
  workshop_at: z.string().nullable().optional(),
  workshop_url: z.string().url().nullable().optional().or(z.literal("")),
  status: z.enum(["draft", "active", "paused", "completed", "archived"]).default("draft"),
  mode: z.enum(["demo", "live"]).default("demo"),
  settings: z.record(z.string(), z.unknown()).optional(),
});

export async function GET() {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const store = getDataStore();
  const campaigns = await store.listCampaigns();
  return NextResponse.json({ campaigns });
}

export async function POST(request: NextRequest) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const body = await request.json();
    const parsed = createCampaignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid campaign data." },
        { status: 400 }
      );
    }
    const store = getDataStore();
    const campaign = await store.createCampaign({
      ...parsed.data,
      workshop_at: parsed.data.workshop_at || null,
      workshop_url: parsed.data.workshop_url || null,
      settings: (parsed.data.settings as never) ?? {},
    });
    return NextResponse.json({ campaign }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create campaign." },
      { status: 500 }
    );
  }
}
