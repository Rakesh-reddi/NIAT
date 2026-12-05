import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";

const updateExperimentSchema = z.object({
  status: z.enum(["draft", "running", "paused", "completed"]).optional(),
  decision: z.string().max(500).optional(),
  learning_notes: z.string().max(2000).optional(),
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
    const parsed = updateExperimentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update." }, { status: 400 });
    }
    const store = getDataStore();
    const patch: Record<string, unknown> = { ...parsed.data };
    if (parsed.data.status === "completed") {
      patch.end_at = new Date().toISOString();
    }
    const experiment = await store.updateExperiment(id, patch as never);
    if (!experiment) {
      return NextResponse.json({ error: "Experiment not found." }, { status: 404 });
    }
    return NextResponse.json({ experiment });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed." },
      { status: 500 }
    );
  }
}
