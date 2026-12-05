import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";

const collegeSchema = z.object({
  short_code: z.string().trim().max(24).nullable().optional(),
  name: z.string().trim().min(2).max(180),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  website: z.string().trim().nullable().optional(),
  relevant_branches: z.array(z.string()).default(["CSE", "IT", "ECE"]),
  estimated_eligible_reach: z.number().int().min(0).default(0),
  partnership_status: z
    .enum(["prospect", "contacted", "interested", "approved", "active", "inactive"])
    .default("prospect"),
  notes: z.string().default(""),
});

export async function GET() {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const store = getDataStore();
  const colleges = await store.listColleges();
  return NextResponse.json({ colleges });
}

export async function POST(request: NextRequest) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const body = await request.json();
    const parsed = collegeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid college data." },
        { status: 400 }
      );
    }
    const store = getDataStore();
    const college = await store.createCollege({
      short_code: parsed.data.short_code ?? null,
      name: parsed.data.name,
      city: parsed.data.city,
      state: parsed.data.state,
      website: parsed.data.website || null,
      relevant_branches: parsed.data.relevant_branches,
      estimated_eligible_reach: parsed.data.estimated_eligible_reach,
      partnership_status: parsed.data.partnership_status,
      assigned_user_id: auth.actor.profileId,
      notes: parsed.data.notes,
      is_simulated: false,
    });
    return NextResponse.json({ college }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create college." },
      { status: 500 }
    );
  }
}
