import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";

const updateCollegeSchema = z.object({
  name: z.string().trim().min(2).max(180).optional(),
  city: z.string().trim().min(2).max(80).optional(),
  state: z.string().trim().min(2).max(80).optional(),
  website: z.string().nullable().optional(),
  relevant_branches: z.array(z.string()).optional(),
  estimated_eligible_reach: z.number().int().min(0).optional(),
  partnership_status: z
    .enum(["prospect", "contacted", "interested", "approved", "active", "inactive"])
    .optional(),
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
    const parsed = updateCollegeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update." },
        { status: 400 }
      );
    }
    const store = getDataStore();
    const updated = await store.updateCollege(id, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: "College not found." }, { status: 404 });
    }
    return NextResponse.json({ college: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update college." },
      { status: 500 }
    );
  }
}
